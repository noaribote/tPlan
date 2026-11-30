import { chargerSpotify } from "./spotify.js";
import { readData, exportData } from "../../controller/app-data.js";
import { readPreferences, writePreferences } from "../../controller/preferences.js";

const PANEL_POSITIONS = ["left", "top-right", "bottom-right"];
const spotifyLinkInput = document.getElementById("lienSpotify");
const spotifyPanel = document.querySelector(".spotify");
const spotifyToggleButton = document.getElementById("toggleSpotify");
const dashboardGrid = document.querySelector(".PlacementIframes");
const mainElement = dashboardGrid.closest("main");
const previousPanelButton = mainElement.querySelector(".fullscreen-prev");
const nextPanelButton = mainElement.querySelector(".fullscreen-next");
const editModeButton = document.getElementById("toggleEditMode");
let editModeEnabled = false;
let draggedPanel = null;

const exportButton = document.getElementById("exporterDonnees");
const exportStatus = document.getElementById("exportStatut");
const exportMessage = document.getElementById("exportMessage");
const closeExportMessageButton = document.getElementById("fermerExportMessage");
let exportMessageTimeout;

/** Masque le message et annule son délai de fermeture automatique. */
function hideExportMessage() {
  clearTimeout(exportMessageTimeout);
  exportMessage.hidden = true;
  exportStatus.textContent = "";
}

closeExportMessageButton.addEventListener("click", hideExportMessage);

/** Demande l’export dans Téléchargements et affiche le résultat. */
exportButton.addEventListener("click", async function () {
  clearTimeout(exportMessageTimeout);
  exportButton.disabled = true;
  exportMessage.hidden = false;
  exportStatus.textContent = "Préparation de l’export…";

  try {
    const archive = await exportData();

    if (!archive.success) {
      throw new Error("Export impossible.");
    }

    exportStatus.textContent = archive.fileName + " enregistré dans votre dossier Téléchargements.";
  } catch {
    exportStatus.textContent = "Impossible d’exporter les données. Vérifiez l’accès aux fichiers et au dossier Téléchargements, ainsi que l’espace disque disponible, puis réessayez.";
  } finally {
    exportButton.disabled = false;
    // Efface le résultat après 10 secondes, en cas de succès comme d’erreur.
    exportMessageTimeout = setTimeout(hideExportMessage, 10000);
  }
});

/** Affiche ou masque le lecteur Spotify et place le curseur dans son champ à l’ouverture. */
spotifyToggleButton.addEventListener("click", function () {
  const showSpotify = spotifyPanel.hidden;
  spotifyPanel.hidden = !showSpotify;
  spotifyToggleButton.setAttribute("aria-expanded", String(showSpotify));

  if (showSpotify) {
    spotifyLinkInput.focus();
  }
});

/**
 * Charge le lien saisi dans le lecteur ou affiche le message de validation du champ.
 */
function loadSpotifyFromInput() {
  if (!chargerSpotify(spotifyLinkInput.value)) {
    spotifyLinkInput.setCustomValidity("Saisissez un lien Spotify valide (open.spotify.com).");
    spotifyLinkInput.reportValidity();
    return;
  }

  spotifyLinkInput.setCustomValidity("");
}

spotifyLinkInput.addEventListener("change", loadSpotifyFromInput);
/** Charge le lien Spotify lorsque la touche Entrée est pressée. */
spotifyLinkInput.addEventListener("keydown", function (event) {
  if (event.key === "Enter") {
    event.preventDefault();
    loadSpotifyFromInput();
  }
});

/** Restaure dans le lecteur le lien Spotify précédemment sauvegardé. */
readData("app").then(function (appData) {
  if (appData.spotify) {
    spotifyLinkInput.value = appData.spotify;
    chargerSpotify(appData.spotify);
  }
});

/** Active ou désactive le déplacement des panneaux et actualise le bouton du mode éditeur. */
editModeButton.addEventListener("click", function () {
  editModeEnabled = !editModeEnabled;
  dashboardGrid.classList.toggle("edit-mode", editModeEnabled);
  editModeButton.setAttribute("aria-pressed", String(editModeEnabled));
  let buttonLabel = "Activer le mode éditeur";
  let buttonColor = "#1f7a63";

  if (editModeEnabled) {
    buttonLabel = "Terminer la modification";
    buttonColor = "#1ed760";
  }

  editModeButton.setAttribute("aria-label", buttonLabel);
  editModeButton.title = buttonLabel;
  editModeButton.style.background = buttonColor;
});

/**
 * Agrandit ou réduit un panneau et met à jour les commandes associées.
 * @param {Element} panel - Panneau du tableau de bord concerné.
 * @param {boolean} expanded - Indique si le panneau doit être agrandi.
 */
function setPanelExpanded(panel, expanded) {
  panel.classList.toggle("expanded", expanded);
  const hasExpandedPanel = Boolean(dashboardGrid.querySelector(".iframe-tile.expanded"));
  dashboardGrid.classList.toggle("has-expanded", hasExpandedPanel);
  mainElement.classList.toggle("has-expanded", hasExpandedPanel);
  previousPanelButton.hidden = !hasExpandedPanel;
  nextPanelButton.hidden = !hasExpandedPanel;

  const expandButton = panel.querySelector(".expand-tile");
  let buttonLabel = "Agrandir";
  let buttonIcon = '<i class="fa-solid fa-expand"></i>';

  if (expanded) {
    buttonLabel = "Réduire";
    buttonIcon = '<i class="fa-solid fa-down-left-and-up-right-to-center"></i>';
  }

  expandButton.innerHTML = buttonIcon;
  expandButton.title = buttonLabel;
  expandButton.setAttribute("aria-label", buttonLabel + " " + panel.querySelector("iframe").title);
}

/**
 * Remplace le panneau agrandi par le précédent ou le suivant dans la liste.
 * @param {number} direction - Sens du déplacement ou du changement de vue.
 */
function switchExpandedPanel(direction) {
  const panels = dashboardGrid.querySelectorAll(".iframe-tile");
  let expandedIndex = -1;

  for (let panelIndex = 0; panelIndex < panels.length; panelIndex++) {
    if (panels[panelIndex].classList.contains("expanded")) {
      expandedIndex = panelIndex;
      break;
    }
  }

  if (expandedIndex === -1 || panels.length < 2) {
    return;
  }

  // Le modulo permet de revenir au premier panneau après le dernier.
  const nextIndex = (expandedIndex + direction + panels.length) % panels.length;
  setPanelExpanded(panels[nextIndex], true);
  setPanelExpanded(panels[expandedIndex], false);
}

/** Affiche le panneau précédent dans le mode agrandi. */
previousPanelButton.addEventListener("click", function () {
  switchExpandedPanel(-1);
});

/** Affiche le panneau suivant dans le mode agrandi. */
nextPanelButton.addEventListener("click", function () {
  switchExpandedPanel(1);
});

/** Réduit le panneau agrandi lorsqu’un clic cible le fond sombre. */
mainElement.addEventListener("click", function (event) {
  // Le fond sombre est un pseudo-élément CSS de main : le clic cible donc main.
  if (event.target !== mainElement) {
    return;
  }

  const expandedPanel = dashboardGrid.querySelector(".iframe-tile.expanded");

  if (expandedPanel) {
    setPanelExpanded(expandedPanel, false);
  }
});

/**
 * Recherche la classe qui indique la position du panneau dans la grille.
 * @param {Element} panel - Panneau du tableau de bord concerné.
 * @returns {string|undefined} Position reconnue, ou undefined si aucune classe ne correspond.
 */
function getPanelPosition(panel) {
  for (let classIndex = 0; classIndex < panel.classList.length; classIndex++) {
    const className = panel.classList[classIndex];

    if (PANEL_POSITIONS.includes(className)) {
      return className;
    }
  }

  return undefined;
}

/**
 * Retrouve le panneau placé sous les coordonnées du pointeur.
 * @param {Event} event - Événement déclenché par l’utilisateur.
 * @returns {Element|null} Panneau survolé, ou null si aucun panneau ne correspond.
 */
function findPanelAtPointer(event) {
  const pointedElement = document.elementFromPoint(event.clientX, event.clientY);

  if (pointedElement) {
    return pointedElement.closest(".iframe-tile");
  }

  return null;
}

/**
 * Retire les repères visuels des panneaux survolés pendant un déplacement.
 */
function clearDropTargets() {
  const dropTargets = dashboardGrid.querySelectorAll(".drag-over");

  for (let panelIndex = 0; panelIndex < dropTargets.length; panelIndex++) {
    dropTargets[panelIndex].classList.remove("drag-over");
  }
}

/**
 * Relève la place de chaque panneau et enregistre la disposition obtenue.
 */
function savePanelPositions() {
  const positions = {};
  const panels = dashboardGrid.querySelectorAll(".iframe-tile");

  for (let panelIndex = 0; panelIndex < panels.length; panelIndex++) {
    const panel = panels[panelIndex];
    positions[panel.dataset.id] = getPanelPosition(panel);
  }

  /** Signale un échec de sauvegarde des positions des panneaux. */
  writePreferences({ positions: positions }).catch(function (error) {
    console.error(error);
  });
}

const dashboardPanels = dashboardGrid.querySelectorAll(".iframe-tile");

for (let panelIndex = 0; panelIndex < dashboardPanels.length; panelIndex++) {
  const panel = dashboardPanels[panelIndex];
  const dragHandle = panel.querySelector(".drag-handle");

  /** Agrandit ou réduit ce panneau après avoir refermé les autres panneaux agrandis. */
  panel.querySelector(".expand-tile").addEventListener("click", function () {
    const expandPanel = !panel.classList.contains("expanded");
    const expandedPanels = dashboardGrid.querySelectorAll(".iframe-tile.expanded");

    for (let expandedIndex = 0; expandedIndex < expandedPanels.length; expandedIndex++) {
      setPanelExpanded(expandedPanels[expandedIndex], false);
    }

    setPanelExpanded(panel, expandPanel);
  });

  /** Commence le déplacement du panneau lorsque le mode éditeur est actif. */
  dragHandle.addEventListener("pointerdown", function (event) {
    if (!editModeEnabled || event.button !== 0) {
      return;
    }

    event.preventDefault();
    draggedPanel = panel;
    panel.classList.add("dragging");
    dragHandle.setPointerCapture(event.pointerId);
  });

  /** Met en évidence le panneau qui recevrait la position du panneau déplacé. */
  dragHandle.addEventListener("pointermove", function (event) {
    if (!editModeEnabled || draggedPanel !== panel || event.buttons === 0) {
      return;
    }

    const targetPanel = findPanelAtPointer(event);
    clearDropTargets();

    if (targetPanel && targetPanel !== panel) {
      targetPanel.classList.add("drag-over");
    }
  });

  /**
   * Échange les positions au relâchement du pointeur, puis termine le déplacement.
   * @param {Event} event - Événement déclenché par l’utilisateur.
   */
  function finishPanelDrag(event) {
    if (draggedPanel !== panel) {
      return;
    }

    const targetPanel = findPanelAtPointer(event);

    if (targetPanel && targetPanel !== panel) {
      panel.classList.add("drop-settling");
      const sourcePosition = getPanelPosition(panel);
      const targetPosition = getPanelPosition(targetPanel);
      panel.classList.replace(sourcePosition, targetPosition);
      targetPanel.classList.replace(targetPosition, sourcePosition);
      savePanelPositions();

      /** Retire la classe d’animation lorsque le déplacement visuel est terminé. */
      window.setTimeout(function () {
        panel.classList.remove("drop-settling");
      }, 280);
    }

    panel.classList.remove("dragging");
    clearDropTargets();
    draggedPanel = null;
  }

  dragHandle.addEventListener("pointerup", finishPanelDrag);
  dragHandle.addEventListener("pointercancel", finishPanelDrag);
}

/** Replace les panneaux selon les positions sauvegardées. */
readPreferences().then(function (savedPreferences = {}) {
  const savedPositions = savedPreferences.positions;

  if (!savedPositions || typeof savedPositions !== "object" || Array.isArray(savedPositions)) {
    return;
  }

  for (let panelIndex = 0; panelIndex < dashboardPanels.length; panelIndex++) {
    const panel = dashboardPanels[panelIndex];
    const position = savedPositions[panel.dataset.id];

    if (PANEL_POSITIONS.includes(position)) {
      for (let positionIndex = 0; positionIndex < PANEL_POSITIONS.length; positionIndex++) {
        panel.classList.remove(PANEL_POSITIONS[positionIndex]);
      }

      panel.classList.add(position);
    }
  }
}).catch(/** Signale une erreur de chargement des positions sauvegardées. */ function (error) {
  console.error("Impossible de charger les préférences :", error);
});
