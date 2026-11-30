// Ces fonctions préparent les données sans modifier l’affichage.
/**
 * Crée une note avec des textes nettoyés, un identifiant et une date de modification.
 * @param {Object} noteValues - Titre et contenu de la note.
 * @param {string} noteId - Identifiant de la note.
 * @param {string} [updatedAt] - Horodatage de la dernière modification.
 * @returns {Object} Nouvelle note prête à être sauvegardée.
 */
export function createNote(noteValues, noteId, updatedAt = new Date().toISOString()) {
  return {
    id: noteId,
    title: noteValues.title.trim(),
    content: noteValues.content.trim(),
    updatedAt: updatedAt
  };
}

/**
 * Renvoie une copie des notes triées de la plus récente à la plus ancienne.
 * @param {Object[]} notes - Notes à traiter.
 * @returns {Object[]} Copie triée des notes.
 */
export function sortNotes(notes) {
  const sortedNotes = notes.slice();

  // Une différence négative place la première note avant la seconde.
  /** Compare les dates pour placer la note la plus récente en premier. */
  sortedNotes.sort(function (firstNote, secondNote) {
    return new Date(secondNote.updatedAt) - new Date(firstNote.updatedAt);
  });

  return sortedNotes;
}

/**
 * Prépare une copie de la note avec ses nouveaux textes et sa date de modification.
 * @param {Object|null} note - Note à modifier, ou null pour créer une nouvelle note.
 * @param {Object} noteValues - Titre et contenu de la note.
 * @param {string} [updatedAt] - Horodatage de la dernière modification.
 * @returns {Object} Copie de la note mise à jour.
 */
export function updateNote(note, noteValues, updatedAt = new Date().toISOString()) {
  const updatedNote = { ...note };
  updatedNote.title = noteValues.title.trim();
  updatedNote.content = noteValues.content.trim();
  updatedNote.updatedAt = updatedAt;

  return updatedNote;
}
