import {
  createNote,
  diagnoseStorage,
  readNotes,
  updateNote,
  writeNotes
} from "../../controller/bloc-note.js";

const notesList = document.getElementById("liste");
const notesCount = document.getElementById("compteur");
const emptyState = document.getElementById("empty-state");
const noteDialog = document.getElementById("note-modal");
const noteForm = document.getElementById("formulaire");
const titleInput = document.getElementById("titre");
const contentInput = document.getElementById("contenu");
const dialogTitle = document.getElementById("modal-titre");
const submitButton = noteForm.querySelector('[type="submit"]');
const deleteDialog = document.getElementById("delete-modal");
const confirmDeleteButton = document.getElementById("confirm-delete");

let deletingNoteId = null;
let editingNoteId = null;
let notes = [];
let notesLoadPromise;

/**
 * Sauvegarde les notes et transmet l’erreur à l’appelant si l’enregistrement échoue.
 */
async function saveNotes() {
  try {
    await writeNotes(notes);
  } catch (error) {
    console.error("Impossible d’enregistrer les notes :", error);
    throw error;
  }
}

/**
 * Présente la date de modification d’une note avec une date et une heure françaises.
 * @param {string} updatedAt - Horodatage de la dernière modification.
 * @returns {string} Date et heure présentées en français.
 */
function formatNoteDate(updatedAt) {
  const dateFormat = new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "long",
    timeStyle: "short"
  });

  return dateFormat.format(new Date(updatedAt));
}

/**
 * Reconstruit les cartes des notes, leurs boutons et le compteur de la page.
 */
function renderNotes() {
  notesList.replaceChildren();
  let noteLabel = "notes";

  if (notes.length === 1) {
    noteLabel = "note";
  }

  notesCount.textContent = notes.length + " " + noteLabel;
  emptyState.hidden = notes.length > 0;

  for (let noteIndex = 0; noteIndex < notes.length; noteIndex++) {
    const note = notes[noteIndex];
    const noteElement = document.createElement("article");
    noteElement.className = "note";

    // textContent affiche le texte saisi sans l’interpréter comme du HTML.
    const titleElement = document.createElement("h2");
    titleElement.textContent = note.title;
    const contentElement = document.createElement("p");
    contentElement.textContent = note.content;
    const dateElement = document.createElement("time");
    dateElement.dateTime = note.updatedAt;
    dateElement.textContent = formatNoteDate(note.updatedAt);

    const actionsElement = document.createElement("div");
    actionsElement.className = "note__actions";
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "Modifier";
    /** Ouvre le formulaire de modification de cette note. */
    editButton.addEventListener("click", function () {
      openNoteDialog(note);
    });

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "supprimer";
    deleteButton.textContent = "Supprimer";
    /** Mémorise la note choisie et demande confirmation avant sa suppression. */
    deleteButton.addEventListener("click", function () {
      deletingNoteId = note.id;
      document.getElementById("delete-note-title").textContent = note.title;
      deleteDialog.showModal();
    });

    actionsElement.append(editButton, deleteButton);
    noteElement.append(titleElement, contentElement, dateElement, actionsElement);
    notesList.append(noteElement);
  }
}

/**
 * Prépare et ouvre le formulaire pour ajouter une note ou modifier celle indiquée.
 * @param {Object|null} [note] - Note à modifier, ou null pour créer une nouvelle note.
 */
function openNoteDialog(note = null) {
  if (!notesLoadPromise) {
    return;
  }

  noteForm.reset();
  editingNoteId = null;

  if (note && note.id !== undefined && note.id !== null) {
    editingNoteId = note.id;
  }

  if (editingNoteId) {
    dialogTitle.textContent = "Modifier la note";
    submitButton.textContent = "Enregistrer";
  } else {
    dialogTitle.textContent = "Ajouter une note";
    submitButton.textContent = "Ajouter la note";
  }

  if (note) {
    titleInput.value = note.title;
    contentInput.value = note.content;
  }

  noteDialog.showModal();
  titleInput.focus();
}

// Ouverture et fermeture du formulaire.
/** Ouvre un formulaire vide pour ajouter une note. */
document.getElementById("ouvrir-modal").addEventListener("click", function () {
  openNoteDialog();
});

/** Ferme le formulaire de note avec son bouton de fermeture. */
document.getElementById("fermer-modal").addEventListener("click", function () {
  noteDialog.close();
});

/** Ferme le formulaire sans enregistrer les champs saisis. */
document.getElementById("annuler-modal").addEventListener("click", function () {
  noteDialog.close();
});

/** Ferme le formulaire lorsqu’un clic cible son fond. */
noteDialog.addEventListener("click", function (event) {
  if (event.target === noteDialog) {
    noteDialog.close();
  }
});

/** Crée ou modifie la note saisie, puis sauvegarde et actualise son affichage. */
noteForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  const title = titleInput.value.trim();
  const content = contentInput.value.trim();

  if (!title || !content) {
    return;
  }

  const noteValues = { title: title, content: content };

  if (editingNoteId) {
    for (let noteIndex = 0; noteIndex < notes.length; noteIndex++) {
      if (notes[noteIndex].id === editingNoteId) {
        Object.assign(notes[noteIndex], updateNote(notes[noteIndex], noteValues));
        break;
      }
    }
  } else {
    let noteId;

    if (crypto.randomUUID) {
      noteId = crypto.randomUUID();
    } else {
      noteId = Date.now() + "-" + Math.random();
    }

    // La nouvelle note est placée en tête de liste.
    notes.unshift(createNote(noteValues, noteId));
  }

  try {
    await saveNotes();
    renderNotes();
    noteDialog.close();
  } catch (error) {
    alert("Échec d’enregistrement de model/notes.json : " + (error.message || String(error)));
  }
});

// La suppression n’a lieu qu’après la confirmation.
/** Annule la confirmation de suppression de la note. */
document.getElementById("cancel-delete").addEventListener("click", function () {
  deleteDialog.close();
});

/** Ferme la confirmation lorsqu’un clic cible son fond. */
deleteDialog.addEventListener("click", function (event) {
  if (event.target === deleteDialog) {
    deleteDialog.close();
  }
});

/** Efface l’identifiant de suppression après la fermeture de la confirmation. */
deleteDialog.addEventListener("close", function () {
  deletingNoteId = null;
});

/** Supprime la note confirmée et rétablit la liste si sa sauvegarde échoue. */
document.getElementById("delete-form").addEventListener("submit", async function (event) {
  event.preventDefault();

  if (confirmDeleteButton.disabled || !deletingNoteId) {
    return;
  }

  const previousNotes = notes;
  const remainingNotes = [];

  for (let noteIndex = 0; noteIndex < notes.length; noteIndex++) {
    if (notes[noteIndex].id !== deletingNoteId) {
      remainingNotes.push(notes[noteIndex]);
    }
  }

  notes = remainingNotes;
  confirmDeleteButton.disabled = true;

  try {
    await saveNotes();
    renderNotes();
    deleteDialog.close();
  } catch (error) {
    notes = previousNotes;
    renderNotes();
    alert("Impossible de supprimer la note : " + (error.message || String(error)));
  } finally {
    confirmDeleteButton.disabled = false;
  }
});

/**
 * Charge les notes et affiche un diagnostic si la lecture échoue.
 */
async function initializeNotes() {
  try {
    notes = await readNotes();
    renderNotes();
  } catch (error) {
    console.error("Impossible de charger les notes :", error);
    let errorDetails = error.message || String(error);

    try {
      errorDetails += "\n" + JSON.stringify(await diagnoseStorage());
    } catch (diagnosticError) {
      errorDetails += "\nDiagnostic indisponible : " + diagnosticError.message;
    }

    alert("Impossible de lire les notes :\n" + errorDetails);
  }
}

notesLoadPromise = initializeNotes();
