const fs = require("fs/promises");
const path = require("path");

function createStorageService({ modelDirectory, BrowserWindow, normalizePreferences, dataFiles }) {
  const pendingWrites = new Map();

  async function ensureDataFiles() {
    await fs.mkdir(modelDirectory, { recursive: true });
    for (const [key, file] of Object.entries(dataFiles)) {
      const filePath = path.join(modelDirectory, file);
      try {
        await fs.access(filePath);
      } catch {
        const initial = key === "preferences"
          ? normalizePreferences()
          : key === "app"
            ? {}
            : [];
        await fs.writeFile(filePath, JSON.stringify(initial, null, 2), "utf8");
      }
    }
  }

  async function read(key) {
    const file = dataFiles[key];
    if (!file) throw new Error("Type de données inconnu.");
    await ensureDataFiles();
    const value = JSON.parse(await fs.readFile(path.join(modelDirectory, file), "utf8"));
    return key === "preferences" ? normalizePreferences(value) : value;
  }

  async function diagnose() {
    return {
      modelDirectory,
      files: await Promise.all(Object.entries(dataFiles).map(async ([key, name]) => {
        const file = path.join(modelDirectory, name);
        try {
          const content = await fs.readFile(file, "utf8");
          return {
            key,
            file,
            exists: true,
            validJson: !!JSON.parse(content) || content.trim() === "[]" || content.trim() === "{}",
            writable: true
          };
        } catch (error) {
          return {
            key,
            file,
            exists: error.code !== "ENOENT",
            writable: false,
            error: error.message
          };
        }
      }))
    };
  }

  function write(key, value) {
    const file = dataFiles[key];
    if (!file) throw new Error("Type de données inconnu.");
    const operation = (pendingWrites.get(key) || Promise.resolve())
      .catch(() => {})
      .then(async () => {
        await ensureDataFiles();
        const filePath = path.join(modelDirectory, file);
        const temporaryPath = `${filePath}.tmp`;
        let saved = value;
        if (key === "preferences") {
          const current = JSON.parse(await fs.readFile(filePath, "utf8"));
          saved = normalizePreferences({
            ...current,
            ...value,
            positions: { ...current.positions, ...value?.positions }
          });
        }
        await fs.writeFile(temporaryPath, JSON.stringify(saved, null, 2), "utf8");
        await fs.rename(temporaryPath, filePath);
        if (key === "tasks") {
          for (const window of BrowserWindow.getAllWindows()) {
            for (const frame of window.webContents.mainFrame.framesInSubtree) {
              frame.send("data:tasks-changed", saved);
            }
          }
        }
        return true;
      });
    pendingWrites.set(key, operation);
    return operation;
  }

  return { ensureDataFiles, read, diagnose, write };
}

module.exports = { createStorageService };
