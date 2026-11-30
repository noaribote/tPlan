/** Validations métier des notes, indépendantes du DOM. */
export function createNote({ title, content }, id, updatedAt = new Date().toISOString()) {
  return { id, title: title.trim(), content: content.trim(), updatedAt };
}

export function sortNotes(notes) {
  return [...notes].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

export function updateNote(note, values, updatedAt = new Date().toISOString()) {
  return { ...note, title: values.title.trim(), content: values.content.trim(), updatedAt };
}
