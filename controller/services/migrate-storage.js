// Une ancienne version enregistrait les données dans localStorage.
// On les récupère avant de démarrer le tableau de bord.
/**
 * Récupère les anciennes données locales et retire leurs clés après une sauvegarde réussie.
 */
async function migrateStorage() {
  if (!window.tplanData) {
    return;
  }

  const oldKeys = ["notes", "tasks", "tplan-theme", "tplan-grid", "positionsIframes", "spotify"];
  const oldData = {};

  for (let keyIndex = 0; keyIndex < oldKeys.length; keyIndex++) {
    const dataKey = oldKeys[keyIndex];
    const storedValue = localStorage.getItem(dataKey);

    if (storedValue === null) {
      continue;
    }

    try {
      oldData[dataKey] = JSON.parse(storedValue);
    } catch {
      oldData[dataKey] = storedValue;
    }
  }

  const keysToMigrate = Object.keys(oldData);

  if (keysToMigrate.length === 0) {
    return;
  }

  const notes = await window.tplanData.read("notes");
  const tasks = await window.tplanData.read("tasks");
  const hasNotes = Array.isArray(notes) && notes.length > 0;
  const hasTasks = Array.isArray(tasks) && tasks.length > 0;

  // Les données déjà présentes dans les fichiers JSON ont priorité.
  if (Array.isArray(oldData.notes) && !hasNotes) {
    await window.tplanData.write("notes", oldData.notes);
  }

  if (Array.isArray(oldData.tasks) && !hasTasks) {
    await window.tplanData.write("tasks", oldData.tasks);
  }

  const preferences = await window.tplanData.read("preferences");

  if (oldData["tplan-theme"] && preferences.theme === "clair") {
    preferences.theme = oldData["tplan-theme"];
  }

  if (oldData["tplan-grid"] && preferences.grid === "actuel") {
    preferences.grid = oldData["tplan-grid"];
  }

  const currentPositions = preferences.positions || {};

  if (oldData.positionsIframes && Object.keys(currentPositions).length === 0) {
    preferences.positions = oldData.positionsIframes;
  }

  await window.tplanData.write("preferences", preferences);

  if (oldData.spotify) {
    const appData = await window.tplanData.read("app");
    const updatedAppData = { ...appData };
    updatedAppData.spotify = oldData.spotify;
    await window.tplanData.write("app", updatedAppData);
  }

  // On retire les anciennes valeurs seulement lorsque les sauvegardes ont réussi.
  for (let keyIndex = 0; keyIndex < keysToMigrate.length; keyIndex++) {
    localStorage.removeItem(keysToMigrate[keyIndex]);
  }
}

/** Signale une erreur survenue pendant la migration des anciennes données. */
migrateStorage().catch(function (error) {
  console.error("Migration des anciennes données impossible :", error);
});
