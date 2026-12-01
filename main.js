const {
  app,
  BrowserWindow,
  Menu,
  ipcMain,
  shell,
  nativeTheme,
  safeStorage
} = require("electron");
const path = require("path");
const { realpathSync } = require("node:fs");
const { fileURLToPath } = require("node:url");
const { createZipArchive, saveZipArchive } = require("./controller/services/export-zip");
const { normalizePreferences } = require("./controller/services/preferences");
const { createStorageService } = require("./controller/services/storage");
const { createGoogleSheetsService } = require("./controller/services/google-sheets");

let mainWindow;
let modelDirectory;

// L’application installée est en lecture seule ; ses données vont dans le dossier utilisateur.
if (app.isPackaged) {
  modelDirectory = path.join(app.getPath("userData"), "model");
} else {
  modelDirectory = path.join(__dirname, "model");
}

const dataFiles = {
  notes: "notes.json",
  tasks: "tasks.json",
  preferences: "preferences.json",
  app: "app-data.json"
};

const googleSheets = createGoogleSheetsService({
  clientId: process.env.TPLAN_GOOGLE_CLIENT_ID || "",
  clientSecret: process.env.TPLAN_GOOGLE_CLIENT_SECRET || "",
  tokenPath: path.join(app.getPath("userData"), "google-sheets-token.bin"),
  safeStorage: safeStorage,
  openExternal: function (url) { return shell.openExternal(url); },
  onStatus: function (status) {
    const windows = BrowserWindow.getAllWindows();
    for (let index = 0; index < windows.length; index++) {
      windows[index].webContents.send("google-sheets:sync-status", status);
    }
  }
});

const storage = createStorageService({
  modelDirectory: modelDirectory,
  BrowserWindow: BrowserWindow,
  normalizePreferences: normalizePreferences,
  dataFiles: dataFiles,
  onSaved: googleSheets.sync
});

/**
 * Crée la fenêtre Electron, configure son isolation et charge la page d’accueil.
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
      preload: path.join(__dirname, "controller/services/preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInSubFrames: true
    }
  });

  Menu.setApplicationMenu(null);
  mainWindow.setIcon(path.join(__dirname, "assets/image/logo_sans_background-bordure-bold.png"));
  mainWindow.loadFile("views/home.html");
}

// Le processus principal est le seul à lire et écrire les fichiers de l’application.
/** Ouvre le lien reçu dans le navigateur externe. */
ipcMain.on("open-external-link", function (event, url) {
  shell.openExternal(url);
});

/** Transmet la demande de lecture au service de stockage. */
ipcMain.handle("data:read", function (event, dataKey) {
  return storage.read(dataKey);
});

/** Transmet la demande de diagnostic au service de stockage. */
ipcMain.handle("data:diagnose", function () {
  return storage.diagnose();
});

/** Transmet la demande de sauvegarde au service de stockage. */
ipcMain.handle("data:write", function (event, dataKey, value) {
  return storage.write(dataKey, value);
});

/** Lance le flux OAuth Google à la demande de l’utilisateur. */
ipcMain.handle("google-sheets:connect", async function () {
  await googleSheets.connect();
  const dataKeys = Object.keys(dataFiles);
  for (let index = 0; index < dataKeys.length; index++) {
    const dataKey = dataKeys[index];
    await googleSheets.sync(dataKey, await storage.read(dataKey));
  }
  return { connected: true };
});

/** Renvoie l’état de configuration de la synchronisation Google. */
ipcMain.handle("google-sheets:status", function () {
  return googleSheets.status();
});

/** Prépare l’archive pour la page principale, sans exposer les chemins des fichiers. */
ipcMain.handle("data:export", async function (event) {
  if (!mainWindow || event.senderFrame !== mainWindow.webContents.mainFrame) {
    return { success: false };
  }

  try {
    // Comparer les chemins réels tient compte des alias de dossiers de macOS.
    const pagePath = realpathSync(fileURLToPath(event.senderFrame.url));
    const homePath = realpathSync(path.join(__dirname, "views/home.html"));

    if (pagePath !== homePath) {
      return { success: false };
    }

    const exportDate = new Date();
    const year = exportDate.getFullYear();
    const month = String(exportDate.getMonth() + 1).padStart(2, "0");
    const day = String(exportDate.getDate()).padStart(2, "0");
    const files = await storage.readExportFiles();
    const fileName = "export_" + year + "-" + month + "-" + day + ".zip";
    const savedFileName = await saveZipArchive(app.getPath("downloads"), fileName, createZipArchive(files));

    return {
      success: true,
      fileName: savedFileName
    };
  } catch {
    return { success: false };
  }
});

/**
 * Prépare les fichiers et les préférences avant d’ouvrir la fenêtre de l’application.
 */
async function initializeApplication() {
  try {
    await storage.ensureDataFiles();
    const preferences = await storage.read("preferences");
    await storage.write("preferences", preferences);
    createWindow();
  } catch (error) {
    console.error(error);
    app.quit();
  }
}

/** Démarre l’application et prépare la réouverture de sa fenêtre sur macOS. */
app.whenReady().then(function () {
  initializeApplication();
  nativeTheme.themeSource = "light";

  /** Rouvre une fenêtre lorsque l’application est activée sans fenêtre ouverte. */
  app.on("activate", function () {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

/** Quitte l’application après la fermeture des fenêtres, sauf sur macOS. */
app.on("window-all-closed", function () {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
