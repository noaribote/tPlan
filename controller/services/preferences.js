const defaultPreferences = {
  theme: "clair",
  color: "violet",
  grid: "actuel",
  positions: { agenda: "left", taches: "top-right", "bloc-note": "bottom-right" }
};

function normalizePreferences(value = {}) {
  const input = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const positions = { ...defaultPreferences.positions, ...input.positions };
  const slots = ["left", "top-right", "bottom-right"];
  const validPositions = Object.values(defaultPreferences.positions).length ===
    new Set(Object.keys(defaultPreferences.positions).map(key => positions[key])).size &&
    Object.keys(defaultPreferences.positions).every(key => slots.includes(positions[key]));

  return {
    theme: ["clair", "sombre", "vintage"].includes(input.theme) ? input.theme : defaultPreferences.theme,
    color: ["vert", "jaune", "noir", "violet", "bleu", "bordeaux", "rouge", "orange", "magenta", "cyan", "gris"].includes(input.color)
      ? input.color
      : defaultPreferences.color,
    grid: ["actuel", "inverse", "colonnes"].includes(input.grid) ? input.grid : defaultPreferences.grid,
    positions: validPositions
      ? Object.fromEntries(Object.keys(defaultPreferences.positions).map(key => [key, positions[key]]))
      : { ...defaultPreferences.positions }
  };
}

module.exports = { defaultPreferences, normalizePreferences };
