import { diagnoseData, readData, writeData } from "./app-data.js";
import { createNote, sortNotes, updateNote } from "./services/notes.js";

export { createNote, sortNotes, updateNote };

/**
 * Charge les notes et renvoie une liste vide si les données ne sont pas un tableau.
 * @returns {Promise<Object[]>} Liste des notes chargées.
 */
export async function readNotes() {
  const notes = await readData("notes");

  if (Array.isArray(notes)) {
    return notes;
  }

  return [];
}

/**
 * Transmet la liste des notes au stockage local pour la sauvegarder.
 * @param {Object[]} notes - Notes à traiter.
 * @returns {Promise<boolean>} Confirmation de sauvegarde des notes.
 */
export function writeNotes(notes) {
  return writeData("notes", notes);
}

/**
 * Obtient le diagnostic des fichiers pour expliquer une erreur de stockage.
 * @returns {Promise<Object>} Diagnostic du stockage local.
 */
export function diagnoseStorage() {
  return diagnoseData();
}
