const defaultPreferences = {
  theme: "clair",
  color: "violet",
  grid: "actuel",
  positions: {
    agenda: "left",
    taches: "top-right",
    "bloc-note": "bottom-right"
  }
};

/**
 * Vérifie les choix et les positions des panneaux, puis remplace les valeurs invalides.
 * @param {*} [value] - Préférences lues dans les données sauvegardées.
 * @returns {Object} Préférences utilisables par l’application.
 */
function normalizePreferences(value = {}) {
  let preferences = {};

  if (value && typeof value === "object" && !Array.isArray(value)) {
    preferences = value;
  }

  let theme = defaultPreferences.theme;
  let color = defaultPreferences.color;
  let grid = defaultPreferences.grid;

  if (["clair", "sombre", "vintage"].includes(preferences.theme)) {
    theme = preferences.theme;
  }

  const allowedColors = [
    "vert", "jaune", "noir", "violet", "bleu", "bordeaux",
    "rouge", "orange", "magenta", "cyan", "gris"
  ];

  if (allowedColors.includes(preferences.color)) {
    color = preferences.color;
  }

  if (["actuel", "inverse", "colonnes"].includes(preferences.grid)) {
    grid = preferences.grid;
  }

  const positions = { ...defaultPreferences.positions, ...preferences.positions };
  const panelNames = Object.keys(defaultPreferences.positions);
  const allowedPositions = ["left", "top-right", "bottom-right"];
  const usedPositions = [];
  let validPositions = true;

  // Chaque panneau doit occuper une place autorisée et différente des autres.
  for (let panelIndex = 0; panelIndex < panelNames.length; panelIndex++) {
    const panelName = panelNames[panelIndex];
    const position = positions[panelName];

    if (!allowedPositions.includes(position) || usedPositions.includes(position)) {
      validPositions = false;
    }

    usedPositions.push(position);
  }

  const savedPositions = {};

  for (let panelIndex = 0; panelIndex < panelNames.length; panelIndex++) {
    const panelName = panelNames[panelIndex];

    if (validPositions) {
      savedPositions[panelName] = positions[panelName];
    } else {
      savedPositions[panelName] = defaultPreferences.positions[panelName];
    }
  }

  return { theme: theme, color: color, grid: grid, positions: savedPositions };
}

module.exports = { defaultPreferences, normalizePreferences };
