// Interview Quest game logic.
// Top half: pure functions (also exported for node, see scripts/selfcheck.js).
// Bottom half: DOM wiring, only runs in a browser.

const D = typeof PHASES !== "undefined"
  ? { PLAN, PROBLEMS, PHASES, SD_WEEKS, CATEGORY_ORDER }
  : require("./data.js");

const STORE_KEY = "interview-quest-v1";
const PTS = { E: 1, M: 2, H: 3 };
const PROB_XP = { E: 10, M: 20, H: 35 };
const SD_XP = { read: 15, review: 10, ood: 25, design: 40, mock: 50 };
const DIFF = { E: "Easy", M: "Medium", H: "Hard" };
const MAX_LEVEL = 15;
const TITLES = ["Fresh Grad", "Résumé Polisher", "LeetCode Rookie", "Pattern Spotter", "Two-Pointer Tinkerer",
  "Phone Screen Survivor", "Recursion Wrangler", "Whiteboard Warrior", "Systems Thinker", "Big-O Boss",
  "Onsite Contender", "Tech Lead Material", "Offer Magnet", "Staff Engineer Vibes", "Interview Legend"];
const UNLOCKS = ["Room, desk, chair & laptop", "Desk lamp", "Coffee mug", "Plant", "Second monitor",
  "Whiteboard (a note per SD week)", "Bookshelf (a book per category)", "Rug & poster", "Server rack",
  "Window with night skyline", "Bean bag", "Neon sign", "Trophy shelf", "Office cat", "Glowing offer letter"];
const SD_ITEMS = D.SD_WEEKS.flatMap((w) => w.items);
const SD_KIND = Object.fromEntries(SD_ITEMS.map((i) => [i.id, i.kind]));
const BY_SLUG = Object.fromEntries(D.PROBLEMS.map((p) => [p.slug, p]));

// ---- dates (local "YYYY-MM-DD" keys) ----
const pad = (n) => String(n).padStart(2, "0");
const dayKey = (d = new Date()) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const parseDay = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d); };
const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5);

// ---- state ----
function blankState() {
  return { solved: { p1: {}, p2: {} }, shaky: {}, reviews: [], sd: {}, timer: {}, longest: 0,
    early: null, owl: null, timerStart: null, achievements: {}, lastLevel: 0, lastExport: null };
}
// Phase 1 problems already solved on neetcode.io count as solved "before" (XP yes, streak no).
function seed() {
  const s = blankState();
  D.PHASES[0].problems.forEach((p) => { if (p.solvedBefore) s.solved.p1[p.slug] = "before"; });
  return s;
}
function normalize(raw) {
  const s = Object.assign(blankState(), raw && typeof raw === "object" ? raw : {});
  s.solved = Object.assign({ p1: {}, p2: {} }, s.solved);
  for (const k of ["shaky", "sd", "timer", "achievements"]) if (!s[k] || typeof s[k] !== "object") s[k] = {};
  if (!Array.isArray(s.reviews)) s.reviews = [];
  return s;
}

// Strict check for untrusted state (imports, localStorage). Returns a clean state, or null if anything is off.
// Unknown problem slugs / sd ids / achievement ids are dropped; wrong types or formats reject the whole thing.
const DAY_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const isDay = (v) => typeof v === "string" && DAY_RE.test(v) && dayKey(parseDay(v)) === v;
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const isNum = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0;
function validateState(raw) {
  if (!isObj(raw) || !isObj(raw.solved)) return null;
  const s = blankState();
  for (const ph of ["p1", "p2"]) {
    const src = raw.solved[ph] === undefined ? {} : raw.solved[ph];
    if (!isObj(src)) return null;
    for (const [slug, d] of Object.entries(src)) {
      if (d !== "before" && !isDay(d)) return null;
      if (BY_SLUG[slug]) s.solved[ph][slug] = d;
    }
  }
  const map = (key, ok, known) => {
    const src = raw[key] === undefined ? {} : raw[key];
    if (!isObj(src)) return false;
    for (const [k, v] of Object.entries(src)) {
      if (!ok(v, k)) return false;
      if (!known || known(k)) s[key][k] = v;
    }
    return true;
  };
  if (!map("shaky", (v) => v === true, (k) => BY_SLUG[k])) return null;
  if (!map("sd", isDay, (k) => SD_KIND[k])) return null;
  if (!map("timer", (v, k) => isDay(k) && isNum(v))) return null;
  if (!map("achievements", isDay, (k) => ACH.some((a) => a.id === k))) return null;
  if (raw.reviews !== undefined) {
    if (!Array.isArray(raw.reviews)) return null;
    for (const r of raw.reviews) {
      if (!isObj(r) || typeof r.slug !== "string" || !isDay(r.date)) return null;
      if (BY_SLUG[r.slug]) s.reviews.push({ slug: r.slug, date: r.date });
    }
  }
  for (const k of ["early", "owl"]) {
    if (raw[k] != null && !isDay(raw[k])) return null;
    s[k] = raw[k] || null;
  }
  if (raw.longest !== undefined && !isNum(raw.longest)) return null;
  if (raw.timerStart != null && !isNum(raw.timerStart)) return null;
  if (raw.lastLevel !== undefined && !(Number.isInteger(raw.lastLevel) && raw.lastLevel >= 0 && raw.lastLevel <= MAX_LEVEL)) return null;
  if (raw.lastExport != null && !isDay(raw.lastExport)) return null;
  s.lastExport = raw.lastExport || null;
  s.longest = raw.longest || 0; s.timerStart = raw.timerStart || null; s.lastLevel = raw.lastLevel || 0;
  return s;
}

const escHtml = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Split [startMs, endMs) into whole minutes per local day: [{ day, mins }].
function splitSession(startMs, endMs) {
  const out = [];
  let cur = startMs;
  while (cur < endMs) {
    const d = new Date(cur);
    const next = Math.min(endMs, new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime());
    const mins = Math.floor((next - cur) / 60000);
    if (mins > 0) out.push({ day: dayKey(d), mins });
    cur = next;
  }
  return out;
}

// ---- xp & level ----
function xpBreakdown(s) {
  let problems = 0, sd = 0, timer = 0;
  for (const ph of ["p1", "p2"]) for (const slug in s.solved[ph]) if (BY_SLUG[slug]) problems += PROB_XP[BY_SLUG[slug].d];
  for (const id in s.sd) if (SD_KIND[id]) sd += SD_XP[SD_KIND[id]];
  for (const day in s.timer) timer += Math.min(60, Math.floor(s.timer[day] / 2));
  const reviews = s.reviews.length * 5;
  return { problems, sd, reviews, timer, total: problems + sd + reviews + timer };
}
const levelXp = (n) => 40 * (n - 1) ** 2;
function levelFor(xp) { let n = 1; while (n < MAX_LEVEL && xp >= levelXp(n + 1)) n++; return n; }

// ---- streak ----
function activityByDay(s) {
  const a = {};
  const bump = (d) => { if (d && d !== "before") a[d] = (a[d] || 0) + 1; };
  for (const ph of ["p1", "p2"]) Object.values(s.solved[ph]).forEach(bump);
  Object.values(s.sd).forEach(bump);
  s.reviews.forEach((r) => bump(r.date));
  for (const d in s.timer) if (s.timer[d] >= 20) bump(d);
  return a;
}
// Alive if today has activity, or today is still empty but yesterday had some.
function streak(s, today) {
  const a = activityByDay(s);
  let d = a[today] ? today : addDays(today, -1), n = 0;
  while (a[d]) { n++; d = addDays(d, -1); }
  return n;
}
function bestStreak(s) {
  let best = 0, run = 0, prev = null;
  for (const d of Object.keys(activityByDay(s)).sort()) {
    run = prev && daysBetween(prev, d) === 1 ? run + 1 : 1;
    best = Math.max(best, run); prev = d;
  }
  return best;
}

// ---- plan ----
const phaseDone = (s, ph) => ph.problems.every((p) => s.solved[ph.id][p.slug]);
const currentPhase = (s) => (phaseDone(s, D.PHASES[0]) ? D.PHASES[1] : D.PHASES[0]);
const budgetFor = (day) => ([0, 6].includes(parseDay(day).getDay()) ? D.PLAN.budget.weekend : D.PLAN.budget.weekday);

// Today's quest: what was solved today + next unsolved in roadmap order until the point budget is full.
function quest(s, today) {
  const ph = currentPhase(s), done = s.solved[ph.id], budget = budgetFor(today);
  const problems = ph.problems.filter((p) => done[p.slug] === today);
  let used = problems.reduce((t, p) => t + PTS[p.d], 0);
  for (const p of ph.problems) {
    if (done[p.slug]) continue;
    if (problems.length && used + PTS[p.d] > budget) break;
    problems.push(p); used += PTS[p.d];
  }
  return { phase: ph, budget, used, problems };
}

const plannedDate = (idx) => addDays(D.PLAN.start, idx);
// offset < 0: days behind, > 0: days ahead, 0: on track. One SD item per day from PLAN.start.
function sdStatus(s, today) {
  const doneCount = SD_ITEMS.filter((i) => s.sd[i.id]).length;
  const delta = daysBetween(today, plannedDate(doneCount));
  return { next: SD_ITEMS.find((i) => !s.sd[i.id]) || null, doneCount,
    offset: delta < 0 ? delta : delta > 1 ? delta - 1 : 0 };
}

function lastSolve(s, slug) {
  const ds = [s.solved.p1[slug], s.solved.p2[slug]].filter(Boolean);
  if (!ds.length) return null;
  const dated = ds.filter((d) => d !== "before").sort();
  return dated.length ? dated[dated.length - 1] : "before";
}
// Shaky problems solved >= 2 days ago and not reviewed in the last 3 days. Max 3.
function reviewQueue(s, today) {
  const out = [];
  for (const p of D.PROBLEMS) {
    if (!s.shaky[p.slug]) continue;
    const d = lastSolve(s, p.slug);
    if (!d || (d !== "before" && daysBetween(d, today) < 2)) continue;
    const r = s.reviews.filter((x) => x.slug === p.slug).map((x) => x.date).sort().pop();
    if (r && daysBetween(r, today) < 3) continue;
    out.push(p);
    if (out.length === 3) break;
  }
  return out;
}

function projections(s, today) {
  const left = (ph) => ph.problems.filter((p) => !s.solved[ph.id][p.slug]).reduce((t, p) => t + PTS[p.d], 0);
  let recent = 0;
  for (const ph of ["p1", "p2"]) for (const [slug, d] of Object.entries(s.solved[ph])) {
    if (d === "before" || !BY_SLUG[slug]) continue;
    const ago = daysBetween(d, today);
    if (ago >= 0 && ago < 7) recent += PTS[BY_SLUG[slug].d];
  }
  const rate = recent ? recent / 7 : (5 * D.PLAN.budget.weekday + 2 * D.PLAN.budget.weekend) / 7;
  const d1 = Math.ceil(left(D.PHASES[0]) / rate), d2 = d1 + Math.ceil(left(D.PHASES[1]) / rate);
  return { rate, fromPace: recent > 0, p1: addDays(today, d1), p2: addDays(today, d2) };
}

const catsDone = (s, ph) => D.CATEGORY_ORDER.filter((c) => {
  const ps = ph.problems.filter((p) => p.cat === c);
  return ps.length && ps.every((p) => s.solved[ph.id][p.slug]);
});
const catsAny = (s) => new Set([...catsDone(s, D.PHASES[0]), ...catsDone(s, D.PHASES[1])]);
const sdWeeksDone = (s) => D.SD_WEEKS.filter((w) => w.items.every((i) => s.sd[i.id]));

// ---- achievements ----
function achContext(s, today) {
  const solvedAny = (slug) => s.solved.p1[slug] || s.solved.p2[slug];
  const p1Dates = Object.values(s.solved.p1).filter((d) => d !== "before").sort();
  const weeks = sdWeeksDone(s).map((w) => w.id);
  const cats = catsAny(s);
  return {
    dated: Object.values(s.solved.p1).concat(Object.values(s.solved.p2)).filter((d) => d !== "before").length,
    p1: Object.keys(s.solved.p1).length, p2: Object.keys(s.solved.p2).length,
    p1Done: phaseDone(s, D.PHASES[0]), p1DoneOn: p1Dates[p1Dates.length - 1] || null,
    hards: D.PROBLEMS.filter((p) => p.d === "H" && solvedAny(p.slug)).length,
    cats, weeks, sdCount: Object.keys(s.sd).length,
    designs: Object.keys(s.sd).filter((id) => SD_KIND[id] === "design").length,
    reviews: s.reviews.length, best: bestStreak(s),
    minutes: Object.values(s.timer).reduce((a, b) => a + b, 0), longest: s.longest || 0,
    early: !!s.early, owl: !!s.owl, level: levelFor(xpBreakdown(s).total),
  };
}
const ACH = [
  ["first-solve", "🩸", "First blood", "Solve a problem", (c) => c.dated >= 1],
  ["p1-half", "🌗", "Halfway there", "Half of Phase 1 done", (c) => c.p1 >= 34],
  ["p1-done", "🎓", "Blind 75 cleared", "All of Phase 1 done", (c) => c.p1Done],
  ["p2-first", "🔄", "Fresh start", "First Phase 2 solve", (c) => c.p2 >= 1],
  ["p2-75", "🧗", "Over the hump", "75 Phase 2 solves", (c) => c.p2 >= 75],
  ["p2-150", "👑", "NeetCode 150", "All 150 in Phase 2", (c) => c.p2 >= 150],
  ["hard-1", "🌶️", "Spicy", "Solve a Hard", (c) => c.hards >= 1],
  ["hard-5", "🔥", "Hard mode", "Solve 5 Hards", (c) => c.hards >= 5],
  ["hard-all", "💀", "Hard as nails", "All 21 Hards", (c) => c.hards >= 21],
  ["cat-trees", "🌳", "Tree hugger", "Finish Trees", (c) => c.cats.has("Trees")],
  ["cat-graphs", "🕸️", "Graph explorer", "Finish Graphs", (c) => c.cats.has("Graphs")],
  ["cat-dp", "🧮", "Memo master", "Finish 1-D DP", (c) => c.cats.has("1-D Dynamic Programming")],
  ["cat-intervals", "📏", "Interval tamer", "Finish Intervals", (c) => c.cats.has("Intervals")],
  ["streak-3", "✨", "Warming up", "3-day streak", (c) => c.best >= 3],
  ["streak-7", "📅", "One week strong", "7-day streak", (c) => c.best >= 7],
  ["streak-14", "⚡", "Fortnight focus", "14-day streak", (c) => c.best >= 14],
  ["streak-30", "🏔️", "Unstoppable", "30-day streak", (c) => c.best >= 30],
  ["sd-first", "📐", "Architect in training", "First system design item", (c) => c.sdCount >= 1],
  ...[1, 2, 3, 4, 5].map((n) => ["sd-w" + n, "🧱", "SD week " + n, "Finish system design week " + n, (c) => c.weeks.includes("w" + n)]),
  ["first-design", "🏗️", "Drew some boxes", "Finish a DESIGN item", (c) => c.designs >= 1],
  ["reviews-10", "🔁", "Spaced out", "10 review redos", (c) => c.reviews >= 10],
  ["timer-10h", "⏱️", "Ten hours in", "10h focus time", (c) => c.minutes >= 600],
  ["timer-50h", "⌛", "Deep worker", "50h focus time", (c) => c.minutes >= 3000],
  ["session-90", "🧘", "In the zone", "One 90-min session", (c) => c.longest >= 90],
  ["early-bird", "🐦", "Early bird", "Start a session before 8am", (c) => c.early],
  ["night-owl", "🦉", "Night owl", "Start a session after 10pm", (c) => c.owl],
  ["ahead", "🚀", "Ahead of schedule", "Phase 1 done before Nov 30", (c) => c.p1Done && !!c.p1DoneOn && c.p1DoneOn < "2026-11-30"],
  ["ready", "💼", "Interview ready", "Phase 1 + SD weeks 1-5", (c) => c.p1Done && [1, 2, 3, 4, 5].every((n) => c.weeks.includes("w" + n))],
  ["level-10", "🔟", "Double digits", "Reach level 10", (c) => c.level >= 10],
  ["level-15", "🌟", "Legendary", "Reach level 15", (c) => c.level >= 15],
].map(([id, icon, name, desc, test]) => ({ id, icon, name, desc, test }));

// Ids that are true now but not yet stored.
function newAchievements(s, today) {
  const c = achContext(s, today);
  return ACH.filter((a) => !s.achievements[a.id] && a.test(c)).map((a) => a.id);
}

// Backup nudge: last Export >7 days ago, or never exported and the earliest dated activity is >=7 days old.
function needsBackupReminder(s, today) {
  const since = s.lastExport || Object.keys(activityByDay(s)).sort()[0];
  return !!since && daysBetween(since, today) >= (s.lastExport ? 8 : 7);
}

function snapshot(s) {
  return { level: levelFor(xpBreakdown(s).total), sdWeeksDone: sdWeeksDone(s).length,
    categoriesDone: catsAny(s).size, trophies: Object.keys(s.achievements).length,
    timerRunning: !!s.timerStart };
}

if (typeof module !== "undefined") module.exports = {
  D, PTS, PROB_XP, SD_XP, TITLES, UNLOCKS, ACH, SD_ITEMS, MAX_LEVEL,
  dayKey, addDays, daysBetween, blankState, seed, normalize, xpBreakdown, levelXp, levelFor,
  activityByDay, streak, bestStreak, currentPhase, budgetFor, quest, sdStatus, reviewQueue,
  projections, needsBackupReminder, catsDone, validateState, escHtml, splitSession, sdWeeksDone, newAchievements, snapshot,
};

// ================= browser UI =================
if (typeof document !== "undefined") (function ui() {
  const $ = (id) => document.getElementById(id);
  const esc = escHtml;
  const fmt = (k) => parseDay(k).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  const today = () => dayKey();

  let storageOk = true, raw = null, s;
  try { raw = localStorage.getItem(STORE_KEY); } catch (e) { storageOk = false; }
  let loadWarn = null;
  try { s = raw ? validateState(JSON.parse(raw)) : seed(); } catch (e) { s = null; }
  if (!s) {
    // Keep the unreadable data so it can be recovered by hand, then start fresh.
    const key = STORE_KEY + "-corrupt-" + Date.now();
    try { localStorage.setItem(key, raw); loadWarn = `⚠️ Saved progress was unreadable. Raw copy kept under "${key}"; starting fresh.`; }
    catch (e) { loadWarn = "⚠️ Saved progress was unreadable and could not be backed up; starting fresh."; }
    s = seed();
  }
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); storageOk = true; } catch (e) { storageOk = false; } };
  const DISMISS_KEY = STORE_KEY + "-reminder-dismissed";
  let dismissedOn = null;
  try { dismissedOn = localStorage.getItem(DISMISS_KEY); } catch (e) { /* in-memory fallback */ }
  let tab = "today", viewPhase = currentPhase(s).id, lastDay = today();

  function toast(msg) {
    const t = document.createElement("div");
    t.className = "toast"; t.textContent = msg;
    $("toasts").appendChild(t);
    setTimeout(() => t.remove(), 4500);
  }

  // Store new achievements / level, toast them, persist, redraw, tell the office.
  function commit() {
    const lvl = levelFor(xpBreakdown(s).total);
    if (s.lastLevel && lvl > s.lastLevel) toast(`⬆️ Level ${lvl}: ${TITLES[lvl - 1]}! Unlocked: ${UNLOCKS[lvl - 1]}`);
    s.lastLevel = lvl;
    for (const id of newAchievements(s, today())) {
      s.achievements[id] = today();
      const a = ACH.find((x) => x.id === id);
      toast(`🏆 Achievement: ${a.icon} ${a.name}`);
    }
    save(); render();
    const snap = snapshot(s);
    window.IQ_SNAPSHOT = snap;
    window.dispatchEvent(new CustomEvent("iq:update", { detail: snap }));
  }

  // ---- row builders ----
  const badge = (d) => `<span class="badge d-${d}">${DIFF[d]}</span>`;
  function probRow(p, ph, prefix) {
    const id = `${prefix}-${ph}-${p.slug}`, done = s.solved[ph][p.slug];
    const hint = ph === "p2" && p.solvedBefore ? `<span class="hint">solved before</span>` : "";
    return `<li class="row${done ? " done" : ""}">
      <input type="checkbox" id="${id}" data-act="solve" data-ph="${ph}" data-slug="${p.slug}"${done ? " checked" : ""}>
      <label for="${id}" class="sr-only">Mark ${esc(p.name)} solved</label>
      <a href="${p.url}" target="_blank" rel="noopener">${esc(p.name)}</a> ${badge(p.d)} ${hint}
      <button class="icon${s.shaky[p.slug] ? " on" : ""}" id="${prefix}-shaky-${ph}-${p.slug}" data-act="shaky" data-slug="${p.slug}"
        aria-pressed="${!!s.shaky[p.slug]}" title="Shaky: queue it for review" aria-label="Shaky: ${esc(p.name)}">🤔</button>
    </li>`;
  }
  function sdRow(item, idx, prefix) {
    const id = `${prefix}-sd-${item.id}`, done = s.sd[item.id];
    return `<li class="row${done ? " done" : ""}">
      <input type="checkbox" id="${id}" data-act="sd" data-id="${item.id}"${done ? " checked" : ""}>
      <label for="${id}" class="sr-only">Mark ${esc(item.title)} done</label>
      <span class="badge k-${item.kind}">${item.kind}</span>
      <a href="${item.url}" target="_blank" rel="noopener">${esc(item.title)}</a>
      <span class="muted small">${done ? "✓ " + esc(fmt(done)) : esc(fmt(plannedDate(idx)))}</span>
    </li>`;
  }

  // ---- tabs ----
  function renderToday(t) {
    const q = quest(s, t), sd = sdStatus(s, t), rq = reviewQueue(s, t), ph = q.phase;
    const n = ph.problems.filter((p) => s.solved[ph.id][p.slug]).length;
    const qDone = q.problems.every((p) => s.solved[ph.id][p.slug]);
    const sdLine = sd.offset === 0 ? "✅ on track" : sd.offset < 0 ? `⚠️ ${-sd.offset} day${sd.offset === -1 ? "" : "s"} behind` : `🚀 ${sd.offset} day${sd.offset === 1 ? "" : "s"} ahead`;
    const mins = Number(s.timer[t]) || 0;
    const backup = dismissedOn !== t && needsBackupReminder(s, t)
      ? `<section class="card banner" role="region" aria-label="Backup reminder"><span>💾 ${s.lastExport ? "Last backup was " + esc(fmt(s.lastExport)) : "No backup yet"}. Progress lives only in this browser.</span>
        <span class="btns"><button id="bk-exp" data-act="export" class="primary">Export</button><button id="bk-no" data-act="dismiss">Not today</button></span></section>` : "";
    return `${backup}<h2 id="today-h" tabindex="-1">${esc(fmt(t))}</h2>
      <p class="muted">${esc(ph.name)} · ${n}/${ph.problems.length} done · ${daysBetween(t, D.PLAN.target)} days to ${fmt(D.PLAN.target)}</p>
      <section class="card"><h3>⚔️ NeetCode quest <span class="muted small">${q.used}/${q.budget} pts${qDone ? " · complete! 🎉" : ""}</span></h3>
        <ul class="rows">${q.problems.map((p) => probRow(p, ph.id, "t")).join("")}</ul></section>
      <section class="card"><h3>🏗️ System design <span class="muted small">${sd.doneCount}/${SD_ITEMS.length} · ${sdLine}</span></h3>
        ${sd.next ? `<ul class="rows">${sdRow(sd.next, SD_ITEMS.indexOf(sd.next), "t")}</ul>` : "<p>All system design items done. 🎉</p>"}</section>
      <section class="card"><h3>🔁 Review queue</h3>
        ${rq.length ? `<ul class="rows">${rq.map((p) => `<li class="row"><a href="${p.url}" target="_blank" rel="noopener">${esc(p.name)}</a> ${badge(p.d)}
          <button id="rv-${p.slug}" data-act="review" data-slug="${p.slug}">Redid it (+5 XP)</button></li>`).join("")}</ul>`
          : `<p class="muted">Nothing due. Flag shaky problems with 🤔 and they show up here 2 days after solving.</p>`}</section>
      <section class="card"><h3>⏱️ Focus timer</h3>
        <div class="timer"><span id="timer-clock" class="clock">${s.timerStart ? clock() : "00:00"}</span>
        <button id="timer-btn" data-act="timer" class="primary">${s.timerStart ? "Stop" : "Start"}</button></div>
        <p class="muted small">Today ${mins} min (${Math.min(60, Math.floor(mins / 2))}/60 XP) · longest session ${Number(s.longest) || 0} min · 20+ min keeps your streak</p></section>`;
  }

  function renderNeetcode() {
    const ph = D.PHASES.find((p) => p.id === viewPhase);
    const n = ph.problems.filter((p) => s.solved[ph.id][p.slug]).length;
    const sw = D.PHASES.map((p) => `<button id="ph-${p.id}" data-act="phase" data-ph="${p.id}" aria-pressed="${p.id === viewPhase}">${esc(p.short)}</button>`).join("");
    const cats = D.CATEGORY_ORDER.map((c) => {
      const ps = ph.problems.filter((p) => p.cat === c);
      if (!ps.length) return "";
      const k = ps.filter((p) => s.solved[ph.id][p.slug]).length;
      return `<section class="card"><h3>${esc(c)} <span class="muted small">${k}/${ps.length}</span></h3>
        <progress max="${ps.length}" value="${k}" aria-label="${esc(c)} progress"></progress>
        <ul class="rows">${ps.map((p) => probRow(p, ph.id, "n")).join("")}</ul></section>`;
    }).join("");
    return `<div class="switch">${sw}</div><p class="muted">${esc(ph.name)} · ${n}/${ph.problems.length} solved</p>${cats}`;
  }

  function renderSd() {
    return D.SD_WEEKS.map((w) => {
      const k = w.items.filter((i) => s.sd[i.id]).length;
      return `<section class="card"><h3>${esc(w.title)} <span class="muted small">${k}/${w.items.length}</span></h3>
        <ul class="rows">${w.items.map((i) => sdRow(i, SD_ITEMS.indexOf(i), "s")).join("")}</ul></section>`;
    }).join("");
  }

  function renderTrophies() {
    const n = ACH.filter((a) => s.achievements[a.id]).length;
    return `<p class="muted">${n}/${ACH.length} unlocked</p><ul class="ach">${ACH.map((a) => {
      const d = s.achievements[a.id];
      return `<li class="${d ? "got" : "locked"}"><span class="ach-icon" aria-hidden="true">${d ? a.icon : "🔒"}</span>
        <b>${esc(a.name)}</b><span class="small">${esc(a.desc)}</span>${d ? `<span class="small muted">${esc(fmt(d))}</span>` : ""}</li>`;
    }).join("")}</ul>`;
  }

  function renderStats(t) {
    const x = xpBreakdown(s), lvl = levelFor(x.total), pr = projections(s, t), act = activityByDay(s);
    const strip = Array.from({ length: 14 }, (_, i) => addDays(t, i - 13)).map((d) => {
      const c = act[d] || 0;
      return `<span class="cell l${Math.min(c, 4)}" title="${esc(fmt(d))}: ${c} activit${c === 1 ? "y" : "ies"}"></span>`;
    }).join("");
    return `<section class="card"><h3>XP breakdown</h3><table>
        <tr><td>Problems</td><td>${+x.problems || 0}</td></tr><tr><td>System design</td><td>${+x.sd || 0}</td></tr>
        <tr><td>Review redos</td><td>${+x.reviews || 0}</td></tr><tr><td>Focus timer</td><td>${+x.timer || 0}</td></tr>
        <tr><th>Total</th><th>${+x.total || 0} XP</th></tr></table>
        <p class="muted small">Streak ${streak(s, t)} · best ${bestStreak(s)} days · ${Math.round(Object.values(s.timer).reduce((a, b) => a + b, 0) / 6) / 10}h focused</p></section>
      <section class="card"><h3>Projected finish</h3>
        <p>Phase 1: <b>${fmt(pr.p1)}</b> · Phase 2: <b>${fmt(pr.p2)}</b></p>
        <p class="muted small">${pr.fromPace ? `Based on your last 7 days (${pr.rate.toFixed(1)} pts/day).` : "No solves in the last 7 days, so this assumes the daily budget."} Target: ${fmt(D.PLAN.target)}.</p></section>
      <section class="card"><h3>Last 14 days</h3><div class="strip" role="img" aria-label="Activity over the last 14 days">${strip}</div></section>
      <section class="card"><h3>Office unlocks</h3><ol class="ladder">${UNLOCKS.map((u, i) =>
        `<li class="${lvl > i ? "got" : "locked"}">Lv ${i + 1} · ${esc(TITLES[i])} — ${esc(u)} <span class="muted small">${levelXp(i + 1)} XP</span></li>`).join("")}</ol></section>
      <section class="card"><h3>Your data</h3>
        ${storageOk ? "" : `<p class="warn">Browser storage is unavailable, so progress resets on reload. Use Export.</p>`}
        <div class="btns"><button id="exp" data-act="export">Export JSON</button>
        <button id="imp" data-act="import">Import JSON</button>
        <button id="rst" data-act="reset" class="danger">Reset</button></div>
        <input type="file" id="import-file" accept="application/json,.json" hidden></section>`;
  }

  function clock() {
    const sec = Math.max(0, Math.floor((Date.now() - s.timerStart) / 1000));
    return (sec >= 3600 ? Math.floor(sec / 3600) + ":" : "") + pad(Math.floor(sec / 60) % 60) + ":" + pad(sec % 60);
  }

  function render() {
    const t = today(), x = xpBreakdown(s).total, lvl = levelFor(x);
    const lo = levelXp(lvl), hi = lvl < MAX_LEVEL ? levelXp(lvl + 1) : lo;
    $("hud-level").textContent = "Lv " + lvl;
    $("hud-title").textContent = TITLES[lvl - 1];
    $("hud-xpfill").style.width = (hi > lo ? ((x - lo) / (hi - lo)) * 100 : 100) + "%";
    $("hud-xp").textContent = lvl < MAX_LEVEL ? `${x} / ${hi} XP` : `${x} XP · max`;
    $("hud-streak").textContent = streak(s, t);
    $("hud-countdown").textContent = Math.max(0, daysBetween(t, D.PLAN.target)) + "d";
    $("next-unlock").textContent = lvl < MAX_LEVEL ? `Next unlock at level ${lvl + 1}: ${UNLOCKS[lvl]}` : "Office complete. Go get that offer! 🎉";

    const focus = document.activeElement && document.activeElement.id;
    $("tab-today").innerHTML = renderToday(t);
    $("tab-neetcode").innerHTML = renderNeetcode();
    $("tab-sd").innerHTML = renderSd();
    $("tab-trophies").innerHTML = renderTrophies();
    $("tab-stats").innerHTML = renderStats(t);
    document.querySelectorAll(".tabs button").forEach((b) => {
      const on = b.dataset.tab === tab;
      b.classList.toggle("active", on); b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1;
      $("tab-" + b.dataset.tab).classList.toggle("hidden", !on);
    });
    if (focus && $(focus)) $(focus).focus();
    else if (focus && focus.startsWith("bk-")) $("today-h").focus();
  }

  // ---- actions ----
  const actions = {
    solve(el) {
      const box = s.solved[el.dataset.ph];
      if (el.checked) box[el.dataset.slug] = today(); else delete box[el.dataset.slug];
    },
    shaky(el) { if (s.shaky[el.dataset.slug]) delete s.shaky[el.dataset.slug]; else s.shaky[el.dataset.slug] = true; },
    sd(el) { if (el.checked) s.sd[el.dataset.id] = today(); else delete s.sd[el.dataset.id]; },
    review(el) { s.reviews.push({ slug: el.dataset.slug, date: today() }); },
    phase(el) { viewPhase = el.dataset.ph; },
    timer() {
      if (s.timerStart) {
        const CAP = 240; // minutes; longer sessions are probably a forgotten timer
        const start = s.timerStart, elapsed = Math.floor((Date.now() - start) / 60000);
        s.timerStart = null;
        if (elapsed > CAP && !confirm(`The timer ran for ${Math.floor(elapsed / 60)}h ${elapsed % 60}m. Log it (capped at 4h)? Cancel discards it.`)) {
          toast("⏱️ Session discarded");
          return;
        }
        let mins = 0;
        for (const p of splitSession(start, start + Math.min(elapsed, CAP) * 60000)) { s.timer[p.day] = (s.timer[p.day] || 0) + p.mins; mins += p.mins; }
        s.longest = Math.max(s.longest || 0, mins);
        toast(`⏱️ Logged ${mins} min`);
      } else {
        const h = new Date().getHours();
        s.timerStart = Date.now();
        if (h < 8) s.early = today();
        if (h >= 22) s.owl = today();
      }
    },
    dismiss() { dismissedOn = today(); try { localStorage.setItem(DISMISS_KEY, dismissedOn); } catch (e) { /* in-memory only */ } },
    export() {
      s.lastExport = today();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(s, null, 2)], { type: "application/json" }));
      a.download = `interview-quest-${today()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    import() { $("import-file").click(); return false; },
    reset() {
      if (!confirm("Reset all progress? This can't be undone (export first if unsure).")) return false;
      s = seed();
    },
  };
  function act(e) {
    const el = e.target.closest("[data-act]");
    if (!el || (e.type === "click" && el.type === "checkbox")) return;
    if (actions[el.dataset.act](el) !== false) commit();
  }
  document.querySelector(".panel").addEventListener("change", (e) => {
    if (e.target.id === "import-file") {
      const f = e.target.files[0];
      if (!f) return;
      f.text().then((txt) => {
        const next = validateState(JSON.parse(txt));
        if (!next) { toast("Import failed: not a valid progress file. Nothing changed."); return; }
        if (!confirm("Replace your current progress with the imported file?")) return;
        s = next; viewPhase = currentPhase(s).id; commit(); toast("📥 Progress imported");
      }).catch(() => toast("Import failed: not a valid progress file. Nothing changed."))
        .finally(() => { e.target.value = ""; });
      return;
    }
    if (e.target.type === "checkbox") act(e);
  });
  document.querySelector(".tabs").addEventListener("keydown", (e) => {
    const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!k) return;
    const tabs = [...document.querySelectorAll(".tabs button")];
    const next = tabs[(tabs.findIndex((b) => b.dataset.tab === tab) + k + tabs.length) % tabs.length];
    e.preventDefault();
    tab = next.dataset.tab; render(); next.focus();
  });
  document.querySelector(".panel").addEventListener("click", (e) => {
    const t = e.target.closest(".tabs button");
    if (t) { tab = t.dataset.tab; render(); return; }
    act(e);
  });

  setInterval(() => {
    if (today() !== lastDay) { lastDay = today(); render(); }
    const c = $("timer-clock");
    if (c && s.timerStart) c.textContent = clock();
  }, 1000);

  commit();
  if (loadWarn) toast(loadWarn);
  if (!storageOk) toast("⚠️ Storage unavailable: progress won't be saved. Use Export on the Stats tab.");
})();
