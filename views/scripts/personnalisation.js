import { readPreferences, writePreferences } from "../../controller/preferences.js";

const allowedThemes = ["clair", "sombre", "vintage"];
const allowedColors = [
  "vert", "jaune", "noir", "violet", "bleu", "bordeaux",
  "rouge", "orange", "magenta", "cyan", "gris"
];
const allowedLayouts = ["actuel", "inverse", "colonnes"];
const preferencesDialog = document.getElementById("personnalisation");
const openPreferencesButton = document.getElementById("ouvrirPersonnalisation");
const dashboardGrid = document.querySelector(".PlacementIframes");
const saveStatus = document.getElementById("preferencesStatut");
const connectGoogleSheetsButton = document.getElementById("connecterGoogleSheets");
const themeStylesheet = new URL("../assets/css/nav.css", document.baseURI).href;
let selectedTheme = "clair";
let selectedColor = "violet";

/** Affiche l’état de préparation du compte Google. */
async function refreshGoogleSheetsStatus() {
  try {
    const status = await window.tplanData.googleSheetsStatus();
    if (!status.configured) {
      connectGoogleSheetsButton.disabled = true;
      connectGoogleSheetsButton.title = "Configurez d’abord l’identifiant OAuth Google";
    } else if (status.connected) {
      connectGoogleSheetsButton.title = "Reconnecter le compte Google";
    } else {
      connectGoogleSheetsButton.title = "Connecter mon compte Google";
    }
  } catch (error) {
    connectGoogleSheetsButton.title = error.message || "Impossible de vérifier la connexion Google.";
  }
}

/** Ouvre le consentement Google puis actualise l’état de synchronisation. */
connectGoogleSheetsButton.addEventListener("click", async function () {
  connectGoogleSheetsButton.disabled = true;
  connectGoogleSheetsButton.title = "Connexion à Google en cours…";
  try {
    await window.tplanData.connectGoogleSheets();
    connectGoogleSheetsButton.title = "Reconnecter le compte Google";
  } catch (error) {
    connectGoogleSheetsButton.title = error.message || "La connexion Google a échoué.";
  } finally {
    connectGoogleSheetsButton.disabled = false;
  }
});

refreshGoogleSheetsStatus();

window.tplanData.onGoogleSheetsSyncStatus(function (status) {
  connectGoogleSheetsButton.title = status.message;
});

/**
 * Sauvegarde les choix modifiés et indique si l’enregistrement a réussi.
 * @param {Object} changes - Champs à modifier sans remplacer les autres valeurs.
 */
async function savePreferences(changes) {
  try {
    await writePreferences(changes);
    saveStatus.textContent = "Vos choix sont enregistrés automatiquement.";
  } catch {
    saveStatus.textContent = "Impossible d’enregistrer les préférences.";
  }
}

/**
 * Met à jour les boutons pour signaler le choix actuellement sélectionné.
 * @param {string} attributeName - Attribut HTML qui distingue les boutons de choix.
 * @param {string} selectedValue - Valeur qui doit être signalée comme sélectionnée.
 */
function selectPreferenceButton(attributeName, selectedValue) {
  const choiceButtons = preferencesDialog.querySelectorAll("[" + attributeName + "]");

  for (let buttonIndex = 0; buttonIndex < choiceButtons.length; buttonIndex++) {
    const button = choiceButtons[buttonIndex];
    const selected = button.getAttribute(attributeName) === selectedValue;
    button.setAttribute("aria-pressed", String(selected));
  }
}

/**
 * Ajoute les styles partagés à une iframe locale et lui transmet le thème et la couleur.
 * @param {HTMLIFrameElement} iframe - Panneau local auquel appliquer les styles.
 */
function applyIframeTheme(iframe) {
  // Une iframe externe comme Spotify ne permet pas d’accéder à son document.
  try {
    const iframeDocument = iframe.contentDocument;

    if (!iframeDocument || !iframeDocument.head) {
      return;
    }

    if (!iframeDocument.getElementById("tplan-theme-styles")) {
      const stylesheetLink = iframeDocument.createElement("link");
      stylesheetLink.id = "tplan-theme-styles";
      stylesheetLink.rel = "stylesheet";
      stylesheetLink.href = themeStylesheet;
      iframeDocument.head.append(stylesheetLink);
    }

    iframeDocument.documentElement.dataset.theme = selectedTheme;
    iframeDocument.documentElement.dataset.color = selectedColor;
  } catch {
    // Le thème de l’application s’applique seulement aux documents locaux accessibles.
  }
}

/**
 * Applique le thème à l’accueil et aux panneaux, puis actualise les boutons de choix.
 * @param {string} theme - Nom du thème à appliquer.
 */
function applyTheme(theme) {
  selectedTheme = theme;
  document.documentElement.dataset.theme = theme;
  const iframes = dashboardGrid.querySelectorAll("iframe");

  for (let iframeIndex = 0; iframeIndex < iframes.length; iframeIndex++) {
    applyIframeTheme(iframes[iframeIndex]);
  }

  selectPreferenceButton("data-theme-choice", theme);
}

/**
 * Applique la couleur à l’accueil et aux panneaux, puis actualise les boutons de choix.
 * @param {string} color - Nom de la couleur à appliquer.
 */
function applyColor(color) {
  selectedColor = color;
  document.documentElement.dataset.color = color;
  const iframes = dashboardGrid.querySelectorAll("iframe");

  for (let iframeIndex = 0; iframeIndex < iframes.length; iframeIndex++) {
    applyIframeTheme(iframes[iframeIndex]);
  }

  selectPreferenceButton("data-color-choice", color);
}

/**
 * Change la disposition de la grille et indique le bouton correspondant.
 * @param {string} layout - Nom de la disposition de la grille.
 */
function applyLayout(layout) {
  dashboardGrid.dataset.grid = layout;
  selectPreferenceButton("data-grid-choice", layout);
}

// Les panneaux chargés plus tard doivent recevoir le thème courant.
const dashboardIframes = dashboardGrid.querySelectorAll("iframe");

for (let iframeIndex = 0; iframeIndex < dashboardIframes.length; iframeIndex++) {
  const iframe = dashboardIframes[iframeIndex];

  /** Applique les choix courants au panneau qui vient de terminer son chargement. */
  iframe.addEventListener("load", function () {
    applyIframeTheme(iframe);
  });
}

/** Vérifie et applique les préférences chargées au démarrage. */
readPreferences().then(function (savedPreferences) {
  const preferences = {
    theme: "clair",
    color: "violet",
    grid: "actuel",
    ...savedPreferences
  };
  let theme = "clair";
  let color = "violet";
  let layout = "actuel";

  if (allowedThemes.includes(preferences.theme)) {
    theme = preferences.theme;
  }

  if (allowedColors.includes(preferences.color)) {
    color = preferences.color;
  }

  if (allowedLayouts.includes(preferences.grid)) {
    layout = preferences.grid;
  }

  applyTheme(theme);
  applyColor(color);
  applyLayout(layout);
});

/** Ouvre les préférences et signale leur ouverture au bouton de commande. */
openPreferencesButton.addEventListener("click", function () {
  if (!preferencesDialog.open) {
    preferencesDialog.showModal();
  }

  openPreferencesButton.setAttribute("aria-expanded", "true");
});

/** Ferme la fenêtre de personnalisation. */
document.getElementById("fermerPersonnalisation").addEventListener("click", function () {
  preferencesDialog.close();
});

/** Actualise le bouton de commande et lui rend le focus après la fermeture. */
preferencesDialog.addEventListener("close", function () {
  openPreferencesButton.setAttribute("aria-expanded", "false");
  openPreferencesButton.focus();
});

/** Ferme les préférences lorsqu’un clic se trouve à l’extérieur de leur fenêtre. */
preferencesDialog.addEventListener("click", function (event) {
  if (event.target !== preferencesDialog) {
    return;
  }

  const dialogRectangle = preferencesDialog.getBoundingClientRect();
  const outsideHorizontally = event.clientX < dialogRectangle.left || event.clientX > dialogRectangle.right;
  const outsideVertically = event.clientY < dialogRectangle.top || event.clientY > dialogRectangle.bottom;

  if (outsideHorizontally || outsideVertically) {
    preferencesDialog.close();
  }
});

const themeButtons = preferencesDialog.querySelectorAll("[data-theme-choice]");

for (let buttonIndex = 0; buttonIndex < themeButtons.length; buttonIndex++) {
  const button = themeButtons[buttonIndex];

  /** Applique le thème sélectionné et demande sa sauvegarde. */
  button.addEventListener("click", function () {
    applyTheme(button.dataset.themeChoice);
    savePreferences({ theme: selectedTheme });
  });
}

const colorButtons = preferencesDialog.querySelectorAll("[data-color-choice]");

for (let buttonIndex = 0; buttonIndex < colorButtons.length; buttonIndex++) {
  const button = colorButtons[buttonIndex];

  /** Applique la couleur sélectionnée et demande sa sauvegarde. */
  button.addEventListener("click", function () {
    applyColor(button.dataset.colorChoice);
    savePreferences({ color: selectedColor });
  });
}

const layoutButtons = preferencesDialog.querySelectorAll("[data-grid-choice]");

for (let buttonIndex = 0; buttonIndex < layoutButtons.length; buttonIndex++) {
  const button = layoutButtons[buttonIndex];

  /** Applique la disposition sélectionnée et demande sa sauvegarde. */
  button.addEventListener("click", function () {
    const layout = button.dataset.gridChoice;
    applyLayout(layout);
    savePreferences({ grid: layout });
  });
}
