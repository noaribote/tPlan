// Le preload expose tplanData. Les pages passent par ce pont pour lire les fichiers.
/**
 * Demande au pont Electron de lire les données correspondant à une clé.
 * @param {string} dataKey - Clé des données à lire ou à enregistrer.
 * @returns {Promise<*>} Données renvoyées par le stockage.
 */
export function readData(dataKey) {
  return window.tplanData.read(dataKey);
}

/**
 * Demande au pont Electron d’enregistrer les données correspondant à une clé.
 * @param {string} dataKey - Clé des données à lire ou à enregistrer.
 * @param {*} dataValue - Données à transmettre au stockage.
 * @returns {Promise<boolean>} Confirmation reçue après la sauvegarde.
 */
export function writeData(dataKey, dataValue) {
  return window.tplanData.write(dataKey, dataValue);
}

/**
 * Demande le diagnostic des fichiers de données au processus principal.
 * @returns {Promise<Object>} Diagnostic des fichiers de données.
 */
export function diagnoseData() {
  return window.tplanData.diagnose();
}

/** Demande l’archive ZIP au processus principal. */
export function exportData() {
  return window.tplanData.exportData();
}

/**
 * Abonne une fonction aux notifications envoyées après une sauvegarde des tâches.
 * @param {Function} handleTasksChanged - Fonction appelée avec la liste des tâches sauvegardées.
 */
export function onTasksChanged(handleTasksChanged) {
  if (window.tplanData.onTasksChanged) {
    return window.tplanData.onTasksChanged(handleTasksChanged);
  }
}
