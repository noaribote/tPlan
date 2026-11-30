import { getAgendaIndex } from "../../controller/tache.js";
import { onTasksChanged, readData } from "../../controller/app-data.js";

// Cet ordre permet de passer de la semaine au mois, puis à l’année.
const CALENDAR_VIEWS = ["week", "month", "year"];
const VIEW_LABELS = { week: "Semaine", month: "Mois", year: "Année" };
const WEEKDAY_INITIALS = ["L", "M", "M", "J", "V", "S", "D"];
const WEEKDAY_LABELS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const calendarState = { view: "month", date: new Date() };
const calendarElement = document.getElementById("calendar");
const calendarScrollbar = document.getElementById("calendar-scrollbar");
const scrollbarThumb = document.getElementById("calendar-scrollbar-thumb");
let savedTasks = [];
let scrollbarDrag = null;

/**
 * Écrit un nombre sur au moins deux caractères en ajoutant un zéro si nécessaire.
 * @param {number} number - Nombre à présenter sur deux caractères.
 * @returns {string} Nombre complété par un zéro si nécessaire.
 */
function padTwoDigits(number) {
  return String(number).padStart(2, "0");
}

/**
 * Transforme une date locale en clé année-mois-jour pour le calendrier.
 * @param {Date} date - Date locale de référence.
 * @returns {string} Clé de date au format année-mois-jour.
 */
function formatCalendarDate(date) {
  const year = date.getFullYear();
  const month = padTwoDigits(date.getMonth() + 1);
  const day = padTwoDigits(date.getDate());

  return year + "-" + month + "-" + day;
}

/**
 * Lit une clé année-mois-jour et construit la date locale correspondante.
 * @param {string} dateText - Texte de la date à convertir ou à afficher.
 * @returns {Date|null} Date locale, ou null si le texte n’est pas reconnu.
 */
function parseCalendarDate(dateText) {
  if (!dateText) {
    return null;
  }

  // On extrait année, mois et jour pour construire une date locale.
  const dateParts = String(dateText).match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (!dateParts) {
    return null;
  }

  return new Date(Number(dateParts[1]), Number(dateParts[2]) - 1, Number(dateParts[3]));
}

/**
 * Construit une nouvelle date décalée du nombre de jours demandé.
 * @param {Date} date - Date locale de référence.
 * @param {number} dayCount - Nombre de jours à ajouter ou à retrancher.
 * @returns {Date} Nouvelle date décalée du nombre de jours demandé.
 */
function addDays(date, dayCount) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + dayCount);
}

/**
 * Retrouve le lundi de la semaine contenant la date indiquée.
 * @param {Date} date - Date locale de référence.
 * @returns {Date} Lundi de la semaine de référence.
 */
function getMonday(date) {
  // getDay() commence au dimanche ; ce calcul compte les jours depuis le lundi.
  const daysSinceMonday = (date.getDay() + 6) % 7;

  return addDays(date, -daysSinceMonday);
}

/**
 * Obtient le nom français d’un mois pour l’année indiquée.
 * @param {number} year - Année du calendrier.
 * @param {number} monthIndex - Indice du mois, de 0 pour janvier à 11 pour décembre.
 * @returns {string} Nom du mois en français.
 */
function getMonthName(year, monthIndex) {
  return new Date(year, monthIndex, 1).toLocaleDateString("fr-FR", { month: "long" });
}

/**
 * Sélectionne les tâches du jour dont la catégorie est cochée dans les filtres.
 * @param {Object} tasksByDate - Tâches du calendrier regroupées par date.
 * @param {string} dateKey - Date recherchée au format année-mois-jour.
 * @returns {Object[]} Tâches dont la catégorie est visible.
 */
function getVisibleTasks(tasksByDate, dateKey) {
  const showProfessional = document.getElementById("chk-pro").checked;
  const showPersonal = document.getElementById("chk-perso").checked;
  const dayTasks = tasksByDate[dateKey] || [];
  const visibleTasks = [];

  for (let taskIndex = 0; taskIndex < dayTasks.length; taskIndex++) {
    const task = dayTasks[taskIndex];

    if (task.cat === "pro") {
      if (showProfessional) {
        visibleTasks.push(task);
      }
    } else if (showPersonal) {
      visibleTasks.push(task);
    }
  }

  return visibleTasks;
}

/**
 * Remplace les caractères HTML spéciaux pour afficher un texte sans interpréter ses balises.
 * @param {*} value - Valeur à convertir en texte HTML sûr.
 * @returns {string} Texte dont les caractères HTML spéciaux sont échappés.
 */
function escapeHtml(value) {
  const text = String(value);
  let escapedText = "";

  // Les titres sont insérés dans du HTML : les caractères spéciaux doivent être échappés.
  for (let characterIndex = 0; characterIndex < text.length; characterIndex++) {
    const character = text[characterIndex];

    if (character === "&") {
      escapedText += "&amp;";
    } else if (character === "<") {
      escapedText += "&lt;";
    } else if (character === ">") {
      escapedText += "&gt;";
    } else if (character === '"') {
      escapedText += "&quot;";
    } else {
      escapedText += character;
    }
  }

  return escapedText;
}

/**
 * Construit le HTML d’une tâche du calendrier avec son titre échappé et ses indicateurs.
 * @param {Object} task - Tâche concernée par le traitement.
 * @returns {string} Fragment HTML de la tâche.
 */
function createTaskHtml(task) {
  let deadlineClass = "";
  let deadlineTitle = "";
  let deadlineLabel = "";
  let categoryLabel = "Perso";

  if (task.isDeadline) {
    deadlineClass = " deadline";
    deadlineTitle = " — Échéance";
    deadlineLabel = '<span class="deadline-label">Échéance</span>';
  }

  if (task.cat === "pro") {
    categoryLabel = "Pro";
  }

  const taskTitle = escapeHtml(task.title);
  let taskHtml = '<div class="task priority-' + task.priority + deadlineClass + '"';
  taskHtml += ' title="' + taskTitle + " — Priorité : " + task.priority + deadlineTitle + '">';
  taskHtml += '<div class="task-markers">';
  taskHtml += '<span class="priority-square" aria-label="Priorité : ' + task.priority + '"></span>';
  taskHtml += '<span class="category-badge ' + task.cat + '">' + categoryLabel + "</span></div>";
  taskHtml += '<span class="task-title">' + taskTitle + "</span>";
  taskHtml += deadlineLabel + "</div>";

  return taskHtml;
}

/**
 * Réunit le HTML des tâches visibles à une date donnée.
 * @param {Object} tasksByDate - Tâches du calendrier regroupées par date.
 * @param {string} dateKey - Date recherchée au format année-mois-jour.
 * @returns {string} Fragments HTML des tâches du jour.
 */
function createDayTasksHtml(tasksByDate, dateKey) {
  const visibleTasks = getVisibleTasks(tasksByDate, dateKey);
  let tasksHtml = "";

  for (let taskIndex = 0; taskIndex < visibleTasks.length; taskIndex++) {
    tasksHtml += createTaskHtml(visibleTasks[taskIndex]);
  }

  return tasksHtml;
}

/**
 * Construit les cases d’un mois avec ses semaines complètes et ses tâches visibles.
 * @param {number} year - Année du calendrier.
 * @param {number} monthIndex - Indice du mois, de 0 pour janvier à 11 pour décembre.
 * @param {Object} tasksByDate - Tâches du calendrier regroupées par date.
 * @param {string} todayKey - Date du jour au format année-mois-jour.
 * @returns {string} Grille HTML du mois.
 */
function createMonthHtml(year, monthIndex, tasksByDate, todayKey) {
  const firstDay = new Date(year, monthIndex, 1);
  const firstMonday = getMonday(firstDay);
  const dayOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const weekCount = Math.ceil((dayOffset + daysInMonth) / 7);
  let cellsHtml = "";

  for (let dayIndex = 0; dayIndex < weekCount * 7; dayIndex++) {
    const date = addDays(firstMonday, dayIndex);
    const dateKey = formatCalendarDate(date);
    let cellClass = "cell";

    if (date.getMonth() !== monthIndex) {
      cellClass += " other";
    }

    if (dateKey === todayKey) {
      cellClass += " today";
    }

    cellsHtml += '<div class="' + cellClass + '" data-date="' + dateKey + '">';
    cellsHtml += '<span class="num">' + date.getDate() + "</span>";
    cellsHtml += createDayTasksHtml(tasksByDate, dateKey) + "</div>";
  }

  let weekdaysHtml = "";

  for (let dayIndex = 0; dayIndex < WEEKDAY_LABELS.length; dayIndex++) {
    weekdaysHtml += "<div>" + WEEKDAY_LABELS[dayIndex] + "</div>";
  }

  return '<div class="month-view"><div class="dow-row">' + weekdaysHtml +
    '</div><div class="grid">' + cellsHtml + "</div></div>";
}

/**
 * Construit les sept colonnes de la semaine et les tâches de chaque journée.
 * @param {Date} monday - Premier jour de la semaine à afficher.
 * @param {Object} tasksByDate - Tâches du calendrier regroupées par date.
 * @param {string} todayKey - Date du jour au format année-mois-jour.
 * @returns {string} Colonnes HTML de la semaine.
 */
function createWeekHtml(monday, tasksByDate, todayKey) {
  let daysHtml = "";

  for (let dayIndex = 0; dayIndex < 7; dayIndex++) {
    const date = addDays(monday, dayIndex);
    const dateKey = formatCalendarDate(date);
    const dayName = date.toLocaleDateString("fr-FR", { weekday: "long" });
    let dayClass = "day-col";

    if (dateKey === todayKey) {
      dayClass += " today";
    }

    daysHtml += '<div class="' + dayClass + '" data-date="' + dateKey + '">';
    daysHtml += '<div class="head">' + dayName + "<b>" + date.getDate() + "</b></div>";
    daysHtml += createDayTasksHtml(tasksByDate, dateKey) + "</div>";
  }

  return '<div class="week-view">' + daysHtml + "</div>";
}

/**
 * Construit un petit mois de la vue annuelle avec les points des catégories visibles.
 * @param {number} year - Année du calendrier.
 * @param {number} monthIndex - Indice du mois, de 0 pour janvier à 11 pour décembre.
 * @param {Object} tasksByDate - Tâches du calendrier regroupées par date.
 * @param {string} todayKey - Date du jour au format année-mois-jour.
 * @returns {string} Petit calendrier HTML du mois.
 */
function createMiniMonthHtml(year, monthIndex, tasksByDate, todayKey) {
  const firstDay = new Date(year, monthIndex, 1);
  const dayOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  let daysHtml = "";

  for (let emptyDay = 0; emptyDay < dayOffset; emptyDay++) {
    daysHtml += "<div></div>";
  }

  for (let dayNumber = 1; dayNumber <= daysInMonth; dayNumber++) {
    const dateKey = year + "-" + padTwoDigits(monthIndex + 1) + "-" + padTwoDigits(dayNumber);
    const visibleTasks = getVisibleTasks(tasksByDate, dateKey);
    let hasProfessionalTasks = false;
    let hasPersonalTasks = false;

    for (let taskIndex = 0; taskIndex < visibleTasks.length; taskIndex++) {
      if (visibleTasks[taskIndex].cat === "pro") {
        hasProfessionalTasks = true;
      } else if (visibleTasks[taskIndex].cat === "perso") {
        hasPersonalTasks = true;
      }
    }

    let categoryDots = "";

    if (hasProfessionalTasks) {
      categoryDots += '<span class="dot pro"></span>';
    }

    if (hasPersonalTasks) {
      categoryDots += '<span class="dot perso"></span>';
    }

    let dayClass = "d";

    if (dateKey === todayKey) {
      dayClass += " today";
    }

    daysHtml += '<div class="' + dayClass + '">' + dayNumber;
    daysHtml += '<div class="dots">' + categoryDots + "</div></div>";
  }

  let weekdaysHtml = "";

  for (let dayIndex = 0; dayIndex < WEEKDAY_INITIALS.length; dayIndex++) {
    weekdaysHtml += "<div>" + WEEKDAY_INITIALS[dayIndex] + "</div>";
  }

  const monthKey = year + "-" + padTwoDigits(monthIndex + 1) + "-01";

  return '<div class="mini" data-date="' + monthKey + '"><h3>' + getMonthName(year, monthIndex) +
    '</h3><div class="dow-row">' + weekdaysHtml + '</div><div class="grid">' + daysHtml + "</div></div>";
}

/**
 * Reconstruit la vue active, son titre et ses commandes à partir des tâches chargées.
 */
function renderCalendar() {
  const tasksByDate = getAgendaIndex(savedTasks);
  const year = calendarState.date.getFullYear();
  const monthIndex = calendarState.date.getMonth();
  const todayKey = formatCalendarDate(new Date());

  if (calendarState.view === "year") {
    document.getElementById("title").textContent = year;
    let monthsHtml = "";

    for (let currentMonth = 0; currentMonth < 12; currentMonth++) {
      monthsHtml += createMiniMonthHtml(year, currentMonth, tasksByDate, todayKey);
    }

    calendarElement.innerHTML = '<div class="year-view">' + monthsHtml + "</div>";
  } else if (calendarState.view === "month") {
    document.getElementById("title").textContent = getMonthName(year, monthIndex) + " " + year;
    calendarElement.innerHTML = createMonthHtml(year, monthIndex, tasksByDate, todayKey);
  } else {
    const monday = getMonday(calendarState.date);
    const sunday = addDays(monday, 6);
    const mondayLabel = monday.getDate() + " " + getMonthName(monday.getFullYear(), monday.getMonth());
    const sundayLabel = sunday.getDate() + " " + getMonthName(sunday.getFullYear(), sunday.getMonth());
    document.getElementById("title").textContent = mondayLabel + " – " + sundayLabel + " " + sunday.getFullYear();
    calendarElement.innerHTML = createWeekHtml(monday, tasksByDate, todayKey);
  }

  document.getElementById("view-label").textContent = VIEW_LABELS[calendarState.view];
  const viewIndex = CALENDAR_VIEWS.indexOf(calendarState.view);
  document.getElementById("zoom-in").disabled = viewIndex === 0;
  document.getElementById("zoom-out").disabled = viewIndex === CALENDAR_VIEWS.length - 1;
  calendarElement.classList.toggle("compact-tasks", calendarState.view === "month");

  // Attendre le prochain affichage permet de mesurer les nouvelles dimensions.
  requestAnimationFrame(updateCalendarScrollbar);
}

// La barre de défilement reste visible même si le système masque ses barres habituelles.
/**
 * Ajuste le curseur de défilement à la hauteur et à la position du calendrier.
 */
function updateCalendarScrollbar() {
  if (!calendarElement || !calendarScrollbar || !scrollbarThumb) {
    return;
  }

  const trackHeight = calendarScrollbar.clientHeight;
  const contentHeight = calendarElement.scrollHeight;

  if (!trackHeight) {
    return;
  }

  calendarScrollbar.hidden = false;
  const hasOverflow = contentHeight > calendarElement.clientHeight + 1;
  let thumbHeight = trackHeight;
  let scrollRange = 1;

  if (hasOverflow) {
    const visibleRatio = calendarElement.clientHeight / contentHeight;
    thumbHeight = Math.min(trackHeight, Math.max(24, trackHeight * visibleRatio));
    scrollRange = contentHeight - calendarElement.clientHeight;
  }

  const maximumThumbTop = trackHeight - thumbHeight;
  const thumbTop = maximumThumbTop * calendarElement.scrollTop / scrollRange;
  scrollbarThumb.style.height = thumbHeight + "px";
  scrollbarThumb.style.transform = "translateY(" + thumbTop + "px)";
}

calendarElement.addEventListener("scroll", updateCalendarScrollbar, { passive: true });
new ResizeObserver(updateCalendarScrollbar).observe(calendarElement);
new ResizeObserver(updateCalendarScrollbar).observe(calendarScrollbar);

/** Mémorise le point de départ du déplacement du curseur de défilement. */
scrollbarThumb.addEventListener("pointerdown", function (event) {
  event.preventDefault();
  scrollbarDrag = { pointerY: event.clientY, scrollTop: calendarElement.scrollTop };
  scrollbarThumb.setPointerCapture(event.pointerId);
});

/** Déplace le calendrier en proportion du mouvement du curseur. */
scrollbarThumb.addEventListener("pointermove", function (event) {
  if (!scrollbarDrag) {
    return;
  }

  const availableTravel = calendarScrollbar.clientHeight - scrollbarThumb.offsetHeight;

  if (availableTravel > 0) {
    const pointerMovement = event.clientY - scrollbarDrag.pointerY;
    const contentTravel = calendarElement.scrollHeight - calendarElement.clientHeight;
    calendarElement.scrollTop = scrollbarDrag.scrollTop + pointerMovement * contentTravel / availableTravel;
  }
});

/**
 * Termine le déplacement du curseur en effaçant sa position de départ.
 */
function stopScrollbarDrag() {
  scrollbarDrag = null;
}

scrollbarThumb.addEventListener("pointerup", stopScrollbarDrag);
scrollbarThumb.addEventListener("pointercancel", stopScrollbarDrag);

/** Fait défiler le calendrier vers la zone de piste sélectionnée. */
calendarScrollbar.addEventListener("pointerdown", function (event) {
  if (event.target === scrollbarThumb) {
    return;
  }

  const thumbRectangle = scrollbarThumb.getBoundingClientRect();
  const thumbCenter = thumbRectangle.top + scrollbarThumb.offsetHeight / 2;
  let direction = 1;

  if (event.clientY < thumbCenter) {
    direction = -1;
  }

  calendarElement.scrollBy({ top: direction * calendarElement.clientHeight * 0.85, behavior: "smooth" });
});

/**
 * Avance ou recule la date affichée selon la vue semaine, mois ou année.
 * @param {number} direction - Sens du déplacement ou du changement de vue.
 */
function shiftCalendar(direction) {
  const currentDate = calendarState.date;

  if (calendarState.view === "week") {
    calendarState.date = addDays(currentDate, 7 * direction);
  } else if (calendarState.view === "month") {
    calendarState.date = new Date(currentDate.getFullYear(), currentDate.getMonth() + direction, 1);
  } else {
    calendarState.date = new Date(currentDate.getFullYear() + direction, currentDate.getMonth(), 1);
  }

  renderCalendar();
}

/**
 * Change la précision du calendrier et peut centrer la vue sur la date choisie.
 * @param {number} direction - Sens du déplacement ou du changement de vue.
 * @param {string} targetDateKey - Date à cibler si le zoom porte sur un jour ou un mois précis.
 */
function zoomCalendar(direction, targetDateKey) {
  const currentViewIndex = CALENDAR_VIEWS.indexOf(calendarState.view);
  const nextViewIndex = currentViewIndex - direction;

  if (nextViewIndex < 0 || nextViewIndex >= CALENDAR_VIEWS.length) {
    return;
  }

  const targetDate = parseCalendarDate(targetDateKey);

  if (targetDate) {
    calendarState.date = targetDate;
  }

  calendarState.view = CALENDAR_VIEWS[nextViewIndex];
  renderCalendar();
}

/** Affiche la période précédente du calendrier. */
document.getElementById("prev").onclick = function () {
  shiftCalendar(-1);
};

/** Affiche la période suivante du calendrier. */
document.getElementById("next").onclick = function () {
  shiftCalendar(1);
};

/** Replace le calendrier sur la date du jour. */
document.getElementById("today").onclick = function () {
  calendarState.date = new Date();
  renderCalendar();
};

/** Affiche une vue plus détaillée du calendrier. */
document.getElementById("zoom-in").onclick = function () {
  zoomCalendar(1);
};

/** Affiche une vue plus générale du calendrier. */
document.getElementById("zoom-out").onclick = function () {
  zoomCalendar(-1);
};

document.getElementById("chk-pro").onchange = renderCalendar;
document.getElementById("chk-perso").onchange = renderCalendar;

/** Zoome sur le mois ou le jour sélectionné dans le calendrier. */
calendarElement.addEventListener("click", function (event) {
  const dateElement = event.target.closest("[data-date]");

  if (dateElement && calendarState.view !== "week") {
    zoomCalendar(1, dateElement.dataset.date);
  }
});

const desktopPointer = window.matchMedia("(hover: hover) and (pointer: fine)");
let lastWheelTime = 0;

/** Change le zoom à la molette sur ordinateur en espaçant les changements de vue. */
calendarElement.addEventListener("wheel", function (event) {
  if (!desktopPointer.matches) {
    return;
  }

  event.preventDefault();
  const currentTime = Date.now();

  // On espace les changements de vue pour éviter de traverser les trois vues d’un coup.
  if (currentTime - lastWheelTime < 350 || Math.abs(event.deltaY) < 4) {
    return;
  }

  lastWheelTime = currentTime;
  const dateElement = event.target.closest("[data-date]");
  let targetDateKey = null;
  let zoomDirection = -1;

  if (dateElement) {
    targetDateKey = dateElement.dataset.date;
  }

  if (event.deltaY < 0) {
    zoomDirection = 1;
  }

  zoomCalendar(zoomDirection, targetDateKey);
}, { passive: false });

/**
 * Prépare les tâches reçues pour le calendrier, y compris les anciens objets de données.
 * @param {Object[]} tasks - Tâches à traiter.
 */
function setSavedTasks(tasks) {
  if (Array.isArray(tasks)) {
    savedTasks = tasks;
  } else {
    // Compatibilité avec les anciennes données enregistrées sous forme d’objet.
    savedTasks = Object.values(tasks || {});
  }
}

let receivedTaskUpdate = false;

/** Actualise le calendrier avec la dernière liste de tâches sauvegardées. */
onTasksChanged(function (tasks) {
  receivedTaskUpdate = true;
  setSavedTasks(tasks);
  renderCalendar();
});

/** Affiche les tâches chargées si aucune notification plus récente n’est arrivée. */
readData("tasks").then(function (tasks) {
  // Une notification plus récente doit garder la priorité sur la lecture de démarrage.
  if (receivedTaskUpdate) {
    return;
  }

  setSavedTasks(tasks);
  renderCalendar();
});
