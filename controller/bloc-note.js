import { createNote, sortNotes, updateNote } from "./services/notes.js";

export { createNote, sortNotes, updateNote };

export async function readNotes() {
  const notes = await window.tplanData.read("notes");
  return Array.isArray(notes) ? notes : [];
}

export function writeNotes(notes) {
  return window.tplanData.write("notes", notes);
}

export function diagnoseStorage() {
  return window.tplanData.diagnose();
}
