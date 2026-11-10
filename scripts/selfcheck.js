// node scripts/selfcheck.js — checks the pure game logic in app/game.js.
const assert = require("assert");
const G = require("../app/game.js");
const { D } = G;

// data shape
assert.strictEqual(D.PROBLEMS.length, 150);
assert.strictEqual(D.PHASES[0].problems.length, 68);
assert.strictEqual(G.TITLES.length, 15);
assert.strictEqual(G.UNLOCKS.length, 15);

// level thresholds: level n needs 40*(n-1)^2
assert.strictEqual(G.levelFor(0), 1);
assert.strictEqual(G.levelFor(39), 1);
assert.strictEqual(G.levelFor(40), 2);
assert.strictEqual(G.levelFor(159), 2);
assert.strictEqual(G.levelFor(160), 3);
assert.strictEqual(G.levelFor(40 * 13 ** 2), 14);
assert.strictEqual(G.levelFor(40 * 14 ** 2 - 1), 14);
assert.strictEqual(G.levelFor(40 * 14 ** 2), 15);
assert.strictEqual(G.levelFor(1e9), 15);

// xp
const s = G.blankState();
s.solved.p1["is-anagram"] = "2026-11-09";            // E 10
s.solved.p1["anagram-groups"] = "before";             // M 20
s.solved.p2["trapping-rain-water"] = "2026-11-10";   // H 35
s.solved.p2["is-anagram"] = "2026-11-10";            // E 10 again (other phase)
s.sd["w1-0"] = "2026-11-09";                          // read 15
s.sd["w2-5"] = "2026-11-10";                          // design 40
s.sd["w4-4"] = "2026-11-10";                          // ood 25
s.sd["w5-5"] = "2026-11-10";                          // mock 50
s.sd["w1-6"] = "2026-11-10";                          // review 10
s.reviews.push({ slug: "is-anagram", date: "2026-11-11" }, { slug: "is-anagram", date: "2026-11-15" }); // 10
s.timer = { "2026-11-09": 30, "2026-11-10": 500, "2026-11-11": 1 }; // 15 + 60 cap + 0
const x = G.xpBreakdown(s);
assert.deepStrictEqual(x, { problems: 75, sd: 140, reviews: 10, timer: 75, total: 300 });

// streak: any activity per day; alive through "yesterday"; "before" and <20 timer minutes don't count
const st = G.blankState();
assert.strictEqual(G.streak(st, "2026-11-12"), 0);
st.solved.p1["is-anagram"] = "2026-11-10";
st.sd["w1-0"] = "2026-11-11";
assert.strictEqual(G.streak(st, "2026-11-11"), 2);
assert.strictEqual(G.streak(st, "2026-11-12"), 2, "yesterday keeps the streak alive");
assert.strictEqual(G.streak(st, "2026-11-13"), 0, "two empty days break it");
st.timer["2026-11-12"] = 19;
assert.strictEqual(G.streak(st, "2026-11-13"), 0, "19 timer minutes is not activity");
st.timer["2026-11-12"] = 20;
assert.strictEqual(G.streak(st, "2026-11-13"), 3);
st.solved.p1["anagram-groups"] = "before";
assert.strictEqual(G.bestStreak(st), 3);
st.reviews.push({ slug: "is-anagram", date: "2026-11-13" });
assert.strictEqual(G.streak(st, "2026-11-13"), 4);
// month boundary
const sm = G.blankState();
sm.sd["w1-0"] = "2026-11-30"; sm.sd["w1-1"] = "2026-12-01";
assert.strictEqual(G.streak(sm, "2026-12-02"), 2);

// seeding: phase 1 problems solved before = 32, dated "before"
const seeded = G.seed();
const seededSlugs = Object.keys(seeded.solved.p1);
assert.strictEqual(seededSlugs.length, 32);
assert.ok(seededSlugs.every((k) => seeded.solved.p1[k] === "before"));
assert.strictEqual(Object.keys(seeded.solved.p2).length, 0);
assert.strictEqual(G.streak(seeded, "2026-11-09"), 0);
assert.ok(G.xpBreakdown(seeded).total > 0);
assert.deepStrictEqual(G.newAchievements(seeded, "2026-11-09").filter((id) => id === "first-solve"), [], "'before' is not a first solve");

// quest: solved-today + next unsolved filling the budget (Mon weekday 4, Sat weekend 3)
assert.strictEqual(G.budgetFor("2026-11-09"), 4);
assert.strictEqual(G.budgetFor("2026-11-14"), 3);
const pts = (q) => q.problems.reduce((t, p) => t + G.PTS[p.d], 0);
let q = G.quest(seeded, "2026-11-09");
assert.strictEqual(q.phase.id, "p1");
assert.ok(q.problems.length >= 1 && pts(q) <= 4);
assert.ok(q.problems.every((p) => !seeded.solved.p1[p.slug]));
const firstUnsolved = D.PHASES[0].problems.find((p) => !seeded.solved.p1[p.slug]);
assert.strictEqual(q.problems[0].slug, firstUnsolved.slug);
assert.deepStrictEqual(q.problems.map((p) => p.d), ["M", "M"]);
q = G.quest(seeded, "2026-11-14");
assert.deepStrictEqual(q.problems.map((p) => p.d), ["M"], "weekend budget 3 fits one Medium");
// a problem solved today stays in the quest and uses budget
const s2 = G.seed();
s2.solved.p1[firstUnsolved.slug] = "2026-11-09";
q = G.quest(s2, "2026-11-09");
assert.strictEqual(q.problems[0].slug, firstUnsolved.slug);
assert.strictEqual(q.used, 4);
assert.strictEqual(q.problems.length, 2);
// budget fully used today -> nothing new added
s2.solved.p1[q.problems[1].slug] = "2026-11-09";
q = G.quest(s2, "2026-11-09");
assert.strictEqual(q.problems.length, 2);
assert.ok(q.problems.every((p) => s2.solved.p1[p.slug]));
// always at least one problem, even if it's bigger than the budget
const s3 = G.blankState();
D.PHASES[0].problems.forEach((p) => (s3.solved.p1[p.slug] = "before"));
assert.strictEqual(G.currentPhase(s3).id, "p2");
D.PHASES[1].problems.forEach((p) => { if (p.d !== "H") s3.solved.p2[p.slug] = "before"; });
const realBudget = D.PLAN.budget.weekend;
D.PLAN.budget.weekend = 2;
q = G.quest(s3, "2026-11-14");
D.PLAN.budget.weekend = realBudget;
assert.strictEqual(q.problems.length, 1);
assert.strictEqual(q.problems[0].d, "H");

// system design schedule: one item per day from PLAN.start
const sd = G.blankState();
assert.strictEqual(G.sdStatus(sd, D.PLAN.start).offset, 0);
assert.strictEqual(G.sdStatus(sd, G.addDays(D.PLAN.start, 2)).offset, -2);
sd.sd["w1-0"] = D.PLAN.start;
assert.strictEqual(G.sdStatus(sd, D.PLAN.start).offset, 0);
assert.strictEqual(G.sdStatus(sd, D.PLAN.start).next.id, "w1-1");
sd.sd["w1-1"] = D.PLAN.start; sd.sd["w1-2"] = D.PLAN.start;
assert.strictEqual(G.sdStatus(sd, D.PLAN.start).offset, 2);

// review queue: shaky, solved >= 2 days ago, not reviewed in the last 3 days, max 3
const rv = G.blankState();
rv.solved.p1["is-anagram"] = "2026-11-10"; rv.shaky["is-anagram"] = true;
assert.strictEqual(G.reviewQueue(rv, "2026-11-11").length, 0);
assert.strictEqual(G.reviewQueue(rv, "2026-11-12").length, 1);
rv.reviews.push({ slug: "is-anagram", date: "2026-11-12" });
assert.strictEqual(G.reviewQueue(rv, "2026-11-14").length, 0);
assert.strictEqual(G.reviewQueue(rv, "2026-11-15").length, 1);
["two-integer-sum", "anagram-groups", "top-k-elements-in-list", "duplicate-integer"].forEach((k) => { rv.solved.p1[k] = "before"; rv.shaky[k] = true; });
assert.strictEqual(G.reviewQueue(rv, "2026-11-15").length, 3);

// achievements + snapshot
const a = G.blankState();
a.solved.p1["is-anagram"] = "2026-11-09";
assert.ok(G.newAchievements(a, "2026-11-09").includes("first-solve"));
assert.ok(G.ACH.length >= 25);
assert.deepStrictEqual(Object.keys(G.snapshot(seeded)).sort(), ["categoriesDone", "level", "sdWeeksDone", "timerRunning", "trophies"]);

// import validation: bad leaf values / empty objects are rejected, good exports round-trip
assert.strictEqual(G.validateState({ solved: { p1: { "validate-parentheses": 1 } } }), null);
assert.strictEqual(G.validateState({}), null);
assert.strictEqual(G.validateState({ solved: { p1: {} }, timer: { "2026-11-09": "<img src=x onerror=alert(1)>" } }), null);
assert.strictEqual(G.validateState({ solved: { p1: {} }, reviews: [{ slug: "is-anagram", date: "nope" }] }), null);
assert.strictEqual(G.validateState(null), null);
const rt = G.validateState(JSON.parse(JSON.stringify(a)));
assert.ok(rt && rt.solved.p1["is-anagram"] === "2026-11-09");
assert.deepStrictEqual(Object.keys(G.validateState({ solved: { p1: { "not-a-problem": "before" } } }).solved.p1), []);
assert.ok(G.validateState(JSON.parse(JSON.stringify(seeded))));

// export reminder
const br = G.blankState();
assert.strictEqual(G.needsBackupReminder(br, "2026-11-20"), false, "new user: no reminder");
br.solved.p1["is-anagram"] = "2026-11-10";
assert.strictEqual(G.needsBackupReminder(br, "2026-11-16"), false, "6 days of activity, never exported");
assert.strictEqual(G.needsBackupReminder(br, "2026-11-17"), true, "never exported, 7 days old activity");
br.lastExport = "2026-11-14";
assert.strictEqual(G.needsBackupReminder(br, "2026-11-17"), false, "exported 3 days ago");
assert.strictEqual(G.needsBackupReminder(br, "2026-11-21"), false, "exported 7 days ago");
assert.strictEqual(G.needsBackupReminder(br, "2026-11-22"), true, "exported 8 days ago");
assert.strictEqual(G.validateState({ solved: { p1: {} }, lastExport: "2026-11-14" }).lastExport, "2026-11-14");
assert.strictEqual(G.validateState({ solved: { p1: {} } }).lastExport, null);
["2026-13-40", "yesterday", 5, {}, "<b>"].forEach((v) => assert.strictEqual(G.validateState({ solved: { p1: {} }, lastExport: v }), null));

// escaping
assert.strictEqual(G.escHtml(`<img src=x onerror="a('b')">&`), "&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;");

// timer split across midnight: 23:30 -> 00:45 = 30 + 45 min on two days
const t0 = new Date(2026, 10, 9, 23, 30).getTime(), t1 = new Date(2026, 10, 10, 0, 45).getTime();
assert.deepStrictEqual(G.splitSession(t0, t1), [{ day: "2026-11-09", mins: 30 }, { day: "2026-11-10", mins: 45 }]);
assert.deepStrictEqual(G.splitSession(t0, t0 + 20 * 60000), [{ day: "2026-11-09", mins: 20 }]);

// bookshelf counts categories done in either phase
const bk = G.blankState();
D.PHASES[0].problems.forEach((p) => (bk.solved.p1[p.slug] = "before"));
assert.ok(G.snapshot(bk).categoriesDone > 0);

console.log(`selfcheck ok · seed ${seededSlugs.length} solved, ${G.xpBreakdown(seeded).total} XP, level ${G.levelFor(G.xpBreakdown(seeded).total)} · ${G.ACH.length} achievements`);
