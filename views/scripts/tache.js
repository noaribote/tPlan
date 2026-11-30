import {
  archiveTask,
  createTaskRecord,
  diagnoseStorage,
  getProgress,
  getStatus,
  readTasks,
  removeTask,
  sortTasks,
  updateTaskArchive,
  updateTaskComment,
  updateTaskStatus,
  upsertTask,
  validateTaskDates,
  writeTasks
} from "../../controller/tache.js";
import { onTasksChanged } from "../../controller/app-data.js";

const PRIORITY_LABEL = { urgent: "Urgent", moyen: "Moyen", standard: "Standard" };
const CATEGORY_LABEL = { professionnel: "Professionnel", personnel: "Personnel" };
const CATEGORY_CLASS = { professionnel: "badge-pro", personnel: "badge-perso" };
const STATUS_LABEL = { todo: "À faire", "in-progress": "En cours", done: "Terminé" };

// Éléments de la page et modèles des lignes à créer.
const taskList = document.getElementById("task-list");
const emptyState = document.getElementById("empty-state");
const taskDialog = document.getElementById("task-modal");
const taskForm = document.getElementById("task-form");
const commentFields = document.getElementById("comment-fields");
const taskTemplate = document.getElementById("task-template");
const commentTemplate = document.getElementById("comment-field-template");
const startInput = document.getElementById("task-start");
const endInput = document.getElementById("task-end");
const deadlineInput = document.getElementById("task-deadline");
const archiveDialog = document.getElementById("archive-modal");
const archiveTaskList = document.getElementById("archive-task-list");
const archiveEmptyState = document.getElementById("archive-empty-state");
const taskCount = document.getElementById("task-count");
const deleteDialog = document.getElementById("delete-modal");
const submitButton = taskForm.querySelector('[type="submit"]');

let tasks = [];
let tasksLoadPromise;
let editingTaskId = null;
let deletingTaskId = null;
let confirmingArchive = false;

/**
 * Sauvegarde la liste des tâches actuellement utilisée par la page.
 * @returns {Promise<boolean>} Confirmation de sauvegarde des tâches.
 */
function saveTasks() {
  return writeTasks(tasks);
}

/**
 * Parcourt les tâches et renvoie la première portant l’identifiant recherché.
 * @param {string} taskId - Identifiant de la tâche concernée.
 * @returns {Object|undefined} Tâche trouvée, ou undefined si elle est absente.
 */
function findTaskById(taskId) {
  for (let taskIndex = 0; taskIndex < tasks.length; taskIndex++) {
    if (tasks[taskIndex].id === taskId) {
      return tasks[taskIndex];
    }
  }

  return undefined;
}

/**
 * Produit un identifiant de tâche avec UUID, ou avec une valeur de remplacement.
 * @returns {string} Identifiant de la nouvelle tâche.
 */
function createTaskId() {
  if (window.crypto && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return String(Date.now()) + Math.random().toString(16).slice(2);
}

/**
 * Présente une date année-mois-jour sous la forme jour/mois/année.
 * @param {string} dateText - Texte de la date à convertir ou à afficher.
 * @returns {string} Date présentée sous la forme jour/mois/année.
 */
function formatTaskDate(dateText) {
  const dateParts = dateText.split("-");
  const year = dateParts[0];
  const month = dateParts[1];
  const day = dateParts[2];

  return day + "/" + month + "/" + year;
}

/**
 * Remplit une ligne de date de la carte, ou la retire si la date n’est pas renseignée.
 * @param {Element} taskElement - Carte HTML représentant la tâche.
 * @param {string} selector - Sélecteur de l’élément à retrouver.
 * @param {string} dateText - Texte de la date à convertir ou à afficher.
 */
function displayTaskDate(taskElement, selector, dateText) {
  const dateRow = taskElement.querySelector(selector);

  if (dateText) {
    dateRow.querySelector("dd").textContent = formatTaskDate(dateText);
  } else {
    dateRow.remove();
  }
}

/**
 * Actualise la barre de progression et la visibilité du bouton de validation.
 * @param {Element} taskElement - Carte HTML représentant la tâche.
 * @param {Object} task - Tâche concernée par le traitement.
 */
function updateProgress(taskElement, task) {
  const progress = getProgress(task);
  const validateButton = taskElement.querySelector(".btn-validate");

  if (progress === null) {
    // Sans checklist, le bouton de validation est toujours disponible.
    validateButton.hidden = false;
    return;
  }

  taskElement.querySelector(".progress-fill").style.width = progress + "%";
  taskElement.querySelector(".progress-value").textContent = progress + " %";
  taskElement.querySelector(".progress-track").setAttribute("aria-valuenow", progress);
  validateButton.hidden = progress < 100 && getStatus(task) !== "done";
}

/**
 * Clone le modèle HTML et le remplit avec les textes, les dates et la checklist de la tâche.
 * @param {Object} task - Tâche concernée par le traitement.
 * @returns {Element} Carte HTML de la tâche.
 */
function createTaskElement(task) {
  const taskElement = taskTemplate.content.firstElementChild.cloneNode(true);
  taskElement.dataset.id = task.id;
  const status = getStatus(task);
  taskElement.querySelector(".status-label").textContent = STATUS_LABEL[status];
  taskElement.querySelector(".task-status summary").setAttribute(
    "aria-label", "Statut de " + task.name + " : " + STATUS_LABEL[status]
  );

  const statusButtons = taskElement.querySelectorAll("[data-status]");

  for (let buttonIndex = 0; buttonIndex < statusButtons.length; buttonIndex++) {
    const statusButton = statusButtons[buttonIndex];
    statusButton.setAttribute("aria-pressed", String(statusButton.dataset.status === status));
  }

  taskElement.classList.add("priority-" + task.priority);
  const prioritySquare = taskElement.querySelector(".priority-square");
  prioritySquare.title = "Priorité : " + PRIORITY_LABEL[task.priority].toLowerCase();

  // Les textes saisis restent du texte, même s’ils contiennent des balises HTML.
  taskElement.querySelector(".task-title").textContent = task.name;
  taskElement.querySelector(".task-desc").textContent = task.description;
  const categoryBadge = taskElement.querySelector(".badge");
  categoryBadge.textContent = CATEGORY_LABEL[task.category];
  categoryBadge.classList.add(CATEGORY_CLASS[task.category]);

  displayTaskDate(taskElement, ".date-start", task.start);
  displayTaskDate(taskElement, ".date-end", task.end);
  displayTaskDate(taskElement, ".date-deadline", task.deadline);

  if (!task.start && !task.end && !task.deadline) {
    taskElement.querySelector(".task-dates").remove();
  }

  const checklist = taskElement.querySelector(".checklist");
  const comments = task.comments || [];

  if (comments.length === 0) {
    checklist.remove();
    taskElement.querySelector(".progress").remove();
  } else {
    for (let commentIndex = 0; commentIndex < comments.length; commentIndex++) {
      const comment = comments[commentIndex];
      const commentElement = document.createElement("li");
      const commentLabel = document.createElement("label");
      const checkbox = document.createElement("input");
      const commentText = document.createElement("span");
      checkbox.type = "checkbox";
      checkbox.checked = comment.done;
      checkbox.dataset.index = commentIndex;
      commentText.textContent = comment.text;
      commentLabel.append(checkbox, commentText);
      commentElement.append(commentLabel);
      checklist.append(commentElement);
    }
  }

  updateProgress(taskElement, task);
  return taskElement;
}

/**
 * Prépare une carte archivée avec ses contrôles verrouillés et ses boutons de restauration.
 * @param {Object} task - Tâche concernée par le traitement.
 * @returns {Element} Carte HTML de la tâche archivée.
 */
function createArchivedTaskElement(task) {
  const taskElement = createTaskElement(task);
  taskElement.classList.add("task-archived");
  const disabledControls = taskElement.querySelectorAll(
    ".task-status, .btn-edit, .btn-validate, .checklist input"
  );

  for (let controlIndex = 0; controlIndex < disabledControls.length; controlIndex++) {
    disabledControls[controlIndex].disabled = true;
  }

  const statusMenus = taskElement.querySelectorAll(".task-status");

  for (let menuIndex = 0; menuIndex < statusMenus.length; menuIndex++) {
    statusMenus[menuIndex].open = false;
    statusMenus[menuIndex].removeAttribute("tabindex");
  }

  const archiveButton = taskElement.querySelector(".task-archive");
  const deleteButton = taskElement.querySelector(".btn-delete");
  deleteButton.classList.add("task-delete");
  deleteButton.disabled = false;
  deleteButton.setAttribute("aria-label", "Supprimer cette tâche définitivement");
  deleteButton.title = "Supprimer";
  deleteButton.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
  archiveButton.after(deleteButton);

  archiveButton.classList.add("task-restore");
  archiveButton.setAttribute("aria-label", "Rétablir cette tâche");
  archiveButton.title = "Rétablir";
  archiveButton.innerHTML = '<i class="fa-solid fa-arrow-rotate-right" aria-hidden="true"></i>';

  return taskElement;
}

/**
 * Sépare et trie les tâches actives et archivées, puis reconstruit les deux listes.
 */
function renderTasks() {
  let activeTasks = [];
  let archivedTasks = [];

  for (let taskIndex = 0; taskIndex < tasks.length; taskIndex++) {
    const task = tasks[taskIndex];

    if (task.archive === true) {
      archivedTasks.push(task);
    } else {
      activeTasks.push(task);
    }
  }

  activeTasks = sortTasks(activeTasks);
  archivedTasks = sortTasks(archivedTasks);
  taskList.replaceChildren();
  archiveTaskList.replaceChildren();

  for (let taskIndex = 0; taskIndex < activeTasks.length; taskIndex++) {
    taskList.append(createTaskElement(activeTasks[taskIndex]));
  }

  for (let taskIndex = 0; taskIndex < archivedTasks.length; taskIndex++) {
    archiveTaskList.append(createArchivedTaskElement(archivedTasks[taskIndex]));
  }

  let taskLabel = "tâches";

  if (activeTasks.length === 1) {
    taskLabel = "tâche";
  }

  taskCount.textContent = activeTasks.length + " " + taskLabel;
  emptyState.hidden = activeTasks.length > 0;
  archiveEmptyState.hidden = archivedTasks.length > 0;
}

// Les événements sont placés sur les listes : ils fonctionnent aussi après un nouvel affichage.
/** Referme les menus de statut lorsqu’un clic se trouve à l’extérieur. */
document.addEventListener("click", function (event) {
  const openMenus = document.querySelectorAll(".task-status[open]");

  for (let menuIndex = 0; menuIndex < openMenus.length; menuIndex++) {
    if (!openMenus[menuIndex].contains(event.target)) {
      openMenus[menuIndex].open = false;
    }
  }
});

/** Ferme le menu de statut avec Échap et replace le focus sur sa commande. */
taskList.addEventListener("keydown", function (event) {
  const statusMenu = event.target.closest(".task-status");

  if (event.key === "Escape" && statusMenu && statusMenu.open) {
    statusMenu.open = false;
    statusMenu.querySelector("summary").focus();
  }
});

/** Sauvegarde le statut choisi, puis reconstruit la carte et rétablit le focus. */
taskList.addEventListener("click", async function (event) {
  const statusButton = event.target.closest("button[data-status]");

  if (!statusButton) {
    return;
  }

  const taskElement = statusButton.closest(".task");
  const task = findTaskById(taskElement.dataset.id);
  const statusMenu = taskElement.querySelector(".task-status");

  if (!task || statusMenu.dataset.saving) {
    return;
  }

  const previousStatus = getStatus(task);
  Object.assign(task, updateTaskStatus(task, statusButton.dataset.status));
  statusMenu.dataset.saving = "true";
  statusMenu.open = false;
  taskElement.querySelector(".status-label").textContent = STATUS_LABEL[task.status];
  updateProgress(taskElement, task);

  try {
    await saveTasks();
  } catch (error) {
    Object.assign(task, updateTaskStatus(task, previousStatus));
    alert("Impossible d’enregistrer le statut : " + (error.message || String(error)));
  } finally {
    renderTasks();

    // L’affichage a remplacé les éléments : on recherche le nouveau bouton pour le focus.
    for (let taskIndex = 0; taskIndex < taskList.children.length; taskIndex++) {
      const updatedElement = taskList.children[taskIndex];

      if (updatedElement.dataset.id === task.id) {
        updatedElement.querySelector(".task-status summary").focus();
        break;
      }
    }
  }
});

/** Enregistre la nouvelle valeur d’une case cochable et actualise la progression. */
taskList.addEventListener("change", function (event) {
  const checkbox = event.target;

  if (!checkbox.matches('.checklist input[type="checkbox"]')) {
    return;
  }

  const taskElement = checkbox.closest(".task");
  const task = findTaskById(taskElement.dataset.id);

  if (!task) {
    return;
  }

  const commentIndex = Number(checkbox.dataset.index);
  Object.assign(task, updateTaskComment(task, commentIndex, checkbox.checked));
  /** Signale un échec de sauvegarde de la checklist. */
  saveTasks().catch(function (error) {
    console.error(error);
  });
  updateProgress(taskElement, task);
});

/** Empêche de modifier une case appartenant à une tâche archivée. */
archiveTaskList.addEventListener("change", function (event) {
  if (!event.target.matches('.checklist input[type="checkbox"]')) {
    return;
  }

  event.preventDefault();
  event.target.checked = !event.target.checked;
});

/** Traite les commandes d’édition, d’archivage, de validation ou de suppression d’une tâche. */
taskList.addEventListener("click", async function (event) {
  const actionButton = event.target.closest(".btn-validate, .btn-edit, .btn-delete, .task-archive");

  if (!actionButton) {
    return;
  }

  const taskElement = actionButton.closest(".task");
  const task = findTaskById(taskElement.dataset.id);

  if (!task) {
    return;
  }

  if (actionButton.matches(".task-archive")) {
    await setArchived(task, true);
    return;
  }

  if (actionButton.matches(".btn-edit")) {
    openTaskDialog(task);
    return;
  }

  openTaskConfirmation(task, actionButton.matches(".btn-validate"));
});

/**
 * Prépare la confirmation de suppression ou de validation avec archivage de la tâche.
 * @param {Object} task - Tâche concernée par le traitement.
 * @param {boolean} [archive] - Indique si la tâche doit être archivée.
 */
function openTaskConfirmation(task, archive = false) {
  deletingTaskId = task.id;
  confirmingArchive = archive;
  const confirmButton = document.getElementById("confirm-delete");
  confirmButton.classList.toggle("btn-primary", archive);
  confirmButton.classList.toggle("btn-danger", !archive);

  if (archive) {
    document.getElementById("delete-title").textContent = "Valider et archiver cette tâche ?";
    confirmButton.textContent = "Valider et archiver";
    document.getElementById("delete-action").textContent = "valider et archiver";
    document.getElementById("delete-consequence").textContent =
      "La tâche sera conservée dans les archives et pourra être rétablie.";
  } else {
    document.getElementById("delete-title").textContent = "Supprimer cette tâche ?";
    confirmButton.textContent = "Supprimer définitivement";
    document.getElementById("delete-action").textContent = "supprimer";
    document.getElementById("delete-consequence").textContent =
      "Cette action est définitive : la tâche et sa liste à cocher ne pourront pas être récupérées.";
  }

  document.getElementById("delete-task-name").textContent = task.name;
  deleteDialog.showModal();
}

/** Rétablit une tâche archivée ou demande confirmation pour la supprimer. */
archiveTaskList.addEventListener("click", async function (event) {
  const actionButton = event.target.closest(".task-archive, .btn-delete");

  if (!actionButton) {
    return;
  }

  const taskElement = actionButton.closest(".task");
  const task = findTaskById(taskElement.dataset.id);

  if (!task) {
    return;
  }

  if (actionButton.matches(".btn-delete")) {
    openTaskConfirmation(task);
    return;
  }

  await setArchived(task, false);
});

/**
 * Sauvegarde le nouvel état d’archivage et rétablit l’ancien en cas d’erreur.
 * @param {Object} task - Tâche concernée par le traitement.
 * @param {boolean} archive - Indique si la tâche doit être archivée.
 */
async function setArchived(task, archive) {
  const previousArchive = task.archive;
  Object.assign(task, updateTaskArchive(task, archive));

  try {
    await saveTasks();
    renderTasks();
  } catch (error) {
    if (previousArchive === undefined) {
      delete task.archive;
    } else {
      Object.assign(task, updateTaskArchive(task, previousArchive));
    }

    renderTasks();
    alert("Impossible d’enregistrer l’archivage : " + (error.message || String(error)));
  }
}

/** Ferme les archives lorsqu’un clic cible le fond du dialogue. */
archiveDialog.addEventListener("click", function (event) {
  if (event.target === archiveDialog) {
    archiveDialog.close();
  }
});

/** Ferme les archives avec leur bouton de fermeture. */
document.getElementById("close-archive-modal").addEventListener("click", function () {
  archiveDialog.close();
});

/** Ouvre la liste des tâches archivées. */
document.getElementById("ouvrirArchives").addEventListener("click", function () {
  archiveDialog.showModal();
});

// Préparation du formulaire de création ou de modification.
/**
 * Ajoute au formulaire une ligne de checklist vide ou remplie avec le commentaire fourni.
 * @param {Object|null} [comment] - Commentaire à reprendre, ou null pour ajouter une ligne vide.
 */
function addCommentField(comment = null) {
  const commentRow = commentTemplate.content.firstElementChild.cloneNode(true);
  commentFields.append(commentRow);
  const commentInput = commentRow.querySelector("input");
  let commentText = "";
  let commentDone = false;

  if (comment) {
    commentText = comment.text || "";
    commentDone = Boolean(comment.done);
  }

  commentInput.value = commentText;
  commentRow.dataset.done = String(commentDone);
  commentInput.focus();
}

/**
 * Prépare et ouvre le formulaire de création ou de modification d’une tâche.
 * @param {Object} [task] - Tâche concernée par le traitement.
 */
function openTaskDialog(task = null) {
  if (!tasksLoadPromise) {
    return;
  }

  editingTaskId = null;

  if (task && task.id !== undefined && task.id !== null) {
    editingTaskId = task.id;
  }

  taskForm.reset();
  const requiredFields = ["name", "description"];

  for (let fieldIndex = 0; fieldIndex < requiredFields.length; fieldIndex++) {
    taskForm.elements[requiredFields[fieldIndex]].setCustomValidity("");
  }

  commentFields.replaceChildren();

  if (task) {
    const fieldNames = ["name", "description", "priority", "category", "start", "end", "deadline"];

    for (let fieldIndex = 0; fieldIndex < fieldNames.length; fieldIndex++) {
      const fieldName = fieldNames[fieldIndex];
      taskForm.elements[fieldName].value = task[fieldName] || "";
    }

    const comments = task.comments || [];

    for (let commentIndex = 0; commentIndex < comments.length; commentIndex++) {
      addCommentField(comments[commentIndex]);
    }

    document.getElementById("modal-title").textContent = "Modifier la tâche";
    submitButton.textContent = "Enregistrer les modifications";
  } else {
    document.getElementById("modal-title").textContent = "Nouvelle tâche";
    submitButton.textContent = "Ajouter la tâche";
  }

  checkDates();
  taskDialog.showModal();
  document.getElementById("task-name").focus();
}

/** Ouvre le formulaire de création d’une tâche. */
document.getElementById("open-modal").addEventListener("click", function () {
  openTaskDialog();
});

/** Ferme le formulaire de tâche avec son bouton de fermeture. */
document.getElementById("close-modal").addEventListener("click", function () {
  taskDialog.close();
});

/** Ferme le formulaire sans enregistrer les modifications. */
document.getElementById("cancel-modal").addEventListener("click", function () {
  taskDialog.close();
});

/** Ajoute une ligne vide à la checklist du formulaire. */
document.getElementById("add-comment").addEventListener("click", function () {
  addCommentField();
});

/** Ferme le formulaire lorsqu’un clic cible son fond. */
taskDialog.addEventListener("click", function (event) {
  if (event.target === taskDialog) {
    taskDialog.close();
  }
});

/** Retire la ligne de commentaire dont le bouton de suppression a été choisi. */
commentFields.addEventListener("click", function (event) {
  const removeButton = event.target.closest(".remove-comment");

  if (removeButton) {
    removeButton.closest(".comment-field").remove();
  }
});

/**
 * Applique aux champs de date les messages produits par la validation métier.
 */
function checkDates() {
  const messages = validateTaskDates({
    start: startInput.value,
    end: endInput.value,
    deadline: deadlineInput.value
  });

  startInput.setCustomValidity(messages.startMessage);
  endInput.setCustomValidity(messages.endMessage);
}

startInput.addEventListener("input", checkDates);
endInput.addEventListener("input", checkDates);
deadlineInput.addEventListener("input", checkDates);

/** Vérifie le formulaire, prépare la tâche et sauvegarde sa création ou sa modification. */
taskForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  if (submitButton.disabled) {
    return;
  }

  checkDates();

  if (!taskForm.reportValidity()) {
    return;
  }

  const formData = new FormData(taskForm);
  const requiredFields = ["name", "description"];

  // required refuse un champ vide ; ce contrôle refuse aussi un texte composé d’espaces.
  for (let fieldIndex = 0; fieldIndex < requiredFields.length; fieldIndex++) {
    const fieldName = requiredFields[fieldIndex];

    if (!formData.get(fieldName).trim()) {
      const requiredInput = taskForm.elements[fieldName];
      requiredInput.setCustomValidity("Ce champ est obligatoire.");
      requiredInput.reportValidity();
      /** Efface le message de champ obligatoire dès la prochaine saisie. */
      requiredInput.addEventListener("input", function () {
        requiredInput.setCustomValidity("");
      }, { once: true });
      return;
    }
  }

  const comments = [];

  for (let rowIndex = 0; rowIndex < commentFields.children.length; rowIndex++) {
    const commentRow = commentFields.children[rowIndex];
    const commentText = commentRow.querySelector("input").value.trim();

    if (commentText !== "") {
      comments.push({
        text: commentText,
        done: commentRow.dataset.done === "true"
      });
    }
  }

  const existingTask = findTaskById(editingTaskId);

  if (editingTaskId && !existingTask) {
    alert("Cette tâche n’existe plus. Fermez le formulaire pour actualiser la liste.");
    return;
  }

  let taskId = editingTaskId;
  let status = "todo";

  if (taskId === null || taskId === undefined) {
    taskId = createTaskId();
  }

  if (editingTaskId) {
    status = getStatus(existingTask);
  }

  const task = createTaskRecord({
    name: formData.get("name"),
    description: formData.get("description"),
    priority: formData.get("priority"),
    category: formData.get("category"),
    start: formData.get("start"),
    end: formData.get("end"),
    deadline: formData.get("deadline"),
    comments: comments
  }, taskId, status);

  const previousTasks = tasks;
  tasks = upsertTask(tasks, task);
  submitButton.disabled = true;

  try {
    await saveTasks();
    renderTasks();
    taskDialog.close();
  } catch (error) {
    tasks = previousTasks;
    renderTasks();
    alert("Échec d’enregistrement de model/tasks.json : " + (error.message || String(error)));
  } finally {
    submitButton.disabled = false;
  }
});

// Confirmation commune à la suppression et à la validation avec archivage.
/** Annule la confirmation de suppression ou de validation. */
document.getElementById("cancel-delete").addEventListener("click", function () {
  deleteDialog.close();
});

/** Ferme la confirmation lorsqu’un clic cible son fond. */
deleteDialog.addEventListener("click", function (event) {
  if (event.target === deleteDialog) {
    deleteDialog.close();
  }
});

/** Réinitialise l’action à confirmer après la fermeture du dialogue. */
deleteDialog.addEventListener("close", function () {
  deletingTaskId = null;
  confirmingArchive = false;
});

/** Effectue la suppression ou l’archivage confirmé et restaure la liste si la sauvegarde échoue. */
document.getElementById("delete-form").addEventListener("submit", async function (event) {
  event.preventDefault();
  const confirmButton = document.getElementById("confirm-delete");

  if (confirmButton.disabled || !deletingTaskId) {
    return;
  }

  const previousTasks = tasks;
  const archive = confirmingArchive;

  if (archive) {
    tasks = archiveTask(tasks, deletingTaskId);
  } else {
    tasks = removeTask(tasks, deletingTaskId);
  }

  confirmButton.disabled = true;

  try {
    await saveTasks();
    renderTasks();
    deleteDialog.close();
  } catch (error) {
    tasks = previousTasks;
    renderTasks();
    let errorMessage = "Impossible de supprimer la tâche : ";

    if (archive) {
      errorMessage = "Impossible d’archiver la tâche : ";
    }

    alert(errorMessage + (error.message || String(error)));
  } finally {
    confirmButton.disabled = false;
  }
});

/**
 * Charge les tâches et affiche un diagnostic si leur lecture échoue.
 */
async function initializeTasks() {
  try {
    tasks = await readTasks();
    renderTasks();
  } catch (error) {
    console.error("Impossible de charger les tâches :", error);
    let errorDetails = error.message || String(error);

    try {
      errorDetails += "\n" + JSON.stringify(await diagnoseStorage());
    } catch (diagnosticError) {
      errorDetails += "\nDiagnostic indisponible : " + diagnosticError.message;
    }

    alert("Impossible de lire les tâches :\n" + errorDetails);
  }
}

tasksLoadPromise = initializeTasks();

/** Remplace les tâches affichées par la dernière liste reçue du stockage. */
onTasksChanged(function (savedTasks) {
  if (Array.isArray(savedTasks)) {
    tasks = savedTasks;
  } else {
    tasks = [];
  }

  renderTasks();
});
