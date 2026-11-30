/** Règles métier indépendantes du DOM pour les tâches et leur calendrier. */
const PRIORITY_ORDER = { urgent: 0, moyen: 1, standard: 2 };
const VALID_STATUSES = new Set(["todo", "in-progress", "done"]);

export function getStatus(task) {
  return VALID_STATUSES.has(task.status) ? task.status : "todo";
}

export function getProgress(task) {
  const comments = Array.isArray(task.comments) ? task.comments : [];
  if (comments.length === 0) return null;
  const completed = comments.filter(comment => comment.done).length;
  return Math.round((completed / comments.length) * 100);
}

export function sortTasks(tasks) {
  return [...tasks].sort((a, b) => {
    if (a.deadline && !b.deadline) return -1;
    if (!a.deadline && b.deadline) return 1;
    if (a.deadline && b.deadline && a.deadline !== b.deadline) {
      return a.deadline < b.deadline ? -1 : 1;
    }
    return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
  });
}

export function createTaskRecord(values, id, status = "todo") {
  return {
    id,
    status,
    name: values.name.trim(),
    description: values.description.trim(),
    priority: values.priority,
    category: values.category,
    start: values.start || "",
    end: values.end || "",
    deadline: values.deadline || "",
    comments: values.comments
  };
}

export function upsertTask(tasks, task) {
  return tasks.some(item => item.id === task.id)
    ? tasks.map(item => item.id === task.id ? task : item)
    : [...tasks, task];
}

export function updateTaskStatus(task, status) {
  return { ...task, status };
}

export function updateTaskComment(task, index, done) {
  return {
    ...task,
    comments: task.comments.map((comment, commentIndex) =>
      commentIndex === index ? { ...comment, done } : comment)
  };
}

export function updateTaskArchive(task, archive) {
  return { ...task, archive };
}

export function removeTask(tasks, id) {
  return tasks.filter(task => task.id !== id);
}

export function archiveTask(tasks, id) {
  return tasks.map(task => task.id === id ? { ...task, archive: true, status: "done" } : task);
}

export function validateTaskDates({ start, end, deadline }) {
  let endMessage = "";
  if (start && !end) {
    endMessage = "Indiquez aussi une date de fin.";
  } else if (start && end && end < start) {
    endMessage = "La date de fin doit être après la date de début.";
  } else if (end && deadline && end > deadline) {
    endMessage = "La date de fin ne peut pas dépasser la deadline.";
  }
  return {
    startMessage: end && !start ? "Indiquez aussi une date de début." : "",
    endMessage
  };
}

function parseDate(value) {
  const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
}

function formatDate(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function getAgendaIndex(tasks) {
  const index = {};
  for (const task of tasks) {
    if (task.archive === true) continue;
    const start = parseDate(task.start);
    const end = parseDate(task.end);
    const deadline = parseDate(task.deadline);
    const dates = new Set();

    if (start && end) {
      const [first, last] = start <= end ? [start, end] : [end, start];
      for (let date = first; date <= last; date = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)) {
        dates.add(formatDate(date));
      }
    } else if (start || end) {
      dates.add(formatDate(start || end));
    }
    if (deadline) dates.add(formatDate(deadline));
    if (dates.size === 0) continue;

    const category = /^pro/i.test(String(task.category || "")) ? "pro" : "perso";
    const title = task.name || task.text || "(sans titre)";
    const priority = ["urgent", "moyen", "standard"].includes(task.priority) ? task.priority : "standard";
    const deadlineKey = deadline && formatDate(deadline);
    for (const date of dates) {
      (index[date] ||= []).push({ title, cat: category, priority, isDeadline: date === deadlineKey });
    }
  }
  return index;
}
