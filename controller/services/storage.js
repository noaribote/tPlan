const fs = require("fs/promises");
const path = require("path");

/**
 * Prépare les opérations de stockage et une file d’attente pour chaque fichier JSON.
 * @param {Object} options - Dossier de données, fichiers, fenêtres et normalisation des préférences.
 * @returns {Object} Opérations de création, lecture, diagnostic et écriture.
 */
function createStorageService(options) {
  const modelDirectory = options.modelDirectory;
  const BrowserWindow = options.BrowserWindow;
  const normalizePreferences = options.normalizePreferences;
  const dataFiles = options.dataFiles;
  const onSaved = options.onSaved;

  // Chaque fichier possède sa file d’attente pour éviter deux écritures simultanées.
  const pendingWrites = new Map();

  /**
   * Crée le dossier de données et initialise uniquement les fichiers absents.
   */
  async function ensureDataFiles() {
    await fs.mkdir(modelDirectory, { recursive: true });
    const dataKeys = Object.keys(dataFiles);

    for (let keyIndex = 0; keyIndex < dataKeys.length; keyIndex++) {
      const dataKey = dataKeys[keyIndex];
      const filePath = path.join(modelDirectory, dataFiles[dataKey]);

      try {
        await fs.access(filePath);
      } catch {
        let initialValue = [];

        if (dataKey === "preferences") {
          initialValue = normalizePreferences();
        } else if (dataKey === "app") {
          initialValue = {};
        }

        await fs.writeFile(filePath, JSON.stringify(initialValue, null, 2), "utf8");
      }
    }
  }

  /**
   * Lit le fichier associé à une clé et normalise les préférences si nécessaire.
   * @param {string} dataKey - Clé des données à lire ou à enregistrer.
   * @returns {Promise<*>} Valeur lue dans le fichier correspondant.
   */
  async function read(dataKey) {
    const fileName = dataFiles[dataKey];

    if (!fileName) {
      throw new Error("Type de données inconnu.");
    }

    await ensureDataFiles();
    const filePath = path.join(modelDirectory, fileName);
    const content = await fs.readFile(filePath, "utf8");
    const value = JSON.parse(content);

    if (dataKey === "preferences") {
      return normalizePreferences(value);
    }

    return value;
  }

  /**
   * Décrit le résultat de la lecture de chaque fichier pour aider à repérer une erreur.
   * @returns {Promise<Object>} Résultats de lecture des fichiers de données.
   */
  async function diagnose() {
    const fileDiagnostics = [];
    const dataKeys = Object.keys(dataFiles);

    for (let keyIndex = 0; keyIndex < dataKeys.length; keyIndex++) {
      const dataKey = dataKeys[keyIndex];
      const filePath = path.join(modelDirectory, dataFiles[dataKey]);

      try {
        const content = await fs.readFile(filePath, "utf8");
        const parsedContent = JSON.parse(content);
        const validJson = Boolean(parsedContent) || content.trim() === "[]" || content.trim() === "{}";

        // writable reste l’indicateur historique du diagnostic, sans essai d’écriture.
        fileDiagnostics.push({
          key: dataKey,
          file: filePath,
          exists: true,
          validJson: validJson,
          writable: true
        });
      } catch (error) {
        fileDiagnostics.push({
          key: dataKey,
          file: filePath,
          exists: error.code !== "ENOENT",
          writable: false,
          error: error.message
        });
      }
    }

    return { modelDirectory: modelDirectory, files: fileDiagnostics };
  }

  /**
   * Programme une sauvegarde après la précédente, remplace le fichier et notifie les panneaux.
   * @param {string} dataKey - Clé des données à lire ou à enregistrer.
   * @param {*} value - Données à enregistrer dans le fichier.
   * @returns {Promise<boolean>} Promesse de la sauvegarde placée dans la file.
   */
  function write(dataKey, value) {
    const fileName = dataFiles[dataKey];

    if (!fileName) {
      throw new Error("Type de données inconnu.");
    }

    let previousWrite = pendingWrites.get(dataKey);

    if (!previousWrite) {
      previousWrite = Promise.resolve();
    }

    // L’appelant reçoit toujours son erreur. La file peut ensuite accepter une nouvelle écriture.
    /** Permet à la file de continuer après l’échec de l’écriture précédente. */
    const readyToWrite = previousWrite.catch(function () {});
    /** Écrit les données dans un temporaire, remplace le JSON et diffuse les tâches sauvegardées. */
    const currentWrite = readyToWrite.then(async function () {
      await ensureDataFiles();
      const filePath = path.join(modelDirectory, fileName);
      const temporaryPath = filePath + ".tmp";
      let savedValue = value;

      if (dataKey === "preferences") {
        const content = await fs.readFile(filePath, "utf8");
        const currentPreferences = JSON.parse(content);
        let changedPositions;

        if (value !== null && value !== undefined) {
          changedPositions = value.positions;
        }

        savedValue = { ...currentPreferences, ...value };
        savedValue.positions = { ...currentPreferences.positions, ...changedPositions };
        savedValue = normalizePreferences(savedValue);
      }

      // Le remplacement du fichier n’a lieu qu’une fois le JSON temporaire entièrement écrit.
      await fs.writeFile(temporaryPath, JSON.stringify(savedValue, null, 2), "utf8");
      await fs.rename(temporaryPath, filePath);

      if (onSaved) {
        // La sauvegarde locale reste immédiate ; la synchronisation distante suit en arrière-plan.
        Promise.resolve().then(function () { return onSaved(dataKey, savedValue); }).catch(function () {});
      }

      if (dataKey === "tasks") {
        const windows = BrowserWindow.getAllWindows();

        for (let windowIndex = 0; windowIndex < windows.length; windowIndex++) {
          const frames = windows[windowIndex].webContents.mainFrame.framesInSubtree;

          for (let frameIndex = 0; frameIndex < frames.length; frameIndex++) {
            frames[frameIndex].send("data:tasks-changed", savedValue);
          }
        }
      }

      return true;
    });

    pendingWrites.set(dataKey, currentWrite);
    return currentWrite;
  }

  /** Lit uniquement les fichiers prévus, sans les recréer ni transformer leur contenu. */
  async function readExportFiles() {
    await Promise.all(pendingWrites.values());
    const files = [];
    const dataKeys = Object.keys(dataFiles);

    for (let keyIndex = 0; keyIndex < dataKeys.length; keyIndex++) {
      const fileName = dataFiles[dataKeys[keyIndex]];
      const filePath = path.join(modelDirectory, fileName);
      const fileDetails = await fs.lstat(filePath);

      // Un lien pourrait désigner un fichier sensible situé hors du dossier de données.
      if (!fileDetails.isFile()) {
        throw new Error("Un fichier de données est absent ou inaccessible.");
      }

      files.push({ name: fileName, content: await fs.readFile(filePath) });
    }

    return files;
  }

  return {
    readExportFiles: readExportFiles,
    ensureDataFiles: ensureDataFiles,
    read: read,
    diagnose: diagnose,
    write: write
  };
}

module.exports = { createStorageService };
