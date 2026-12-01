const { contextBridge, ipcRenderer } = require("electron");

// L’interface dispose d’opérations limitées, sans accès direct à Node ou aux fichiers.
contextBridge.exposeInMainWorld("tplanData", {
  /** Demande une archive des seuls fichiers de données autorisés. */
  exportData: function () {
    return ipcRenderer.invoke("data:export");
  },

  /** Demande au processus principal de lire les données associées à la clé. */
  read: function (dataKey) {
    return ipcRenderer.invoke("data:read", dataKey);
  },

  /** Demande au processus principal de sauvegarder les données reçues. */
  write: function (dataKey, value) {
    return ipcRenderer.invoke("data:write", dataKey, value);
  },

  /** Connecte le compte Google choisi par l’utilisateur. */
  connectGoogleSheets: function () {
    return ipcRenderer.invoke("google-sheets:connect");
  },

  /** Lit l’état de la connexion Google Sheets. */
  googleSheetsStatus: function () {
    return ipcRenderer.invoke("google-sheets:status");
  },

  /** Reçoit l’état des synchronisations déclenchées après sauvegarde. */
  onGoogleSheetsSyncStatus: function (handleStatus) {
    return ipcRenderer.on("google-sheets:sync-status", function (event, status) {
      handleStatus(status);
    });
  },

  /** Demande au processus principal le diagnostic des fichiers de données. */
  diagnose: function () {
    return ipcRenderer.invoke("data:diagnose");
  },

  /** Enregistre la fonction à prévenir lorsque les tâches sont sauvegardées. */
  onTasksChanged: function (handleTasksChanged) {
    /** Transmet uniquement les tâches au gestionnaire, sans lui exposer l’événement Electron. */
    return ipcRenderer.on("data:tasks-changed", function (event, tasks) {
      // L’événement Electron reste dans le preload : seules les tâches sont transmises.
      handleTasksChanged(tasks);
    });
  }
});
