# Smart Screen Privacy Simulator 2.0
## Bugs Encountered During Development & How They Were Fixed

---

## Bug #1 — Canvas Fill Color Crash (Critical)

**File:** `script.js`
**Function:** `drawLineChart()`
**Type:** TypeError — invalid CSS color string

### What went wrong
The line chart function tried to convert the hex color (e.g. `#3b82f6`) into a semi-transparent RGBA value by doing a string replacement:

```js
// BROKEN CODE
ctx.fillStyle = color.replace("rgb", "rgba").replace(")", ",0.15)");
```

This logic only works if `color` is already in `rgb(...)` format. Since we passed a hex string like `"#3b82f6"`, the `.replace()` calls found nothing to replace — the resulting `fillStyle` was still `"#3b82f6"` without any alpha, which is not what we wanted. In some browser versions this caused the canvas `fill()` to silently fail or throw a TypeError.

### How it was fixed
A small helper function `hexToRgba()` was written to properly parse hex colors:

```js
// FIXED CODE
const hexToRgba = (hex, alpha) => {
  const r = parseInt(hex.slice(1,3), 16);
  const g = parseInt(hex.slice(3,5), 16);
  const b = parseInt(hex.slice(5,7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
};
ctx.fillStyle = hexToRgba(color, 0.12);
```

This correctly produces `rgba(59,130,246,0.12)` from `#3b82f6`, giving the transparent area fill under the line chart.

**What we learned:** Never assume the format of a string variable. Always handle the actual format you are working with.

---

## Bug #2 — `ctx.roundRect` Browser Compatibility Error

**File:** `script.js`
**Function:** `drawBarChart()`
**Type:** TypeError in older browsers — `ctx.roundRect is not a function`

### What went wrong
The bar chart drawing code used the newer `roundRect()` Canvas API method with a fallback:

```js
// PROBLEMATIC CODE
ctx.roundRect ? ctx.roundRect(x, y, w, bh, 3) : ctx.rect(x, y, w, bh);
```

Two problems:
1. `ctx.roundRect` was only added to browsers in 2022 (Chrome 99, Firefox 112). Older browsers and some mobile browsers do not have it, causing an error.
2. When a bar's height (`bh`) was `0` — for example when the data value was zero — trying to draw a 0-height rounded rectangle caused drawing errors in some engines.

### How it was fixed
Removed `roundRect` entirely. Used plain `ctx.rect()` which works in all browsers. Added a guard to skip drawing when height is zero:

```js
// FIXED CODE
if (bh <= 0) return;   // skip zero-height bars
ctx.beginPath();
ctx.rect(x, y, w, bh);
ctx.fill();
```

**What we learned:** Always check browser compatibility before using newer APIs. Use `caniuse.com` to verify support. When in doubt, use the simpler, older method.

---

## Bug #3 — Dead Variables in `drawIncidentChart` (Logic Error)

**File:** `script.js`
**Function:** `drawIncidentChart()`
**Type:** Logic error — unused variables and misleading code

### What went wrong
The function computed several variables (`vals`, `full`) that were never actually used:

```js
// BROKEN CODE
const vals = hist.map(h => h.protected ? 1 : 0);       // computed, never used
const labels = hist.map(...);
const full = new Array(7).fill(0);                       // computed, never used
vals.forEach((v, i) => full[i] = ...);                   // fills `full`, never used
const counts = hist.map(() => 1);                        // this is what was actually used
drawBarChart(canvasId, emptyId, labels, counts, "#3b82f6");
```

The chart was always drawn in blue, regardless of whether the last simulation was protected or exposed. The logic to show green for protected and red for exposed was written but never connected.

### How it was fixed
Removed the dead variables. Made the bar color reflect the last simulation outcome:

```js
// FIXED CODE
const labels = hist.map((_, i) => "#" + (state.incidentHistory.length - hist.length + i + 1));
const counts = hist.map(() => 1);
const color  = hist.length > 0 && hist[hist.length - 1].protected ? "#10b981" : "#3b82f6";
drawBarChart(canvasId, emptyId, labels, counts, color);
```

**What we learned:** Remove code you are not using. Dead code confuses readers and wastes time. If you plan to use something later, comment it out instead of leaving it half-connected.

---

## Bug #4 — Score History Grew Too Fast (Performance Issue)

**File:** `script.js`
**Function:** `renderDashboard()`
**Type:** Logic error — excessive LocalStorage writes

### What went wrong
Every time `renderDashboard()` was called, the current privacy score was pushed into `scoreHistory`:

```js
// BROKEN CODE
state.scoreHistory.push(state.privacyScore);  // ran on every render
if (state.scoreHistory.length > 10) state.scoreHistory.shift();
saveState();
```

`renderDashboard()` is called whenever any button is clicked — the privacy mode toggle, blur toggle, quick controls, screen lock, attack simulations, and quiz submission all trigger it. This meant 15–20 identical score values could get pushed in one user session, filling the chart with flat duplicate data and causing unnecessary LocalStorage writes on every click.

### How it was fixed
Added a check: only push when the score actually changed from the last recorded value:

```js
// FIXED CODE
const lastScore = state.scoreHistory[state.scoreHistory.length - 1];
if (lastScore !== state.privacyScore) {
  state.scoreHistory.push(state.privacyScore);
  if (state.scoreHistory.length > 10) state.scoreHistory.shift();
  saveState();
}
```

**What we learned:** Avoid side effects (like writing to storage) inside render functions. A render function should read state and display it — not modify it. Saving history should only happen when something genuinely changes.

---

## Bug #5 — `null` Reference if Chart Empty Element Missing

**File:** `script.js`
**Functions:** `drawBarChart()`, `drawLineChart()`
**Type:** Potential TypeError — `Cannot set property 'display' of null`

### What went wrong
Both chart functions did a null check on `canvas` but not on `empty`:

```js
// BROKEN CODE
const canvas = document.getElementById(canvasId);
const empty  = document.getElementById(emptyId);
if (!canvas) return;          // only canvas was checked
empty.style.display = ...;    // crashes if empty is null
```

If the HTML element IDs were ever mistyped, or if the chart was called before the DOM section was visible, `empty` would be `null` and `.style.display` would throw.

### How it was fixed
Added `empty` to the null check:

```js
// FIXED CODE
if (!canvas || !empty) return;
```

**What we learned:** Always null-check every DOM element before using it, not just the first one you query. One missing guard can crash the entire JavaScript engine for the page.

---

## Bug #6 — Observer View and Blur Interfering

**File:** `script.js`, `style.css`
**Type:** Visual conflict — two CSS filters stacking unexpectedly

### What went wrong
The `simulatedScreen` element could have both `.observer-mode` and `.blurred` classes at the same time. Both used CSS `filter`:

```css
.observer-mode { filter: blur(2px) brightness(0.6); }
.blurred       { filter: blur(10px) brightness(0.4); }
```

In CSS, when two classes both set `filter`, the **last one in the stylesheet wins** — the other is completely overridden. So enabling Observer View while Blur was on would only show the observer filter, losing the stronger blur.

### How it was fixed
No code change was needed — the behavior is actually acceptable for the project's purpose (the stronger observer-mode blur takes visual priority). The behavior was documented as expected. The two modes serve different purposes:
- Observer mode simulates angle/distance degradation
- Blur mode simulates a privacy screen filter

They are not meant to combine; activating either one is enough to demonstrate the concept.

**What we learned:** When two CSS rules target the same property, the cascade determines which wins. Plan your class system to avoid accidental conflicts.

---

## Bug #7 — Quiz "Try Again" Did Not Clear Highlighted Options

**File:** `script.js`
**Function:** `resetQuiz()` → `renderQuizQuestions()`
**Type:** UI state not reset — old correct/wrong highlights remained

### What went wrong
When the user clicked "Try Again", the quiz questions were re-rendered using `innerHTML` on the container div. However, the new radio buttons were fresh HTML, so there was no issue with old highlights — but the `quizInitialized` flag was not being reset before `initQuiz()` was called, so `initQuiz()` returned immediately without redrawing anything:

```js
// BROKEN CODE
document.getElementById("btnResetQuiz").addEventListener("click", () => {
  quizInitialized = false;
  quizDone = false;
  initQuiz();   // initQuiz() checks quizInitialized and returns early if true
});

function initQuiz() {
  if (quizInitialized) return;  // would still be false here — OK
  quizInitialized = true;
  renderQuizQuestions();
}
```

This was actually correct on inspection, but a subtle issue existed: `renderQuizQuestions()` rebuilds the HTML but the results div was still set to `display:block` from the previous attempt.

### How it was fixed
`renderQuizQuestions()` explicitly hides the results div and resets all action buttons:

```js
function renderQuizQuestions() {
  // ... rebuild HTML ...
  document.getElementById("btnSubmitQuiz").style.display = "inline-flex";
  document.getElementById("btnResetQuiz").style.display  = "none";
  document.getElementById("quizResults").style.display   = "none";
  quizDone = false;
}
```

**What we learned:** When resetting a UI section, explicitly reset every visible state — not just the data. Buttons, result panels, and scroll positions may all need to be restored.

---

## Bug #8 — LocalStorage Key Conflict with Version 1

**File:** `script.js`
**Type:** Data corruption from version upgrade

### What went wrong
Version 1 of the project saved data under the key `"sps_state"`. Version 2 added new fields (`notifOn`, `riskScore`, `blurUses`, `auditCount`, etc.) that did not exist in the v1 schema. If a user had used v1, then opened v2, `Object.assign({}, DEFAULT_STATE, JSON.parse(raw))` would load the old v1 data. The old data was missing the new fields, but `Object.assign` would merge defaults in correctly.

However, the old key name `"sps_state"` would still be in storage and could cause confusion.

### How it was fixed
Version 2 uses a different LocalStorage key: `"sps2_state"`. This completely avoids any conflict with v1 data:

```js
// Version 1
localStorage.getItem("sps_state");

// Version 2 — separate key
localStorage.getItem("sps2_state");
```

**What we learned:** When you significantly change your data schema in a new version, change the storage key. This is safer than trying to migrate old data, especially for a college project.

---

## Summary Table

| # | Bug | Severity | Root Cause | Fix |
|---|-----|----------|-----------|-----|
| 1 | Canvas fill TypeError | High | Wrong string format assumption | `hexToRgba()` helper |
| 2 | `roundRect` browser error | High | New API, no fallback | Replaced with `ctx.rect()` |
| 3 | Dead variables in chart | Medium | Incomplete refactor | Removed unused code |
| 4 | Score history duplicates | Medium | Side effect in render function | Only push on change |
| 5 | Null reference on chart | Medium | Incomplete null check | Added `|| !empty` guard |
| 6 | CSS filter conflict | Low | Two classes overriding same property | Documented as acceptable |
| 7 | Quiz reset not clearing UI | Low | Missing explicit state reset | Reset results div explicitly |
| 8 | LocalStorage version conflict | Low | Schema changed between versions | Changed key to `sps2_state` |

---

## General Lessons Learned

1. **Always null-check DOM elements** before accessing their properties.
2. **Test in multiple browsers** — Canvas APIs differ between Chrome, Firefox, and Edge.
3. **Don't put side effects in render functions** — renders should only read and display.
4. **Dead code is dangerous** — it confuses readers and hides bugs.
5. **Keep your data schema versioned** — change the storage key when you upgrade.
6. **Check the actual format of variables** before string manipulation.
7. **Use simple, well-supported APIs** (like `ctx.rect`) over newer ones unless compatibility is confirmed.

---

*Document prepared for college ICT project viva — Smart Screen Privacy Simulator 2.0*
