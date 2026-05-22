const state = {
  sessions: [],
  filtered: [],
  search: "",
  day: "All",
  type: "All",
  topic: "All"
};

const topicAreas = [
  { label: "All", terms: [] },
  { label: "Lockheed", terms: ["lockheed"] },
  { label: "Boeing", terms: ["boeing"] },
  { label: "Northrop", terms: ["northrop"] },
  { label: "Teamcenter", terms: ["teamcenter"] },
  { label: "NX", terms: ["nx", "nx cad", "nx cam", "nx open", "designcenter nx"] },
  { label: "Capital", terms: ["capital", "electrical", "wiring", "routing"] },
  { label: "Digital Thread", terms: ["digital thread", "traceability", "requirements", "as-tested", "configuration"] },
  { label: "Manufacturing", terms: ["manufacturing", "easy plan", "mpp", "production", "process simulate", "tecnomatix"] },
  { label: "Flight Test", terms: ["flight test", "flight-test", "test conditions", "control room"] },
  { label: "Simulation", terms: ["simcenter", "simulation", "spdm", "nastran", "test"] },
  { label: "AI", terms: ["ai", "artificial intelligence", "machine learning"] },
  { label: "Sustainment", terms: ["psdm", "service lifecycle", "slm", "product support", "sustainment", "logistics"] }
];

const byId = (id) => document.getElementById(id);

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function splitList(value = "") {
  return value
    .split(/[;|,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function isLockheedSession(session) {
  return JSON.stringify(session).toLowerCase().includes("lockheed");
}

function dayLabel(session) {
  const days = sessionDays(session);
  if (days.length > 1) return days.join(", ");
  if (days.length === 1) return days[0];
  return "Unscheduled";
}

function sessionDays(session) {
  if (session.filter_days) {
    return session.filter_days
      .split(",")
      .map((day) => titleCase(day.trim()))
      .filter(Boolean);
  }
  const text = session.date_time_display || "";
  const match = text.match(/^(Monday|Tuesday|Wednesday|Thursday|Friday)/i);
  return match ? [titleCase(match[1])] : [];
}

function titleCase(value = "") {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

function sessionText(session) {
  return [
    session.title,
    session.session_type,
    session.date_time_display,
    session.room,
    session.keywords,
    session.speakers,
    session.description,
    session.key_takeaways
  ].join(" ").toLowerCase();
}

function chipMarkup(values, activeValue) {
  return values.map((value) => {
    const active = value === activeValue ? " is-active" : "";
    return `<button class="filter-chip${active}" type="button" data-value="${escapeHtml(value)}">${escapeHtml(value)}</button>`;
  }).join("");
}

function uniqueSorted(values) {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b));
}

function populateFilters() {
  const days = uniqueSorted(state.sessions.flatMap(sessionDays));
  const types = uniqueSorted(state.sessions.map((session) => session.session_type || "Unspecified"));

  byId("dayFilter").innerHTML = chipMarkup(["All"].concat(days), state.day);
  byId("typeFilter").innerHTML = chipMarkup(["All"].concat(types), state.type);
  byId("topicFilter").innerHTML = chipMarkup(topicAreas.map((topic) => topic.label), state.topic);
}

function renderMetrics() {
  const lockheedSessions = state.sessions.filter(isLockheedSession);
  const training = state.sessions.filter((session) => /training/i.test(session.session_type || ""));
  const recommended = state.sessions.filter((session) => /recommended/i.test(session.session_type || ""));
  const boeingSessions = state.sessions.filter((session) => sessionText(session).includes("boeing"));
  const northropSessions = state.sessions.filter((session) => sessionText(session).includes("northrop"));

  byId("totalSessions").textContent = state.sessions.length;
  byId("trainingSessions").textContent = training.length;
  byId("recommendedSessions").textContent = recommended.length;
  byId("lmSessions").textContent = lockheedSessions.length;
  byId("lockheedCount").textContent = `${lockheedSessions.length} highlighted sessions`;
  byId("boeingCount").textContent = `${boeingSessions.length} sessions`;
  byId("northropCount").textContent = `${northropSessions.length} sessions`;
}

function sessionCard(session, options = {}) {
  const tags = splitList(session.keywords).slice(0, options.maxTags || 5);
  const canCalendar = session.event_date && session.event_start && session.event_end;
  const description = session.description || session.key_takeaways || "Details are available in the event app.";

  // Build meta row — room gets a special hoverable map link
  const metaItems = [
    session.date_time_display ? `<span>${escapeHtml(session.date_time_display)}</span>` : null,
    session.room ? `<span class="room-map-link" data-room="${escapeHtml(session.room)}" tabindex="0" role="button" aria-label="Room ${escapeHtml(session.room)} — hover to see map">Room ${escapeHtml(session.room)}</span>` : null,
    session.event_location ? `<span>${escapeHtml(session.event_location)}</span>` : null
  ].filter(Boolean);

  return `
    <article class="session-card">
      <div class="session-topline">
        <div class="badge-row">
          <span class="badge${isLockheedSession(session) ? " red" : ""}">${escapeHtml(session.session_type || "Session")}</span>
          <span class="badge">${escapeHtml(dayLabel(session))}</span>
        </div>
      </div>
      <h3>${escapeHtml(session.title)}</h3>
      <div class="session-meta">${metaItems.join("")}</div>
      <div class="tag-row">${tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}</div>
      <p class="session-description">${escapeHtml(description)}</p>
      ${session.speakers ? `<p class="session-speakers"><strong>Speakers:</strong> ${escapeHtml(session.speakers)}</p>` : ""}
      <div class="session-actions">
        ${canCalendar ? `<button class="text-button" type="button" data-calendar="${escapeHtml(session.title)}">Add to calendar</button>` : ""}
      </div>
    </article>
  `;
}

function renderSpotlight() {
  const lockheedSessions = state.sessions.filter(isLockheedSession);
  byId("spotlightGrid").innerHTML = lockheedSessions.map((session) => sessionCard(session, { maxTags: 6 })).join("");
}

function applyFilters() {
  const query = state.search.trim().toLowerCase();
  state.filtered = state.sessions.filter((session) => {
    const matchesSearch = !query || sessionText(session).includes(query);
    const matchesDay = state.day === "All" || sessionDays(session).includes(state.day);
    const matchesType = state.type === "All" || (session.session_type || "Unspecified") === state.type;
    const topic = topicAreas.find((item) => item.label === state.topic);
    const text = sessionText(session);
    const matchesTopic = !topic || topic.label === "All" || topic.terms.some((term) => text.includes(term));
    return matchesSearch && matchesDay && matchesType && matchesTopic;
  });

  renderAgenda();
}

function renderAgenda() {
  byId("resultCount").textContent = `${state.filtered.length} ${state.filtered.length === 1 ? "session" : "sessions"}`;
  byId("agendaGrid").innerHTML = state.filtered.map((session) => sessionCard(session)).join("");
}

function bindFilters() {
  byId("sessionSearch").addEventListener("input", (event) => {
    state.search = event.target.value;
    applyFilters();
  });

  byId("dayFilter").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-value]");
    if (!button) return;
    state.day = button.dataset.value;
    populateFilters();
    applyFilters();
  });

  byId("typeFilter").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-value]");
    if (!button) return;
    state.type = button.dataset.value;
    populateFilters();
    applyFilters();
  });

  byId("topicFilter").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-value]");
    if (!button) return;
    state.topic = button.dataset.value;
    populateFilters();
    applyFilters();
  });

  byId("resetFilters").addEventListener("click", () => {
    state.search = "";
    state.day = "All";
    state.type = "All";
    state.topic = "All";
    byId("sessionSearch").value = "";
    populateFilters();
    applyFilters();
  });

  document.querySelectorAll("[data-company-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      state.search = "";
      state.day = "All";
      state.type = "All";
      state.topic = button.dataset.companyFilter;
      byId("sessionSearch").value = "";
      populateFilters();
      applyFilters();
      document.querySelector("#agenda").scrollIntoView({ block: "start" });
    });
  });

  document.querySelectorAll("[data-topic-jump]").forEach((button) => {
    button.addEventListener("click", () => {
      state.search = "";
      state.day = "All";
      state.type = "All";
      state.topic = button.dataset.topicJump;
      byId("sessionSearch").value = "";
      populateFilters();
      applyFilters();
      document.querySelector("#agenda").scrollIntoView({ block: "start" });
    });
  });
}

function bindModals() {
  document.querySelectorAll("[data-open-modal]").forEach((button) => {
    button.addEventListener("click", () => {
      const modal = byId(button.dataset.openModal);
      if (!modal) return;
      document.body.classList.add("modal-open");
      modal.showModal();
    });
  });

  document.querySelectorAll("[data-close-modal]").forEach((button) => {
    button.addEventListener("click", () => {
      const modal = button.closest("dialog");
      modal.close();
    });
  });

  document.querySelectorAll("dialog").forEach((modal) => {
    modal.addEventListener("close", () => {
      document.body.classList.remove("modal-open");
    });
    modal.addEventListener("click", (event) => {
      if (event.target === modal) modal.close();
    });
  });
}

function formatIcsDate(date, time) {
  return `${date.replace(/-/g, "")}T${time.replace(":", "")}00`;
}

function downloadCalendar(session) {
  const start = formatIcsDate(session.event_date, session.event_start);
  const end = formatIcsDate(session.event_date, session.event_end);
  const location = session.event_location || (session.room ? `Huntington Place, Room ${session.room}, Detroit, MI` : "Huntington Place, Detroit, MI");
  const description = (session.description || session.key_takeaways || "Realize LIVE session").replace(/\r?\n/g, " ");
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Lockheed Martin Realize LIVE Guide//EN",
    "BEGIN:VEVENT",
    `UID:${Date.now()}-${Math.random().toString(16).slice(2)}@realize-live-guide`,
    `DTSTAMP:${formatIcsDate(new Date().toISOString().slice(0, 10), "00:00")}Z`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${session.title}`,
    `LOCATION:${location}`,
    `DESCRIPTION:${description}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${session.title.slice(0, 48).replace(/[^a-z0-9]+/gi, "_")}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
}

function bindCalendarButtons() {
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-calendar]");
    if (!button) return;
    const session = state.sessions.find((item) => item.title === button.dataset.calendar);
    if (session) downloadCalendar(session);
  });
}

/* ── Keep ticker flush below the topbar at any viewport size ── */
function initTickerOffset() {
  const topbar = document.querySelector(".topbar");
  const ticker = byId("liveTicker");
  if (!topbar || !ticker) return;

  function applyOffset() {
    ticker.style.top = topbar.offsetHeight + "px";
  }

  applyOffset();
  new ResizeObserver(applyOffset).observe(topbar);
  window.addEventListener("resize", applyOffset);
}

async function init() {
  bindModals();
  bindCalendarButtons();

  const response = await fetch("realize-live-sessions.json");
  state.sessions = await response.json();
  state.filtered = state.sessions.slice();

  populateFilters();
  renderMetrics();
  renderSpotlight();
  renderAgenda();
  bindFilters();
  initRoomTooltips();
  initLiveTicker();
  initTickerOffset();
}

init().catch((error) => {
  console.error(error);
  byId("agendaGrid").innerHTML = '<article class="session-card"><h3>Agenda could not be loaded</h3><p class="session-description">Check that realize-live-sessions.json is available next to this page.</p></article>';
});

/* ── Room map hover tooltip ──────────────────────────────────
   Hovering a "Room XXX" label shows the correct floor plan
   zoomed and centered on that room, with a pulsing ring marker.
   ─────────────────────────────────────────────────────────── */
function initRoomTooltips() {
  const tooltip  = byId("roomTooltip");
  if (!tooltip) return;

  const tooltipImg   = tooltip.querySelector(".room-tooltip-img");
  const tooltipName  = tooltip.querySelector(".room-tooltip-name");
  const tooltipLevel = tooltip.querySelector(".room-tooltip-level");

  // Floor plan images — swap out old filenames for the new ones
  const FLOOR_IMG = {
    1: "assets/floor-level1.png",
    2: "assets/floor-level2.png",
    3: "assets/floor-level3.png",
    4: "assets/floor-level4.png"
  };

  const FLOOR_LABEL = {
    1: "Level 1",
    2: "Level 2",
    3: "Level 3",
    4: "Level 4"
  };

  // Room positions: [floor, xPct, yPct]
  // xPct/yPct = approximate center of the room as % of the floor plan image
  // Zoom math: transform: scale(2.8) translate(-(xPct-50)%, -(yPct-50)%)
  const ROOMS = {
    // ── Level 1 ──────────────────────────────────────────────
    "140a":[1,57,40],"140b":[1,63,40],"140c":[1,69,40],
    "140d":[1,75,40],"140e":[1,81,40],"140f":[1,87,40],
    "140": [1,73,40],
    "141": [1,60,55],
    "142a":[1,70,55],"142b":[1,78,55],"142c":[1,85,55],
    "142": [1,77,55],
    // ── Level 2 ──────────────────────────────────────────────
    "250a":[2,91,80],"250b":[2,86,80],"250c":[2,82,80],
    "250": [2,87,80],
    "251a":[2,77,80],"251b":[2,71,80],"251":[2,74,80],
    "252a":[2,59,80],"252b":[2,52,80],"252":[2,56,80],
    "258": [2,28,70],"259":[2,28,70],
    "260": [2,13,78],
    // ── Level 3 ──────────────────────────────────────────────
    "330a":[3,91,12],"330b":[3,91,26],"330":[3,91,18],
    "331a":[3,79,8],"331c":[3,79,8],"331":[3,79,8],
    "332":[3,76,14],"333":[3,76,18],"334":[3,76,22],
    "335":[3,76,26],"336":[3,76,30],"337":[3,76,33],"338":[3,76,36],
    "353":[3,62,82],"354":[3,58,82],"355":[3,54,82],
    "356":[3,50,82],"357":[3,46,82],
    "358":[3,30,68],"359":[3,26,68],
    "360":[3,11,78],
    // ── Level 4 ──────────────────────────────────────────────
    "411":[4,48,20],"412":[4,48,23],"413":[4,48,27],
    "414":[4,48,30],"415":[4,48,33],"416":[4,48,36],"417":[4,48,39],
    "420a":[4,63,46],"420b":[4,63,58],"420":[4,63,52],
    "401":[4,48,87]
  };

  function normalizeRoom(raw) {
    // "413 A/B" → "413a", "250 A" → "250a", "331A/C" → "331a"
    return raw.toLowerCase().replace(/[\s/]/g, "").replace(/[bc]$/, "").replace(/a$/, (m, offset, s) => {
      // keep trailing "a" only if it follows digits (e.g. 140a, 250a)
      return /\d/.test(s[offset - 1]) ? "a" : "";
    });
  }

  function findRoom(raw) {
    if (!raw) return null;
    const key = normalizeRoom(raw);
    if (ROOMS[key]) return { key, data: ROOMS[key] };
    // Try base room number (first 3 digits)
    const base = key.match(/\d{3}/)?.[0];
    if (base && ROOMS[base]) return { key: base, data: ROOMS[base] };
    // Infer floor from hundreds digit
    const floor = parseInt(key.charAt(0), 10);
    if (floor >= 1 && floor <= 4) return { key, data: [floor, 50, 50] };
    return null;
  }

  function showTooltip(trigger) {
    const raw = trigger.dataset.room;
    const found = findRoom(raw);
    if (!found) return;

    const [floor] = found.data;

    tooltipImg.src = FLOOR_IMG[floor] || "";
    tooltipImg.alt = `${FLOOR_LABEL[floor] || "Floor plan"} floor plan`;
    tooltipImg.style.transform = "";
    tooltipImg.style.transformOrigin = "";

    tooltipName.textContent = `Room ${raw}`;
    tooltipLevel.textContent = FLOOR_LABEL[floor] || "";

    tooltip.hidden = false;
    positionTooltip(trigger);
  }

  function positionTooltip(trigger) {
    const TW = 840, TH = 640; // tooltip width/height approx
    const MARGIN = 10;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;

    let top  = rect.bottom + MARGIN;
    let left = rect.left;

    // flip above if not enough room below
    if (top + TH > vh - MARGIN) top = rect.top - TH - MARGIN;
    // keep within horizontal bounds
    if (left + TW > vw - MARGIN) left = vw - TW - MARGIN;
    if (left < MARGIN) left = MARGIN;

    tooltip.style.top  = `${top}px`;
    tooltip.style.left = `${left}px`;
  }

  function hideTooltip() {
    tooltip.hidden = true;
  }

  // Event delegation — works even after agenda re-renders
  document.addEventListener("mouseover", (e) => {
    const link = e.target.closest(".room-map-link");
    if (link) showTooltip(link);
  });
  document.addEventListener("mouseout", (e) => {
    const link = e.target.closest(".room-map-link");
    if (link && !link.contains(e.relatedTarget)) hideTooltip();
  });
  document.addEventListener("focusin", (e) => {
    const link = e.target.closest(".room-map-link");
    if (link) showTooltip(link);
  });
  document.addEventListener("focusout", (e) => {
    const link = e.target.closest(".room-map-link");
    if (link) hideTooltip();
  });
  // Close if scrolling repositions things
  document.addEventListener("scroll", hideTooltip, { passive: true });
}

/* ── Now & Next ticker ───────────────────────────────────────
   Sticky strip below the nav. Shows during the conference
   (June 1-4 2026 ET) plus a countdown strip before it starts.
   ?preview  simulates the live state for testing.
   ─────────────────────────────────────────────────────────── */
function initLiveTicker() {
  const CONF_START     = new Date("2026-06-01T00:00:00-04:00");
  const CONF_END       = new Date("2026-06-04T23:59:59-04:00");
  const WINDOW_MINUTES = 120;
  const SCROLL_SPEED   = 0.4; // px per animation frame (~24px/s at 60fps)

  const ticker = byId("liveTicker");
  const track  = byId("liveTickerTrack");
  if (!ticker || !track) return;

  const isPreview = new URLSearchParams(window.location.search).has("preview");

  function getNow() {
    // preview=  simulates Tue Jun 2 10:45 AM ET: 10:30 sessions On Now, 11:45 Up Next
    if (isPreview) return new Date("2026-06-02T10:45:00-04:00");
    return new Date();
  }

  function parseSessionDateTime(session) {
    if (!session.event_date || !session.event_start || !session.event_end) return null;
    const pad = (t) => t.length === 4 ? "0" + t : t;
    const start = new Date(`${session.event_date}T${pad(session.event_start)}:00-04:00`);
    const end   = new Date(`${session.event_date}T${pad(session.event_end)}:00-04:00`);
    return { start, end };
  }

  function fmt12(date) {
    let h = date.getHours(), m = date.getMinutes();
    const ampm = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return `${h}:${String(m).padStart(2, "0")} ${ampm}`;
  }

  function calIconSvg() {
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>`;
  }

  function tickerCardHtml(session, times, isNow) {
    const canCal  = !!(session.event_date && session.event_start && session.event_end);
    const timeStr = fmt12(times.start);
    const room    = session.room ? escapeHtml(session.room) : "";
    const badge   = isNow
      ? `<span class="ticker-badge now">On Now</span>`
      : `<span class="ticker-badge next">Up Next</span>`;
    return `
      <div class="ticker-card${isNow ? " on-now" : ""}">
        ${badge}
        <span class="ticker-time">${escapeHtml(timeStr)}</span>
        <span class="ticker-title">${escapeHtml(session.title)}</span>
        ${room ? `<span class="ticker-room">Rm ${room}</span>` : ""}
        ${canCal ? `<button class="ticker-cal-btn" type="button" data-calendar="${escapeHtml(session.title)}">${calIconSvg()} + Cal</button>` : ""}
      </div>`;
  }

  function countdownHtml(now) {
    const ms       = CONF_START - now;
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const days  = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins  = Math.floor((totalSec % 3600) / 60);
    const secs  = totalSec % 60;
    const z = (n) => String(n).padStart(2, "0");
    return `
      <div class="ticker-countdown">
        <span>Realize LIVE starts in</span>
        <span class="ticker-countdown-clock">
          ${z(days)}<span class="unit-label">d</span><span class="sep">:</span>${z(hours)}<span class="unit-label">h</span><span class="sep">:</span>${z(mins)}<span class="unit-label">m</span><span class="sep">:</span>${z(secs)}<span class="unit-label">s</span>
        </span>
        <span>June 1-4 &middot; Detroit</span>
      </div>`;
  }

  // ── auto-scroll ──────────────────────────────────────────
  let scrollAnim = null;
  let paused = false;

  function startScroll() {
    if (scrollAnim) return;
    const wrap = track.parentElement;
    scrollAnim = requestAnimationFrame(function tick() {
      if (!paused && track.scrollWidth > wrap.clientWidth) {
        wrap.scrollLeft += SCROLL_SPEED;
        if (wrap.scrollLeft >= track.scrollWidth / 2) {
          wrap.scrollLeft = 0;
        }
      }
      scrollAnim = requestAnimationFrame(tick);
    });
  }

  function stopScroll() {
    if (scrollAnim) { cancelAnimationFrame(scrollAnim); scrollAnim = null; }
  }

  track.parentElement.addEventListener("mouseenter", () => { paused = true; });
  track.parentElement.addEventListener("mouseleave", () => { paused = false; });
  track.parentElement.addEventListener("focusin",    () => { paused = true; });
  track.parentElement.addEventListener("focusout",   () => { paused = false; });

  // ── render ───────────────────────────────────────────────
  const tickerLabel = byId("liveTickerLabel");

  function refresh() {
    const now = getNow();

    // Hide the ticker only after the conference has ended
    if (!isPreview && now > CONF_END) {
      ticker.hidden = true;
      document.body.classList.remove("ticker-visible");
      stopScroll();
      return;
    }

    ticker.hidden = false;
    document.body.classList.add("ticker-visible");

    const isLive = now >= CONF_START && now <= CONF_END;

    if (!isLive) {
      if (tickerLabel) tickerLabel.textContent = "Upcoming";
      track.innerHTML = countdownHtml(now);
      stopScroll();
      return;
    }

    if (tickerLabel) tickerLabel.textContent = "Now & Next";

    const windowEnd = new Date(now.getTime() + WINDOW_MINUTES * 60000);
    const withTimes = state.sessions
      .map((s) => ({ session: s, times: parseSessionDateTime(s) }))
      .filter((item) => item.times !== null);

    const onNow  = withTimes.filter(({ times }) => times.start <= now && times.end > now);
    const upNext = withTimes
      .filter(({ times }) => times.start > now && times.start <= windowEnd)
      .sort((a, b) => a.times.start - b.times.start)
      .slice(0, 6);

    if (!onNow.length && !upNext.length) {
      track.innerHTML = `<div class="ticker-empty">No sessions in the next ${WINDOW_MINUTES} minutes &mdash; enjoy the break!</div>`;
      stopScroll();
      return;
    }

    const cards = [
      ...onNow.map(({ session, times }) => tickerCardHtml(session, times, true)),
      ...upNext.map(({ session, times }) => tickerCardHtml(session, times, false))
    ];

    // Duplicate for seamless looping scroll
    track.innerHTML = cards.join("") + cards.join("");

    track.parentElement.scrollLeft = 0;
    stopScroll();
    startScroll();
  }

  refresh();
  const interval = setInterval(refresh, 1000);
  window.addEventListener("pagehide", () => { clearInterval(interval); stopScroll(); });
}
