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

export async function readTasks() {
  const tasks = await window.tplanData.read("tasks");
  return Array.isArray(tasks) ? tasks : [];
}

export function writeTasks(tasks) {
  return window.tplanData.write("tasks", tasks);
}

export function diagnoseStorage() {
  return window.tplanData.diagnose();
}
