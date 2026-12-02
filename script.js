/* ============================================================
   Smart Screen Privacy Simulator 2.0 — script.js
   College ICT Project
   Full application logic: navigation, state, simulator,
   controls, attacks, risk analysis, analytics, quiz,
   presentation, LocalStorage persistence.
============================================================ */

"use strict";

/* ============================================================
   STATE SCHEMA
   All app data lives here and is synced to LocalStorage.
============================================================ */
const DEFAULT_STATE = {
  // controls
  privacyModeOn: false,
  blurOn:        false,
  hideOn:        false,
  notifOn:       false,

  // stats
  privacyScore:    50,
  riskScore:       100,
  lockCount:       0,
  privacyModeUses: 0,
  blurUses:        0,
  auditCount:      0,
  incidentCount:   0,
  protectedCount:  0,
  exposedCount:    0,

  // history arrays
  activityLog:    [],   // {time, text}
  scoreHistory:   [],   // numbers
  incidentHistory:[],   // {time, protected}
  quizHistory:    [],   // {score, date, pct}
};

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem("sps2_state");
    if (!raw) return Object.assign({}, DEFAULT_STATE);
    return Object.assign({}, DEFAULT_STATE, JSON.parse(raw));
  } catch (e) {
    return Object.assign({}, DEFAULT_STATE);
  }
}

function saveState() {
  localStorage.setItem("sps2_state", JSON.stringify(state));
}

/* ============================================================
   UTILITY
============================================================ */
function nowTime() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
function nowDate() {
  return new Date().toLocaleDateString();
}

function logActivity(text) {
  state.activityLog.unshift({ time: nowTime(), text });
  if (state.activityLog.length > 100) state.activityLog.length = 100;
  saveState();
  renderActivityLog();
}

function showToast(msg, type) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.className = "toast show" + (type ? " " + type : "");
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove("show"), 3000);
}

/* ============================================================
   SCORE / RISK CALCULATION
   Privacy Score  : starts at 50, goes UP with protections.
   Risk Score     : starts at 100, goes DOWN with protections.
   Exposure Level : percentage of unprotected controls.
============================================================ */
function recalcScores() {
  let privacy = 50;
  let risk    = 100;

  if (state.privacyModeOn) { privacy += 20; risk -= 30; }
  if (state.blurOn)        { privacy += 12; risk -= 15; }
  if (state.hideOn)        { privacy += 10; risk -= 12; }
  if (state.notifOn)       { privacy += 8;  risk -= 10; }
  if (state.lockCount > 0) { privacy += 5 * Math.min(state.lockCount, 2); risk -= 8; }

  if (state.quizHistory.length > 0) {
    const best = Math.max(...state.quizHistory.map(q => q.score));
    privacy += Math.round((best / 10) * 10);
    risk    -= Math.round((best / 10) * 10);
  }

  state.privacyScore = Math.min(100, Math.max(0, Math.round(privacy)));
  state.riskScore    = Math.max(0,   Math.min(100, Math.round(risk)));
  saveState();
}

function getExposurePercent() {
  const controls = [state.privacyModeOn, state.blurOn, state.hideOn, state.notifOn];
  const on = controls.filter(Boolean).length;
  return Math.round(((controls.length - on) / controls.length) * 100);
}

function getThreatLevel() {
  const r = state.riskScore;
  if (r >= 70) return { label: "HIGH",   cls: "high",   desc: "Critical — enable protections immediately" };
  if (r >= 40) return { label: "MEDIUM", cls: "medium", desc: "Some controls inactive" };
  return               { label: "LOW",   cls: "low",    desc: "Good protection level" };
}

/* ============================================================
   NAVIGATION
============================================================ */
const SECTIONS = {
  dashboard:    "Dashboard",
  simulator:    "Screen Simulator",
  controls:     "Privacy Controls",
  attacks:      "Attack Laboratory",
  risk:         "Risk Analysis",
  analytics:    "Analytics & Reports",
  quiz:         "Awareness Quiz",
  presentation: "College Presentation",
};

const SUBTITLES = {
  dashboard:    "System Overview",
  simulator:    "Fictional Screen Environment",
  controls:     "Protection Settings",
  attacks:      "Simulated Attack Demonstrations",
  risk:         "Privacy Risk Assessment",
  analytics:    "Statistics & Activity Log",
  quiz:         "Knowledge Assessment",
  presentation: "College Project Materials",
};

document.querySelectorAll(".nav-item").forEach(item => {
  item.addEventListener("click", e => {
    e.preventDefault();
    switchSection(item.dataset.section);
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("sidebarOverlay").classList.remove("open");
  });
});

function switchSection(target) {
  document.querySelectorAll(".nav-item")
    .forEach(i => i.classList.toggle("active", i.dataset.section === target));
  document.querySelectorAll(".section")
    .forEach(s => s.classList.toggle("active", s.id === "section-" + target));

  document.getElementById("pageTitle").textContent   = SECTIONS[target]   || target;
  document.getElementById("pageSubtitle").textContent = SUBTITLES[target] || "";

  if (target === "dashboard")    renderDashboard();
  if (target === "risk")         renderRiskAnalysis();
  if (target === "analytics")    renderAnalytics();
  if (target === "quiz")         initQuiz();
  if (target === "presentation") renderPresentation();
}

// Mobile sidebar
document.getElementById("menuToggle").addEventListener("click", () => {
  document.getElementById("sidebar").classList.toggle("open");
  document.getElementById("sidebarOverlay").classList.toggle("open");
});
document.getElementById("sidebarOverlay").addEventListener("click", () => {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("sidebarOverlay").classList.remove("open");
});

/* ============================================================
   DASHBOARD RENDER
============================================================ */
function renderDashboard() {
  recalcScores();

  // Push score snapshot to history (keep last 10)
  state.scoreHistory.push(state.privacyScore);
  if (state.scoreHistory.length > 10) state.scoreHistory.shift();
  saveState();

  // Score ring (circumference = 2*PI*50 ≈ 314)
  const offset = 314 - (314 * state.privacyScore / 100);
  document.getElementById("scoreRing").style.strokeDashoffset = offset;
  document.getElementById("scoreValue").textContent  = state.privacyScore;
  document.getElementById("topbarScore").textContent = state.privacyScore;

  // Threat level
  const tl = getThreatLevel();
  const fillPct = state.riskScore + "%";
  document.getElementById("threatBarFill").style.width   = fillPct;
  document.getElementById("threatLevelLabel").textContent = tl.label;
  document.getElementById("threatLevelLabel").className  = "threat-level-label " + tl.cls;
  document.getElementById("threatDesc").textContent      = tl.desc;

  // Topbar threat pill
  const pill = document.getElementById("threatPill");
  document.getElementById("threatText").textContent = tl.label + " Threat";
  pill.className = "threat-pill " + tl.cls;

  // Protection status dots
  setProtDot("pRow1", state.privacyModeOn);
  setProtDot("pRow2", state.blurOn);
  setProtDot("pRow3", state.hideOn);
  setProtDot("pRow4", state.notifOn);

  // Incidents
  document.getElementById("incidentCount").textContent = state.incidentCount;
  document.getElementById("protectedCount").textContent =
    state.protectedCount + " protected \u00a0|\u00a0 " + state.exposedCount + " exposed";

  // Exposure gauge
  const exp = getExposurePercent();
  document.getElementById("exposureGaugeFill").style.width = exp + "%";
  document.getElementById("exposureLabel").textContent     = exp + "% Exposed";
  const activeCtrl = [state.privacyModeOn, state.blurOn, state.hideOn, state.notifOn].filter(Boolean).length;
  document.getElementById("exposureDesc").textContent = activeCtrl + " of 4 controls active";

  // Quiz
  if (state.quizHistory.length > 0) {
    const best = Math.max(...state.quizHistory.map(q => q.score));
    document.getElementById("quizBestScore").textContent   = best;
    document.getElementById("quizAttemptLabel").textContent = state.quizHistory.length + " attempts";
  }

  // Sidebar status
  const sdot = document.getElementById("sidebarStatusDot");
  const stxt = document.getElementById("sidebarStatusText");
  if (state.privacyModeOn) {
    sdot.className = "ss-dot protected";
    stxt.textContent = "Fully Protected";
  } else if (activeCtrl > 0) {
    sdot.className = "ss-dot";
    stxt.textContent = "Partial Protection";
  } else {
    sdot.className = "ss-dot danger";
    stxt.textContent = "No Protection";
  }

  // Quick buttons
  updateQBtn("qBtnPrivacy", state.privacyModeOn, "Privacy");
  updateQBtn("qBtnBlur",    state.blurOn,         "Blur");
  updateQBtn("qBtnHide",    state.hideOn,          "Hide Info");

  // Charts
  drawIncidentChart("incidentChart", "incidentChartEmpty");
  drawScoreChart("scoreChart",       "scoreChartEmpty");

  renderActivityLog();
}

function setProtDot(rowId, isOn) {
  const row = document.getElementById(rowId);
  if (!row) return;
  const dot = row.querySelector(".prot-dot");
  if (dot) {
    dot.className = "prot-dot " + (isOn ? "on" : "off");
  }
}

function updateQBtn(id, isOn, label) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.classList.toggle("on", isOn);
}

function renderActivityLog() {
  const list = document.getElementById("activityList");
  if (!list) return;
  if (state.activityLog.length === 0) {
    list.innerHTML = '<li class="activity-item muted">No activity yet. Start using the simulator!</li>';
    return;
  }
  list.innerHTML = state.activityLog.slice(0, 8).map(a =>
    `<li class="activity-item">
       <span>${escHtml(a.text)}</span>
       <span class="activity-time">${a.time}</span>
     </li>`
  ).join("");
}

/* ============================================================
   CANVAS CHARTS
============================================================ */
function drawBarChart(canvasId, emptyId, labels, values, color) {
  const canvas = document.getElementById(canvasId);
  const empty  = document.getElementById(emptyId);
  if (!canvas) return;

  const hasData = values.some(v => v > 0);
  empty.style.display = hasData ? "none" : "block";
  if (!hasData) { canvas.style.display = "none"; return; }
  canvas.style.display = "block";

  canvas.width  = canvas.offsetWidth || 400;
  canvas.height = parseInt(canvas.getAttribute("height")) || 120;
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const pad = { top: 10, right: 10, bottom: 28, left: 10 };
  const drawW = W - pad.left - pad.right;
  const drawH = H - pad.top - pad.bottom;

  ctx.clearRect(0, 0, W, H);
  const max = Math.max(...values, 1);
  const bw = drawW / values.length;

  values.forEach((v, i) => {
    const bh = (v / max) * drawH;
    const x  = pad.left + i * bw + bw * 0.15;
    const y  = pad.top + drawH - bh;
    const w  = bw * 0.7;

    // bar
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, w, bh, 3) : ctx.rect(x, y, w, bh);
    ctx.fill();

    // value label
    if (v > 0) {
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "10px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(v, x + w / 2, y - 3);
    }

    // axis label
    if (labels && labels[i]) {
      ctx.fillStyle = "#64748b";
      ctx.font      = "9px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(labels[i], x + w / 2, H - 8);
    }
  });
}

function drawLineChart(canvasId, emptyId, values, color) {
  const canvas = document.getElementById(canvasId);
  const empty  = document.getElementById(emptyId);
  if (!canvas) return;

  const hasData = values.length >= 2;
  empty.style.display = hasData ? "none" : "block";
  if (!hasData) { canvas.style.display = "none"; return; }
  canvas.style.display = "block";

  canvas.width  = canvas.offsetWidth || 400;
  canvas.height = parseInt(canvas.getAttribute("height")) || 120;
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const pad = { top: 14, right: 14, bottom: 24, left: 28 };
  const drawW = W - pad.left - pad.right;
  const drawH = H - pad.top - pad.bottom;

  ctx.clearRect(0, 0, W, H);
  const max = Math.max(...values, 100);
  const min = 0;
  const range = max - min || 1;

  const pts = values.map((v, i) => ({
    x: pad.left + (i / (values.length - 1)) * drawW,
    y: pad.top  + drawH - ((v - min) / range) * drawH,
  }));

  // Grid lines
  [0, 25, 50, 75, 100].forEach(tick => {
    const y = pad.top + drawH - (tick / 100) * drawH;
    ctx.strokeStyle = "#1e2d45";
    ctx.lineWidth   = 1;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(W - pad.right, y);
    ctx.stroke();
    ctx.fillStyle = "#64748b";
    ctx.font      = "9px system-ui";
    ctx.textAlign = "right";
    ctx.fillText(tick, pad.left - 4, y + 3);
  });

  // Fill area
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pad.top + drawH);
  pts.forEach(p => ctx.lineTo(p.x, p.y));
  ctx.lineTo(pts[pts.length - 1].x, pad.top + drawH);
  ctx.closePath();
  ctx.fillStyle = color.replace("rgb", "rgba").replace(")", ",0.15)");
  ctx.fill();

  // Line
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth   = 2;
  pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.stroke();

  // Dots
  pts.forEach(p => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  });
}

function drawIncidentChart(canvasId, emptyId) {
  const hist = state.incidentHistory.slice(-7);
  const vals = hist.map(h => h.protected ? 1 : 0);
  const labels = hist.map((_, i) => "#" + (state.incidentHistory.length - hist.length + i + 1));
  // Show incident outcomes as 0=exposed, 1=protected bar
  const full = new Array(7).fill(0);
  vals.forEach((v, i) => full[i] = state.incidentHistory.slice(-7)[i] ? (state.incidentHistory.slice(-7)[i].protected ? 1 : 0) : 0);

  // Use incident counts per session slot
  const counts = hist.map(() => 1);
  drawBarChart(canvasId, emptyId, labels, counts, "#3b82f6");
}

function drawScoreChart(canvasId, emptyId) {
  drawLineChart(canvasId, emptyId, state.scoreHistory.slice(-10), "#3b82f6");
}

/* ============================================================
   SECTION 2 — SCREEN SIMULATOR
============================================================ */
let simMode = "normal"; // normal | observer | compare
let highlightOn = false;
let simMaskOn   = false;
let simNotifOn  = false;

// Real-time clock on simulator
setInterval(() => {
  const el = document.getElementById("simClock");
  if (el) el.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}, 1000);

document.getElementById("btnNormalView").addEventListener("click", () => setSimMode("normal"));
document.getElementById("btnObserverView").addEventListener("click", () => setSimMode("observer"));
document.getElementById("btnCompareView").addEventListener("click", () => setSimMode("compare"));

function setSimMode(mode) {
  simMode = mode;
  const screen  = document.getElementById("simulatedScreen");
  const compare = document.getElementById("compareWrap");
  const banner  = document.getElementById("observerBanner");

  // Reset classes
  screen.classList.remove("observer-mode");
  compare.style.display  = "none";
  banner.style.display   = "none";
  screen.style.display   = "block";

  document.querySelectorAll(".vtab").forEach(b => b.classList.remove("active"));

  if (mode === "normal") {
    document.getElementById("btnNormalView").classList.add("active");
    logActivity("Simulator: Normal View activated");
  } else if (mode === "observer") {
    screen.classList.add("observer-mode");
    banner.style.display = "block";
    document.getElementById("btnObserverView").classList.add("active");
    logActivity("Simulator: Observer View activated — shoulder surf perspective");
  } else if (mode === "compare") {
    screen.style.display   = "none";
    compare.style.display  = "grid";
    document.getElementById("btnCompareView").classList.add("active");
    logActivity("Simulator: Before/After comparison view activated");
  }
}

// Highlight toggle
document.getElementById("simBtnHighlight").addEventListener("click", function() {
  highlightOn = !highlightOn;
  document.getElementById("simulatedScreen").classList.toggle("highlight-mode", highlightOn);
  this.classList.toggle("active", highlightOn);
  logActivity(highlightOn ? "Highlight Exposed Zones: ON" : "Highlight Exposed Zones: OFF");
});

// Mask toggle (simulator-local)
document.getElementById("simBtnMask").addEventListener("click", function() {
  simMaskOn = !simMaskOn;
  applyHideSensitive(simMaskOn);
  this.classList.toggle("active", simMaskOn);
  // Sync with controls state
  state.hideOn = simMaskOn;
  applyControlBadge("badgeHide", state.hideOn);
  document.getElementById("toggleHide").checked = state.hideOn;
  recalcScores();
  renderDashboard();
  logActivity(simMaskOn ? "Sensitive info masked via Simulator" : "Sensitive info revealed via Simulator");
});

// Notification privacy toggle (simulator)
document.getElementById("simBtnNotifPrivacy").addEventListener("click", function() {
  simNotifOn = !simNotifOn;
  applyNotifPrivacy(simNotifOn);
  this.classList.toggle("active", simNotifOn);
  state.notifOn = simNotifOn;
  applyControlBadge("badgeNotif", state.notifOn);
  document.getElementById("toggleNotif").checked = state.notifOn;
  recalcScores();
  renderDashboard();
  logActivity(simNotifOn ? "Notification Privacy ON via Simulator" : "Notification Privacy OFF via Simulator");
});

function applyHideSensitive(on) {
  document.querySelectorAll(".sensitive").forEach(el =>
    el.classList.toggle("hidden-sensitive", on));
}

function applyBlurScreen(on) {
  document.getElementById("simulatedScreen").classList.toggle("blurred", on);
}

function applyNotifPrivacy(on) {
  document.querySelectorAll(".sim-notif").forEach(el =>
    el.classList.toggle("notif-private", on));
}

/* ============================================================
   SECTION 3 — PRIVACY CONTROLS
============================================================ */

// Toggle switches
document.getElementById("togglePrivacyMode").addEventListener("change", function() {
  state.privacyModeOn = this.checked;
  if (state.privacyModeOn) {
    // Privacy mode: enable all
    state.blurOn  = true;
    state.hideOn  = true;
    state.notifOn = true;
    state.privacyModeUses++;
    syncAllToggles();
    logActivity("Privacy Mode ENABLED — all protections active");
    showToast("Privacy Mode enabled — full protection active", "success");
  } else {
    state.blurOn  = false;
    state.hideOn  = false;
    state.notifOn = false;
    syncAllToggles();
    logActivity("Privacy Mode DISABLED");
    showToast("Privacy Mode disabled", "danger");
  }
  applyAll();
  renderDashboard();
});

document.getElementById("toggleBlur").addEventListener("change", function() {
  state.blurOn = this.checked;
  if (state.blurOn) state.blurUses++;
  applyBlurScreen(state.blurOn);
  applyControlBadge("badgeBlur", state.blurOn);
  updateCtrlCard("ctrlBlur", state.blurOn);
  recalcScores(); renderDashboard();
  logActivity(state.blurOn ? "Screen Blur: ON" : "Screen Blur: OFF");
  showToast(state.blurOn ? "Screen blur enabled" : "Screen blur disabled");
});

document.getElementById("toggleHide").addEventListener("change", function() {
  state.hideOn = this.checked;
  applyHideSensitive(state.hideOn);
  applyControlBadge("badgeHide", state.hideOn);
  updateCtrlCard("ctrlHide", state.hideOn);
  recalcScores(); renderDashboard();
  logActivity(state.hideOn ? "Sensitive Info Masking: ON" : "Sensitive Info Masking: OFF");
  showToast(state.hideOn ? "Sensitive info hidden" : "Sensitive info shown");
});

document.getElementById("toggleNotif").addEventListener("change", function() {
  state.notifOn = this.checked;
  applyNotifPrivacy(state.notifOn);
  applyControlBadge("badgeNotif", state.notifOn);
  updateCtrlCard("ctrlNotif", state.notifOn);
  recalcScores(); renderDashboard();
  logActivity(state.notifOn ? "Notification Privacy: ON" : "Notification Privacy: OFF");
  showToast(state.notifOn ? "Notification privacy enabled" : "Notification privacy disabled");
});

function applyControlBadge(id, isOn) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = isOn ? "ON" : "OFF";
  el.className   = "ctrl-badge " + (isOn ? "on" : "off");
}

function updateCtrlCard(id, isOn) {
  const el = document.getElementById(id);
  if (el) el.classList.toggle("active-ctrl", isOn);
}

function syncAllToggles() {
  document.getElementById("togglePrivacyMode").checked = state.privacyModeOn;
  document.getElementById("toggleBlur").checked        = state.blurOn;
  document.getElementById("toggleHide").checked        = state.hideOn;
  document.getElementById("toggleNotif").checked       = state.notifOn;
  applyControlBadge("badgePrivacyMode", state.privacyModeOn);
  applyControlBadge("badgeBlur",        state.blurOn);
  applyControlBadge("badgeHide",        state.hideOn);
  applyControlBadge("badgeNotif",       state.notifOn);
  updateCtrlCard("ctrlPrivacyMode", state.privacyModeOn);
  updateCtrlCard("ctrlBlur",        state.blurOn);
  updateCtrlCard("ctrlHide",        state.hideOn);
  updateCtrlCard("ctrlNotif",       state.notifOn);
  // Sync simulator toggles
  document.getElementById("simBtnMask").classList.toggle("active", state.hideOn);
  document.getElementById("simBtnNotifPrivacy").classList.toggle("active", state.notifOn);
}

function applyAll() {
  applyBlurScreen(state.blurOn);
  applyHideSensitive(state.hideOn);
  applyNotifPrivacy(state.notifOn);
  syncAllToggles();
}

// Screen lock (button)
const lockOverlay = document.getElementById("lockOverlay");
document.getElementById("btnScreenLock").addEventListener("click", () => {
  lockOverlay.style.display = "flex";
  document.getElementById("lockInput").value = "";
  document.getElementById("lockInput").focus();
  document.getElementById("lockStatus").textContent = "LOCKED";
  document.getElementById("lockStatus").className   = "ctrl-badge on";
  state.lockCount++;
  saveState();
  logActivity("Screen locked");
  renderDashboard();
  showToast("Screen locked — enter PIN 1234 to unlock");
});

document.getElementById("btnUnlock").addEventListener("click", tryUnlock);
document.getElementById("lockInput").addEventListener("keydown", e => {
  if (e.key === "Enter") tryUnlock();
});

function tryUnlock() {
  if (document.getElementById("lockInput").value === "1234") {
    lockOverlay.style.display = "none";
    document.getElementById("lockStatus").textContent = "UNLOCKED";
    document.getElementById("lockStatus").className   = "ctrl-badge off";
    logActivity("Screen unlocked");
    showToast("Screen unlocked successfully", "success");
  } else {
    const inp = document.getElementById("lockInput");
    inp.style.borderColor = "var(--danger)";
    inp.placeholder = "Wrong PIN! Try: 1234";
    setTimeout(() => { inp.style.borderColor = ""; inp.placeholder = "Enter PIN: 1234"; }, 1500);
  }
}

// Quick buttons on dashboard
document.getElementById("qBtnPrivacy").addEventListener("click", () => {
  state.privacyModeOn = !state.privacyModeOn;
  document.getElementById("togglePrivacyMode").checked = state.privacyModeOn;
  document.getElementById("togglePrivacyMode").dispatchEvent(new Event("change"));
});
document.getElementById("qBtnBlur").addEventListener("click", () => {
  state.blurOn = !state.blurOn;
  document.getElementById("toggleBlur").checked = state.blurOn;
  document.getElementById("toggleBlur").dispatchEvent(new Event("change"));
});
document.getElementById("qBtnHide").addEventListener("click", () => {
  state.hideOn = !state.hideOn;
  document.getElementById("toggleHide").checked = state.hideOn;
  document.getElementById("toggleHide").dispatchEvent(new Event("change"));
});
document.getElementById("qBtnLock").addEventListener("click", () => {
  document.getElementById("btnScreenLock").click();
});

// Reset all controls
document.getElementById("btnResetControls").addEventListener("click", () => {
  if (!confirm("Reset all protection controls to OFF?")) return;
  state.privacyModeOn = false;
  state.blurOn        = false;
  state.hideOn        = false;
  state.notifOn       = false;
  applyAll();
  recalcScores();
  renderDashboard();
  logActivity("All privacy controls reset to OFF");
  showToast("All controls reset", "danger");
});

/* ============================================================
   SECTION 4 — ATTACK LAB TABS
============================================================ */
document.querySelectorAll(".atab").forEach(tab => {
  tab.addEventListener("click", function() {
    document.querySelectorAll(".atab").forEach(t => t.classList.remove("active"));
    document.querySelectorAll(".atab-panel").forEach(p => p.classList.remove("active"));
    this.classList.add("active");
    document.getElementById("atab-" + this.dataset.atab).classList.add("active");
  });
});

/* ---- A: Shoulder Surfing ---- */
document.getElementById("btnSimulateAttack").addEventListener("click", () => {
  state.incidentCount++;
  const isProtected = state.privacyModeOn || state.blurOn || state.hideOn;

  if (isProtected) state.protectedCount++;
  else             state.exposedCount++;

  state.incidentHistory.push({ time: nowTime(), protected: isProtected });
  if (state.incidentHistory.length > 50) state.incidentHistory.shift();
  saveState();

  const riskPct = isProtected
    ? Math.round(10 + (state.riskScore * 0.3))
    : state.riskScore;

  const resultBox = document.getElementById("attackResult");
  resultBox.style.display = "block";
  if (isProtected) {
    resultBox.className = "attack-result-box protected";
    resultBox.innerHTML = `<strong>Protected!</strong> Privacy controls are active. The attacker sees only obscured content.
      <br><small>Active: ${getActiveControlNames()}</small>`;
  } else {
    resultBox.className = "attack-result-box exposed";
    resultBox.innerHTML = `<strong>Vulnerable!</strong> No protections are active. The attacker can read:
      email <em>alex.johnson@workmail.com</em>, password <em>MyPass@2024!</em>,
      card <em>4821 1234 5678 9034</em>, SSN <em>123-45-6789</em>.
      <br><small>Enable Privacy Controls to protect your screen!</small>`;
  }

  document.getElementById("ssRiskRow").style.display = "flex";
  const pill = document.getElementById("ssRiskPill");
  pill.textContent = riskPct + "%";
  pill.className   = "risk-score-pill " + (riskPct <= 30 ? "low" : riskPct <= 60 ? "" : "high");

  logActivity("Shoulder surf simulation #" + state.incidentCount +
    (isProtected ? " — PROTECTED" : " — EXPOSED"));
  renderDashboard();
});

function getActiveControlNames() {
  const names = [];
  if (state.privacyModeOn) names.push("Privacy Mode");
  if (state.blurOn)        names.push("Blur");
  if (state.hideOn)        names.push("Info Masking");
  if (state.notifOn)       names.push("Notif. Privacy");
  return names.length ? names.join(", ") : "None";
}

/* ---- B: Notification Exposure ---- */
let notifsVisible = false;
let notifDemoProtected = false;

document.getElementById("btnShowNotifs").addEventListener("click", () => {
  notifsVisible = true;
  notifDemoProtected = false;
  document.querySelectorAll("[id^='ndContent']").forEach(el => {
    el.classList.remove("private-mode");
  });
  const msg = document.getElementById("notifStatusMsg");
  msg.className   = "notif-status-msg exposed";
  msg.textContent = "Warning: All notification content is visible to nearby observers!";
  logActivity("Notification Exposure: notifications shown (vulnerable)");
  showToast("Notifications exposed — anyone nearby can read them", "danger");
});

document.getElementById("btnPrivateNotifs").addEventListener("click", () => {
  notifDemoProtected = true;
  document.querySelectorAll("[id^='ndContent']").forEach(el => {
    el.classList.add("private-mode");
  });
  const msg = document.getElementById("notifStatusMsg");
  msg.className   = "notif-status-msg protected";
  msg.textContent = "Protected: Only app names are visible. Content is hidden from observers.";
  state.notifOn = true;
  document.getElementById("toggleNotif").checked = true;
  applyControlBadge("badgeNotif", true);
  applyNotifPrivacy(true);
  recalcScores();
  renderDashboard();
  logActivity("Notification Privacy enabled via Attack Demo");
  showToast("Notification privacy enabled", "success");
});

/* ---- C: Screen Exposure Test ---- */
const EXPOSURE_CATEGORIES = [
  { name: "Credentials",    weight: 25 },
  { name: "Financial",      weight: 20 },
  { name: "Medical",        weight: 15 },
  { name: "Communication",  weight: 15 },
  { name: "Documents",      weight: 15 },
  { name: "Notifications",  weight: 10 },
];

document.getElementById("btnRunExposureTest").addEventListener("click", () => {
  state.auditCount++;
  saveState();
  logActivity("Screen Exposure Test run");

  const resultsEl = document.getElementById("exposureTestResults");
  resultsEl.style.display = "block";

  // Calculate per-category exposure
  const categories = EXPOSURE_CATEGORIES.map(cat => {
    let exposed = true;
    if (cat.name === "Credentials" || cat.name === "Financial" || cat.name === "Medical") {
      exposed = !(state.hideOn || state.privacyModeOn);
    } else if (cat.name === "Communication") {
      exposed = !(state.hideOn || state.privacyModeOn);
    } else if (cat.name === "Notifications") {
      exposed = !state.notifOn;
    } else if (cat.name === "Documents") {
      exposed = !(state.hideOn || state.privacyModeOn);
    }
    return { ...cat, exposed };
  });

  const totalWeight   = categories.reduce((s, c) => s + c.weight, 0);
  const exposedWeight = categories.filter(c => c.exposed).reduce((s, c) => s + c.weight, 0);
  const expPct        = Math.round((exposedWeight / totalWeight) * 100);

  document.getElementById("exposureScore").textContent = expPct + "%";
  document.getElementById("exposureScore").style.color =
    expPct > 60 ? "var(--danger)" : expPct > 30 ? "var(--warning)" : "var(--success)";

  document.getElementById("exposureCategories").innerHTML = categories.map(cat =>
    `<div class="exp-cat-row">
      <span class="exp-cat-name">${escHtml(cat.name)}</span>
      <div class="exp-cat-bar">
        <div class="exp-cat-fill ${cat.exposed ? "exposed" : "protected"}"
             style="width:${cat.exposed ? "100" : "0"}%"></div>
      </div>
      <span class="exp-cat-pct ${cat.exposed ? "exposed" : "protected"}">
        ${cat.exposed ? "100%" : "0%"}
      </span>
    </div>`
  ).join("");

  const recs = [];
  if (!state.hideOn && !state.privacyModeOn) recs.push("Enable Info Masking or Privacy Mode to protect credentials and financial data.");
  if (!state.notifOn)                        recs.push("Enable Notification Privacy to hide sensitive notifications.");
  if (!state.blurOn)                         recs.push("Enable Screen Blur to prevent screen reading from a distance.");
  if (recs.length === 0) recs.push("Excellent! All major exposure risks are mitigated.");

  document.getElementById("exposureRecs").innerHTML =
    `<p><strong>Recommendations:</strong></p>` +
    recs.map(r => `<div class="exp-rec-item">${escHtml(r)}</div>`).join("");

  renderDashboard();
});

/* ============================================================
   SECTION 5 — RISK ANALYSIS
============================================================ */
function renderRiskAnalysis() {
  recalcScores();

  const r   = state.riskScore;
  const arc = document.getElementById("riskArcFill");
  const lbl = document.getElementById("riskArcLabel");
  const sub = document.getElementById("riskArcSub");
  const tl  = getThreatLevel();

  // Arc: dasharray 251.2 = semi-circle perimeter (πr = π*80 ≈ 251.2)
  // dashoffset 251.2 = fully empty; 0 = fully filled
  arc.style.strokeDashoffset = (251.2 - (251.2 * r / 100)).toString();
  arc.style.stroke =
    r >= 60 ? "var(--danger)" : r >= 30 ? "var(--warning)" : "var(--success)";

  lbl.textContent = tl.label;
  lbl.setAttribute("fill", r >= 60 ? "var(--danger)" : r >= 30 ? "var(--warning)" : "var(--success)");
  sub.textContent = r + " / 100";

  document.getElementById("riskBadge").textContent  = tl.label + " RISK";
  document.getElementById("riskBadge").className     = "risk-badge " + tl.cls;
  document.getElementById("riskScoreExplain").textContent =
    "Risk score: " + r + " — " + tl.desc;

  // Heatmap
  const HEATMAP_CATEGORIES = [
    { name: "Password",    exposed: !(state.hideOn || state.privacyModeOn) },
    { name: "Card No.",    exposed: !(state.hideOn || state.privacyModeOn) },
    { name: "PIN",         exposed: !(state.hideOn || state.privacyModeOn) },
    { name: "SSN",         exposed: !(state.hideOn || state.privacyModeOn) },
    { name: "Email",       exposed: !(state.hideOn || state.privacyModeOn) },
    { name: "Salary",      exposed: !(state.hideOn || state.privacyModeOn) },
    { name: "Messages",    exposed: !(state.hideOn || state.privacyModeOn) },
    { name: "Notifications", exposed: !state.notifOn },
    { name: "Documents",   exposed: !(state.hideOn || state.privacyModeOn) },
    { name: "Medical",     exposed: !(state.hideOn || state.privacyModeOn) },
    { name: "Screen",      exposed: !state.blurOn },
    { name: "Lock",        exposed: state.lockCount === 0 },
  ];

  document.getElementById("heatmapGrid").innerHTML = HEATMAP_CATEGORIES.map(c =>
    `<div class="heatmap-cell ${c.exposed ? "exposed" : "protected"}">${escHtml(c.name)}</div>`
  ).join("");

  // Recommendations
  renderRiskRecommendations();
}

function renderRiskRecommendations() {
  const recs = [];
  if (!state.privacyModeOn) recs.push("Enable Privacy Mode to activate all protections simultaneously.");
  if (!state.blurOn)        recs.push("Enable Screen Blur to prevent reading from a distance.");
  if (!state.hideOn)        recs.push("Enable Sensitive Info Masking to hide credentials on screen.");
  if (!state.notifOn)       recs.push("Enable Notification Privacy — messages expose credentials.");
  if (state.lockCount === 0) recs.push("Use Screen Lock — unattended screens are a major risk.");
  if (state.quizHistory.length === 0) recs.push("Complete the Awareness Quiz to test your privacy knowledge.");
  if (recs.length === 0)    recs.push("All current controls are active. Keep practicing good privacy habits.");

  document.getElementById("riskRecList").innerHTML = recs.map(r => `<li>${escHtml(r)}</li>`).join("");
}

// Audit button
document.getElementById("btnRunAudit").addEventListener("click", () => {
  state.auditCount++;
  saveState();
  logActivity("Privacy audit run");

  const checks = [
    { text: "Privacy Mode is active",        pass: state.privacyModeOn },
    { text: "Screen blur is enabled",         pass: state.blurOn },
    { text: "Sensitive info masking is on",   pass: state.hideOn },
    { text: "Notification privacy is on",     pass: state.notifOn },
    { text: "Screen has been locked at least once", pass: state.lockCount > 0 },
    { text: "Quiz attempted at least once",   pass: state.quizHistory.length > 0 },
    { text: "No recent unprotected incidents",pass: state.exposedCount === 0 },
    { text: "Score history recorded",         pass: state.scoreHistory.length > 1 },
  ];

  document.getElementById("auditList").innerHTML = checks.map(c =>
    `<div class="audit-item ${c.pass ? "pass" : "fail"}">
       <span class="audit-icon">${c.pass ? "✓" : "✗"}</span>
       <span class="audit-text">${escHtml(c.text)}</span>
       <span class="audit-result">${c.pass ? "PASS" : "FAIL"}</span>
     </div>`
  ).join("");

  renderRiskRecommendations();
  renderDashboard();
  showToast("Privacy audit completed — " + checks.filter(c => c.pass).length + "/" + checks.length + " checks passed");
});

/* ============================================================
   SECTION 6 — ANALYTICS
============================================================ */
function renderAnalytics() {
  recalcScores();

  // Charts
  drawBarChart(
    "analyticsIncidentChart", "anIncidentEmpty",
    state.incidentHistory.slice(-10).map((_, i) => "#" + (i + 1)),
    new Array(state.incidentHistory.slice(-10).length).fill(1),
    "#3b82f6"
  );
  drawLineChart("analyticsScoreChart", "anScoreEmpty", state.scoreHistory, "#8b5cf6");

  // Quiz history table
  const tbody = document.getElementById("quizHistBody");
  if (state.quizHistory.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="table-empty">No quiz attempts yet.</td></tr>';
  } else {
    tbody.innerHTML = state.quizHistory.map((q, i) => {
      const pct   = Math.round((q.score / 10) * 100);
      const grade = q.score >= 9 ? "A+" : q.score >= 7 ? "A" : q.score >= 5 ? "B" : q.score >= 3 ? "C" : "F";
      return `<tr>
        <td>${i + 1}</td>
        <td>${escHtml(q.date)}</td>
        <td>${q.score} / 10 (${pct}%)</td>
        <td>${grade}</td>
      </tr>`;
    }).join("");
  }

  // Activity table
  const atbody = document.getElementById("activityTableBody");
  if (state.activityLog.length === 0) {
    atbody.innerHTML = '<tr><td colspan="2" class="table-empty">No activity recorded.</td></tr>';
  } else {
    atbody.innerHTML = state.activityLog.map(a =>
      `<tr><td>${a.time}</td><td>${escHtml(a.text)}</td></tr>`
    ).join("");
  }

  // Stats
  document.getElementById("anPrivacyUses").textContent = state.privacyModeUses;
  document.getElementById("anBlurUses").textContent    = state.blurUses;
  document.getElementById("anLockCount").textContent   = state.lockCount;
  document.getElementById("anAuditCount").textContent  = state.auditCount;
}

// Download report
document.getElementById("btnDownloadReport").addEventListener("click", generateReport);

function generateReport() {
  recalcScores();
  const tl   = getThreatLevel();
  const best = state.quizHistory.length
    ? Math.max(...state.quizHistory.map(q => q.score))
    : "N/A";

  const lines = [
    "======================================================",
    "  SMART SCREEN PRIVACY SIMULATOR 2.0 — PRIVACY REPORT",
    "======================================================",
    "",
    "Generated: " + new Date().toLocaleString(),
    "",
    "--- PRIVACY SCORE ---",
    "Current Score  : " + state.privacyScore + " / 100",
    "Risk Score     : " + state.riskScore    + " / 100",
    "Threat Level   : " + tl.label,
    "Exposure Level : " + getExposurePercent() + "%",
    "",
    "--- PROTECTION SETTINGS ---",
    "Privacy Mode         : " + (state.privacyModeOn ? "ON" : "OFF"),
    "Screen Blur          : " + (state.blurOn        ? "ON" : "OFF"),
    "Info Masking         : " + (state.hideOn         ? "ON" : "OFF"),
    "Notification Privacy : " + (state.notifOn        ? "ON" : "OFF"),
    "",
    "--- SIMULATION STATISTICS ---",
    "Total Incidents Simulated : " + state.incidentCount,
    "Protected Incidents       : " + state.protectedCount,
    "Exposed Incidents         : " + state.exposedCount,
    "Screen Lock Count         : " + state.lockCount,
    "Privacy Mode Uses         : " + state.privacyModeUses,
    "Blur Activations          : " + state.blurUses,
    "Audits Run                : " + state.auditCount,
    "",
    "--- QUIZ PERFORMANCE ---",
    "Total Attempts : " + state.quizHistory.length,
    "Best Score     : " + best + (best !== "N/A" ? " / 10" : ""),
    "",
    "Quiz History:",
    ...state.quizHistory.map((q, i) =>
      "  #" + (i + 1) + " | " + q.date + " | Score: " + q.score + "/10"),
    "",
    "--- RISK ANALYSIS ---",
    "Based on current settings:",
    "  High Risk (60-100): Critical — enable protections",
    "  Medium Risk (30-59): Some controls inactive",
    "  Low Risk (0-29): Good protection level",
    "Current Risk Score: " + state.riskScore + " (" + tl.label + ")",
    "",
    "--- RECOMMENDATIONS ---",
    ...getRawRecommendations(),
    "",
    "--- RECENT ACTIVITY LOG ---",
    ...state.activityLog.slice(0, 20).map(a => "  [" + a.time + "] " + a.text),
    "",
    "======================================================",
    "  END OF REPORT — Smart Screen Privacy Simulator 2.0",
    "  College ICT Project — All data is fictional.",
    "======================================================",
  ];

  const blob = new Blob([lines.join("\n")], { type: "text/plain" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = "privacy-report-" + Date.now() + ".txt";
  a.click();
  URL.revokeObjectURL(url);

  logActivity("Privacy report downloaded");
  showToast("Report downloaded as .txt file", "success");
}

function getRawRecommendations() {
  const recs = [];
  if (!state.privacyModeOn) recs.push("  → Enable Privacy Mode for comprehensive protection.");
  if (!state.blurOn)        recs.push("  → Enable Screen Blur to obscure content from distance.");
  if (!state.hideOn)        recs.push("  → Enable Sensitive Info Masking.");
  if (!state.notifOn)       recs.push("  → Enable Notification Privacy.");
  if (state.lockCount === 0) recs.push("  → Use Screen Lock when stepping away.");
  if (recs.length === 0)    recs.push("  → All controls active. Maintain good privacy habits.");
  return recs;
}

// Clear all data
document.getElementById("btnClearData").addEventListener("click", () => {
  if (!confirm("Clear all saved data? This cannot be undone.")) return;
  localStorage.removeItem("sps2_state");
  state = Object.assign({}, DEFAULT_STATE);
  saveState();
  applyAll();
  renderDashboard();
  renderAnalytics();
  showToast("All data cleared", "danger");
});

/* ============================================================
   SECTION 7 — AWARENESS QUIZ (10 questions)
============================================================ */
const QUIZ_DATA = [
  {
    q: "What is 'shoulder surfing'?",
    opts: [
      "Watching someone's screen to steal information",
      "A technique for fixing broken monitors",
      "An online gaming strategy",
      "A type of phishing email attack",
    ],
    correct: 0,
    explain: "Shoulder surfing is when an attacker looks over your shoulder (or from nearby) to observe sensitive information like passwords, PINs, or personal data on your screen. It is a common low-tech attack that requires no hacking skills.",
  },
  {
    q: "Which of the following BEST protects against shoulder surfing in a public place?",
    opts: [
      "Using a stronger password",
      "Installing antivirus software",
      "Using a physical privacy screen filter",
      "Enabling two-factor authentication",
    ],
    correct: 2,
    explain: "A physical privacy screen filter narrows the viewing angle of your display to around 60 degrees, making it impossible for nearby observers to read the screen. It is the most direct solution to shoulder surfing.",
  },
  {
    q: "You are typing your bank PIN at an ATM. Someone moves very close behind you. You should:",
    opts: [
      "Type faster to finish quickly",
      "Shield the keypad with your free hand and cancel if unsafe",
      "Ask them loudly what they are looking at",
      "Complete the transaction and change your PIN later",
    ],
    correct: 1,
    explain: "Always shield the keypad with your free hand and body. If you feel watched or unsafe, cancel the transaction immediately. You can always retry at a safer time or machine.",
  },
  {
    q: "Which data type is MOST valuable to a shoulder surfing attacker?",
    opts: [
      "Your screen's wallpaper",
      "PINs, passwords, and account numbers",
      "The time and date on your taskbar",
      "Your browser's bookmarks bar",
    ],
    correct: 1,
    explain: "PINs, passwords, and account numbers can be used immediately for financial fraud, identity theft, or account takeover. These are the primary targets of shoulder surfing attacks.",
  },
  {
    q: "Which is the safest screen locking habit?",
    opts: [
      "Lock only when leaving for the day",
      "Lock only when you have sensitive data open",
      "Lock your screen whenever you step away, even briefly",
      "Only lock in public places",
    ],
    correct: 2,
    explain: "Always lock your screen when stepping away, even for one minute. It takes under a minute for someone to copy or photograph sensitive information from an unattended screen.",
  },
  {
    q: "What information can a notification on a locked phone accidentally reveal?",
    opts: [
      "Your phone's battery level only",
      "Only the app icon",
      "Full message content including passwords, medical info, or bank details",
      "Nothing — locked phones show no information",
    ],
    correct: 2,
    explain: "By default, many phones show full notification content on the lock screen. This can include bank transaction amounts, message content with sensitive data, medical test results, and more — all visible to any bystander.",
  },
  {
    q: "You are working in a coffee shop. The best practice is to:",
    opts: [
      "Work normally — coffee shop Wi-Fi is safe",
      "Sit with your back to the wall, reduce screen brightness, use a privacy filter",
      "Only open non-sensitive files in public",
      "Use a VPN — this fully protects against shoulder surfing",
    ],
    correct: 1,
    explain: "Sitting with your back to the wall eliminates the rear angle of observation. Reduced brightness limits distance visibility. A privacy filter narrows the viewing angle. A VPN protects network traffic but does nothing against someone looking at your screen.",
  },
  {
    q: "What is an 'exposure heatmap' in screen privacy?",
    opts: [
      "A temperature map showing how hot your screen is",
      "A visual representation of which screen areas contain sensitive data",
      "A type of screen-saver that shows fake data",
      "A security tool for detecting malware",
    ],
    correct: 1,
    explain: "An exposure heatmap visually highlights which areas or categories of information on a screen are currently visible (exposed) or protected. It helps users quickly understand their privacy risk level.",
  },
  {
    q: "Which of the following is NOT an effective screen privacy technique?",
    opts: [
      "Using a privacy screen filter",
      "Locking your screen when unattended",
      "Enabling a screensaver that starts after 1 minute",
      "Using a bright, vivid desktop wallpaper for 'camouflage'",
    ],
    correct: 3,
    explain: "A bright or patterned wallpaper provides no privacy protection — it only affects the desktop background, not application content. Effective techniques involve physical barriers (filter), access control (lock), or software masking.",
  },
  {
    q: "What does LocalStorage allow a web application to do?",
    opts: [
      "Save data to a remote database server",
      "Access the user's real camera and microphone",
      "Store data locally in the browser that persists after the page is closed",
      "Connect to external APIs for real-time data",
    ],
    correct: 2,
    explain: "LocalStorage is a browser-based key-value store that keeps data permanently on the user's device — no server or database needed. This app uses it to save your activity history, quiz scores, and settings so they survive page refreshes.",
  },
];

let quizInitialized = false;
let quizDone        = false;

function initQuiz() {
  if (quizInitialized) return;
  quizInitialized = true;
  renderQuizQuestions();
}

function renderQuizQuestions() {
  document.getElementById("quizQuestions").innerHTML = QUIZ_DATA.map((q, qi) =>
    `<div class="quiz-question" id="qq-${qi}">
       <div class="quiz-q-text"><span class="quiz-q-num">Q${qi + 1}.</span>${escHtml(q.q)}</div>
       <div class="quiz-options">
         ${q.opts.map((opt, oi) =>
           `<label class="quiz-option" id="opt-${qi}-${oi}">
              <input type="radio" name="q${qi}" value="${oi}" />
              ${escHtml(opt)}
            </label>`
         ).join("")}
       </div>
     </div>`
  ).join("");

  document.getElementById("btnSubmitQuiz").style.display = "inline-flex";
  document.getElementById("btnResetQuiz").style.display  = "none";
  document.getElementById("quizResults").style.display   = "none";
  quizDone = false;
}

document.getElementById("btnSubmitQuiz").addEventListener("click", submitQuiz);
document.getElementById("btnResetQuiz").addEventListener("click", () => {
  quizInitialized = false;
  quizDone        = false;
  initQuiz();
});

function submitQuiz() {
  if (quizDone) return;

  // Pre-check all answered
  for (let qi = 0; qi < QUIZ_DATA.length; qi++) {
    if (!document.querySelector(`input[name="q${qi}"]:checked`)) {
      showToast("Please answer all 10 questions before submitting.", "danger");
      return;
    }
  }

  let score = 0;
  QUIZ_DATA.forEach((q, qi) => {
    const sel = document.querySelector(`input[name="q${qi}"]:checked`);
    const val = parseInt(sel.value, 10);

    q.opts.forEach((_, oi) => {
      const optEl = document.getElementById(`opt-${qi}-${oi}`);
      optEl.style.pointerEvents = "none";
      if (oi === q.correct)              optEl.classList.add("correct");
      else if (oi === val && val !== q.correct) optEl.classList.add("wrong");
    });

    if (val === q.correct) score++;
  });

  quizDone = true;

  state.quizHistory.push({ score, date: nowDate(), pct: Math.round((score / 10) * 100) });
  saveState();
  logActivity("Quiz completed — scored " + score + "/10");

  const grade = score >= 9 ? "Excellent (A+)" : score >= 7 ? "Good (A)"
              : score >= 5 ? "Fair (B)"        : score >= 3 ? "Needs Work (C)" : "Poor (F)";
  const color = score >= 7 ? "var(--success)"  : score >= 5 ? "var(--warning)" : "var(--danger)";

  const resEl = document.getElementById("quizResults");
  resEl.style.display = "block";
  resEl.innerHTML =
    `<div class="quiz-score-line">${grade} — Score: <span style="color:${color}">${score} / 10</span></div>` +
    QUIZ_DATA.map((q, qi) => {
      const sel    = document.querySelector(`input[name="q${qi}"]:checked`);
      const chosen = sel ? parseInt(sel.value, 10) : -1;
      const ok     = chosen === q.correct;
      return `<div style="margin-bottom:12px;">
        <div style="font-size:13px;font-weight:600;color:${ok ? "var(--success)" : "var(--danger)"};">
          ${ok ? "✓" : "✗"} Q${qi + 1}: ${ok ? "Correct" : "Incorrect — Correct: " + escHtml(q.opts[q.correct])}
        </div>
        <div class="quiz-explanation">${escHtml(q.explain)}</div>
      </div>`;
    }).join("");

  document.getElementById("btnSubmitQuiz").style.display = "none";
  document.getElementById("btnResetQuiz").style.display  = "inline-flex";

  renderDashboard();
  showToast("Quiz submitted — Score: " + score + "/10", score >= 7 ? "success" : "danger");
}

/* ============================================================
   SECTION 8 — PRESENTATION TABS
============================================================ */
document.querySelectorAll(".ptab").forEach(tab => {
  tab.addEventListener("click", function() {
    document.querySelectorAll(".ptab").forEach(t => t.classList.remove("active"));
    document.querySelectorAll(".ptab-panel").forEach(p => p.classList.remove("active"));
    this.classList.add("active");
    document.getElementById("ptab-" + this.dataset.ptab).classList.add("active");
  });
});

function renderPresentation() {
  renderVivaQA();
}

/* ============================================================
   VIVA Q&A DATA — 25 questions
============================================================ */
const VIVA_DATA = [
  { q: "What is the purpose of this project?", a: "Smart Screen Privacy Simulator 2.0 is a browser-based cybersecurity awareness application that simulates real-world visual privacy threats — specifically shoulder surfing and notification exposure — and demonstrates how privacy controls protect sensitive information. All data used is entirely fictional." },
  { q: "What is shoulder surfing?", a: "Shoulder surfing is a physical attack where someone observes another person's screen, keyboard, or display from a close distance to steal sensitive information like passwords, PINs, credit card numbers, or confidential emails. It requires no technical hacking skills." },
  { q: "What technologies did you use?", a: "HTML5 for page structure, CSS3 for styling and animations (including CSS variables, blur filters, transitions), Vanilla JavaScript for all application logic, HTML Canvas for charts, and LocalStorage for data persistence. No frameworks, no backend, no paid APIs." },
  { q: "What is LocalStorage and why did you use it?", a: "LocalStorage is a browser key-value storage API that persists data permanently without a server or database. I used it to save the application state — activity history, quiz scores, control settings, incident counts — so data survives page refreshes." },
  { q: "What is the DOM and how do you use it?", a: "The Document Object Model (DOM) is the browser's live representation of the HTML page as a tree of objects. JavaScript interacts with it via methods like getElementById(), querySelector(), and properties like innerHTML and classList to dynamically update the page without reloading." },
  { q: "What is an event listener?", a: "An event listener is a JavaScript function that waits for a specific action on an element — like a click, keypress, or change — and executes code when that action happens. For example: element.addEventListener('click', myFunction). I used these for all buttons and toggles." },
  { q: "How does your privacy score work?", a: "The privacy score starts at 50 and increases as controls are enabled: +20 for Privacy Mode, +12 for Blur, +10 for Info Masking, +8 for Notification Privacy, up to +10 for quiz performance. It caps at 100. The risk score works inversely, starting at 100 and decreasing with each protection." },
  { q: "What is the difference between privacy score and risk score?", a: "Privacy score measures how well-protected the user is (higher = better). Risk score measures how vulnerable the screen is to observation (lower = better). They move in opposite directions and are both calculated from the same set of active controls." },
  { q: "What is the exposure heatmap?", a: "The exposure heatmap is a visual grid where each cell represents a category of sensitive data (password, card number, SSN, etc.). Cells are red when that data type is currently exposed (unprotected) and green when protected. It gives an instant overview of privacy status." },
  { q: "What is a privacy audit?", a: "A privacy audit checks multiple security criteria against the current state: is Privacy Mode on? Is the screen blurred? Has the screen been locked? Has the quiz been attempted? It produces a pass/fail result for each check, helping the user identify specific gaps." },
  { q: "What is CSS filter: blur() and how do you use it?", a: "CSS filter: blur(10px) applies a Gaussian blur effect to an element, making its content unreadable. I apply this class to the simulated screen element when the blur control is enabled, visually demonstrating how a screen blur tool would appear to an observer." },
  { q: "What is CSS custom properties (variables)?", a: "CSS variables are defined with --name and used as var(--name). I used them to define the entire colour palette (--accent, --danger, --surface, etc.) in one place, making the design consistent and easy to update. If I change --accent, every element that uses it updates instantly." },
  { q: "How do you save data to LocalStorage?", a: "Using localStorage.setItem('key', JSON.stringify(data)) to save, and JSON.parse(localStorage.getItem('key')) to retrieve. JSON.stringify converts a JavaScript object to a string, and JSON.parse converts it back. I always wrap the read in a try-catch in case the stored data is corrupted." },
  { q: "What is JSON?", a: "JSON (JavaScript Object Notation) is a text format for representing structured data as key-value pairs. It is human-readable and directly compatible with JavaScript objects. I use it to serialise the entire application state into a single string for LocalStorage storage." },
  { q: "How does the quiz scoring work?", a: "For each question, the user selects a radio button. On submit, JavaScript checks each selection against the stored correct answer index. Correct answers increment the score counter. After all checks, the final score is saved to history in LocalStorage and displayed with per-question feedback." },
  { q: "What is HTML Canvas and how did you use it?", a: "HTML Canvas is an element that allows JavaScript to draw graphics directly in the browser using the 2D drawing API. I used it to draw bar charts (incident history) and line charts (score history) without any external library, using functions like fillRect(), beginPath(), and fillText()." },
  { q: "Why does the observer view apply a blur?", a: "The CSS blur simulates the visual degradation that occurs when viewing a screen from an angle or distance — colours bleed together and text becomes harder to read. While a real observer would see the screen clearly from close range, the blur effectively demonstrates the concept of privacy filtering." },
  { q: "What are the limitations of this project?", a: "The main limitations are: 1) No real screen capture — only fictional data is used. 2) No actual webcam — cannot detect real bystanders. 3) Observer simulation is CSS-only, not physically accurate. 4) No multi-user support. 5) LocalStorage is per-browser, so data does not sync across devices." },
  { q: "What is the difference between blur and hiding sensitive info?", a: "Blur applies a visual filter to the entire simulated screen, reducing readability from a distance. Hiding sensitive info replaces specific text content with bullet placeholders, so even at close range the information is not visible. Privacy Mode enables both simultaneously for maximum protection." },
  { q: "How does notification privacy work?", a: "The notification privacy control adds a CSS blur filter to the text content inside notification elements on the simulated screen, while leaving the app name visible. This mirrors how real OS notification privacy settings work — you see which app sent a message but not the content." },
  { q: "Why did you choose Vanilla JavaScript instead of a framework like React?", a: "This is a college ICT project meant to demonstrate core web development skills. Using Vanilla JavaScript shows understanding of the DOM, event handling, state management, and the browser's native APIs. Frameworks add abstraction that can hide these fundamentals, and they also require Node.js and npm." },
  { q: "What is the difference between HTTP and LocalStorage in terms of data storage?", a: "HTTP sends data to a server on every request; it does not store data in the browser. LocalStorage stores data permanently in the browser with no server involved. LocalStorage survives browser restarts; session data would be lost. I chose LocalStorage because this project has no backend server." },
  { q: "What is a closure in JavaScript?", a: "A closure is a function that retains access to variables from its outer (enclosing) scope even after the outer function has returned. In this project, event listener callbacks are closures — they access variables like 'state' that are defined in the outer module scope." },
  { q: "What future improvements would you make?", a: "Future improvements include: AI-based privacy recommendations, opt-in real-time screen analysis using local computer vision (TensorFlow.js), OS integration to detect when users walk away and auto-lock, actual privacy-filter hardware integration, multi-user organisational dashboards, and gamification with badges." },
  { q: "What did you learn from building this project?", a: "I learned how to structure a large single-page application without a framework, manage application state with LocalStorage, draw charts from scratch using the Canvas API, build responsive layouts with CSS Grid and Flexbox, and simulate security concepts through visual demonstrations — while keeping all interactions educational and ethical." },
];

function renderVivaQA() {
  const container = document.getElementById("vivaList");
  if (!container || container.children.length > 0) return;

  container.innerHTML = VIVA_DATA.map((item, i) =>
    `<div class="viva-item">
       <div class="viva-q" data-index="${i}">
         <span><span class="viva-q-num">Q${i + 1}.</span>${escHtml(item.q)}</span>
         <span class="viva-toggle">+</span>
       </div>
       <div class="viva-a" id="viva-a-${i}">${escHtml(item.a)}</div>
     </div>`
  ).join("");

  // Toggle answers
  container.querySelectorAll(".viva-q").forEach(el => {
    el.addEventListener("click", function() {
      const idx    = this.dataset.index;
      const answer = document.getElementById("viva-a-" + idx);
      const toggle = this.querySelector(".viva-toggle");
      answer.classList.toggle("open");
      toggle.textContent = answer.classList.contains("open") ? "−" : "+";
    });
  });
}

/* ============================================================
   HELPER — HTML escape
============================================================ */
function escHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* ============================================================
   RESTORE UI STATE — called on boot
============================================================ */
function restoreUIState() {
  applyAll();
  // Update lockStatus badge
  const ls = document.getElementById("lockStatus");
  if (ls) {
    ls.textContent = "UNLOCKED";
    ls.className   = "ctrl-badge off";
  }
}

/* ============================================================
   BOOT — DOMContentLoaded
============================================================ */
document.addEventListener("DOMContentLoaded", () => {
  restoreUIState();
  recalcScores();
  renderDashboard();
  switchSection("dashboard");
});
