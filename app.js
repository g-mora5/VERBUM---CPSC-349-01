/* app.js - Script shared by every page. All data is saved in the browser (localStorage). */

const KEY = "verbum-data";
const INTERVALS = [0, 1, 3, 7, 14, 30]; // days until the next review
const DEFAULT_SETTINGS = { name: "", goal: 30, newPerDay: 10, timer: true, shuffle: false, reminder: true };

const el = (id) => document.getElementById(id);

function esc(text) {
  return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function dateString(offset) {
  const d = new Date();
  d.setDate(d.getDate() + (offset || 0));
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function daysUntil(dateStr) {
  return Math.round((new Date(dateStr) - new Date(dateString(0))) / 86400000);
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
}

/* Saving and loading */
function newCard(front, back) {
  return { id: newId(), front: front, back: back, box: 0, reps: 0, due: dateString(0) };
}

function sampleData() {
  const bio = [
    ["Mitochondria", "Produces most of the cell's energy (ATP)."],
    ["Nucleus", "Stores the cell's DNA."],
    ["Ribosome", "Builds proteins from amino acids."],
    ["Lysosome", "Breaks down waste with enzymes."],
    ["Golgi apparatus", "Sorts and packages proteins for shipping."],
    ["Rough ER", "Covered in ribosomes; makes proteins for export."]
  ];
  const spanish = [
    ["hablar", "to speak"],
    ["comer", "to eat"],
    ["vivir", "to live"],
    ["tener", "to have"],
    ["ser", "to be (permanent)"],
    ["estar", "to be (temporary)"]
  ];
  return {
    sets: [
      { id: newId(), title: "Cell Structures", subject: "Biology", cards: bio.map((c) => newCard(c[0], c[1])) },
      { id: newId(), title: "Spanish Verbs", subject: "Languages", cards: spanish.map((c) => newCard(c[0], c[1])) }
    ],
    settings: Object.assign({}, DEFAULT_SETTINGS),
    history: {}
  };
}

function saveData(d) {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch (e) {
  }
}

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && Array.isArray(saved.sets)) {
      saved.settings = Object.assign({}, DEFAULT_SETTINGS, saved.settings);
      saved.history = saved.history || {};
      return saved;
    }
  } catch (e) {
  }
  const fresh = sampleData();
  saveData(fresh);
  return fresh;
}

const data = loadData();

/* Card and set info */
const isDue = (card) => card.due <= dateString(0);
const isMastered = (card) => card.box >= 3;
const dueCount = (set) => set.cards.filter(isDue).length;

function masteryPercent(set) {
  if (!set.cards.length) return 0;
  return Math.round((100 * set.cards.filter(isMastered).length) / set.cards.length);
}

function statusOf(card) {
  if (card.reps === 0) return "New";
  return isMastered(card) ? "Mastered" : "Learning";
}

function nextReview(card) {
  const d = daysUntil(card.due);
  if (d <= 0) return "today";
  return d === 1 ? "tomorrow" : "in " + d + " days";
}

function allCards() {
  const list = [];
  data.sets.forEach((set) => set.cards.forEach((card) => list.push(card)));
  return list;
}

/* Spaced repetition System for proper Learning */
function schedule(card, rating) {
  let box = card.box;
  if (rating === "again") box = 0;
  else if (rating === "hard") box = Math.max(1, box);
  else if (rating === "good") box = Math.max(2, box + 1);
  else box = Math.max(3, box + 2);
  box = Math.min(box, INTERVALS.length - 1);
  const days = rating === "hard" ? 1 : INTERVALS[box];
  return { box: box, days: days };
}

function dayStats(offset) {
  return data.history[dateString(offset)] || { reviewed: 0, correct: 0, news: 0 };
}

function streak() {
  let count = 0;
  let offset = dayStats(0).reviewed > 0 ? 0 : -1;
  while (dayStats(offset).reviewed > 0) {
    count++;
    offset--;
  }
  return count;
}

function totals() {
  let reviewed = 0;
  let correct = 0;
  for (const day in data.history) {
    reviewed += data.history[day].reviewed;
    correct += data.history[day].correct;
  }
  return { reviewed: reviewed, accuracy: reviewed ? Math.round((100 * correct) / reviewed) + "%" : "—" };
}

/* HTML */
function setCardHTML(set, buttonText, href) {
  return (
    '<div class="card">' +
    "<h3>" + esc(set.title) + "</h3>" +
    "<p>" + esc(set.subject) + " · " + set.cards.length + " cards · " + dueCount(set) + " due</p>" +
    '<div class="bar"><span style="width: ' + masteryPercent(set) + '%;"></span></div>' +
    '<a href="' + href + '" class="btn">' + buttonText + "</a>" +
    "</div>"
  );
}

/* Home */
function initHome() {
  const s = data.settings;
  if (s.name) el("greeting").textContent = "Welcome back, " + s.name + "! Ready to study?";

  el("due").textContent = data.sets.reduce((n, set) => n + dueCount(set), 0);
  el("streak").textContent = streak();
  el("accuracy").textContent = totals().accuracy;

  const done = dayStats(0).reviewed;
  if (done >= s.goal) {
    el("goal").textContent = "Daily goal reached: " + done + " of " + s.goal + " cards reviewed. Nice work!";
  } else if (s.reminder) {
    el("goal").textContent = "Reminder: you have reviewed " + done + " of " + s.goal + " cards today.";
  } else {
    el("goal").hidden = true;
  }

  const first = data.sets.slice(0, 3);
  el("sets").innerHTML = first.length
    ? first.map((set) => setCardHTML(set, "Study", "study.html?set=" + set.id)).join("")
    : '<p>You have no sets yet. <a href="create.html">Create your first set</a>.</p>';
}

/* LIBRARY */
function initLibrary() {
  el("count").textContent = data.sets.length + " sets · " + allCards().length + " cards";

  function show() {
    const q = el("search").value.trim().toLowerCase();
    const found = data.sets.filter((set) => (set.title + " " + set.subject).toLowerCase().includes(q));
    el("sets").innerHTML = found.length
      ? found.map((set) => setCardHTML(set, "Open", "set.html?id=" + set.id)).join("")
      : '<p>No sets found. <a href="create.html">Create one</a>.</p>';
  }

  el("search").addEventListener("input", show);
  el("search-form").addEventListener("submit", (e) => e.preventDefault());
  show();
}

/* Create and edit */
function initCreate() {
  const editing = data.sets.find((set) => set.id === new URLSearchParams(location.search).get("id"));
  const box = el("cards");

  function addRow(card) {
    const row = document.createElement("div");
    row.className = "row card-row";
    row.dataset.id = card ? card.id : "";
    row.innerHTML =
      '<div style="flex:1;"><label>Front<input type="text" class="front" placeholder="Term"></label></div>' +
      '<div style="flex:1;"><label>Back<input type="text" class="back" placeholder="Definition"></label></div>' +
      '<button type="button" class="btn btn-outline remove">Remove</button>';
    if (card) {
      row.querySelector(".front").value = card.front;
      row.querySelector(".back").value = card.back;
    }
    box.appendChild(row);
  }

  if (editing) {
    el("page-title").textContent = "Edit Set";
    document.title = "Edit Set — Verbum";
    el("title").value = editing.title;
    el("subject").value = editing.subject;
    editing.cards.forEach((card) => addRow(card));
  } else {
    addRow();
    addRow();
    addRow();
  }

  el("add-card").addEventListener("click", () => addRow());

  box.addEventListener("click", (e) => {
    if (!e.target.classList.contains("remove")) return;
    if (box.children.length > 1) e.target.closest(".card-row").remove();
    else e.target.closest(".card-row").querySelectorAll("input").forEach((input) => (input.value = ""));
  });

  function showError(message) {
    el("error").textContent = message;
    el("error").hidden = false;
  }

  el("set-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const title = el("title").value.trim();
    const cards = [];
    let incomplete = false;

    box.querySelectorAll(".card-row").forEach((row) => {
      const front = row.querySelector(".front").value.trim();
      const back = row.querySelector(".back").value.trim();
      if (!front && !back) return;
      if (!front || !back) {
        incomplete = true;
        return;
      }
      const old = editing && editing.cards.find((c) => c.id === row.dataset.id);
      cards.push(old ? Object.assign(old, { front: front, back: back }) : newCard(front, back));
    });

    if (!title) return showError("Please give your set a title.");
    if (incomplete) return showError("Every card needs both a front and a back. Fill them in or remove the card.");
    if (!cards.length) return showError("Add at least one card.");

    let set = editing;
    if (editing) {
      editing.title = title;
      editing.subject = el("subject").value;
      editing.cards = cards;
    } else {
      set = { id: newId(), title: title, subject: el("subject").value, cards: cards };
      data.sets.push(set);
    }
    saveData(data);
    location.href = "set.html?id=" + set.id;
  });
}

function initSet() {
  const set = data.sets.find((s) => s.id === new URLSearchParams(location.search).get("id"));
  if (!set) {
    document.querySelector("main").innerHTML = '<h1>Set not found</h1><p><a href="library.html">← Back to My Sets</a></p>';
    return;
  }

  document.title = set.title + " — Verbum";
  el("title").textContent = set.title;
  el("info").textContent =
    set.subject + " · " + set.cards.length + " cards · " + masteryPercent(set) + "% mastered · " + dueCount(set) + " due";
  el("study-btn").href = "study.html?set=" + set.id;
  el("edit-btn").href = "create.html?id=" + set.id;

  el("rows").innerHTML = set.cards
    .map(
      (c) =>
        "<tr><td>" + esc(c.front) + "</td><td>" + esc(c.back) + "</td><td>" + statusOf(c) + "</td><td>" + nextReview(c) + "</td></tr>"
    )
    .join("");

  el("delete-btn").addEventListener("click", () => {
    if (confirm('Delete "' + set.title + '"? This cannot be undone.')) {
      data.sets = data.sets.filter((s) => s.id !== set.id);
      saveData(data);
      location.href = "library.html";
    }
  });
}

/* Study Mode */
function initStudy() {
  const params = new URLSearchParams(location.search);
  const setId = params.get("set");
  const studyAll = params.get("all") === "1";
  const s = data.settings;

  const sets = setId ? data.sets.filter((set) => set.id === setId) : data.sets;
  const pool = [];
  sets.forEach((set) => set.cards.forEach((card) => pool.push(card)));
  if (setId && sets.length) el("title").textContent = sets[0].title;

  const newLeft = s.newPerDay - dayStats(0).news;
  let newSeen = 0;
  const queue = pool.filter((card) => studyAll || (isDue(card) && (card.reps > 0 || ++newSeen <= newLeft)));
  if (s.shuffle) shuffle(queue);

  if (!queue.length) {
    el("session").hidden = true;
    el("empty").hidden = false;
    if (!pool.length) {
      el("empty").innerHTML = '<p>There are no cards to study yet.</p><p><a class="btn" href="create.html">Create a set</a></p>';
    } else {
      const link = "study.html?" + (setId ? "set=" + setId + "&" : "") + "all=1";
      const reason = pool.some(isDue)
        ? "You have reached today's new-card limit (you can change it in Settings)."
        : "No cards are due right now.";
      el("empty").innerHTML =
        "<h2>You're all caught up!</h2><p>" + reason + "</p>" +
        '<p><a class="btn" href="' + link + '">Study all cards anyway</a> <a class="btn btn-outline" href="library.html">My Sets</a></p>';
    }
    return;
  }

  const total = queue.length;
  let finished = 0;
  let reviewed = 0;
  let correct = 0;

  /* Timer */
  const startTime = Date.now();
  let timerId = null;
  function tick() {
    const sec = Math.floor((Date.now() - startTime) / 1000);
    el("timer").textContent = "· " + Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
  }
  if (s.timer) {
    tick();
    timerId = setInterval(tick, 1000);
  }

  const labels = { again: "Again", hard: "Hard", good: "Good", easy: "Easy" };

  function showCard() {
    const card = queue[0];
    el("flip").checked = false;
    el("front").textContent = card.front;
    el("back").textContent = card.back;
    el("count").textContent = "Card " + (finished + 1) + " of " + total;
    el("bar").style.width = Math.round((100 * finished) / total) + "%";
    document.querySelectorAll("[data-rating]").forEach((btn) => {
      const days = schedule(card, btn.dataset.rating).days;
      const when = days === 0 ? "again soon" : days === 1 ? "1 day" : days + " days";
      btn.innerHTML = labels[btn.dataset.rating] + "<br><small>" + when + "</small>";
    });
  }

  function finish() {
    clearInterval(timerId);
    el("session").hidden = true;
    el("done").hidden = false;
    el("summary").textContent =
      "You reviewed " + reviewed + " cards and recalled " + Math.round((100 * correct) / reviewed) + "% of them.";
  }

  function rate(rating) {
    const card = queue.shift();
    const key = dateString(0);
    if (!data.history[key]) data.history[key] = { reviewed: 0, correct: 0, news: 0 };
    const day = data.history[key];

    if (card.reps === 0) day.news++;
    card.reps++;
    day.reviewed++;
    reviewed++;
    if (rating !== "again") {
      day.correct++;
      correct++;
    }

    const next = schedule(card, rating);
    card.box = next.box;
    card.due = dateString(next.days);

    if (rating === "again") queue.push(card);
    else finished++;

    saveData(data);
    if (queue.length) showCard();
    else finish();
  }

  document.querySelectorAll("[data-rating]").forEach((btn) => {
    btn.addEventListener("click", () => rate(btn.dataset.rating));
  });

  showCard();
}

/* Progress */
function initProgress() {
  const t = totals();
  el("streak").textContent = streak();
  el("reviewed").textContent = t.reviewed;
  el("accuracy").textContent = t.accuracy;

  const goal = data.settings.goal;
  const done = dayStats(0).reviewed;
  el("goal-text").textContent = done + " of " + goal + " cards reviewed today";
  el("goal-bar").style.width = Math.min(100, Math.round((100 * done) / goal)) + "%";

  el("mastery").innerHTML = data.sets.length
    ? data.sets
        .map(
          (set) =>
            "<p>" + esc(set.title) + " — " + masteryPercent(set) + "%</p>" +
            '<div class="bar"><span style="width: ' + masteryPercent(set) + '%;"></span></div>'
        )
        .join("")
    : "<p>No sets yet.</p>";

  const days = allCards().map((card) => daysUntil(card.due));
  const count = (test) => days.filter(test).length;
  el("upcoming").innerHTML =
    "<p>Today: " + count((d) => d <= 0) + " cards</p>" +
    "<p>Tomorrow: " + count((d) => d === 1) + " cards</p>" +
    "<p>In 2–7 days: " + count((d) => d >= 2 && d <= 7) + " cards</p>" +
    "<p>Later: " + count((d) => d > 7) + " cards</p>";
}

/* Settings */
function initSettings() {
  const s = data.settings;
  el("goal").value = s.goal;
  el("new").value = s.newPerDay;
  el("name").value = s.name;
  el("timer").checked = s.timer;
  el("shuffle").checked = s.shuffle;
  el("reminder").checked = s.reminder;

  function say(message) {
    el("message").textContent = message;
    el("message").hidden = false;
  }

  el("settings-form").addEventListener("submit", (e) => {
    e.preventDefault();
    s.goal = Math.max(1, parseInt(el("goal").value, 10) || 30);
    s.newPerDay = Math.max(0, parseInt(el("new").value, 10) || 0);
    s.name = el("name").value.trim();
    s.timer = el("timer").checked;
    s.shuffle = el("shuffle").checked;
    s.reminder = el("reminder").checked;
    saveData(data);
    el("goal").value = s.goal;
    el("new").value = s.newPerDay;
    say("Settings saved.");
  });

  el("reset-btn").addEventListener("click", () => {
    if (confirm("Delete ALL sets and progress? This cannot be undone.")) {
      data.sets = [];
      data.history = {};
      saveData(data);
      say("All sets and progress were deleted.");
    }
  });
}

/* Start the right page */
const pages = {
  home: initHome,
  library: initLibrary,
  create: initCreate,
  set: initSet,
  study: initStudy,
  progress: initProgress,
  settings: initSettings
};
const start = pages[document.body.dataset.page];
if (start) start();
