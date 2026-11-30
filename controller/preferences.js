import { readData, writeData } from "./app-data.js";

/**
 * Charge les préférences d’affichage enregistrées dans l’application.
 * @returns {Promise<Object>} Préférences d’affichage normalisées.
 */
export function readPreferences() {
  return readData("preferences");
}

/**
 * Enregistre les préférences modifiées en conservant les autres réglages.
 * @param {Object} preferenceChanges - Champs de préférences à modifier.
 * @returns {Promise<boolean>} Confirmation de sauvegarde des changements.
 */
export function writePreferences(preferenceChanges) {
  return writeData("preferences", preferenceChanges);
}
