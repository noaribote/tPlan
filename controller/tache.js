import { diagnoseData, readData, writeData } from "./app-data.js";
import {
  archiveTask,
  createTaskRecord,
  getAgendaIndex,
  getProgress,
  getStatus,
  removeTask,
  sortTasks,
  updateTaskArchive,
  updateTaskComment,
  updateTaskStatus,
  upsertTask,
  validateTaskDates
} from "./services/tache.js";

export {
  archiveTask,
  createTaskRecord,
  getAgendaIndex,
  getProgress,
  getStatus,
  removeTask,
  sortTasks,
  updateTaskArchive,
  updateTaskComment,
  updateTaskStatus,
  upsertTask,
  validateTaskDates
};

/**
 * Charge les tâches et renvoie une liste vide si les données ne sont pas un tableau.
 */
export async function readTasks() {
  const tasks = await readData("tasks");

  if (Array.isArray(tasks)) {
    return tasks;
  }

  return [];
}

/**
 * Transmet la liste des tâches au stockage local pour la sauvegarder.
 * @param {Object[]} tasks - Tâches à traiter.
 */
export function writeTasks(tasks) {
  return writeData("tasks", tasks);
}

/**
 * Obtient le diagnostic des fichiers pour expliquer une erreur de stockage.
 * @returns {Promise<Object>} Diagnostic du stockage local.
 */
export function diagnoseStorage() {
  return diagnoseData();
}
