// Ces règles ne dépendent pas de l’interface : elles peuvent être testées seules.
const PRIORITY_ORDER = { urgent: 0, moyen: 1, standard: 2 };
const VALID_STATUSES = ["todo", "in-progress", "done"];

/**
 * Renvoie le statut de la tâche, ou « todo » si sa valeur n’est pas reconnue.
 * @param {Object} task - Tâche concernée par le traitement.
 * @returns {string} Statut reconnu ou valeur « todo » par défaut.
 */
export function getStatus(task) {
  if (VALID_STATUSES.includes(task.status)) {
    return task.status;
  }

  return "todo";
}

/**
 * Calcule le pourcentage de cases cochées, ou renvoie null si la checklist est vide.
 * @param {Object} task - Tâche concernée par le traitement.
 * @returns {number|null} Pourcentage arrondi, ou null en l’absence de checklist.
 */
export function getProgress(task) {
  let comments = [];

  if (Array.isArray(task.comments)) {
    comments = task.comments;
  }

  if (comments.length === 0) {
    return null;
  }

  let completedComments = 0;

  for (let commentIndex = 0; commentIndex < comments.length; commentIndex++) {
    if (comments[commentIndex].done) {
      completedComments++;
    }
  }

  return Math.round(completedComments / comments.length * 100);
}

/**
 * Trie une copie des tâches par échéance, puis par priorité.
 * @param {Object[]} tasks - Tâches à traiter.
 * @returns {Object[]} Copie triée des tâches.
 */
export function sortTasks(tasks) {
  // Trier une copie permet de garder la liste d’origine dans le même ordre.
  const sortedTasks = tasks.slice();

  /** Compare deux tâches selon leur échéance, puis leur priorité. */
  sortedTasks.sort(function (firstTask, secondTask) {
    if (firstTask.deadline && !secondTask.deadline) {
      return -1;
    }

    if (!firstTask.deadline && secondTask.deadline) {
      return 1;
    }

    if (firstTask.deadline && secondTask.deadline) {
      if (firstTask.deadline < secondTask.deadline) {
        return -1;
      }

      if (firstTask.deadline > secondTask.deadline) {
        return 1;
      }
    }

    return PRIORITY_ORDER[firstTask.priority] - PRIORITY_ORDER[secondTask.priority];
  });

  return sortedTasks;
}

/**
 * Construit les données d’une tâche à partir des valeurs du formulaire.
 * @param {Object} taskValues - Valeurs des champs de la tâche.
 * @param {string} taskId - Identifiant de la tâche concernée.
 * @param {string} [status] - Statut à attribuer à la tâche.
 * @returns {Object} Tâche construite à partir des champs reçus.
 */
export function createTaskRecord(taskValues, taskId, status = "todo") {
  return {
    id: taskId,
    status: status,
    name: taskValues.name.trim(),
    description: taskValues.description.trim(),
    priority: taskValues.priority,
    category: taskValues.category,
    start: taskValues.start || "",
    end: taskValues.end || "",
    deadline: taskValues.deadline || "",
    comments: taskValues.comments
  };
}

/**
 * Remplace les tâches portant le même identifiant ou ajoute la nouvelle tâche à la liste.
 * @param {Object[]} tasks - Tâches à traiter.
 * @param {Object} updatedTask - Tâche à ajouter ou à remplacer.
 * @returns {Object[]} Nouvelle liste contenant la tâche ajoutée ou remplacée.
 */
export function upsertTask(tasks, updatedTask) {
  const updatedTasks = [];
  let taskFound = false;

  for (let taskIndex = 0; taskIndex < tasks.length; taskIndex++) {
    const currentTask = tasks[taskIndex];

    if (currentTask.id === updatedTask.id) {
      updatedTasks.push(updatedTask);
      taskFound = true;
    } else {
      updatedTasks.push(currentTask);
    }
  }

  if (!taskFound) {
    updatedTasks.push(updatedTask);
  }

  return updatedTasks;
}

/**
 * Prépare une copie de la tâche portant le nouveau statut.
 * @param {Object} task - Tâche concernée par le traitement.
 * @param {string} status - Statut à attribuer à la tâche.
 * @returns {Object} Copie de la tâche avec son statut modifié.
 */
export function updateTaskStatus(task, status) {
  // ...task copie ses propriétés ; modifier la copie laisse l’original intact.
  const updatedTask = { ...task };
  updatedTask.status = status;

  return updatedTask;
}

/**
 * Prépare une copie de la tâche en changeant une seule case de sa checklist.
 * @param {Object} task - Tâche concernée par le traitement.
 * @param {number} commentIndex - Position de la case dans la checklist, à partir de zéro.
 * @param {boolean} done - Indique si la case est cochée.
 * @returns {Object} Copie de la tâche et de la checklist mise à jour.
 */
export function updateTaskComment(task, commentIndex, done) {
  const updatedTask = { ...task };
  updatedTask.comments = [];

  for (let currentIndex = 0; currentIndex < task.comments.length; currentIndex++) {
    let comment = task.comments[currentIndex];

    if (currentIndex === commentIndex) {
      comment = { ...comment };
      comment.done = done;
    }

    updatedTask.comments.push(comment);
  }

  return updatedTask;
}

/**
 * Prépare une copie de la tâche avec le nouvel état d’archivage.
 * @param {Object} task - Tâche concernée par le traitement.
 * @param {boolean} archive - Indique si la tâche doit être archivée.
 * @returns {Object} Copie de la tâche avec son état d’archivage modifié.
 */
export function updateTaskArchive(task, archive) {
  const updatedTask = { ...task };
  updatedTask.archive = archive;

  return updatedTask;
}

/**
 * Construit une liste sans les tâches portant l’identifiant à supprimer.
 * @param {Object[]} tasks - Tâches à traiter.
 * @param {string} taskId - Identifiant de la tâche concernée.
 * @returns {Object[]} Liste des tâches conservées.
 */
export function removeTask(tasks, taskId) {
  const remainingTasks = [];

  for (let taskIndex = 0; taskIndex < tasks.length; taskIndex++) {
    if (tasks[taskIndex].id !== taskId) {
      remainingTasks.push(tasks[taskIndex]);
    }
  }

  return remainingTasks;
}

/**
 * Archive les tâches portant l’identifiant indiqué et marque leur statut comme terminé.
 * @param {Object[]} tasks - Tâches à traiter.
 * @param {string} taskId - Identifiant de la tâche concernée.
 * @returns {Object[]} Liste dans laquelle les tâches choisies sont archivées.
 */
export function archiveTask(tasks, taskId) {
  const updatedTasks = [];

  for (let taskIndex = 0; taskIndex < tasks.length; taskIndex++) {
    let task = tasks[taskIndex];

    if (task.id === taskId) {
      task = updateTaskArchive(task, true);
      task.status = "done";
    }

    updatedTasks.push(task);
  }

  return updatedTasks;
}

/**
 * Vérifie la cohérence des dates et prépare les messages des champs concernés.
 * @param {Object} dates - Dates de début, de fin et d’échéance à vérifier.
 * @returns {Object} Messages de validation du début et de la fin.
 */
export function validateTaskDates(dates) {
  let startMessage = "";
  let endMessage = "";

  if (dates.end && !dates.start) {
    startMessage = "Indiquez aussi une date de début.";
  }

  if (dates.start && !dates.end) {
    endMessage = "Indiquez aussi une date de fin.";
  } else if (dates.start && dates.end && dates.end < dates.start) {
    endMessage = "La date de fin doit être après la date de début.";
  } else if (dates.end && dates.deadline && dates.end > dates.deadline) {
    endMessage = "La date de fin ne peut pas dépasser la deadline.";
  }

  return { startMessage: startMessage, endMessage: endMessage };
}

/**
 * Extrait l’année, le mois et le jour d’un texte pour construire une date locale.
 * @param {*} value - Valeur à reconnaître comme une date.
 * @returns {Date|null} Date locale, ou null si le texte n’est pas reconnu.
 */
function parseDate(value) {
  // Les trois groupes correspondent à l’année, au mois et au jour.
  const dateParts = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (!dateParts) {
    return null;
  }

  return new Date(Number(dateParts[1]), Number(dateParts[2]) - 1, Number(dateParts[3]));
}

/**
 * Transforme une date locale en texte au format année-mois-jour.
 * @param {Date} date - Date locale de référence.
 * @returns {string} Date au format année-mois-jour.
 */
function formatDate(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return date.getFullYear() + "-" + month + "-" + day;
}

/**
 * Regroupe les tâches non archivées par jour, en évitant de répéter une échéance.
 * @param {Object[]} tasks - Tâches à traiter.
 * @returns {Object} Tâches d’affichage regroupées par date.
 */
export function getAgendaIndex(tasks) {
  const tasksByDate = {};

  for (let taskIndex = 0; taskIndex < tasks.length; taskIndex++) {
    const task = tasks[taskIndex];

    if (task.archive === true) {
      continue;
    }

    const startDate = parseDate(task.start);
    const endDate = parseDate(task.end);
    const deadlineDate = parseDate(task.deadline);
    const taskDates = [];

    if (startDate && endDate) {
      let firstDate = startDate;
      let lastDate = endDate;

      if (startDate > endDate) {
        firstDate = endDate;
        lastDate = startDate;
      }

      // On avance d’un jour local pour ne pas dépendre du nombre d’heures d’une journée.
      let currentDate = firstDate;

      while (currentDate <= lastDate) {
        taskDates.push(formatDate(currentDate));
        currentDate = new Date(
          currentDate.getFullYear(),
          currentDate.getMonth(),
          currentDate.getDate() + 1
        );
      }
    } else if (startDate) {
      taskDates.push(formatDate(startDate));
    } else if (endDate) {
      taskDates.push(formatDate(endDate));
    }

    let deadlineKey = null;

    if (deadlineDate) {
      deadlineKey = formatDate(deadlineDate);

      // Une échéance déjà comprise dans la période ne doit pas apparaître deux fois.
      if (!taskDates.includes(deadlineKey)) {
        taskDates.push(deadlineKey);
      }
    }

    let category = "perso";

    if (String(task.category || "").toLowerCase().startsWith("pro")) {
      category = "pro";
    }

    const title = task.name || task.text || "(sans titre)";
    let priority = "standard";

    if (["urgent", "moyen", "standard"].includes(task.priority)) {
      priority = task.priority;
    }

    for (let dateIndex = 0; dateIndex < taskDates.length; dateIndex++) {
      const dateKey = taskDates[dateIndex];

      if (!tasksByDate[dateKey]) {
        tasksByDate[dateKey] = [];
      }

      tasksByDate[dateKey].push({
        title: title,
        cat: category,
        priority: priority,
        isDeadline: dateKey === deadlineKey
      });
    }
  }

  return tasksByDate;
}
