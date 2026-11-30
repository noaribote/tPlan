const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const { createStorageService } = require("../controller/services/storage");
const { createZipArchive, saveZipArchive } = require("../controller/services/export-zip");

test("export : contenus bruts, liste autorisée, sauvegarde en cours et originaux préservés", async function () {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "tplan-export-"));
  const dataFiles = { tasks: "tasks.json", notes: "notes.json", preferences: "preferences.json", app: "app-data.json" };
  const storage = createStorageService({
    modelDirectory: directory,
    dataFiles: dataFiles,
    normalizePreferences: function (value) { return value || {}; },
    BrowserWindow: { getAllWindows: function () { return []; } }
  });

  try {
    await storage.ensureDataFiles();
    await fs.writeFile(path.join(directory, "notes.json"), '\n[ { "titre": "École 😀" } ]\r\n');
    await fs.writeFile(path.join(directory, "secret.json"), '{"confidentiel":true}');
    const pendingWrite = storage.write("tasks", [{ title: "Dernière sauvegarde" }]);
    const files = await storage.readExportFiles();
    await pendingWrite;
    assert.deepEqual(files.map(function (file) { return file.name; }), Object.values(dataFiles));
    assert.equal(JSON.parse(files[0].content)[0].title, "Dernière sauvegarde");
    const beforeExport = [];

    for (const file of files) {
      const filePath = path.join(directory, file.name);
      beforeExport.push(await fs.stat(filePath));
      assert.deepEqual(file.content, await fs.readFile(filePath));
    }

    const archive = createZipArchive(files);
    assert.equal(archive.readUInt32LE(0), 0x04034b50);
    assert.equal(archive.readUInt16LE(archive.length - 12), 4);

    for (let fileIndex = 0; fileIndex < files.length; fileIndex++) {
      const file = files[fileIndex];
      assert.ok(archive.includes(file.content));
      const filePath = path.join(directory, file.name);
      assert.deepEqual(await fs.readFile(filePath), file.content);
      assert.equal((await fs.stat(filePath)).mtimeMs, beforeExport[fileIndex].mtimeMs);
    }

    assert.equal(archive.includes(Buffer.from("secret.json")), false);
    assert.equal(await saveZipArchive(directory, "export_2026-11-30.zip", archive), "export_2026-11-30.zip");
    assert.equal(await saveZipArchive(directory, "export_2026-11-30.zip", Buffer.from("second export")), "export_2026-11-30_2.zip");
    assert.deepEqual(await fs.readFile(path.join(directory, "export_2026-11-30.zip")), archive);
    await assert.rejects(saveZipArchive(path.join(directory, "absent"), "export.zip", archive), { code: "ENOENT" });
    await fs.unlink(path.join(directory, "notes.json"));
    await assert.rejects(storage.readExportFiles(), { code: "ENOENT" });
    await assert.rejects(fs.access(path.join(directory, "notes.json")), { code: "ENOENT" });
    await fs.symlink(path.join(directory, "secret.json"), path.join(directory, "notes.json"));
    await assert.rejects(storage.readExportFiles(), /absent ou inaccessible/);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});
