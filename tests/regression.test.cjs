// Tests locaux : aucune donnée du dossier model/ n'est modifiée.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const vm = require("node:vm");
const { test } = require("node:test");

const projectDirectory = process.env.TPLAN_TEST_SOURCE || path.join(__dirname, "..");

// Node lit ces fichiers comme du CommonJS, tandis qu'Electron les charge en modules ES.
// Une URL de données permet de tester les services ES sans changer le type du projet.
/**
 * Charge un service en module ES pour le tester avec Node sans modifier le type du projet.
 * @param {string} fileName - Nom du fichier du service à charger.
 * @returns {Promise<Object>} Module contenant les fonctions du service.
 */
async function loadService(fileName) {
  const source = await fs.readFile(path.join(projectDirectory, "controller/services", fileName), "utf8");
  return import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));
}

/**
 * Prépare une tâche fictive dont certains champs peuvent être remplacés pour le test.
 * @param {string} taskId - Identifiant de la tâche concernée.
 * @param {Object} [changes] - Champs à modifier sans remplacer les autres valeurs.
 * @returns {Object} Tâche fictive destinée aux vérifications.
 */
function createTask(taskId, changes = {}) {
  return Object.assign({
    id: taskId,
    name: "Réviser",
    description: "Préparer l’oral",
    priority: "standard",
    category: "personnel",
    status: "todo",
    start: "",
    end: "",
    deadline: "",
    comments: []
  }, changes);
}

/** Vérifie le scénario « tâches : création, remplacement, suppression et absence de mutation ». */
test("tâches : création, remplacement, suppression et absence de mutation", async function () {
  const service = await loadService("tache.js");
  const task = service.createTaskRecord({
    name: "  Oral  ", description: "  Réviser  ", priority: "urgent",
    category: "professionnel", comments: []
  }, "oral");
  assert.equal(task.name, "Oral");
  assert.equal(task.description, "Réviser");
  assert.equal(task.status, "todo");
  assert.equal(task.start, "");

  const tasks = [createTask("première"), createTask("deuxième")];
  const previousTasks = structuredClone(tasks);
  const replacement = createTask("première", { name: "Modifiée" });
  assert.deepEqual(service.upsertTask(tasks, replacement), [replacement, tasks[1]]);
  assert.equal(service.upsertTask(tasks, task).length, 3);
  assert.deepEqual(service.removeTask(tasks, "première"), [tasks[1]]);
  assert.deepEqual(service.removeTask(tasks, "absente"), tasks);
  assert.deepEqual(tasks, previousTasks);
});

/** Vérifie le scénario « tâches : statuts, checklist et deux formes d’archivage ». */
test("tâches : statuts, checklist et deux formes d’archivage", async function () {
  const service = await loadService("tache.js");
  const task = createTask("test", {
    comments: [{ text: "Lire", done: true }, { text: "Expliquer", done: false }]
  });
  assert.equal(service.getProgress(task), 50);
  assert.equal(service.getProgress(createTask("vide")), null);
  assert.equal(service.getProgress({}), null);
  assert.equal(service.getStatus({ status: "inconnu" }), "todo");
  assert.equal(service.updateTaskStatus(task, "in-progress").status, "in-progress");
  assert.equal(service.getProgress(service.updateTaskComment(task, 1, true)), 100);
  assert.equal(task.comments[1].done, false);
  assert.equal(service.updateTaskArchive(task, true).status, "todo");
  assert.equal(service.archiveTask([task], "test")[0].status, "done");
  assert.equal(service.archiveTask([task], "test")[0].archive, true);
  assert.equal(task.archive, undefined);
});

/** Vérifie le scénario « tri : échéance prioritaire, priorité secondaire et égalités stables ». */
test("tri : échéance prioritaire, priorité secondaire et égalités stables", async function () {
  const service = await loadService("tache.js");
  const tasks = [
    createTask("sans-date", { priority: "urgent" }),
    createTask("tard", { deadline: "2026-12-20" }),
    createTask("standard", { deadline: "2026-12-01" }),
    createTask("urgent", { deadline: "2026-12-01", priority: "urgent" }),
    createTask("égalité", { deadline: "2026-12-01", priority: "urgent" })
  ];
  const originalOrder = tasks.slice();
  const sortedTasks = service.sortTasks(tasks);
  const sortedIdentifiers = [];
  for (let taskIndex = 0; taskIndex < sortedTasks.length; taskIndex++) {
    sortedIdentifiers.push(sortedTasks[taskIndex].id);
  }
  assert.deepEqual(sortedIdentifiers, ["urgent", "égalité", "standard", "tard", "sans-date"]);
  assert.deepEqual(tasks, originalOrder);
});

/** Vérifie le scénario « dates : début et fin associés, ordre et échéance ». */
test("dates : début et fin associés, ordre et échéance", async function () {
  const service = await loadService("tache.js");
  assert.deepEqual(service.validateTaskDates({}), { startMessage: "", endMessage: "" });
  assert.notEqual(service.validateTaskDates({ start: "2026-12-01" }).endMessage, "");
  assert.notEqual(service.validateTaskDates({ end: "2026-12-01" }).startMessage, "");
  assert.notEqual(service.validateTaskDates({ start: "2026-12-02", end: "2026-12-01" }).endMessage, "");
  assert.notEqual(service.validateTaskDates({ end: "2026-12-02", deadline: "2026-12-01" }).endMessage, "");
  assert.deepEqual(service.validateTaskDates({
    start: "2026-12-01", end: "2026-12-01", deadline: "2026-12-01"
  }), { startMessage: "", endMessage: "" });
});

/** Vérifie le scénario « agenda : plage inclusive, échéance unique, archives et catégories ». */
test("agenda : plage inclusive, échéance unique, archives et catégories", async function () {
  const service = await loadService("tache.js");
  const tasks = [
    createTask("plage", { start: "2026-12-30", end: "2027-01-01", deadline: "2027-01-01" }),
    createTask("archivée", { deadline: "2026-12-30", archive: true }),
    createTask("pro", { deadline: "2027-01-02", category: "professionnel", priority: "urgent" }),
    createTask("sans-date"),
    createTask("date-invalide", { start: "invalide" })
  ];
  const agenda = service.getAgendaIndex(tasks);
  assert.deepEqual(Object.keys(agenda), ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  assert.equal(agenda["2027-01-01"].length, 1);
  assert.equal(agenda["2027-01-01"][0].isDeadline, true);
  assert.equal(agenda["2026-12-31"][0].isDeadline, false);
  assert.equal(agenda["2027-01-02"][0].cat, "pro");
  assert.equal(agenda["2027-01-02"][0].priority, "urgent");
  const leapYear = service.getAgendaIndex([createTask("bissextile", {
    start: "2028-02-28", end: "2028-03-01"
  })]);
  assert.equal(Object.keys(leapYear).length, 3);
  const reversed = service.getAgendaIndex([createTask("inversée", {
    start: "2026-12-02", end: "2026-12-01"
  })]);
  assert.equal(Object.keys(reversed).length, 2);
});

/** Vérifie le scénario « notes : espaces retirés, horodatage, tri et copie ». */
test("notes : espaces retirés, horodatage, tri et copie", async function () {
  const service = await loadService("notes.js");
  const note = service.createNote({ title: "  Oral ", content: " Réviser " }, "note", "2026-12-01T10:00:00.000Z");
  assert.equal(note.title, "Oral");
  assert.equal(note.content, "Réviser");
  const updated = service.updateNote(note, { title: " Nouveau ", content: " Contenu " }, "2026-12-02T10:00:00.000Z");
  assert.equal(updated.id, note.id);
  assert.equal(note.title, "Oral");
  const notes = [note, updated];
  assert.deepEqual(service.sortNotes(notes), [updated, note]);
  assert.deepEqual(notes, [note, updated]);
});

/** Vérifie le scénario « préférences : valeurs autorisées, positions uniques et défauts indépendants ». */
test("préférences : valeurs autorisées, positions uniques et défauts indépendants", function () {
  const service = require(path.join(projectDirectory, "controller/services/preferences.js"));
  for (const invalidValue of [null, false, [], "texte", 0]) {
    assert.deepEqual(service.normalizePreferences(invalidValue), service.defaultPreferences);
  }
  assert.deepEqual(service.normalizePreferences({ theme: "inconnu", color: "inconnue", grid: "inconnue" }), service.defaultPreferences);
  const preferences = service.normalizePreferences({
    theme: "sombre", color: "cyan", grid: "colonnes",
    positions: { agenda: "top-right", taches: "left", "bloc-note": "bottom-right" }
  });
  assert.equal(preferences.theme, "sombre");
  assert.equal(preferences.positions.agenda, "top-right");
  assert.deepEqual(service.normalizePreferences({ positions: { agenda: "top-right" } }).positions, service.defaultPreferences.positions);
  const defaults = service.normalizePreferences();
  defaults.positions.agenda = "modifiée";
  assert.equal(service.defaultPreferences.positions.agenda, "left");
});

/** Vérifie le scénario « Spotify : conversion des liens et refus d’un autre domaine ». */
test("Spotify : conversion des liens et refus d’un autre domaine", async function () {
  const service = await loadService("spotify.js");
  assert.equal(service.toSpotifyEmbedUrl(" https://open.spotify.com/playlist/test?si=exemple "),
    "https://open.spotify.com/embed/playlist/test");
  assert.equal(service.toSpotifyEmbedUrl("https://open.spotify.com/embed/track/test"),
    "https://open.spotify.com/embed/track/test");
  for (const invalidUrl of ["", "texte", "https://example.com/playlist/test", "https://open.spotify.com.example.com/test", "https://open.spotify.com/"]) {
    assert.equal(service.toSpotifyEmbedUrl(invalidUrl), null);
  }
});

/** Vérifie le scénario « stockage : initialisation, écritures successives, fusion, diagnostic et erreurs ». */
test("stockage : initialisation, écritures successives, fusion, diagnostic et erreurs", async function () {
  const { createStorageService } = require(path.join(projectDirectory, "controller/services/storage.js"));
  const { normalizePreferences } = require(path.join(projectDirectory, "controller/services/preferences.js"));
  const temporaryDirectory = await fs.mkdtemp(path.join(os.tmpdir(), "tplan-storage-test-"));
  const notifications = [];
  const storage = createStorageService({
    modelDirectory: temporaryDirectory,
    /** Simule une fenêtre contenant un panneau pour vérifier les notifications de sauvegarde. */
    BrowserWindow: { getAllWindows: function () {
      return [{ webContents: { mainFrame: { framesInSubtree: [{
        /** Mémorise les notifications envoyées au panneau fictif. */
        send: function (channel, value) { notifications.push({ channel, value }); }
      }] } } }];
    } },
    normalizePreferences,
    dataFiles: { notes: "notes.json", tasks: "tasks.json", preferences: "preferences.json", app: "app-data.json" }
  });
  try {
    await storage.ensureDataFiles();
    assert.deepEqual(await storage.read("tasks"), []);
    assert.deepEqual(await storage.read("app"), {});
    const firstWrite = storage.write("preferences", { theme: "sombre" });
    const secondWrite = storage.write("preferences", { color: "bleu" });
    await Promise.all([firstWrite, secondWrite]);
    const preferences = await storage.read("preferences");
    assert.equal(preferences.theme, "sombre");
    assert.equal(preferences.color, "bleu");
    await storage.write("tasks", [createTask("test")]);
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0].channel, "data:tasks-changed");
    assert.equal(notifications[0].value[0].id, "test");
    await assert.rejects(storage.read("../ailleurs"), /inconnu/);
    /** Déclenche une sauvegarde avec une clé inconnue pour vérifier son refus. */
    assert.throws(function () { storage.write("inconnue", []); }, /inconnu/);
    assert.equal((await storage.diagnose()).files.length, 4);
    await fs.writeFile(path.join(temporaryDirectory, "notes.json"), "JSON invalide");
    await assert.rejects(storage.read("notes"), SyntaxError);
    const diagnostic = await storage.diagnose();
    for (let fileIndex = 0; fileIndex < diagnostic.files.length; fileIndex++) {
      if (diagnostic.files[fileIndex].key === "notes") {
        assert.equal(diagnostic.files[fileIndex].writable, false);
      }
    }
    // Une écriture échouée ne doit pas bloquer les suivantes dans la même file.
    const circularValue = {};
    circularValue.self = circularValue;
    await assert.rejects(storage.write("app", circularValue), TypeError);
    await storage.write("app", { spotify: "test" });
    assert.deepEqual(await storage.read("app"), { spotify: "test" });
    assert.equal((await fs.readdir(temporaryDirectory)).includes("app-data.json.tmp"), false);
  } finally {
    await fs.rm(temporaryDirectory, { recursive: true, force: true });
  }
});

/** Vérifie le scénario « preload : expose uniquement le pont attendu et ne transmet pas l’événement IPC ». */
test("preload : expose uniquement le pont attendu et ne transmet pas l’événement IPC", async function () {
  const calls = [];
  let bridge;
  let taskListener;
  const electron = {
    /** Vérifie le nom du pont exposé et conserve ses opérations pour le test. */
    contextBridge: { exposeInMainWorld: function (name, api) {
      assert.equal(name, "tplanData");
      bridge = api;
    } },
    ipcRenderer: {
      /** Mémorise les demandes IPC sans contacter un processus Electron réel. */
      invoke: function (channel, dataKey, value) {
        if (channel === "data:read") {
          calls.push([channel, dataKey]);
        } else if (channel === "data:write") {
          calls.push([channel, dataKey, value]);
        } else {
          calls.push([channel]);
        }
      },
      /** Conserve le gestionnaire des tâches pour simuler la réception d’une notification. */
      on: function (channel, callback) {
        assert.equal(channel, "data:tasks-changed");
        taskListener = callback;
      }
    }
  };
  const source = await fs.readFile(path.join(projectDirectory, "controller/services/preload.js"), "utf8");
  /** Fournit le faux module Electron au preload exécuté dans le test. */
  vm.runInNewContext(source, { require: function () { return electron; } });
  assert.deepEqual(Object.keys(bridge), ["exportData", "read", "write", "diagnose", "onTasksChanged"]);
  bridge.read("tasks");
  bridge.write("notes", []);
  bridge.diagnose();
  bridge.exportData();
  assert.deepEqual(calls, [["data:read", "tasks"], ["data:write", "notes", []], ["data:diagnose"], ["data:export"]]);
  const tasks = [createTask("notifiée")];
  /** Vérifie que le gestionnaire reçoit les tâches sans l’événement IPC. */
  bridge.onTasksChanged(function (receivedTasks) { assert.equal(receivedTasks, tasks); });
  taskListener({ sender: "ne doit pas être transmis" }, tasks);
});

/** Vérifie le scénario « migration : reprise locale sans écraser les données existantes ». */
test("migration : reprise locale sans écraser les données existantes", async function () {
  const source = await fs.readFile(path.join(projectDirectory, "controller/services/migrate-storage.js"), "utf8");
  const stored = { notes: [], tasks: [createTask("existante")], preferences: { theme: "clair", grid: "actuel", positions: {} }, app: { autre: true } };
  const legacy = {
    notes: JSON.stringify([{ id: "ancienne-note", title: "Note", content: "Texte" }]),
    tasks: JSON.stringify([createTask("ancienne-tâche")]),
    "tplan-theme": "sombre",
    "tplan-grid": "colonnes",
    positionsIframes: JSON.stringify({ agenda: "left" }),
    spotify: "https://open.spotify.com/playlist/test"
  };
  await vm.runInNewContext(source, {
    window: { tplanData: {
      /** Simule une lecture en renvoyant une copie des données de test. */
      read: async function (key) { return structuredClone(stored[key]); },
      /** Simule une sauvegarde en mémorisant une copie des données reçues. */
      write: async function (key, value) { stored[key] = structuredClone(value); }
    } },
    localStorage: {
      /** Simule la lecture d’une ancienne valeur locale, ou son absence. */
      getItem: function (key) {
        if (legacy[key] === undefined) {
          return null;
        }
        return legacy[key];
      },
      /** Simule la suppression d’une ancienne clé locale après sa migration. */
      removeItem: function (key) { delete legacy[key]; }
    },
    console
  });
  assert.equal(stored.notes[0].id, "ancienne-note");
  assert.equal(stored.tasks[0].id, "existante");
  assert.equal(stored.preferences.theme, "sombre");
  assert.equal(stored.preferences.grid, "colonnes");
  assert.equal(stored.app.autre, true);
  assert.equal(stored.app.spotify, "https://open.spotify.com/playlist/test");
  assert.deepEqual(legacy, {});
});

/** Vérifie le scénario « copies : préserver les propriétés JSON sans modifier le prototype ». */
test("copies : préserver les propriétés JSON sans modifier le prototype", async function () {
  const taskService = await loadService("tache.js");
  const noteService = await loadService("notes.js");
  const task = JSON.parse('{"id":"test","__proto__":{"unexpected":true},"comments":[]}');
  const updatedTask = taskService.updateTaskStatus(task, "done");
  assert.equal(Object.getPrototypeOf(updatedTask), Object.prototype);
  assert.equal(updatedTask.unexpected, undefined);
  assert.equal(Object.hasOwn(updatedTask, "__proto__"), true);
  const note = JSON.parse('{"id":"test","__proto__":{"unexpected":true}}');
  const updatedNote = noteService.updateNote(note, { title: "Titre", content: "Texte" });
  assert.equal(Object.getPrototypeOf(updatedNote), Object.prototype);
  assert.equal(updatedNote.unexpected, undefined);
});

/** Vérifie le scénario « migration : conserver les anciennes données quand une sauvegarde échoue ». */
test("migration : conserver les anciennes données quand une sauvegarde échoue", async function () {
  const source = await fs.readFile(path.join(projectDirectory, "controller/services/migrate-storage.js"), "utf8");
  let removedKeys = 0;
  let reportedErrors = 0;
  await vm.runInNewContext(source, {
    window: { tplanData: {
      /** Simule un fichier de données vide avant la migration. */
      read: async function () { return []; },
      /** Simule un refus d’écriture pour vérifier la conservation des anciennes données. */
      write: async function () { throw new Error("Écriture refusée"); }
    } },
    localStorage: {
      /** Fournit uniquement l’ancienne liste de notes nécessaire au scénario d’échec. */
      getItem: function (dataKey) {
        if (dataKey === "notes") {
          return '[{"id":"ancienne"}]';
        }
        return null;
      },
      /** Compte les suppressions de clés pour vérifier qu’aucune n’a lieu après l’échec. */
      removeItem: function () { removedKeys++; }
    },
    /** Compte les erreurs signalées pendant la migration simulée. */
    console: { error: function () { reportedErrors++; } }
  });
  assert.equal(removedKeys, 0);
  assert.equal(reportedErrors, 1);
});
