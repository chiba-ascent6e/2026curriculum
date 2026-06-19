const state = {
  allEvents: [],
  visibleEvents: [],
  currentFilter: "all",
  keyword: "",
  student: null,
};

const els = {
  form: document.querySelector("#lookupForm"),
  studentId: document.querySelector("#studentId"),
  studentName: document.querySelector("#studentName"),
  dashboard: document.querySelector("#dashboard"),
  greeting: document.querySelector("#studentGreeting"),
  studentMeta: document.querySelector("#studentMeta"),
  totalCount: document.querySelector("#totalCount"),
  requiredCount: document.querySelector("#requiredCount"),
  electiveCount: document.querySelector("#electiveCount"),
  nextCard: document.querySelector("#nextCard"),
  scheduleList: document.querySelector("#scheduleList"),
  monthNav: document.querySelector("#monthNav"),
  emptyMessage: document.querySelector("#emptyMessage"),
  keywordInput: document.querySelector("#keywordInput"),
  filterButtons: document.querySelectorAll(".filter-btn"),
  dialog: document.querySelector("#courseDialog"),
  dialogContent: document.querySelector("#dialogContent"),
  dialogClose: document.querySelector("#dialogClose"),
};

document.addEventListener("DOMContentLoaded", init);

async function init() {
  try {
    const response = await fetch("data/schedule.json");
    if (!response.ok) throw new Error(`Failed to load schedule: ${response.status}`);
    const data = await response.json();
    state.allEvents = data.events || [];
    bindEvents();
  } catch (error) {
    console.error(error);
    showLoadError();
  }
}

function bindEvents() {
  els.form.addEventListener("submit", (event) => {
    event.preventDefault();
    const id = els.studentId.value.trim();
    const name = els.studentName.value.trim();

    if (!id || !name) return;

    state.student = { id, name };

    // Demo mode:
    // 今は「学生がすべての選択講座を選んだ」と仮定して、全講座を表示します。
    // 将来、学生ごとの表示にする場合は students.json の courseIds でここを絞り込みます。
    state.visibleEvents = [...state.allEvents];

    renderDashboard();
    els.dashboard.classList.remove("is-hidden");
    els.dashboard.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  els.filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      els.filterButtons.forEach((btn) => btn.classList.remove("is-active"));
      button.classList.add("is-active");
      state.currentFilter = button.dataset.filter;
      renderSchedule();
    });
  });

  els.keywordInput.addEventListener("input", (event) => {
    state.keyword = event.target.value.trim().toLowerCase();
    renderSchedule();
  });

  els.dialogClose.addEventListener("click", () => els.dialog.close());
  els.dialog.addEventListener("click", (event) => {
    const rect = els.dialog.getBoundingClientRect();
    const isInside = (
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom
    );
    if (!isInside) els.dialog.close();
  });
}

function renderDashboard() {
  const studentName = escapeHtml(state.student.name);
  els.greeting.textContent = `こんにちは、${studentName}さん`;
  els.studentMeta.textContent = `Student ID: ${state.student.id} / Demo: all selected courses are shown.`;

  const total = state.visibleEvents.length;
  const required = state.visibleEvents.filter((event) => event.category === "required").length;
  const elective = state.visibleEvents.filter((event) => event.category === "elective").length;

  els.totalCount.textContent = total;
  els.requiredCount.textContent = required;
  els.electiveCount.textContent = elective;

  renderNextProgram();
  renderSchedule();
}

function renderNextProgram() {
  const today = new Date();
  const upcoming = state.visibleEvents
    .filter((event) => event.sortDate && event.sortDate !== "2099-12-31")
    .filter((event) => new Date(`${event.sortDate}T00:00:00`) >= startOfDay(today))
    .sort(compareEvents);

  const next = upcoming[0] || state.visibleEvents.filter((event) => event.sortDate !== "2099-12-31").sort(compareEvents)[0];

  if (!next) {
    els.nextCard.innerHTML = `<div class="mini-label">Next Program</div><h3>No data</h3><p></p>`;
    return;
  }

  els.nextCard.innerHTML = `
    <div class="mini-label">Next Program</div>
    <h3>${escapeHtml(next.title)}</h3>
    <p>${formatDateRange(next)} · ${escapeHtml(next.time)} · ${escapeHtml(next.deliveryLabel)}</p>
  `;
}

function renderSchedule() {
  const filtered = getFilteredEvents();
  renderMonthNav(filtered);

  els.scheduleList.innerHTML = "";

  if (filtered.length === 0) {
    els.emptyMessage.classList.remove("is-hidden");
    return;
  }

  els.emptyMessage.classList.add("is-hidden");

  const groups = groupByMonth(filtered);

  for (const [monthKey, events] of groups) {
    const section = document.createElement("section");
    section.className = "month-group";
    section.id = `month-${slug(monthKey)}`;

    const title = document.createElement("div");
    title.className = "month-title";
    title.innerHTML = `<h3>${escapeHtml(monthKey)}</h3><span>${events.length} programs</span>`;

    const grid = document.createElement("div");
    grid.className = "cards-grid";

    events.forEach((event) => {
      const card = renderCourseCard(event);
      grid.appendChild(card);
    });

    section.appendChild(title);
    section.appendChild(grid);
    els.scheduleList.appendChild(section);
  }
}

function getFilteredEvents() {
  return state.visibleEvents
    .filter((event) => {
      if (state.currentFilter === "all") return true;
      if (state.currentFilter === "required") return event.category === "required";
      if (state.currentFilter === "elective") return event.category === "elective";
      return event.delivery === state.currentFilter;
    })
    .filter((event) => {
      if (!state.keyword) return true;
      const haystack = [
        event.title,
        event.description,
        event.instructorName,
        event.instructorTitle,
        event.venue,
        event.notes,
        event.categoryLabelJa,
        event.categoryLabelEn
      ].join(" ").toLowerCase();
      return haystack.includes(state.keyword);
    })
    .sort(compareEvents);
}

function renderMonthNav(events) {
  const groups = groupByMonth(events);
  els.monthNav.innerHTML = "";

  for (const monthKey of groups.keys()) {
    const link = document.createElement("a");
    link.className = "month-link";
    link.href = `#month-${slug(monthKey)}`;
    link.textContent = monthKey.replace(" 2026", "").replace(" 2027", "");
    els.monthNav.appendChild(link);
  }
}

function renderCourseCard(event) {
  const card = document.createElement("article");
  card.className = "course-card";
  card.tabIndex = 0;
  card.setAttribute("role", "button");
  card.setAttribute("aria-label", `${event.title} details`);

  const dateParts = getDateParts(event);

  card.innerHTML = `
    <div class="course-top">
      <div class="date-block">
        <span class="date-day">${escapeHtml(dateParts.day)}</span>
        <span class="date-month">${escapeHtml(dateParts.month)}</span>
      </div>
      <div class="badge-row">
        <span class="badge ${event.category}">${event.category === "required" ? "必修" : "選択"}</span>
        <span class="badge ${event.delivery}">${escapeHtml(event.deliveryLabel)}</span>
      </div>
    </div>

    <div>
      <h3 class="course-title">${escapeHtml(event.title)}</h3>
      ${event.description ? `<p class="course-desc">${escapeHtml(event.description)}</p>` : ""}
    </div>

    <div class="course-meta">
      <span>📅 ${formatDateRange(event)}</span>
      <span>⏰ ${escapeHtml(event.time)}</span>
      <span>📍 ${escapeHtml(oneLine(event.venue))}</span>
      ${event.instructorName ? `<span>👤 ${escapeHtml(oneLine(event.instructorName))}</span>` : ""}
    </div>
  `;

  card.addEventListener("click", () => openCourseDialog(event));
  card.addEventListener("keydown", (keyboardEvent) => {
    if (keyboardEvent.key === "Enter" || keyboardEvent.key === " ") {
      keyboardEvent.preventDefault();
      openCourseDialog(event);
    }
  });

  return card;
}

function openCourseDialog(event) {
  els.dialogContent.innerHTML = `
    <div class="dialog-inner">
      <div class="badge-row">
        <span class="badge ${event.category}">${event.categoryLabelJa} / ${event.categoryLabelEn}</span>
        <span class="badge ${event.delivery}">${escapeHtml(event.deliveryLabel)}</span>
      </div>
      <h2>${escapeHtml(event.title)}</h2>
      ${event.description ? `<p>${escapeHtml(event.description)}</p>` : ""}

      <div class="detail-list">
        <div class="detail-item">
          <strong>日程 / Date</strong>
          <span>${formatDateRange(event)}</span>
        </div>
        <div class="detail-item">
          <strong>時間 / Time</strong>
          <span>${escapeHtml(event.time)}</span>
        </div>
        <div class="detail-item">
          <strong>実施方法 / Venue</strong>
          <span>${escapeHtml(event.venue)}</span>
        </div>
        ${event.instructorName || event.instructorTitle ? `
          <div class="detail-item">
            <strong>担当講師 / Instructor</strong>
            <span>${escapeHtml([event.instructorTitle, event.instructorName].filter(Boolean).join("\n"))}</span>
          </div>
        ` : ""}
        ${event.notes ? `
          <div class="detail-item">
            <strong>備考 / Notes</strong>
            <span>${escapeHtml(event.notes)}</span>
          </div>
        ` : ""}
      </div>
    </div>
  `;

  if (typeof els.dialog.showModal === "function") {
    els.dialog.showModal();
  } else {
    alert(`${event.title}\n${formatDateRange(event)}\n${event.time}\n${event.venue}`);
  }
}

function groupByMonth(events) {
  const groups = new Map();

  events.forEach((event) => {
    const key = monthLabel(event);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(event);
  });

  return groups;
}

function monthLabel(event) {
  if (event.sortDate === "2099-12-31") return "Date TBA";

  const date = new Date(`${event.sortDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "Date TBA";

  return new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(date);
}

function getDateParts(event) {
  if (event.startDate) {
    const date = new Date(`${event.startDate}T00:00:00`);
    return {
      day: String(date.getDate()),
      month: new Intl.DateTimeFormat("en", { month: "short" }).format(date),
    };
  }

  if (event.startText && event.startText !== "TBA") {
    return {
      day: event.startText.replace("月", "/").replace("～", ""),
      month: "TBA",
    };
  }

  return { day: "TBA", month: "Date" };
}

function formatDateRange(event) {
  const start = formatDate(event.startDate, event.startText, event.startDay);
  const end = formatDate(event.endDate, event.endText, event.endDay);

  if (end && end !== start) return `${start} – ${end}`;
  return start;
}

function formatDate(iso, text, day) {
  if (iso) {
    const date = new Date(`${iso}T00:00:00`);
    const formatted = new Intl.DateTimeFormat("ja-JP", {
      year: "numeric",
      month: "numeric",
      day: "numeric",
      weekday: "short",
    }).format(date);
    return formatted;
  }

  if (text && text !== "TBA") return day ? `${text}（${day}）` : text;
  return "Date TBA";
}

function compareEvents(a, b) {
  if (a.sortDate !== b.sortDate) return a.sortDate.localeCompare(b.sortDate);
  return (a.rowOrder || 0) - (b.rowOrder || 0);
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function oneLine(text) {
  return String(text || "").replace(/\s*\n\s*/g, " / ");
}

function slug(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9一-龥ぁ-んァ-ン]+/g, "-").replace(/(^-|-$)/g, "");
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function showLoadError() {
  const hero = document.querySelector(".hero-copy");
  const warning = document.createElement("p");
  warning.className = "load-error";
  warning.textContent = "日程データを読み込めませんでした。GitHub Pages上で開くか、ローカルサーバーで確認してください。";
  hero.appendChild(warning);
}
