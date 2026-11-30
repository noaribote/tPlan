// Ce fichier se lance avec Node, puis ouvre Electron sur une copie temporaire du projet.
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const assert = require("node:assert/strict");

/**
 * Prépare une copie temporaire et lance Electron deux fois pour tester l’interface et la persistance.
 */
async function prepareInterfaceTest() {
  const { spawn } = require("node:child_process");
  const sourceDirectory = process.env.TPLAN_TEST_SOURCE || path.join(__dirname, "..");
  const temporaryDirectory = await fs.mkdtemp(path.join(os.tmpdir(), "tplan-interface-"));
  const applicationDirectory = path.join(temporaryDirectory, "application");
  await fs.mkdir(applicationDirectory);

  for (const name of ["main.js", "package.json", "controller", "views", "assets"]) {
    await fs.cp(path.join(sourceDirectory, name), path.join(applicationDirectory, name), { recursive: true });
  }

  // Données fictives : le dossier model/ de l’utilisateur n’est jamais copié ni modifié.
  const modelDirectory = path.join(applicationDirectory, "model");
  await fs.mkdir(modelDirectory);
  const defaultData = { "tasks.json": [], "notes.json": [], "app-data.json": {}, "preferences.json": {} };

  for (const fileName of Object.keys(defaultData)) {
    await fs.writeFile(path.join(modelDirectory, fileName), JSON.stringify(defaultData[fileName]));
  }

  const environment = Object.assign({}, process.env, {
    TPLAN_INTERFACE_DIRECTORY: temporaryDirectory
  });
  delete environment.ELECTRON_RUN_AS_NODE;

  // Deux lancements successifs : parcours complet, puis contrôle de la persistance.
  for (let phaseIndex = 0; phaseIndex < 2; phaseIndex++) {
    environment.TPLAN_INTERFACE_RESTART = String(phaseIndex === 1);

    /** Lance Electron et attend la fin du processus avant de poursuivre la vérification. */
    const result = await new Promise(function (resolve, reject) {
      const electronProcess = spawn(require("electron"), [__filename], {
        env: environment,
        stdio: "inherit"
      });

      electronProcess.on("error", reject);
      /** Transmet le code de sortie et le signal éventuel du processus Electron. */
      electronProcess.on("exit", function (exitCode, signal) {
        resolve({ exitCode: exitCode, signal: signal });
      });
    });

    if (result.signal || result.exitCode !== 0) {
      process.exitCode = 1;
      break;
    }
  }

  console.log("Dossier temporaire des résultats : " + temporaryDirectory);
}

// Cette fonction s’exécute dans la page : elle utilise les vrais formulaires et événements.
/**
 * Exécute les parcours dans la page avec des données fictives et relève les contrôles réussis.
 * @returns {Promise<string[]>} Descriptions des contrôles réussis.
 */
async function runInterfaceScenarios() {
  const checkpoints = [];

  /**
   * Enregistre un contrôle réussi ou interrompt le scénario si la condition est fausse.
   * @param {boolean} condition - Résultat du contrôle à vérifier.
   * @param {string} message - Description du contrôle ou de l’erreur à signaler.
   */
  function check(condition, message) {
    if (!condition) {
      throw new Error(message);
    }
    checkpoints.push(message);
  }

  /**
   * Attend qu’une condition soit vraie et signale une erreur si le délai maximal est dépassé.
   * @param {Function} condition - Condition à vérifier avant de poursuivre le test.
   * @param {string} message - Description du contrôle ou de l’erreur à signaler.
   */
  async function waitFor(condition, message) {
    for (let attempt = 0; attempt < 200; attempt++) {
      if (await condition()) {
        return;
      }
      /** Programme une attente de 40 millisecondes avant de poursuivre le test. */
      await new Promise(function (resolve) {
        setTimeout(resolve, 40);
      });
    }
    throw new Error("Délai dépassé : " + message);
  }

  /**
   * Retrouve le document HTML du panneau utilisé par le scénario de test.
   * @param {string} panelName - Identifiant du panneau à retrouver.
   * @returns {Document} Document de l’iframe du panneau demandé.
   */
  function panelDocument(panelName) {
    return document.querySelector('[data-id="' + panelName + '"] iframe').contentDocument;
  }

  /**
   * Remplit un champ de test et déclenche son événement de saisie.
   * @param {Document} panel - Document HTML contenant le champ.
   * @param {string} selector - Sélecteur de l’élément à retrouver.
   * @param {string} value - Valeur à saisir dans le champ.
   */
  function setInput(panel, selector, value) {
    const field = panel.querySelector(selector);
    field.value = value;
    field.dispatchEvent(new field.ownerDocument.defaultView.Event("input", { bubbles: true }));
  }

  /** Vérifie que les trois panneaux ont chargé leurs données et leur affichage initial. */
  await waitFor(function () {
    const taskPanel = panelDocument("taches");
    const notePanel = panelDocument("bloc-note");
    const agendaPanel = panelDocument("agenda");
    return taskPanel && notePanel && agendaPanel &&
      taskPanel.getElementById("empty-state").hidden === false &&
      notePanel.getElementById("empty-state").hidden === false &&
      agendaPanel.querySelectorAll(".cell").length > 0;
  }, "chargement des panneaux");

  const taskPanel = panelDocument("taches");
  const notePanel = panelDocument("bloc-note");
  const agendaPanel = panelDocument("agenda");
  check(typeof require === "undefined", "Interface sans accès direct à require");
  check(notePanel.getElementById("contenu").value === "", "Zone de note initialement vide");

  taskPanel.getElementById("open-modal").click();
  setInput(taskPanel, "#task-name", "  Réviser <img src=x onerror=alert(1)>  ");
  setInput(taskPanel, "#task-desc", " Expliquer le code ");
  taskPanel.querySelector('[name="priority"][value="urgent"]').checked = true;
  taskPanel.querySelector('[name="category"][value="professionnel"]').checked = true;
  const currentDate = new Date();
  const dateKey = currentDate.getFullYear() + "-" + String(currentDate.getMonth() + 1).padStart(2, "0") + "-" + String(currentDate.getDate()).padStart(2, "0");
  setInput(taskPanel, "#task-start", dateKey);
  check(!taskPanel.getElementById("task-end").checkValidity(), "Début sans fin refusé");
  setInput(taskPanel, "#task-end", dateKey);
  setInput(taskPanel, "#task-deadline", dateKey);
  taskPanel.getElementById("add-comment").click();
  taskPanel.getElementById("add-comment").click();
  setInput(taskPanel, "#comment-fields li:nth-child(1) input", "Lire");
  setInput(taskPanel, "#comment-fields li:nth-child(2) input", "Expliquer");
  taskPanel.getElementById("task-form").requestSubmit();
  /** Vérifie que la tâche créée apparaît dans la liste active. */
  await waitFor(function () { return taskPanel.querySelectorAll("#task-list > li").length === 1; }, "création de tâche");
  check(taskPanel.querySelector(".task-title img") === null, "Titre de tâche affiché comme texte");
  /** Vérifie que l’agenda a reçu et affiché la tâche sauvegardée. */
  await waitFor(function () { return agendaPanel.querySelectorAll(".task").length > 0; }, "notification à l’agenda");
  check(agendaPanel.querySelector(".task-title img") === null, "Titre échappé dans l’agenda");
  agendaPanel.getElementById("chk-pro").click();
  check(agendaPanel.querySelectorAll(".task").length === 0, "Filtre professionnel masque la tâche");
  agendaPanel.getElementById("chk-pro").click();
  check(agendaPanel.querySelectorAll(".task").length > 0, "Filtre professionnel réaffiche la tâche");
  agendaPanel.getElementById("chk-perso").click();
  check(agendaPanel.querySelectorAll(".task").length > 0, "Filtre personnel conserve les tâches professionnelles");
  agendaPanel.getElementById("chk-perso").click();
  const calendar = agendaPanel.getElementById("calendar");
  calendar.scrollTop = calendar.scrollHeight;
  calendar.dispatchEvent(new agendaPanel.defaultView.Event("scroll"));
  check(agendaPanel.getElementById("calendar-scrollbar-thumb").style.transform !== "translateY(0px)", "Barre de défilement synchronisée");
  calendar.scrollTop = 0;

  taskPanel.querySelector('.task-status [data-status="in-progress"]').click();
  /** Vérifie que le nouveau statut a été enregistré dans le fichier des tâches. */
  await waitFor(async function () { return (await window.tplanData.read("tasks"))[0].status === "in-progress"; }, "statut sauvegardé");
  taskPanel.querySelector(".checklist input").click();
  /** Vérifie que la première case cochée a été sauvegardée. */
  await waitFor(async function () { return (await window.tplanData.read("tasks"))[0].comments[0].done; }, "checklist sauvegardée");
  check(taskPanel.querySelector(".progress-value").textContent === "50 %", "Progression de checklist à 50 %");

  taskPanel.querySelector(".btn-edit").click();
  setInput(taskPanel, "#task-name", "Oral modifié");
  taskPanel.getElementById("task-form").requestSubmit();
  /** Vérifie que le titre modifié est affiché sur la carte. */
  await waitFor(function () { return taskPanel.querySelector(".task-title").textContent === "Oral modifié"; }, "modification de tâche");
  check((await window.tplanData.read("tasks"))[0].comments[0].done, "Checklist conservée après modification");

  taskPanel.querySelector("#task-list .task-archive").click();
  /** Vérifie que la tâche a rejoint la liste des archives. */
  await waitFor(function () { return taskPanel.querySelectorAll("#archive-task-list > li").length === 1; }, "archivage simple");
  check((await window.tplanData.read("tasks"))[0].status === "in-progress", "Archivage simple conserve le statut");
  check(taskPanel.querySelector("#archive-task-list .checklist input").disabled, "Checklist archivée verrouillée");
  taskPanel.getElementById("ouvrirArchives").click();
  taskPanel.querySelector(".task-restore").click();
  /** Vérifie que la tâche rétablie est revenue dans la liste active. */
  await waitFor(function () { return taskPanel.querySelectorAll("#task-list > li").length === 1; }, "rétablissement");
  taskPanel.getElementById("close-archive-modal").click();
  taskPanel.querySelectorAll("#task-list .checklist input")[1].click();
  /** Vérifie que le bouton de validation est devenu disponible. */
  await waitFor(function () { return !taskPanel.querySelector("#task-list .btn-validate").hidden; }, "validation disponible");
  taskPanel.querySelector("#task-list .btn-validate").click();
  taskPanel.getElementById("confirm-delete").click();
  /** Vérifie que la validation a enregistré le statut terminé. */
  await waitFor(async function () { return (await window.tplanData.read("tasks"))[0].status === "done"; }, "validation et archivage");
  check((await window.tplanData.read("tasks"))[0].archive, "Validation archive la tâche");
  taskPanel.getElementById("ouvrirArchives").click();
  taskPanel.querySelector(".task-delete").click();
  taskPanel.getElementById("cancel-delete").click();
  check((await window.tplanData.read("tasks")).length === 1, "Annulation de suppression conserve la tâche");
  taskPanel.querySelector(".task-delete").click();
  taskPanel.getElementById("confirm-delete").click();
  /** Vérifie que la tâche supprimée n’est plus présente dans les données. */
  await waitFor(async function () { return (await window.tplanData.read("tasks")).length === 0; }, "suppression définitive");
  taskPanel.getElementById("close-archive-modal").click();
  check(taskPanel.querySelectorAll("#task-list > li").length === 0, "Tâche définitivement supprimée");

  notePanel.getElementById("ouvrir-modal").click();
  setInput(notePanel, "#titre", "Note <img src=x onerror=alert(1)>");
  setInput(notePanel, "#contenu", "Texte\nDeuxième ligne");
  notePanel.getElementById("formulaire").requestSubmit();
  /** Vérifie que la note créée apparaît dans la page. */
  await waitFor(function () { return notePanel.querySelectorAll(".note").length === 1; }, "création de note");
  check(notePanel.querySelector(".note h2 img") === null, "Titre de note affiché comme texte");
  notePanel.querySelector(".note__actions button").click();
  setInput(notePanel, "#titre", "Note modifiée");
  notePanel.getElementById("formulaire").requestSubmit();
  /** Vérifie que le titre modifié est affiché sur la note. */
  await waitFor(function () { return notePanel.querySelector(".note h2").textContent === "Note modifiée"; }, "modification de note");
  notePanel.querySelector(".supprimer").click();
  notePanel.getElementById("cancel-delete").click();
  check((await window.tplanData.read("notes")).length === 1, "Annulation de suppression conserve la note");
  notePanel.querySelector(".supprimer").click();
  notePanel.getElementById("confirm-delete").click();
  /** Vérifie que la note supprimée a disparu de la page. */
  await waitFor(function () { return notePanel.querySelectorAll(".note").length === 0; }, "suppression de note");

  agendaPanel.getElementById("zoom-out").click();
  check(agendaPanel.querySelectorAll(".mini").length === 12, "Vue année de douze mois");
  agendaPanel.querySelector(".mini").click();
  check(agendaPanel.querySelector(".month-view") !== null, "Clic année vers mois");
  agendaPanel.querySelector(".cell").click();
  check(agendaPanel.querySelectorAll(".day-col").length === 7, "Clic mois vers semaine");
  const initialTitle = agendaPanel.getElementById("title").textContent;
  agendaPanel.getElementById("next").click();
  check(agendaPanel.getElementById("title").textContent !== initialTitle, "Navigation du calendrier");
  agendaPanel.getElementById("prev").click();
  check(agendaPanel.getElementById("title").textContent === initialTitle, "Retour au calendrier précédent");
  agendaPanel.getElementById("today").click();
  agendaPanel.getElementById("zoom-out").click();

  document.getElementById("ouvrirPersonnalisation").click();
  for (const theme of ["clair", "sombre", "vintage"]) {
    document.querySelector('[data-theme-choice="' + theme + '"]').click();
    check(document.documentElement.dataset.theme === theme && taskPanel.documentElement.dataset.theme === theme, "Thème propagé : " + theme);
  }
  for (const color of ["vert", "jaune", "noir", "violet", "bleu", "bordeaux", "rouge", "orange", "magenta", "cyan", "gris"]) {
    document.querySelector('[data-color-choice="' + color + '"]').click();
    check(notePanel.documentElement.dataset.color === color, "Couleur propagée : " + color);
  }
  for (const grid of ["actuel", "inverse", "colonnes"]) {
    document.querySelector('[data-grid-choice="' + grid + '"]').click();
    check(document.querySelector(".PlacementIframes").dataset.grid === grid, "Disposition appliquée : " + grid);
  }
  document.getElementById("fermerPersonnalisation").click();
  document.querySelector('[data-id="agenda"] .expand-tile').click();
  check(document.querySelector('[data-id="agenda"]').classList.contains("expanded"), "Agrandissement de panneau");
  document.querySelector(".fullscreen-next").click();
  check(document.querySelector('[data-id="taches"]').classList.contains("expanded"), "Navigation des panneaux agrandis");
  document.querySelector(".fullscreen-prev").click();
  document.querySelector('[data-id="agenda"] .expand-tile').click();
  check(!document.querySelector(".iframe-tile.expanded"), "Réduction de panneau");

  document.getElementById("toggleSpotify").click();
  check(!document.querySelector(".spotify").hidden, "Ouverture du lecteur Spotify");
  // La validation du lecteur est testée sans charger de service externe.
  const spotifyModule = await import("./scripts/spotify.js");
  check(!spotifyModule.chargerSpotify("https://example.com/test"), "Lien Spotify d’un autre domaine refusé");
  check(spotifyModule.chargerSpotify("https://open.spotify.com/playlist/test"), "Lien Spotify valide accepté");
  check(document.getElementById("playerSpotify").src === "https://open.spotify.com/embed/playlist/test", "URL du lecteur Spotify préparée");
  /** Vérifie que le lien Spotify a été sauvegardé. */
  await waitFor(async function () { return (await window.tplanData.read("app")).spotify === "https://open.spotify.com/playlist/test"; }, "sauvegarde du lien Spotify");
  document.getElementById("toggleSpotify").click();
  await window.tplanData.write("preferences", { theme: "clair", color: "violet", grid: "actuel" });
  return checkpoints;
}

/**
 * Vérifie l’application isolée, sa persistance et son affichage à plusieurs tailles.
 */
async function runElectronTest() {
  const { app, BrowserWindow } = require("electron");
  const temporaryDirectory = process.env.TPLAN_INTERFACE_DIRECTORY;
  const applicationDirectory = path.join(temporaryDirectory, "application");
  app.setAppPath(applicationDirectory);
  app.setPath("userData", path.join(temporaryDirectory, "profile"));
  const downloadsDirectory = path.join(temporaryDirectory, "downloads");
  await fs.mkdir(downloadsDirectory, { recursive: true });
  app.setPath("downloads", downloadsDirectory);
  const interfaceErrors = [];

  /** Installe la surveillance des erreurs sur chaque page créée par Electron. */
  app.on("web-contents-created", function (event, contents) {
    /** Relève les erreurs JavaScript en distinguant les ressources réseau indisponibles. */
    contents.on("console-message", function (event) {
      const level = event.level;
      const message = event.message;
      // Les ressources réseau indisponibles sont distinguées des erreurs JavaScript.
      if ((level === "error" || level === 3) && !message.includes("Failed to load resource")) {
        interfaceErrors.push(message);
      }
    });
  });

  require(path.join(applicationDirectory, "main.js"));
  await app.whenReady();
  // Le lecteur est testé localement ; aucune requête Spotify ne quitte ce test.
  require("electron").session.defaultSession.webRequest.onBeforeRequest({
    urls: ["https://open.spotify.com/*"]
  }, /** Bloque les requêtes Spotify pour conserver un test entièrement local du lecteur. */ function (request, callback) { callback({ cancel: true }); });
  let applicationWindow;

  for (let attempt = 0; attempt < 200; attempt++) {
    applicationWindow = BrowserWindow.getAllWindows()[0];
    if (applicationWindow && !applicationWindow.webContents.isLoading()) {
      break;
    }
    /** Programme une attente de 40 millisecondes avant de poursuivre le test. */
    await new Promise(function (resolve) {
        setTimeout(resolve, 40);
      });
  }

  assert.ok(applicationWindow, "Fenêtre Electron créée");
  if (process.env.TPLAN_INTERFACE_RESTART === "true") {
    /** Programme une attente de 1500 millisecondes avant de poursuivre le test. */
    await new Promise(function (resolve) { setTimeout(resolve, 1500); });
    const savedState = await applicationWindow.webContents.executeJavaScript(`
      (async function () {
        return {
          tasks: await window.tplanData.read("tasks"),
          notes: await window.tplanData.read("notes"),
          preferences: await window.tplanData.read("preferences"),
          app: await window.tplanData.read("app")
        };
      })()
    `);
    assert.equal(savedState.tasks[0].id, "oral");
    assert.equal(savedState.notes[0].id, "note");
    assert.equal(savedState.preferences.theme, "vintage");
    assert.equal(savedState.preferences.positions.agenda, "left");
    assert.equal(savedState.app.spotify, "https://open.spotify.com/playlist/test");
    console.log("5 contrôles de persistance réussis après fermeture et relance d’Electron.");
    app.exit(0);
    return;
  }

  const checkpoints = await applicationWindow.webContents.executeJavaScript("(" + runInterfaceScenarios.toString() + ")()");
  const preferences = applicationWindow.webContents.getLastWebPreferences();
  assert.equal(preferences.contextIsolation, true);
  assert.equal(preferences.nodeIntegration, false);

  // Le bouton utilise les vrais IPC et n’écrit que dans le dossier temporaire.
  const exportedFiles = ["tasks.json", "notes.json", "preferences.json", "app-data.json"];
  const originalFiles = [];
  const modelDirectory = path.join(applicationDirectory, "model");

  for (const fileName of exportedFiles) {
    const filePath = path.join(modelDirectory, fileName);
    originalFiles.push({ name: fileName, content: await fs.readFile(filePath), details: await fs.stat(filePath) });
  }

  await fs.writeFile(path.join(modelDirectory, "secret.json"), '{"confidentiel":true}');

  for (let exportIndex = 0; exportIndex < 2; exportIndex++) {
    const message = await applicationWindow.webContents.executeJavaScript(`
      (async function () {
        const button = document.getElementById("exporterDonnees");
        button.click();
        if (!button.disabled) throw new Error("Le bouton doit être désactivé pendant l’export.");
        for (let attempt = 0; attempt < 200; attempt++) {
          if (!button.disabled) return document.getElementById("exportStatut").textContent;
          await new Promise(function (resolve) { setTimeout(resolve, 40); });
        }
        throw new Error("Délai d’export dépassé.");
      })()
    `);
    assert.match(message, /export_\d{4}-\d{2}-\d{2}(?:_2)?\.zip enregistré/);
  }

  const archiveNames = await fs.readdir(downloadsDirectory);
  const messageClosed = await applicationWindow.webContents.executeJavaScript(`
    (function () {
      document.getElementById("fermerExportMessage").click();
      return document.getElementById("exportMessage").hidden
        && document.getElementById("exportStatut").textContent === "";
    })()
  `);
  assert.equal(messageClosed, true, "La croix ferme immédiatement le message d’export");
  assert.equal(archiveNames.length, 2);
  const exportDate = new Date();
  const dateLabel = exportDate.getFullYear() + "-" + String(exportDate.getMonth() + 1).padStart(2, "0") + "-" + String(exportDate.getDate()).padStart(2, "0");
  assert.ok(archiveNames.includes("export_" + dateLabel + ".zip"));
  assert.ok(archiveNames.includes("export_" + dateLabel + "_2.zip"));

  for (const originalFile of originalFiles) {
    const filePath = path.join(modelDirectory, originalFile.name);
    assert.deepEqual(await fs.readFile(filePath), originalFile.content);
    assert.equal((await fs.stat(filePath)).mtimeMs, originalFile.details.mtimeMs);
    // Référence indépendante pour vérifier ensuite le ZIP avec un lecteur externe.
    const referenceDirectory = path.join(temporaryDirectory, "export-originals");
    await fs.mkdir(referenceDirectory, { recursive: true });
    await fs.writeFile(path.join(referenceDirectory, originalFile.name), originalFile.content);
  }

  const deniedExport = await applicationWindow.webContents.executeJavaScript('document.querySelector(\'[data-id="taches"] iframe\').contentWindow.tplanData.exportData()');
  assert.deepEqual(deniedExport, { success: false });

  // Simulation d’un fichier inaccessible : aucun export partiel ne doit apparaître.
  await fs.rename(path.join(modelDirectory, "notes.json"), path.join(modelDirectory, "notes.backup"));
  const errorMessage = await applicationWindow.webContents.executeJavaScript(`
    (async function () {
      const button = document.getElementById("exporterDonnees");
      button.click();
      for (let attempt = 0; attempt < 200; attempt++) {
        if (!button.disabled) return document.getElementById("exportStatut").textContent;
        await new Promise(function (resolve) { setTimeout(resolve, 40); });
      }
      throw new Error("Délai d’erreur dépassé.");
    })()
  `);
  assert.match(errorMessage, /Impossible d’exporter les données/);
  assert.equal((await fs.readdir(downloadsDirectory)).length, 2);
  await fs.rename(path.join(modelDirectory, "notes.backup"), path.join(modelDirectory, "notes.json"));
  checkpoints.push("Export ZIP par le bouton, date locale, doublon préservé, originaux identiques, erreur affichée et accès iframe refusé");

  // Recharge la page avec les données sauvegardées, comme lors d’une nouvelle ouverture.
  await applicationWindow.loadFile(path.join(applicationDirectory, "views/home.html"));
  /** Programme une attente de 1200 millisecondes avant de poursuivre le test. */
  await new Promise(function (resolve) { setTimeout(resolve, 1200); });
  assert.equal(await applicationWindow.webContents.executeJavaScript("document.documentElement.dataset.color"), "violet");

  // Déplacement réel à la souris : setPointerCapture exige un pointeur actif.
  await applicationWindow.webContents.executeJavaScript('document.getElementById("toggleEditMode").click()');
  const dragPoints = await applicationWindow.webContents.executeJavaScript(`
    (function () {
      const panelNames = ["agenda", "taches"];
      const points = [];
      for (let panelIndex = 0; panelIndex < panelNames.length; panelIndex++) {
        const panelName = panelNames[panelIndex];
        const rectangle = document.querySelector('[data-id="' + panelName + '"] .drag-handle').getBoundingClientRect();
        points.push({ x: Math.round(rectangle.x + rectangle.width / 2), y: Math.round(rectangle.y + rectangle.height / 2) });
      }
      return points;
    })()
  `);
  applicationWindow.show();
  applicationWindow.focus();
  applicationWindow.webContents.sendInputEvent(Object.assign({ type: "mouseMove" }, dragPoints[0]));
  /** Programme une attente de 100 millisecondes avant de poursuivre le test. */
  await new Promise(function (resolve) { setTimeout(resolve, 100); });
  applicationWindow.webContents.sendInputEvent(Object.assign({ type: "mouseDown", button: "left", clickCount: 1 }, dragPoints[0]));
  /** Programme une attente de 100 millisecondes avant de poursuivre le test. */
  await new Promise(function (resolve) { setTimeout(resolve, 100); });
  applicationWindow.webContents.sendInputEvent(Object.assign({ type: "mouseMove", modifiers: ["leftButtonDown"] }, dragPoints[1]));
  /** Programme une attente de 100 millisecondes avant de poursuivre le test. */
  await new Promise(function (resolve) { setTimeout(resolve, 100); });
  applicationWindow.webContents.sendInputEvent(Object.assign({ type: "mouseUp", button: "left", clickCount: 1 }, dragPoints[1]));
  /** Programme une attente de 500 millisecondes avant de poursuivre le test. */
  await new Promise(function (resolve) { setTimeout(resolve, 500); });
  const positions = await applicationWindow.webContents.executeJavaScript('window.tplanData.read("preferences").then(function (preferences) { return preferences.positions; })');
  assert.equal(positions.agenda, "top-right");
  assert.equal(positions.taches, "left");
  checkpoints.push("Déplacement réel et sauvegarde des positions");

  await applicationWindow.webContents.executeJavaScript(`
    window.tplanData.write("preferences", {
      theme: "clair", color: "violet", grid: "actuel",
      positions: { agenda: "left", taches: "top-right", "bloc-note": "bottom-right" }
    })
  `);
  const tasks = [{
    id: "oral", name: "Préparer la présentation", description: "Lire, expliquer et vérifier le projet.",
    priority: "urgent", category: "professionnel", status: "in-progress", start: "2026-11-30",
    end: "2026-12-02", deadline: "2026-12-03", comments: [{ text: "Relire le guide", done: true }, { text: "Répéter", done: false }]
  }];
  await fs.writeFile(path.join(applicationDirectory, "model/tasks.json"), JSON.stringify(tasks));
  await fs.writeFile(path.join(applicationDirectory, "model/notes.json"), JSON.stringify([
    { id: "note", title: "À retenir pour l’oral", content: "Le DOM représente la page.\nIPC relie les processus.", updatedAt: "2026-11-30T10:00:00.000Z" }
  ]));
  await applicationWindow.loadFile(path.join(applicationDirectory, "views/home.html"));
  /** Programme une attente de 1200 millisecondes avant de poursuivre le test. */
  await new Promise(function (resolve) { setTimeout(resolve, 1200); });
  assert.equal(await applicationWindow.webContents.executeJavaScript('document.querySelector(\'[data-id="taches"] iframe\').contentDocument.querySelector(".task-title").textContent'), tasks[0].name);
  checkpoints.push("Données conservées après rechargement");

  const measurements = [];
  for (const width of [1420, 800, 450]) {
    applicationWindow.setSize(width, 880);
    for (const theme of ["clair", "sombre", "vintage"]) {
      await applicationWindow.webContents.executeJavaScript('document.querySelector(\'[data-theme-choice="' + theme + '"]\').click()');
      /** Programme une attente de 350 millisecondes avant de poursuivre le test. */
      await new Promise(function (resolve) { setTimeout(resolve, 350); });
      let image;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          image = await applicationWindow.webContents.capturePage();
          break;
        } catch (error) {
          if (attempt === 2) {
            throw error;
          }
          /** Programme une attente de 200 millisecondes avant de poursuivre le test. */
          await new Promise(function (resolve) { setTimeout(resolve, 200); });
        }
      }
      await fs.writeFile(path.join(temporaryDirectory, width + "-" + theme + ".png"), image.toPNG());
      const exportAppearance = await applicationWindow.webContents.executeJavaScript(`
        (function () {
          const exportButton = document.getElementById("exporterDonnees");
          const editButton = document.getElementById("toggleEditMode");
          return exportButton.nextElementSibling === editButton
            && exportButton.querySelector("i.fa-solid.fa-upload") !== null
            && getComputedStyle(exportButton).backgroundColor === getComputedStyle(editButton).backgroundColor
            && getComputedStyle(exportButton).width === getComputedStyle(editButton).width
            && getComputedStyle(exportButton).height === getComputedStyle(editButton).height;
        })()
      `);
      assert.equal(exportAppearance, true, "Export à gauche de l’édition, même couleur et dimensions : " + theme);
      const geometry = await applicationWindow.webContents.executeJavaScript(`
        (function () {
          const results = [];
          const panels = document.querySelectorAll(".iframe-tile");
          for (let panelIndex = 0; panelIndex < panels.length; panelIndex++) {
            const panel = panels[panelIndex];
            const rectangle = panel.getBoundingClientRect();
            results.push({ id: panel.dataset.id, x: rectangle.x, y: rectangle.y, width: rectangle.width, height: rectangle.height });
          }
          return results;
        })();
      `);
      measurements.push({ width, theme, geometry });
    }
  }
  if (interfaceErrors.length > 0) {
    console.error(interfaceErrors);
  }
  assert.deepEqual(interfaceErrors, []);
  await fs.writeFile(path.join(temporaryDirectory, "results.json"), JSON.stringify({ checkpoints, measurements, interfaceErrors }, null, 2));
  console.log(checkpoints.length + " contrôles d’interface réussis ; 9 captures et aucune erreur JavaScript.");
  app.exit(0);
}

if (process.versions.electron) {
  /** Signale une erreur du scénario Electron et termine le processus en échec. */
  runElectronTest().catch(function (error) {
    console.error(error);
    require("electron").app.exit(1);
  });
} else {
  /** Signale une erreur de préparation du test et indique son échec à Node. */
  prepareInterfaceTest().catch(function (error) {
    console.error(error);
    process.exitCode = 1;
  });
}
