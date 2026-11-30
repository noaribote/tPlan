/**
 * Types métier partagés pour la documentation ; aucune importation à l’exécution.
 * @typedef {import('./controller/types').Task} Task
 * @typedef {import('./controller/types').Preferences} Preferences
 * @typedef {import('./controller/types').DataKey} DataKey
 * @typedef {import('./controller/types').JsonValue} JsonValue
 * @typedef {import('./controller/types').StorageDiagnostic} StorageDiagnostic
 * @typedef {import('./controller/types').StorageFileDiagnostic} StorageFileDiagnostic
 */
const { app, BrowserWindow, Menu, globalShortcut, ipcMain, shell, nativeTheme } = require('electron');
const path = require('path');
let mainWindow;
// L'archive app.asar est en lecture seule : stocker les données installées
// dans le dossier utilisateur propre à l'application.
const modelDirectory = app.isPackaged
  ? path.join(app.getPath('userData'), 'model')
  : path.join(__dirname, 'model');
const dataFiles = { notes: 'notes.json', tasks: 'tasks.json', preferences: 'preferences.json', app: 'app-data.json' };
const { normalizePreferences } = require('./controller/services/preferences');
const { createStorageService } = require('./controller/services/storage');
const storage = createStorageService({ modelDirectory, BrowserWindow, normalizePreferences, dataFiles });
/**
 * Crée la fenêtre Electron, charge la page d’accueil et ouvre les outils de développement ; met à jour mainWindow.
 * @description Entrées : aucun paramètre. Les données de contexte sont capturées dans la portée englobante.
 * @returns {void} Aucune valeur de retour.
 * @description Types utilisés : void, boolean, string, number.
 */
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1420,
    height: 880,
    minWidth: 450,
    minHeight: 880,
    fullscreen: false,
    resizable: true,
    webPreferences: {
      devTools: false,
      preload: path.join(__dirname, 'controller/services/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInSubFrames: true
    },
  });
  Menu.setApplicationMenu(null);
  mainWindow.setIcon(path.join(__dirname, 'assets/image/logo_sans_background-bordure-bold.png'));
  mainWindow.loadFile('views/home.html');
  // mainWindow.webContents.openDevTools();
}
ipcMain.on('open-external-link',
  /**
   * Traite l’événement « open-external-link ».
   * @param {import("electron").IpcMainEvent} event - Événement déclenchant le traitement.
   * @param {string} url - URL à ouvrir dans le navigateur externe.
   * @returns {void} Aucune valeur de retour ; les effets éventuels portent sur l’état ou le DOM.
   * @description Types utilisés : import("electron").IpcMainEvent, string, void.
   */
  (event, url) => {
  shell.openExternal(url);
});
ipcMain.handle('data:read', (_event, key) => storage.read(key));
ipcMain.handle('data:diagnose', () => storage.diagnose());
ipcMain.handle('data:write', (_event, key, value) => storage.write(key, value));

app.whenReady().then(
  /**
   * Poursuit le traitement après résolution de l’opération précédente.
   * @description Entrées : aucun paramètre. Les données de contexte sont capturées dans la portée englobante.
   * @returns {void} Aucune valeur de retour ; les effets éventuels portent sur l’état ou le DOM.
   * @description Types utilisés : void, JsonValue, string, number, Preferences.
   */
  () => {
  storage.ensureDataFiles()
    .then(
      /**
       * Poursuit le traitement après résolution de l’opération précédente.
       * @description Entrées : aucun paramètre. Les données de contexte sont capturées dans la portée englobante.
       * @returns {Promise<void>} Résultat asynchrone ; une erreur non interceptée rejette la promesse.
       * @description Types utilisés : Promise<void>, JsonValue, string, number, Preferences.
       */
      async () => {
      const value = await storage.read('preferences');
      await storage.write('preferences', value);
      createWindow();
    })
    .catch(
      /**
       * Traite l’erreur de l’opération précédente.
       * @param {Error} error - Erreur transmise par la promesse rejetée.
       * @returns {void} Aucune valeur de retour ; les effets éventuels portent sur l’état ou le DOM.
       * @description Types utilisés : Error, void.
       */
      error => {
      console.error(error);
      app.quit();
    });
  nativeTheme.themeSource = 'light';
  app.on('activate',
    /**
     * Traite l’événement « activate ».
     * @description Entrées : aucun paramètre. Les données de contexte sont capturées dans la portée englobante.
     * @returns {void} Aucune valeur de retour ; les effets éventuels portent sur l’état ou le DOM.
     * @description Types utilisés : void, number.
     */
    () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});
app.on('window-all-closed',
  /**
   * Traite l’événement « window-all-closed ».
   * @description Entrées : aucun paramètre. Les données de contexte sont capturées dans la portée englobante.
   * @returns {void} Aucune valeur de retour ; les effets éventuels portent sur l’état ou le DOM.
   * @description Types utilisés : void, string.
   */
  () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
