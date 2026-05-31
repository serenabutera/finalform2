import React, { useState, useMemo, useRef } from "react";

// =====================================================================
// FORM — daily-life tracker (prototype v5)
// + Journals tab (browse all entries by date)
// + Summary tab with sub-tabs: Habits / Weight / Symptoms / Mood
// + Weight day-to-day deltas & trend · Symptom frequency summary
// + Vocabulary word of the day (bundled real list)
// + Horoscopes bundled per zodiac sign (offline, labeled)
// + Expanded font set (serif + script, per uploaded reference)
// Photo-to-theme kept; will be wired to user-supplied images.
// In-memory state. Fully self-contained — no external integrations.
// =====================================================================

const MONO = "'SF Mono','Roboto Mono',ui-monospace,Menlo,monospace";
const FONTS = {
  System: "ui-sans-serif,-apple-system,'Helvetica Neue',Arial,sans-serif",
  Gatehouse: "'Hoefler Text','Playfair Display',Georgia,serif",
  Hearthside: "'Iowan Old Style','Palatino Linotype',Palatino,serif",
  Renewable: "Georgia,'Times New Roman',serif",
  Cairngorm: "'Optima','Gill Sans','Avenir',sans-serif",
  Baskerville: "Baskerville,'Baskerville Old Face',Georgia,serif",
  Didot: "Didot,'Bodoni MT','Times New Roman',serif",
};

const todayKey = () => new Date().toISOString().slice(0, 10);
const fmtDay = (k) => new Date(k + "T00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const fmtLong = (k) => new Date(k + "T00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const monthName = (d) => d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
const addDays = (date, n) => { const d = new Date(date); d.setDate(d.getDate() + n); return d; };
const keyOf = (d) => d.toISOString().slice(0, 10);

// Normalize any color string to #rrggbb for <input type="color">.
function toHex(c) {
  if (!c) return "#000000";
  if (c[0] === "#") return c.length === 7 ? c : "#000000";
  const m = c.match(/\d+/g);
  if (!m || m.length < 3) return "#000000";
  return "#" + m.slice(0, 3).map((n) => Math.max(0, Math.min(255, +n)).toString(16).padStart(2, "0")).join("");
}

// Lightweight hash so the PIN is never stored as plain text.
// (A privacy gate, not encryption — see Settings note.)
const hashPin = (pin) => {
  let h = 5381;
  const salt = "form-pin-v1";
  const str = salt + pin;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return String(h);
};


// Palettes sampled from the user's own wallpaper references.
const VIVID_THEMES = {
  Solstice: ["#7a93d6", "#f0a85e", "#e8503a"],   // cornflower → coral → red-orange sun
  Tidewater: ["#c0461f", "#8fb89a", "#efe6cf"],   // rust → teal-green → cream waves
  Ember: ["#c0391c", "#e8632a", "#f59c4a"],       // deep red-orange → orange → tangerine
  Foliage: ["#3d5a26", "#9cb83f", "#d6e0c2"],     // forest green → lime → sage-white
  Blush: ["#9db8d8", "#f2a3ab", "#cdb8d0"],       // powder blue → soft pink
  Sienna: ["#7a4a2e", "#a9966a", "#e0cdac"],      // deep brown → tan → cream
  // Curated wellness palettes (gradient = the three stops, dark flag for dark UIs)
  "FORM Classic": ["#E85D75", "#FF8A5B", "#C94C6D"],
  "Rose Gold": ["#D98E9F", "#F2B6A0", "#B76E79"],
  "Sunset Study": ["#FF6B6B", "#FFB86B", "#D94F70"],
  "Cherry Cola": ["#5A0F2D", "#8E1E3F", "#D94F70"],
  "Lavender Fog": ["#9B7EDE", "#D8B4F8", "#F5A6C8"],
  "Matcha Cream": ["#7A9E7E", "#D6C99C", "#F2D6A2"],
  "Ocean Glass": ["#2D6F7F", "#4A90A4", "#8ED1C5"],
  "Espresso": ["#3D2A22", "#6B4F3F", "#C49A6C"],
  "Soft Academia": ["#6F4E37", "#A67C52", "#D6BFA3"],
  "Vanilla Peach": ["#F59E8E", "#FFD6A5", "#FBC4AB"],
  "Midnight Rose": ["#2D1B3D", "#6C5CE7", "#C94C6D"],
  "Black Cherry": ["#59001C", "#B0003A", "#FF4D6D"],
};
const NEUTRAL = ["#111111", "#555555", "#999999"];

// Gradient style builders. Each takes the [c1,c2,c3] color array.
const GRADIENT_TYPES = {
  Linear: (c) => `linear-gradient(135deg, ${c[0]}, ${c[1]}, ${c[2] || c[1]})`,
  Diagonal: (c) => `linear-gradient(45deg, ${c[0]} 0%, ${c[1]} 50%, ${c[2] || c[1]} 100%)`,
  Radial: (c) => `radial-gradient(circle at top left, ${c[1]}, ${c[0]}, ${c[2] || c[1]})`,
  Aurora: (c) => `radial-gradient(60% 60% at 20% 20%, ${c[0]}cc, transparent 70%), radial-gradient(55% 55% at 80% 30%, ${c[1]}cc, transparent 70%), radial-gradient(60% 60% at 50% 90%, ${(c[2] || c[1])}cc, transparent 70%), ${c[0]}`,
  Duotone: (c) => `linear-gradient(135deg, ${c[0]}, ${c[2] || c[1]})`,
  Monochrome: (c) => `linear-gradient(135deg, ${c[0]}, ${c[0]}cc, ${c[0]}88)`,
};
const buildGradient = (colors, type) => (GRADIENT_TYPES[type] || GRADIENT_TYPES.Linear)(colors);


const ZODIAC = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
// Bundled offline horoscopes (one per sign) — labeled as bundled content in-app.
const HOROSCOPES = {
  Aries: "Your drive is high today — channel it into one task you've been avoiding rather than scattering across five.",
  Taurus: "Comfort calls, but a small change in routine will pay off. Trust steady effort over speed.",
  Gemini: "Conversations open doors today. Write down the idea that arrives mid-sentence.",
  Cancer: "Protect your energy. Saying no to one thing makes room for what actually restores you.",
  Leo: "Visibility favors you, but quiet consistency is what builds the thing you're proud of.",
  Virgo: "Let 'good enough' be enough on one task today. Precision elsewhere will thank you.",
  Libra: "Balance comes from choosing, not avoiding. Make the small decision you've been postponing.",
  Scorpio: "Intensity is a tool today. Focus it on a single goal and momentum follows.",
  Sagittarius: "A craving for novelty is real — feed it with learning, not distraction.",
  Capricorn: "Your patience is an advantage. One disciplined hour outweighs a frantic afternoon.",
  Aquarius: "An unconventional approach solves a stuck problem. Trust the odd idea.",
  Pisces: "Feelings run deep today; journaling will turn the fog into something usable.",
};
const QUOTES = [
  "Discipline is choosing between what you want now and what you want most.",
  "You do not rise to the level of your goals. You fall to the level of your systems.",
  "Small habits don't add up. They compound.",
  "The mood follows the action more often than the action follows the mood.",
];
// Bundled real vocabulary list (word · part of speech · definition)
const VOCAB = [
  { w: "Sonder", p: "n.", d: "the realization that each passerby is living a life as vivid and complex as your own." },
  { w: "Ephemeral", p: "adj.", d: "lasting for a very short time; fleeting." },
  { w: "Petrichor", p: "n.", d: "the pleasant earthy smell after rain falls on dry ground." },
  { w: "Sanguine", p: "adj.", d: "optimistic or positive, especially in a difficult situation." },
  { w: "Halcyon", p: "adj.", d: "denoting a period that is idyllically happy and peaceful." },
  { w: "Equanimity", p: "n.", d: "calmness and composure, especially in a difficult situation." },
  { w: "Lucid", p: "adj.", d: "expressed clearly; easy to understand." },
  { w: "Verdant", p: "adj.", d: "green with growing plants; lush." },
  { w: "Quotidian", p: "adj.", d: "of or occurring every day; ordinary." },
  { w: "Limerence", p: "n.", d: "the state of being infatuated or obsessed with another person." },
  { w: "Susurrus", p: "n.", d: "a soft murmuring or rustling sound." },
  { w: "Alacrity", p: "n.", d: "brisk and cheerful readiness." },
  { w: "Nascent", p: "adj.", d: "just coming into existence and beginning to show potential." },
  { w: "Diaphanous", p: "adj.", d: "light, delicate, and translucent." },
];
const SYMPTOMS = ["Cramps", "Headache", "Bloating", "Fatigue", "Nausea", "Tender", "Acne", "Cravings", "Mood swings", "Back pain"];

const SEED_CATS = [
  { id: "selfcare", label: "Self-care" },
  { id: "school", label: "School / Study" },
  { id: "health", label: "Health" },
  { id: "music", label: "Music" },
];

// Habit types:
//  - "check"  : done / not done (boolean)
//  - "count"  : log a number (hours, questions, pages…) with a unit
//  - "study"  : log a number of hours + a topic tag
//  - "timer"  : Pomodoro sessions, logs focus minutes + optional topic
const HABIT_TYPES = [
  { id: "check", label: "Checkbox" },
  { id: "count", label: "Number / count" },
  { id: "study", label: "Study (hours + topic)" },
  { id: "timer", label: "Pomodoro timer" },
];
// Points modes: "flat" (fixed points when logged) or "perUnit" (points × amount)
const SEED_HABITS = [
  { id: 1, name: "Shower", cat: "selfcare", type: "check", points: 3, pointMode: "flat" },
  { id: 2, name: "Gym", cat: "health", type: "check", points: 5, pointMode: "flat" },
  { id: 3, name: "LSAT study", cat: "school", type: "study", points: 2, pointMode: "perUnit", unit: "hrs" },
  { id: 4, name: "Practice questions", cat: "school", type: "count", points: 1, pointMode: "perUnit", unit: "Qs" },
  { id: 5, name: "Focus session", cat: "school", type: "timer", points: 2, pointMode: "flat", workMin: 25, breakMin: 5 },
  { id: 6, name: "Drink water", cat: "health", type: "count", points: 1, pointMode: "flat", unit: "glasses" },
];
const SEED_TOPICS = ["Logical Reasoning", "Reading Comp", "Logic Games"];
const SEED_REWARDS = [
  { id: 1, name: "Boba tea", cost: 15 },
  { id: 2, name: "Movie night", cost: 30 },
  { id: 3, name: "New book", cost: 50 },
];
const SAMPLE_JOURNALS = [
  "Felt scattered this morning but the gym reset me. Got through two chapters after.",
  "Rough sleep. Kept the streak alive on water and shower at least.",
  "Good day — finally finished the essay draft. Treated myself to boba.",
];

// Day model. `log` holds per-habit values keyed by habit id:
//   check -> true            count -> number
//   study -> { hours, topics: { TopicName: hours } }
//   timer -> { sessions, minutes, topics: { TopicName: minutes } }
const blankDay = () => ({ done: {}, log: {}, mood: null, journal: "", symptoms: [], weight: "", period: false });

// Compute points earned for one habit on one day's record.
function habitPoints(h, rec) {
  const v = rec.log?.[h.id];
  const checked = rec.done?.[h.id];
  if (h.type === "check") return (checked || v) ? h.points : 0;
  if (h.type === "count" || h.type === "study") {
    const amt = h.type === "study" ? (v?.hours || 0) : (typeof v === "number" ? v : 0);
    if (!amt) return 0;
    return h.pointMode === "perUnit" ? Math.round(amt * h.points) : h.points;
  }
  if (h.type === "timer") {
    const sessions = v?.sessions || 0;
    if (!sessions) return 0;
    return h.pointMode === "perUnit" ? sessions * h.points : h.points;
  }
  return 0;
}
// Did the habit get "done" at all today (for completion counts)?
function habitDone(h, rec) {
  const v = rec.log?.[h.id];
  if (h.type === "check") return !!(rec.done?.[h.id] || v);
  if (h.type === "study") return (v?.hours || 0) > 0;
  if (h.type === "timer") return (v?.sessions || 0) > 0;
  return typeof v === "number" && v > 0;
}

// Total study hours for a day record (study hours + timer focus minutes converted).
function studyHoursForDay(habits, rec) {
  if (!rec) return 0;
  let h = 0;
  habits.forEach((hb) => {
    const v = rec.log?.[hb.id];
    if (hb.type === "study") h += v?.hours || 0;
    if (hb.type === "timer") h += (v?.minutes || 0) / 60;
  });
  return h;
}
// Current streak (consecutive days up to today) for a single habit.
function habitStreak(h, history) {
  let streak = 0;
  const today = new Date();
  for (let i = 0; i < 366; i++) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    const k = d.toISOString().slice(0, 10);
    const rec = history[k];
    if (rec && habitDone(h, rec)) streak++;
    else if (i === 0) continue; // today not done yet shouldn't break a prior streak
    else break;
  }
  return streak;
}

/* ============================ FORM SCORE ============================
   One 0–100 number reflecting how well the user showed up on a day.
   Weighting (per spec): habits 35, study/focus 25, mood 15, health 15, journal 10.
   Normalizes to only the modules that are enabled/relevant, so a missing
   module never penalizes the score. */
function formScore(rec, habits, profile) {
  if (!rec) return null;
  const parts = [];
  // Habits (35) — share of habits done that day
  if (habits.length) {
    const done = habits.filter((h) => habitDone(h, rec)).length;
    parts.push([35, done / habits.length]);
  }
  // Study / focus (25) — progress toward daily study goal, if any study habit exists
  const hasStudy = habits.some((h) => h.type === "study" || h.type === "timer");
  if (hasStudy && profile.dailyStudyGoal > 0) {
    const hrs = studyHoursForDay(habits, rec);
    parts.push([25, Math.min(1, hrs / profile.dailyStudyGoal)]);
  }
  // Mood check-in (15) — did they rate mood
  parts.push([15, rec.mood ? 1 : 0]);
  // Health check-in (15) — only if any health module enabled
  if (profile.trackHealth || profile.trackPeriod || profile.trackWeight) {
    const did = (rec.symptoms && rec.symptoms.length) || rec.weight || rec.period;
    parts.push([15, did ? 1 : 0]);
  }
  // Journal / reflection (10)
  parts.push([10, rec.journal && rec.journal.trim() ? 1 : 0]);

  const totalWeight = parts.reduce((s, [w]) => s + w, 0);
  if (!totalWeight) return null;
  const earned = parts.reduce((s, [w, frac]) => s + w * frac, 0);
  return Math.round((earned / totalWeight) * 100);
}
// Average FORM score across a set of day records.
function avgFormScore(history, keys, habits, profile) {
  const scores = keys.map((k) => formScore(history[k], habits, profile)).filter((s) => s != null);
  if (!scores.length) return null;
  return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
}
// Keys for the last N days (including today), newest-last.
function lastNDayKeys(n) {
  const out = []; const today = new Date();
  for (let i = n - 1; i >= 0; i--) { const d = new Date(today); d.setDate(d.getDate() - i); out.push(d.toISOString().slice(0, 10)); }
  return out;
}

/* Generic daily-activity streak: pass a predicate (rec)=>bool. */
function streakOf(history, pred) {
  let cur = 0, longest = 0, run = 0;
  const today = new Date();
  // longest: scan back up to ~2 years
  for (let i = 0; i < 730; i++) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    const rec = history[d.toISOString().slice(0, 10)];
    if (rec && pred(rec)) { run++; longest = Math.max(longest, run); }
    else run = 0;
  }
  // current: from today backward until a miss (today not-yet-done doesn't break)
  for (let i = 0; i < 730; i++) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    const rec = history[d.toISOString().slice(0, 10)];
    if (rec && pred(rec)) cur++;
    else if (i === 0) continue;
    else break;
  }
  return { current: cur, longest };
}

/* ============================ INSIGHTS ENGINE ============================
   Turns raw history into calm, factual observations. Returns an array of
   { cat, text } objects. Never diagnostic; uses "logged/appears/pattern". */
function buildInsights(history, habits, profile, range) {
  const keys = range || lastNDayKeys(30);
  const recs = keys.map((k) => history[k]).filter(Boolean);
  const out = [];
  if (recs.length < 2) return out;

  // Mood
  const moods = recs.map((r) => r.mood).filter(Boolean);
  if (moods.length >= 3) {
    const avg = (moods.reduce((a, b) => a + b, 0) / moods.length).toFixed(1);
    out.push({ cat: "Mood", text: `Your average mood over this period was ${avg} out of 5.` });
    // mood on study days vs non-study days
    const hasStudy = habits.some((h) => h.type === "study" || h.type === "timer");
    if (hasStudy) {
      const sd = [], nd = [];
      keys.forEach((k) => { const r = history[k]; if (!r || !r.mood) return; (studyHoursForDay(habits, r) > 0 ? sd : nd).push(r.mood); });
      if (sd.length >= 2 && nd.length >= 2) {
        const a = sd.reduce((x, y) => x + y, 0) / sd.length, b = nd.reduce((x, y) => x + y, 0) / nd.length;
        if (Math.abs(a - b) >= 0.3) out.push({ cat: "Mood", text: `Your mood was ${a > b ? "higher" : "lower"} on study days (${a.toFixed(1)}) than non-study days (${b.toFixed(1)}).` });
      }
    }
  }

  // Habits
  if (habits.length) {
    const counts = habits.map((h) => ({ h, c: keys.filter((k) => history[k] && habitDone(h, history[k])).length }));
    const top = [...counts].sort((a, b) => b.c - a.c)[0];
    const bottom = [...counts].sort((a, b) => a.c - b.c)[0];
    const totalPossible = habits.length * recs.length;
    const totalDone = counts.reduce((s, x) => s + x.c, 0);
    if (totalPossible) out.push({ cat: "Habits", text: `You completed ${Math.round((totalDone / totalPossible) * 100)}% of your habits this period.` });
    if (top && top.c > 0) out.push({ cat: "Habits", text: `Your strongest habit was ${top.h.name} (${top.c} days).` });
    if (bottom && bottom.c < top.c) out.push({ cat: "Habits", text: `${bottom.h.name} was your least completed (${bottom.c} days) — a gentle place to focus next.` });
    // best weekday
    const byDow = [0, 0, 0, 0, 0, 0, 0]; const cntDow = [0, 0, 0, 0, 0, 0, 0];
    keys.forEach((k) => { const r = history[k]; if (!r) return; const dow = new Date(k + "T00:00").getDay(); byDow[dow] += habits.filter((h) => habitDone(h, r)).length; cntDow[dow]++; });
    const rates = byDow.map((v, i) => (cntDow[i] ? v / cntDow[i] : 0));
    const bestDow = rates.indexOf(Math.max(...rates));
    if (Math.max(...rates) > 0) out.push({ cat: "Habits", text: `You complete the most habits on ${["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"][bestDow]}.` });
    // longest current streak across habits
    const best = Math.max(0, ...habits.map((h) => habitStreak(h, history)));
    if (best >= 2) out.push({ cat: "Habits", text: `Your longest current habit streak is ${best} days.` });
  }

  // Study
  const hasStudy = habits.some((h) => h.type === "study" || h.type === "timer");
  if (hasStudy) {
    const totalH = keys.reduce((s, k) => s + (history[k] ? studyHoursForDay(habits, history[k]) : 0), 0);
    if (totalH > 0) out.push({ cat: "Study", text: `You studied ${totalH.toFixed(1)} hours this period.` });
    // topic most studied
    const topicH = {};
    keys.forEach((k) => { const r = history[k]; if (!r) return; habits.forEach((h) => { const v = r.log?.[h.id]; if (h.type === "study" && v?.topics) Object.entries(v.topics).forEach(([t, hh]) => topicH[t] = (topicH[t] || 0) + hh); if (h.type === "timer" && v?.topics) Object.entries(v.topics).forEach(([t, m]) => topicH[t] = (topicH[t] || 0) + m / 60); }); });
    const topTopic = Object.entries(topicH).sort((a, b) => b[1] - a[1])[0];
    if (topTopic) out.push({ cat: "Study", text: `Most of your study time went to ${topTopic[0]} (${topTopic[1].toFixed(1)}h).` });
  }

  // Weight
  if (profile.trackWeight) {
    const ws = keys.map((k) => history[k]?.weight).filter((w) => w !== "" && w != null).map(Number).filter((n) => !isNaN(n));
    if (ws.length >= 2) {
      const delta = ws[ws.length - 1] - ws[0];
      if (Math.abs(delta) >= 0.1) out.push({ cat: "Weight", text: `Your weight trend is ${delta < 0 ? "down" : "up"} ${Math.abs(delta).toFixed(1)} ${profile.weightUnit} over this period.` });
    }
  }

  // Health / cycle
  if (profile.trackHealth) {
    const symCount = {};
    recs.forEach((r) => (r.symptoms || []).forEach((s) => symCount[s] = (symCount[s] || 0) + 1));
    const topSym = Object.entries(symCount).sort((a, b) => b[1] - a[1])[0];
    if (topSym) out.push({ cat: "Health", text: `${topSym[0]} was your most logged symptom this period (${topSym[1]} days).` });
  }

  // Journal
  const jCount = recs.filter((r) => r.journal && r.journal.trim()).length;
  if (jCount > 0) out.push({ cat: "Journal", text: `You wrote ${jCount} journal ${jCount === 1 ? "entry" : "entries"} this period.` });

  return out;
}


function seedHistory(habits) {
  const days = {};
  const today = new Date();
  let w = 142;
  for (let i = 1; i <= 25; i++) {
    const d = addDays(today, -i); const k = keyOf(d);
    const done = {};
    habits.forEach((h) => { if (Math.random() > 0.45) done[h.id] = true; });
    w += (Math.random() - 0.5) * 0.8;
    days[k] = {
      done, mood: 1 + Math.floor(Math.random() * 5),
      journal: i % 4 === 0 ? SAMPLE_JOURNALS[(i / 4) % SAMPLE_JOURNALS.length | 0] : "",
      symptoms: Math.random() > 0.6 ? [SYMPTOMS[Math.floor(Math.random() * SYMPTOMS.length)]] : [],
      weight: w.toFixed(1), period: i % 28 < 5,
    };
  }
  return days;
}

// Persisted state: saves to the device's localStorage so data survives reloads.
// Falls back to plain in-memory state where storage is unavailable (e.g. preview).
function storageAvailable() {
  try {
    const k = "__form_test__";
    window.localStorage.setItem(k, "1");
    window.localStorage.removeItem(k);
    return true;
  } catch (e) { return false; }
}
const HAS_STORAGE = typeof window !== "undefined" && storageAvailable();

function usePersistedState(key, initial) {
  const [value, setValue] = useState(() => {
    if (!HAS_STORAGE) return typeof initial === "function" ? initial() : initial;
    try {
      const stored = window.localStorage.getItem(key);
      if (stored !== null) return JSON.parse(stored);
    } catch (e) {}
    return typeof initial === "function" ? initial() : initial;
  });
  React.useEffect(() => {
    if (!HAS_STORAGE) return;
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }, [key, value]);
  return [value, setValue];
}

export default function App() {
  const [cats, setCats] = usePersistedState("form.cats", SEED_CATS); // empty buckets to start
  const [habits, setHabits] = usePersistedState("form.habits", []);   // no habits until user adds or loads examples
  const [rewards, setRewards] = usePersistedState("form.rewards", []);
  const [history, setHistory] = usePersistedState("form.history", {}); // no past data
  const [topics, setTopics] = usePersistedState("form.topics", SEED_TOPICS); // study/timer topics
  const [collapsed, setCollapsed] = usePersistedState("form.collapsed", {}); // which Today sections are collapsed
  const [onboarded, setOnboarded] = usePersistedState("form.onboarded", false);
  const [activeDay, setActiveDay] = useState(todayKey());
  const [tab, setTab] = useState("today");

  // First-open choices
  const startEmpty = () => { setOnboarded(true); };
  const startWithExamples = () => {
    setHabits(SEED_HABITS);
    setRewards(SEED_REWARDS);
    setOnboarded(true);
  };
  // Wipe everything back to zero (Settings > Reset)
  const resetAll = () => {
    setHabits([]); setRewards([]); setHistory({}); setCats(SEED_CATS); setSpent(0);
  };

  const [vivid, setVivid] = usePersistedState("form.vivid", true);
  const [themeName, setThemeName] = usePersistedState("form.themeName", "Solstice");
  const [customColors, setCustomColors] = usePersistedState("form.customColors", null);
  const [fontKey, setFontKey] = usePersistedState("form.fontKey", "Gatehouse");
  const [gradientType, setGradientType] = usePersistedState("form.gradientType", "Linear");
  const colors = customColors || (vivid ? VIVID_THEMES[themeName] : NEUTRAL);
  const accent = colors[0];
  const gradient = buildGradient(colors, gradientType);
  const vividOn = vivid || !!customColors;

  const [profile, setProfile] = usePersistedState("form.profile", {
    name: "", sign: "", cycleStart: "", cycleLen: 28, periodLen: 5,
    trackHealth: false, trackPeriod: false, trackWeight: false, weightUnit: "lbs",
    dailyStudyGoal: 2, weeklyStudyGoal: 15, // hours
  });

  const [habitModal, setHabitModal] = useState(false);
  const [editingHabit, setEditingHabit] = useState(null);
  const [catModal, setCatModal] = useState(false);
  const [rewardModal, setRewardModal] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [timerHabit, setTimerHabit] = useState(null); // habit whose Pomodoro timer is open
  const [spent, setSpent] = usePersistedState("form.spent", 0);
  const [lastExportTs, setLastExportTs] = usePersistedState("form.lastExportTs", null); // ms timestamp, persisted
  const lastExport = lastExportTs ? new Date(lastExportTs) : null;
  const [reminderSnoozeTs, setReminderSnoozeTs] = usePersistedState("form.reminderSnoozeTs", null);

  // ---- PIN lock ----
  const [pinHash, setPinHash] = usePersistedState("form.pinHash", null); // null = no PIN set
  // If a PIN was already saved on this device, start locked on every open.
  const [locked, setLocked] = useState(() => {
    if (!HAS_STORAGE) return false;
    try {
      const stored = window.localStorage.getItem("form.pinHash");
      return stored !== null && JSON.parse(stored) != null;
    } catch (e) { return false; }
  });

  // ---- Export: download all app data as a JSON backup file ----
  const exportData = () => {
    const payload = {
      app: "FORM", version: 5, exportedAt: new Date().toISOString(),
      cats, habits, rewards, history, profile, spent, pinHash, topics,
      theme: { vivid, themeName, customColors, fontKey, gradientType },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `FORM-backup-${todayKey()}.json`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setLastExportTs(Date.now());
    setReminderSnoozeTs(null);
  };

  // ---- Import: restore from a previously exported backup ----
  const importData = (file) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const d = JSON.parse(reader.result);
        if (d.cats) setCats(d.cats);
        if (d.topics) setTopics(d.topics);
        if (d.habits) setHabits(d.habits);
        if (d.rewards) setRewards(d.rewards);
        if (d.history) setHistory(d.history);
        if (d.profile) setProfile(d.profile);
        if (typeof d.spent === "number") setSpent(d.spent);
        if ("pinHash" in d) setPinHash(d.pinHash || null);
        if (d.theme) {
          if (typeof d.theme.vivid === "boolean") setVivid(d.theme.vivid);
          if (d.theme.themeName) setThemeName(d.theme.themeName);
          setCustomColors(d.theme.customColors || null);
          if (d.theme.fontKey) setFontKey(d.theme.fontKey);
          if (d.theme.gradientType) setGradientType(d.theme.gradientType);
        }
        alert("Backup restored successfully.");
      } catch (e) {
        alert("That file couldn't be read as a FORM backup.");
      }
    };
    reader.readAsText(file);
  };

  // Days since last backup (null if never). Used for an honest, persistent nudge.
  const daysSinceBackup = lastExport ? Math.floor((Date.now() - lastExport.getTime()) / 86400000) : null;
  const hasData = habits.length > 0 || Object.keys(history).length > 0;
  const snoozed = reminderSnoozeTs && (Date.now() - reminderSnoozeTs) < 7 * 86400000;
  // Show only if data exists, not snoozed, AND (never backed up, or 14+ days since).
  const showExportReminder = hasData && !snoozed && (daysSinceBackup === null || daysSinceBackup >= 14);

  const day = history[activeDay] || blankDay();
  const setDay = (patch) => setHistory((h) => ({ ...h, [activeDay]: { ...(h[activeDay] || blankDay()), ...patch } }));
  const toggle = (id) => { const done = { ...day.done }; done[id] ? delete done[id] : (done[id] = true); setDay({ done }); };
  // Set a logged value for a habit (count/study/timer)
  const setLog = (id, val) => { const log = { ...(day.log || {}) }; if (val == null) delete log[id]; else log[id] = val; setDay({ log }); };

  const earnedTotal = useMemo(() => {
    let t = 0; Object.values(history).forEach((d) => habits.forEach((h) => { t += habitPoints(h, d); })); return t;
  }, [history, habits]);
  const balance = earnedTotal - spent;
  const earnedToday = habits.reduce((s, h) => s + habitPoints(h, day), 0);
  // "Goal" total for the progress bar: flat habits contribute their points; per-unit habits are open-ended,
  // so we count them once toward the goal to keep the bar meaningful.
  const totalPts = habits.reduce((s, h) => s + (h.points || 0), 0);

  // FORM Score for the active day + comparisons
  const todayScore = formScore(day, habits, profile);
  const yKey = keyOf(addDays(new Date(activeDay + "T00:00"), -1));
  const yScore = formScore(history[yKey], habits, profile);
  const weekAvgScore = avgFormScore(history, lastNDayKeys(7), habits, profile);
  const monthAvgScore = avgFormScore(history, lastNDayKeys(30), habits, profile);
  const bestMonthScore = (() => {
    const s = lastNDayKeys(30).map((k) => formScore(history[k], habits, profile)).filter((x) => x != null);
    return s.length ? Math.max(...s) : null;
  })();

  const saveHabit = (data) => {
    if (editingHabit) setHabits((hs) => hs.map((h) => (h.id === editingHabit.id ? { ...h, ...data } : h)));
    else setHabits((hs) => [...hs, { id: Date.now(), ...data }]);
    setHabitModal(false); setEditingHabit(null);
  };
  const delHabit = (id) => { setHabits((hs) => hs.filter((h) => h.id !== id)); setHabitModal(false); setEditingHabit(null); };

  // Delete a category. Its habits move to the first remaining category,
  // or are removed if no categories remain.
  const delCat = (catId) => {
    const remaining = cats.filter((c) => c.id !== catId);
    const fallback = remaining[0]?.id || null;
    setHabits((hs) => fallback ? hs.map((h) => (h.cat === catId ? { ...h, cat: fallback } : h)) : hs.filter((h) => h.cat !== catId));
    setCats(remaining);
  };
  // Reorder a category up (-1) or down (+1)
  const moveCat = (index, dir) => {
    setCats((cs) => {
      const next = [...cs];
      const j = index + dir;
      if (j < 0 || j >= next.length) return cs;
      [next[index], next[j]] = [next[j], next[index]];
      return next;
    });
  };

  const dragId = useRef(null);
  const onDrop = (targetHabit, targetCat) => {
    const dId = dragId.current; if (dId == null) return;
    setHabits((hs) => {
      let arr = [...hs];
      const fromIdx = arr.findIndex((h) => h.id === dId); if (fromIdx < 0) return hs;
      const moved = { ...arr[fromIdx], cat: targetCat };
      arr.splice(fromIdx, 1);
      const toIdx = targetHabit ? arr.findIndex((h) => h.id === targetHabit.id) : arr.length;
      arr.splice(toIdx < 0 ? arr.length : toIdx, 0, moved);
      return arr;
    });
    dragId.current = null;
  };
  const redeem = (r) => { if (balance >= r.cost) setSpent((s) => s + r.cost); };

  const cycle = useMemo(() => {
    if (!profile.cycleStart) return null;
    const start = new Date(profile.cycleStart + "T00:00");
    const diff = Math.floor((Date.now() - start) / 86400000);
    const cycleDay = ((diff % profile.cycleLen) + profile.cycleLen) % profile.cycleLen + 1;
    let phase = "Follicular";
    if (cycleDay <= profile.periodLen) phase = "Menstrual";
    else if (cycleDay >= 13 && cycleDay <= 16) phase = "Ovulation";
    else if (cycleDay > 16) phase = "Luteal";
    const cyclesElapsed = Math.floor(diff / profile.cycleLen) + 1;
    const nextStart = addDays(start, cyclesElapsed * profile.cycleLen);
    const daysUntil = Math.ceil((nextStart - new Date()) / 86400000);
    return { cycleDay, phase, nextStart, daysUntil, start };
  }, [profile]);

  const F = FONTS[fontKey];

  return (
    <div style={{ ...S.app, fontFamily: F }}>
      <style>{css}</style>
      {!onboarded ? (
        <Welcome gradient={gradient} F={F} onEmpty={startEmpty} onExamples={startWithExamples} />
      ) : locked && pinHash ? (
        <LockScreen pinHash={pinHash} gradient={gradient} vividOn={vividOn} onUnlock={() => setLocked(false)} />
      ) : (
      <>
      <div style={S.phone}>
        <div style={{ ...S.gradientHead, background: gradient, opacity: vividOn ? 1 : 0.12 }} />
        <div style={S.headOverlay}>
          <div style={S.brandRow}>
            <span style={{ ...S.brand, fontFamily: F }}>FORM</span>
            {colors.map((c, i) => <span key={i} style={{ ...S.dot, background: c }} />)}
          </div>
          <span style={S.headerDate}>{fmtDay(activeDay).toUpperCase()}</span>
        </div>

        <div style={S.body}>
          {showExportReminder && (
            <div style={S.reminderBanner}>
              <div style={S.reminderText}>
                {daysSinceBackup === null
                  ? "You haven't backed up yet. Your data lives only on this phone — export a copy so you can't lose it."
                  : `It's been ${daysSinceBackup} days since your last backup. Export a fresh copy to keep your data safe.`}
              </div>
              <div style={S.reminderActions}>
                <button style={{ ...S.reminderBtn, background: "#111", color: "#fff" }} onClick={exportData}>EXPORT NOW</button>
                <button style={{ ...S.reminderBtn, background: "transparent", color: "#888" }} onClick={() => setReminderSnoozeTs(Date.now())}>LATER (7 DAYS)</button>
              </div>
            </div>
          )}
          {tab === "today" && (
            <Today {...{ profile, cycle, day, setDay, setLog, cats, habits, history, activeDay, setActiveDay, toggle, accent, gradient, vividOn, earnedToday, totalPts, balance, todayScore, yScore, weekAvgScore, monthAvgScore, bestMonthScore, dragId, onDrop, F, topics, setTopics, collapsed, toggleSection: (id) => setCollapsed((c) => ({ ...c, [id]: !c[id] })), onAddHabit: () => { setEditingHabit(null); setHabitModal(true); }, onEditHabit: (h) => { setEditingHabit(h); setHabitModal(true); }, onAddCat: () => setCatModal(true), onDelCat: delCat, onMoveCat: moveCat, onJournal: () => setJournalOpen(true), onOpenTimer: (h) => setTimerHabit(h) }} />
          )}
          {tab === "calendar" && <CalendarView history={history} habits={habits} accent={accent} cycle={cycle} profile={profile} onPick={(k) => { setActiveDay(k); setTab("today"); }} />}
          {tab === "journals" && <Journals history={history} F={F} onOpen={(k) => { setActiveDay(k); setTab("today"); setTimeout(() => setJournalOpen(true), 0); }} />}
          {tab === "rewards" && <Rewards rewards={rewards} balance={balance} accent={accent} gradient={gradient} vivid={vividOn} onRedeem={redeem} onAdd={() => setRewardModal(true)} onDel={(id) => setRewards((rs) => rs.filter((r) => r.id !== id))} />}
          {tab === "summary" && <Summary history={history} habits={habits} accent={accent} gradient={gradient} profile={profile} F={F} />}
          {tab === "settings" && <Settings {...{ vivid, setVivid, themeName, setThemeName, customColors, setCustomColors, fontKey, setFontKey, gradientType, setGradientType, profile, setProfile, accent, gradient, exportData, importData, lastExport, daysSinceBackup, pinHash, setPinHash, setLocked, resetAll }} />}
        </div>

        <div style={S.tabBar}>
          {[["today", "Today"], ["calendar", "Cal"], ["journals", "Journal"], ["rewards", "Rewards"], ["summary", "Summary"], ["settings", "Set"]].map(([id, label]) => (
            <button key={id} onClick={() => { setTab(id); if (id === "today") setActiveDay(todayKey()); }}
              style={{ ...S.tabBtn, color: tab === id ? "#111" : "#bbb", borderTop: tab === id ? "1px solid #111" : "1px solid transparent" }}>{label}</button>
          ))}
        </div>
      </div>

      {habitModal && <HabitModal accent={accent} cats={cats} topics={topics} setTopics={setTopics} initial={editingHabit} onClose={() => { setHabitModal(false); setEditingHabit(null); }} onSave={saveHabit} onDelete={editingHabit ? () => delHabit(editingHabit.id) : null} />}
      {catModal && <CatModal onClose={() => setCatModal(false)} onSave={(label) => { setCats((c) => [...c, { id: "c" + Date.now(), label }]); setCatModal(false); }} />}
      {rewardModal && <RewardModal onClose={() => setRewardModal(false)} onSave={(d) => { setRewards((rs) => [...rs, { id: Date.now(), ...d }]); setRewardModal(false); }} />}
      {journalOpen && <JournalModal day={day} setDay={setDay} dateLabel={fmtDay(activeDay)} onClose={() => setJournalOpen(false)} F={F} />}
      {timerHabit && <PomodoroModal habit={timerHabit} day={day} setLog={setLog} topics={topics} accent={accent} gradient={gradient} onClose={() => setTimerHabit(null)} />}
      </>
      )}
    </div>
  );
}

/* ============================ WELCOME (first open) ============================ */
function Welcome({ gradient, F, onEmpty, onExamples }) {
  return (
    <div style={S.welcomeWrap}>
      <div style={{ ...S.welcomeGradient, background: gradient }} />
      <div style={S.welcomeInner}>
        <div style={{ ...S.welcomeBrand, fontFamily: F }}>FORM</div>
        <div style={S.welcomeTagline}>Habits, mood & life — tracked your way.</div>
        <div style={S.welcomeQ}>How would you like to start?</div>
        <button style={S.welcomePrimary} onClick={onEmpty}>START FRESH — EMPTY</button>
        <button style={S.welcomeSecondary} onClick={onExamples}>LOAD A FEW EXAMPLE HABITS</button>
        <div style={S.welcomeNote}>You can change, add, or delete anything later. Example habits are just there to show you how it works — delete them anytime.</div>
      </div>
    </div>
  );
}

/* ============================ LOCK SCREEN ============================ */
function LockScreen({ pinHash, gradient, vividOn, onUnlock }) {
  const [entry, setEntry] = useState("");
  const [error, setError] = useState(false);
  const press = (d) => {
    if (entry.length >= 6) return;
    const next = entry + d;
    setEntry(next);
    setError(false);
    if (next.length >= 4 && hashPin(next) === pinHash) { onUnlock(); }
  };
  const back = () => { setEntry(entry.slice(0, -1)); setError(false); };
  const submit = () => { if (hashPin(entry) === pinHash) onUnlock(); else { setError(true); setEntry(""); } };
  return (
    <div style={S.lockWrap}>
      <div style={{ ...S.lockGradient, background: gradient, opacity: vividOn ? 0.9 : 0.15 }} />
      <div style={S.lockInner}>
        <div style={S.lockBrand}>FORM</div>
        <div style={S.lockPrompt}>{error ? "Wrong PIN — try again" : "Enter your PIN"}</div>
        <div style={S.lockDots}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span key={i} style={{ ...S.lockDot, background: i < entry.length ? "#111" : "transparent", borderColor: error ? "#c0392b" : "#111", opacity: i < 4 || i < entry.length ? 1 : 0.25 }} />
          ))}
        </div>
        <div style={S.keypad}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
            <button key={n} style={S.key} onClick={() => press(String(n))}>{n}</button>
          ))}
          <button style={{ ...S.key, ...S.keyGhost }} onClick={back}>⌫</button>
          <button style={S.key} onClick={() => press("0")}>0</button>
          <button style={{ ...S.key, ...S.keyGhost }} onClick={submit}>OK</button>
        </div>
      </div>
    </div>
  );
}

/* ============================ HABIT ROW (type-aware) ============================ */
function HabitRow({ h, cat, day, history, accent, topics, setTopics, dragId, onDrop, toggle, setLog, onEditHabit, onOpenTimer }) {
  const v = day.log?.[h.id];
  const unit = h.unit || "";
  const streak = habitStreak(h, history || {});
  const streakBadge = streak >= 2 ? <span style={S.streakBadge}>🔥 {streak}</span> : null;
  const dragProps = {
    draggable: true,
    onDragStart: () => (dragId.current = h.id),
    onDragOver: (e) => e.preventDefault(),
    onDrop: (e) => { e.stopPropagation(); onDrop(h, cat.id); },
  };

  // CHECKBOX
  if (h.type === "check") {
    const done = !!(day.done?.[h.id]);
    return (
      <div {...dragProps} style={S.row} onClick={() => toggle(h.id)}>
        <span style={S.grip}>⋮⋮</span>
        <span style={{ ...S.check, borderColor: done ? "#111" : "#ccc", background: done ? "#111" : "transparent" }}>{done && <span style={S.checkMark}>✓</span>}</span>
        <div style={{ flex: 1 }}><div style={{ ...S.rowName, textDecoration: done ? "line-through" : "none", color: done ? "#999" : "#111" }}>{h.name} {streakBadge}</div></div>
        <span style={S.pts}>{h.points} PT{h.points !== 1 ? "S" : ""}</span>
        <button style={S.editBtn} onClick={(e) => { e.stopPropagation(); onEditHabit(h); }}>EDIT</button>
      </div>
    );
  }

  // COUNT
  if (h.type === "count") {
    const num = typeof v === "number" ? v : 0;
    const step = (d) => setLog(h.id, Math.max(0, num + d) || null);
    return (
      <div {...dragProps} style={S.rowTall}>
        <span style={S.grip}>⋮⋮</span>
        <div style={{ flex: 1 }}>
          <div style={S.rowName}>{h.name} {streakBadge}</div>
          <div style={S.rowSub}>{num} {unit} {num > 0 ? `· ${habitPointsLabel(h, num)}` : ""}</div>
        </div>
        <div style={S.stepper}>
          <button style={S.stepBtn} onClick={() => step(-1)}>−</button>
          <span style={S.stepVal}>{num}</span>
          <button style={{ ...S.stepBtn, background: accent, color: "#fff", borderColor: accent }} onClick={() => step(1)}>+</button>
        </div>
        <button style={S.editBtn} onClick={() => onEditHabit(h)}>EDIT</button>
      </div>
    );
  }

  // STUDY (hours + topic)
  if (h.type === "study") {
    const hours = v?.hours || 0;
    const setHours = (val) => {
      const num = Math.max(0, Math.round(val * 4) / 4); // quarter-hour
      setLog(h.id, num ? { ...(v || {}), hours: num, topics: v?.topics || {} } : null);
    };
    const addTopicHours = (topic, delta) => {
      const cur = { ...(v?.topics || {}) };
      cur[topic] = Math.max(0, (cur[topic] || 0) + delta);
      if (cur[topic] === 0) delete cur[topic];
      const totalH = Object.values(cur).reduce((s, x) => s + x, 0);
      setLog(h.id, (totalH || hours) ? { hours: Math.max(hours, totalH), topics: cur } : null);
    };
    return (
      <div {...dragProps} style={S.studyCard}>
        <div style={S.studyHead}>
          <span style={S.grip}>⋮⋮</span>
          <div style={{ flex: 1 }}>
            <div style={S.rowName}>{h.name} {streakBadge}</div>
            <div style={S.rowSub}>{hours} hrs today {hours > 0 ? `· ${habitPointsLabel(h, hours)}` : ""}</div>
          </div>
          <div style={S.stepper}>
            <button style={S.stepBtn} onClick={() => setHours(hours - 0.25)}>−</button>
            <span style={S.stepVal}>{hours}</span>
            <button style={{ ...S.stepBtn, background: accent, color: "#fff", borderColor: accent }} onClick={() => setHours(hours + 0.25)}>+</button>
          </div>
          <button style={S.editBtn} onClick={() => onEditHabit(h)}>EDIT</button>
        </div>
        <div style={S.topicWrap}>
          {topics.map((t) => {
            const th = v?.topics?.[t] || 0;
            return (
              <button key={t} onClick={() => addTopicHours(t, 0.25)} onContextMenu={(e) => { e.preventDefault(); addTopicHours(t, -0.25); }}
                style={{ ...S.topicChip, background: th > 0 ? "#111" : "transparent", color: th > 0 ? "#fff" : "#777", borderColor: th > 0 ? "#111" : "#ddd" }}>
                {t}{th > 0 ? ` ${th}h` : ""}
              </button>
            );
          })}
        </div>
        <div style={S.topicHint}>Tap a topic to add 15 min · long-press to remove</div>
      </div>
    );
  }

  // TIMER (Pomodoro)
  if (h.type === "timer") {
    const sessions = v?.sessions || 0;
    const mins = v?.minutes || 0;
    return (
      <div {...dragProps} style={S.rowTall}>
        <span style={S.grip}>⋮⋮</span>
        <div style={{ flex: 1 }}>
          <div style={S.rowName}>{h.name} {streakBadge}</div>
          <div style={S.rowSub}>{sessions} session{sessions !== 1 ? "s" : ""} · {mins} min {sessions > 0 ? `· ${habitPoints(h, day)} pts` : ""}</div>
        </div>
        <button style={{ ...S.timerStartBtn, background: accent }} onClick={() => onOpenTimer(h)}>▶ START</button>
        <button style={S.editBtn} onClick={() => onEditHabit(h)}>EDIT</button>
      </div>
    );
  }
  return null;
}
function habitPointsLabel(h, amt) {
  if (!amt) return "";
  const p = h.pointMode === "perUnit" ? Math.round(amt * h.points) : h.points;
  return `${p} pts`;
}

/* ============================ POMODORO TIMER ============================ */
function PomodoroModal({ habit, day, setLog, topics, accent, gradient, onClose }) {
  const workMin = habit.workMin || 25;
  const breakMin = habit.breakMin || 5;
  const [mode, setMode] = React.useState("work"); // work | break
  const [running, setRunning] = React.useState(false);
  const [topic, setTopic] = React.useState(topics[0] || "");
  // Timestamp-based: endAt is the wall-clock time the current interval ends.
  // remaining = endAt - now, so it stays correct even if the app was backgrounded.
  const [endAt, setEndAt] = React.useState(null);
  const [remaining, setRemaining] = React.useState(workMin * 60);
  const tickRef = React.useRef(null);
  const modeRef = React.useRef(mode);
  const topicRef = React.useRef(topic);
  React.useEffect(() => { modeRef.current = mode; }, [mode]);
  React.useEffect(() => { topicRef.current = topic; }, [topic]);

  const beep = () => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination);
      o.frequency.value = 660; o.type = "sine";
      g.gain.setValueAtTime(0.001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
      o.start(); o.stop(ctx.currentTime + 0.8);
    } catch (e) {}
  };

  const logSession = () => {
    const v = day.log?.[habit.id] || { sessions: 0, minutes: 0, topics: {} };
    const topics2 = { ...(v.topics || {}) };
    const tp = topicRef.current;
    if (tp) topics2[tp] = (topics2[tp] || 0) + workMin;
    setLog(habit.id, { sessions: (v.sessions || 0) + 1, minutes: (v.minutes || 0) + workMin, topics: topics2 });
  };

  // When running, recompute remaining from the clock ~4x/sec.
  React.useEffect(() => {
    if (!running || endAt == null) return;
    const tick = () => {
      const left = Math.round((endAt - Date.now()) / 1000);
      if (left <= 0) {
        beep();
        if (modeRef.current === "work") {
          logSession();
          setMode("break");
          const next = Date.now() + breakMin * 60 * 1000;
          setEndAt(next); setRemaining(breakMin * 60);
        } else {
          setMode("work");
          const next = Date.now() + workMin * 60 * 1000;
          setEndAt(next); setRemaining(workMin * 60);
        }
      } else {
        setRemaining(left);
      }
    };
    tick();
    tickRef.current = setInterval(tick, 250);
    return () => clearInterval(tickRef.current);
  }, [running, endAt]); // eslint-disable-line

  const start = () => {
    if (running) { // pause: freeze remaining, clear endAt
      setRunning(false);
      setEndAt(null);
    } else { // resume/start: set endAt from current remaining
      setEndAt(Date.now() + remaining * 1000);
      setRunning(true);
    }
  };
  const reset = () => { setRunning(false); setEndAt(null); setMode("work"); setRemaining(workMin * 60); };

  const mm = String(Math.max(0, Math.floor(remaining / 60))).padStart(2, "0");
  const ss = String(Math.max(0, remaining % 60)).padStart(2, "0");
  const v = day.log?.[habit.id];

  return (
    <div style={S.overlay} onClick={onClose}>
      <div style={{ ...S.modal, textAlign: "center" }} onClick={(e) => e.stopPropagation()}>
        <button style={S.closeBtn} onClick={onClose}>✕</button>
        <div style={S.modalTitle}>{habit.name.toUpperCase()}</div>
        <div style={{ ...S.pomoMode, color: mode === "work" ? "#111" : accent }}>{mode === "work" ? "FOCUS" : "BREAK"}</div>
        <div style={{ ...S.pomoTime, background: gradient, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>{mm}:{ss}</div>

        <div style={S.label}>TOPIC</div>
        <div style={S.topicWrap}>
          {topics.map((t) => (
            <button key={t} onClick={() => setTopic(t)} style={{ ...S.topicChip, background: topic === t ? "#111" : "transparent", color: topic === t ? "#fff" : "#777", borderColor: topic === t ? "#111" : "#ddd" }}>{t}</button>
          ))}
        </div>

        <div style={{ display: "flex", gap: 8, marginTop: 20 }}>
          <button style={{ ...S.saveBtn, marginTop: 0, flex: 1, background: running ? "#888" : accent }} onClick={start}>{running ? "PAUSE" : "START"}</button>
          <button style={{ ...S.saveBtn, marginTop: 0, width: 90, background: "transparent", color: "#111", border: "1px solid #ccc" }} onClick={reset}>RESET</button>
        </div>
        <div style={S.pomoStats}>Today: {v?.sessions || 0} session{(v?.sessions || 0) !== 1 ? "s" : ""} · {v?.minutes || 0} min focused</div>
        <div style={S.pomoStats}>{workMin} min focus / {breakMin} min break · keeps time even if your screen locks</div>
      </div>
    </div>
  );
}

/* ============================ TODAY ============================ */
function Today({ profile, cycle, day, setDay, setLog, cats, habits, history, activeDay, setActiveDay, toggle, accent, gradient, vividOn, earnedToday, totalPts, balance, todayScore, yScore, weekAvgScore, monthAvgScore, bestMonthScore, dragId, onDrop, F, topics, setTopics, collapsed, toggleSection, onAddHabit, onEditHabit, onAddCat, onDelCat, onMoveCat, onJournal, onOpenTimer }) {
  const todayQuote = QUOTES[new Date().getDate() % QUOTES.length];
  const vocab = VOCAB[new Date().getDate() % VOCAB.length];
  const toggleSymptom = (s) => { const arr = day.symptoms || []; setDay({ symptoms: arr.includes(s) ? arr.filter((x) => x !== s) : [...arr, s] }); };

  const habitsDoneToday = habits.filter((h) => habitDone(h, day)).length;
  const hasStudyHabits = habits.some((h) => h.type === "study" || h.type === "timer");
  const studyToday = studyHoursForDay(habits, day);
  // study hours over the last 7 days (including today)
  const studyWeek = (() => {
    let total = 0; const today = new Date();
    for (let i = 0; i < 7; i++) { const d = new Date(today); d.setDate(d.getDate() - i); total += studyHoursForDay(habits, history[d.toISOString().slice(0, 10)] || {}); }
    return total;
  })();

  // Collapsible section wrapper. `id` persists collapse state; tap header to toggle.
  const Section = ({ id, title, children, color }) => {
    const isOpen = !collapsed[id];
    return (
      <div style={{ marginBottom: 22 }}>
        <button onClick={() => toggleSection(id)} style={S.sectionHead}>
          <span style={{ ...S.label, marginBottom: 0, color: color || "#999" }}>{title}</span>
          <span style={{ ...S.chevron, color: color || "#bbb", transform: isOpen ? "rotate(0deg)" : "rotate(-90deg)" }}>▾</span>
        </button>
        {isOpen && <div style={{ marginTop: 10 }}>{children}</div>}
      </div>
    );
  };

  return (
    <>
      {profile.name && <div style={{ ...S.greeting, fontFamily: F }}>Hey {profile.name},</div>}

      <div style={S.dateBar}>
        <button style={S.dateArrow} onClick={() => setActiveDay(keyOf(addDays(new Date(activeDay + "T00:00"), -1)))}>‹</button>
        <label style={S.datePickWrap}>
          <span style={S.dateText}>{activeDay === todayKey() ? "TODAY" : fmtLong(activeDay).toUpperCase()}</span>
          <input type="date" value={activeDay} max={todayKey()} onChange={(e) => e.target.value && setActiveDay(e.target.value)} style={S.dateInput} />
        </label>
        {activeDay === todayKey()
          ? <button style={{ ...S.dateArrow, opacity: 0.25 }} disabled>›</button>
          : <button style={S.dateArrow} onClick={() => { const n = keyOf(addDays(new Date(activeDay + "T00:00"), 1)); setActiveDay(n > todayKey() ? todayKey() : n); }}>›</button>}
      </div>
      {activeDay !== todayKey() && <button style={S.backToToday} onClick={() => setActiveDay(todayKey())}>← BACK TO TODAY</button>}

      <div style={{ ...S.scoreCard, background: vividOn ? gradient : "#111" }}>
        <div style={{ ...S.label, color: "#ffffffcc" }}>FORM SCORE{activeDay !== todayKey() ? " · THIS DAY" : ""}</div>
        <div style={S.scoreCardNum}>{todayScore == null ? "—" : todayScore}</div>
        {todayScore != null && yScore != null && (
          <div style={S.scoreDelta}>{todayScore - yScore >= 0 ? "+" : ""}{todayScore - yScore} from yesterday</div>
        )}
        {todayScore == null && <div style={S.scoreDelta}>Check in today to build your score</div>}
        <div style={S.scoreMetaRow}>
          <span>Weekly avg <b>{weekAvgScore ?? "—"}</b></span>
          <span>Monthly avg <b>{monthAvgScore ?? "—"}</b></span>
          {bestMonthScore != null && <span>Best <b>{bestMonthScore}</b></span>}
        </div>
      </div>

      <Section id="daily" title="QUOTE OF THE DAY">
        <div style={{ ...S.dailyCard, marginBottom: 0, background: vividOn ? gradient : "#fff", color: vividOn ? "#fff" : "#111", border: vividOn ? "none" : "1px solid #eee" }}>
          <div style={{ ...S.quoteText, fontFamily: F }}>“{todayQuote}”</div>
          <div style={{ ...S.dailyMeta, borderColor: vividOn ? "#ffffff44" : "#eee" }}>
            <div style={{ ...S.miniLabel, color: vividOn ? "#ffffffcc" : "#aaa" }}>HOROSCOPE{profile.sign ? ` · ${profile.sign.toUpperCase()}` : ""}</div>
            <div style={S.miniText}>{profile.sign ? HOROSCOPES[profile.sign] : "Add your star sign in Settings."}</div>
          </div>
          <div style={{ ...S.miniLabel, color: vividOn ? "#ffffffcc" : "#aaa", marginTop: 12 }}>WORD OF THE DAY</div>
          <div style={S.miniText}><b style={{ fontFamily: F }}>{vocab.w}</b> <i>{vocab.p}</i> — {vocab.d}</div>
        </div>
      </Section>

      <Section id="mood" title="HOW ARE YOU TODAY">
        <div style={S.moodRow}>
          {[5, 4, 3, 2, 1].map((v) => (
            <button key={v} onClick={() => setDay({ mood: v })}
              style={{ ...S.moodBtn, borderColor: day.mood === v ? "#111" : "#e2e2e2", background: day.mood === v ? "#111" : "transparent", color: day.mood === v ? "#fff" : "#111" }}>
              <span style={S.moodNum}>{v}</span><span style={S.moodLbl}>{["ROUGH", "LOW", "OKAY", "GOOD", "GREAT"][v - 1]}</span>
            </button>
          ))}
        </div>
      </Section>

      {(profile.trackPeriod || profile.trackHealth || profile.trackWeight) && (
        <Section id="health" title="HEALTH TODAY">
          <div style={{ ...S.healthCard, marginBottom: 0 }}>
            {profile.trackPeriod && (
              <>
                <div style={S.healthRow}>
                  <span style={S.healthQ}>Period today?</span>
                  <button onClick={() => setDay({ period: !day.period })} style={{ ...S.periodToggle, background: day.period ? "#c0395b" : "transparent", color: day.period ? "#fff" : "#c0395b", borderColor: "#c0395b" }}>{day.period ? "● YES" : "○ NO"}</button>
                </div>
                {cycle && <div style={S.cycleInline}><span>Cycle day <b>{cycle.cycleDay}</b> · {cycle.phase}</span><span>Next period in <b>{cycle.daysUntil}d</b> ({cycle.nextStart.toLocaleDateString("en-US", { month: "short", day: "numeric" })})</span></div>}
              </>
            )}
            {profile.trackHealth && (
              <>
                <div style={{ ...S.healthQ, marginTop: profile.trackPeriod ? 14 : 0 }}>Physical symptoms</div>
                <div style={S.symptomWrap}>{SYMPTOMS.map((s) => { const on = (day.symptoms || []).includes(s); return <button key={s} onClick={() => toggleSymptom(s)} style={{ ...S.symptomChip, background: on ? "#111" : "transparent", color: on ? "#fff" : "#777", borderColor: on ? "#111" : "#ddd" }}>{s}</button>; })}</div>
              </>
            )}
            {profile.trackWeight && (
              <div style={{ ...S.healthRow, marginTop: 14 }}>
                <span style={S.healthQ}>Weight today</span>
                <div style={S.weightInputWrap}><input type="number" inputMode="decimal" placeholder="—" value={day.weight} onChange={(e) => setDay({ weight: e.target.value })} style={S.weightInput} /><span style={S.weightUnit}>{profile.weightUnit}</span></div>
              </div>
            )}
          </div>
        </Section>
      )}

      <div style={S.scoreRow}>
        <div><div style={S.label}>POINTS TODAY</div><div style={S.scoreBig}>{earnedToday}<span style={S.scoreSlash}> pts</span></div></div>
        <div style={{ textAlign: "right" }}><div style={S.label}>BALANCE</div><div style={S.scoreBig}>{balance}<span style={S.scoreSlash}> tok</span></div></div>
      </div>
      <div style={S.completionLine}>{habitsDoneToday} of {habits.length} habit{habits.length !== 1 ? "s" : ""} done today</div>
      <div style={S.track}><div style={{ ...S.trackFill, width: `${habits.length ? (habitsDoneToday / habits.length) * 100 : 0}%`, background: vividOn ? gradient : accent }} /></div>

      {hasStudyHabits && (
        <Section id="goals" title="STUDY GOALS">
          <div style={{ ...S.goalCard, marginTop: 0 }}>
            <div style={S.goalRow}>
              <span style={S.goalLbl}>Today</span>
              <span style={S.goalVal}>{studyToday.toFixed(1)} / {profile.dailyStudyGoal} hrs</span>
            </div>
            <div style={S.track}><div style={{ ...S.trackFill, width: `${Math.min(100, profile.dailyStudyGoal ? (studyToday / profile.dailyStudyGoal) * 100 : 0)}%`, background: vividOn ? gradient : accent }} /></div>
            <div style={{ ...S.goalRow, marginTop: 12 }}>
              <span style={S.goalLbl}>This week</span>
              <span style={S.goalVal}>{studyWeek.toFixed(1)} / {profile.weeklyStudyGoal} hrs</span>
            </div>
            <div style={S.track}><div style={{ ...S.trackFill, width: `${Math.min(100, profile.weeklyStudyGoal ? (studyWeek / profile.weeklyStudyGoal) * 100 : 0)}%`, background: vividOn ? gradient : accent }} /></div>
            {studyToday >= profile.dailyStudyGoal && profile.dailyStudyGoal > 0 && <div style={S.goalHit}>✓ Daily goal hit — nice work.</div>}
          </div>
        </Section>
      )}

      {(() => {
        const insights = buildInsights(history, habits, profile, lastNDayKeys(7));
        if (!insights.length) return null;
        return (
          <Section id="insights" title="THIS WEEK'S INSIGHTS">
            <div style={S.insightList}>
              {insights.slice(0, 5).map((ins, i) => (
                <div key={i} style={S.insightRow}>
                  <span style={{ ...S.insightCat, color: accent }}>{ins.cat}</span>
                  <span style={S.insightText}>{ins.text}</span>
                </div>
              ))}
            </div>
          </Section>
        );
      })()}

      <div style={S.catHeader}><div style={S.label}>CATEGORIES &amp; HABITS</div><button style={{ ...S.addCatBtn, borderColor: accent, color: accent }} onClick={onAddCat}>+ CATEGORY</button></div>
      {cats.map((cat, ci) => {
        const inCat = habits.filter((h) => h.cat === cat.id);
        const catOpen = !collapsed["cat." + cat.id];
        return (
          <div key={cat.id} style={S.catBlock} onDragOver={(e) => e.preventDefault()} onDrop={() => onDrop(null, cat.id)}>
            <div style={S.catTitleRow}>
              <button style={S.catNameBtn} onClick={() => toggleSection("cat." + cat.id)}>
                <span style={{ ...S.chevron, color: "#bbb", transform: catOpen ? "rotate(0deg)" : "rotate(-90deg)" }}>▾</span>
                <span style={S.catTitle}>{cat.label.toUpperCase()}</span>
                <span style={S.catCount}>{inCat.length}</span>
              </button>
              <div style={S.catActions}>
                <button style={S.catMoveBtn} disabled={ci === 0} onClick={() => onMoveCat(ci, -1)}>↑</button>
                <button style={S.catMoveBtn} disabled={ci === cats.length - 1} onClick={() => onMoveCat(ci, 1)}>↓</button>
                <button style={S.catDelBtn} onClick={() => {
                  const msg = inCat.length
                    ? `Delete "${cat.label}"? Its ${inCat.length} habit${inCat.length !== 1 ? "s" : ""} will move to another category.`
                    : `Delete "${cat.label}"?`;
                  if (confirm(msg)) onDelCat(cat.id);
                }}>✕</button>
              </div>
            </div>
            {catOpen && (
              <>
                {inCat.length === 0 && <div style={S.catEmpty}>Drag a habit here, or add one.</div>}
                {inCat.map((h) => (
                  <HabitRow key={h.id} h={h} cat={cat} day={day} history={history} accent={accent} topics={topics} setTopics={setTopics}
                    dragId={dragId} onDrop={onDrop} toggle={toggle} setLog={setLog} onEditHabit={onEditHabit}
                    onOpenTimer={onOpenTimer} />
                ))}
              </>
            )}
          </div>
        );
      })}
      <button style={{ ...S.addBtn, background: vividOn ? gradient : "#111" }} onClick={onAddHabit}>+ ADD HABIT</button>
      <button style={{ ...S.journalBtn, borderColor: accent }} onClick={onJournal}>{day.journal ? "EDIT TODAY'S JOURNAL" : "+ ADD JOURNAL ENTRY"}</button>
      <div style={S.legend}>DRAG ⋮⋮ TO REORDER OR MOVE A HABIT BETWEEN CATEGORIES</div>
    </>
  );
}

/* ============================ JOURNALS ============================ */
function Journals({ history, F, onOpen }) {
  const entries = Object.entries(history).filter(([, d]) => d.journal && d.journal.trim()).sort((a, b) => b[0].localeCompare(a[0]));
  return (
    <>
      <div style={S.label}>JOURNAL ENTRIES · {entries.length}</div>
      {entries.length === 0 && <div style={S.catEmpty}>No entries yet. Add one from the Today screen.</div>}
      <div style={S.list}>
        {entries.map(([k, d]) => (
          <div key={k} style={S.journalCard} onClick={() => onOpen(k)}>
            <div style={S.journalCardHead}>
              <span style={{ ...S.journalCardDate, fontFamily: F }}>{fmtLong(k)}</span>
              {d.mood && <span style={S.journalMoodTag}>{d.mood}/5</span>}
            </div>
            <div style={{ ...S.journalCardText, fontFamily: F }}>{d.journal}</div>
            {d.symptoms?.length > 0 && <div style={S.journalCardMeta}>{d.symptoms.join(" · ").toUpperCase()}</div>}
          </div>
        ))}
      </div>
    </>
  );
}

/* ============================ CALENDAR ============================ */
function CalendarView({ history, habits, accent, cycle, profile, onPick }) {
  const [view, setView] = useState("month"); // month | week
  const [cursor, setCursor] = useState(new Date());
  const year = cursor.getFullYear(), month = cursor.getMonth();
  const startWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const predicted = new Set();
  if (cycle && profile.trackPeriod) {
    let p = new Date(cycle.start);
    while (p < new Date(year, month + 1, 1)) {
      for (let i = 0; i < profile.periodLen; i++) { const pd = addDays(p, i); if (pd.getFullYear() === year && pd.getMonth() === month) predicted.add(pd.getDate()); }
      p = addDays(p, profile.cycleLen);
    }
  }
  return (
    <>
      <div style={S.viewToggle}>
        <button onClick={() => setView("month")} style={{ ...S.viewBtn, background: view === "month" ? "#111" : "transparent", color: view === "month" ? "#fff" : "#888" }}>MONTH</button>
        <button onClick={() => setView("week")} style={{ ...S.viewBtn, background: view === "week" ? "#111" : "transparent", color: view === "week" ? "#fff" : "#888" }}>WEEK GRID</button>
      </div>
      {view === "week" ? <WeekGrid history={history} habits={habits} accent={accent} onPick={onPick} /> : (
      <>
      <div style={S.calNav}><button style={S.calArrow} onClick={() => setCursor(new Date(year, month - 1, 1))}>‹</button><span style={S.calMonth}>{monthName(cursor)}</span><button style={S.calArrow} onClick={() => setCursor(new Date(year, month + 1, 1))}>›</button></div>
      {profile.trackPeriod && cycle && <div style={S.predictCard}><span style={S.predictDot} /><span style={S.predictText}>Next period expected <b>{cycle.nextStart.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</b> · in {cycle.daysUntil} days</span></div>}
      <div style={S.weekdays}>{["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <span key={i} style={S.weekday}>{d}</span>)}</div>
      <div style={S.calGrid}>
        {cells.map((d, i) => {
          if (!d) return <div key={i} />;
          const k = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
          const rec = history[k];
          const done = rec ? habits.filter((h) => habitDone(h, rec)).length : 0;
          const intensity = habits.length ? done / habits.length : 0;
          const isToday = k === todayKey();
          const loggedPeriod = rec?.period;
          const predictedPeriod = predicted.has(d) && !loggedPeriod;
          return (
            <button key={i} onClick={() => onPick(k)} style={{ ...S.calCell, outline: isToday ? `2px solid ${accent}` : "none", borderColor: loggedPeriod ? "#c0395b" : predictedPeriod ? "#e7a9b8" : "#eee" }}>
              <span style={S.calNum}>{d}</span>
              {intensity > 0 && <span style={{ ...S.calFill, background: accent, opacity: 0.22 + intensity * 0.7 }} />}
              {loggedPeriod && <span style={{ ...S.periodMark, background: "#c0395b" }} />}
              {predictedPeriod && <span style={{ ...S.periodMark, background: "transparent", border: "1.5px solid #e7a9b8" }} />}
              {rec?.mood && <span style={S.calMood}>{rec.mood}</span>}
            </button>
          );
        })}
      </div>
      <div style={S.legend}>FILL = HABIT COMPLETION · NUMBER = MOOD<br />{profile.trackPeriod ? "● SOLID = LOGGED PERIOD · ○ OUTLINE = PREDICTED" : "ENABLE PERIOD TRACKING IN SETTINGS FOR CYCLE OVERLAY"}</div>
      </>
      )}
    </>
  );
}

/* Weekly grid: habits down the side, last 7 days across the top */
function WeekGrid({ history, habits, accent, onPick }) {
  const days = [];
  const today = new Date();
  for (let i = 6; i >= 0; i--) { const d = new Date(today); d.setDate(d.getDate() - i); days.push(d.toISOString().slice(0, 10)); }
  return (
    <>
      <div style={S.label}>LAST 7 DAYS</div>
      <div style={S.weekScroll}>
        <table style={S.grid}>
          <thead>
            <tr>
              <th style={S.gridCorner}></th>
              {days.map((k) => (
                <th key={k} style={S.gridHead} onClick={() => onPick(k)}>
                  {new Date(k + "T00:00").toLocaleDateString("en-US", { weekday: "narrow" })}
                  <div style={S.gridHeadNum}>{new Date(k + "T00:00").getDate()}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {habits.map((h) => (
              <tr key={h.id}>
                <td style={S.gridRowLabel}>{h.name}</td>
                {days.map((k) => {
                  const done = history[k] && habitDone(h, history[k]);
                  return <td key={k} style={S.gridCell}><span style={{ ...S.gridDot, background: done ? accent : "transparent", borderColor: done ? accent : "#e0e0e0" }} /></td>;
                })}
              </tr>
            ))}
            <tr>
              <td style={{ ...S.gridRowLabel, fontWeight: 700 }}>MOOD</td>
              {days.map((k) => <td key={k} style={S.gridCell}><span style={S.moodCell}>{history[k]?.mood ?? "·"}</span></td>)}
            </tr>
          </tbody>
        </table>
      </div>
      <div style={S.legend}>TAP A DAY TO OPEN IT · FILLED = DONE · MOOD ROW = 1–5</div>
    </>
  );
}

/* ============================ REWARDS ============================ */
function Rewards({ rewards, balance, accent, gradient, vivid, onRedeem, onAdd, onDel }) {
  return (
    <>
      <div style={{ ...S.balanceCard, background: vivid ? gradient : "#fff", color: vivid ? "#fff" : "#111", border: vivid ? "none" : "1px solid #eee" }}><div style={{ ...S.label, color: vivid ? "#ffffffcc" : "#999" }}>TOKEN BALANCE</div><div style={S.balanceBig}>{balance}</div></div>
      <div style={S.label}>REWARDS · SPEND WHAT YOU EARNED</div>
      <div style={S.list}>
        {rewards.map((r) => { const ok = balance >= r.cost; return (
          <div key={r.id} style={S.row}><div style={{ flex: 1 }}><div style={S.rowName}>{r.name}</div><div style={S.rowCat}>{r.cost} TOKENS</div></div><button disabled={!ok} onClick={() => onRedeem(r)} style={{ ...S.redeemBtn, background: ok ? accent : "#ddd", cursor: ok ? "pointer" : "default" }}>{ok ? "REDEEM" : "LOCKED"}</button><button style={S.editBtn} onClick={() => onDel(r.id)}>DEL</button></div>
        ); })}
      </div>
      <button style={{ ...S.journalBtn, borderColor: accent, marginTop: 18 }} onClick={onAdd}>+ ADD REWARD</button>
    </>
  );
}

/* ============================ SUMMARY (sub-tabs) ============================ */
function Summary({ history, habits, accent, gradient, profile, F }) {
  const [sub, setSub] = useState("overview");
  const [range, setRange] = useState("month"); // week | month | days30
  const now = new Date();

  // Resolve the active set of day keys for the chosen range.
  const rangeKeys = range === "week" ? lastNDayKeys(7) : range === "days30" ? lastNDayKeys(30) : (() => {
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    return Object.keys(history).filter((k) => k.startsWith(ym)).sort();
  })();
  const monthDays = rangeKeys.filter((k) => history[k]).map((k) => [k, history[k]]).sort((a, b) => a[0].localeCompare(b[0]));
  const rangeLabel = range === "week" ? "LAST 7 DAYS" : range === "days30" ? "LAST 30 DAYS" : monthName(now).toUpperCase();

  const subs = [["overview", "Overview"], ["habits", "Habits"]];
  const hasStudy = habits.some((h) => h.type === "study" || h.type === "timer");
  if (hasStudy) subs.push(["study", "Study"]);
  subs.push(["mood", "Mood"]);
  if (profile.trackWeight) subs.push(["weight", "Weight"]);
  if (profile.trackHealth || profile.trackPeriod) subs.push(["symptoms", "Symptoms"]);
  subs.push(["insights", "Insights"]);

  const trendScores = rangeKeys.map((k) => formScore(history[k], habits, profile));
  const rangeAvgScore = avgFormScore(history, rangeKeys, habits, profile);

  return (
    <>
      <div style={{ ...S.summaryHero, background: gradient }}>
        <div style={{ ...S.label, color: "#ffffffcc" }}>{rangeLabel}</div>
        <div style={S.summaryPoints}>{rangeAvgScore ?? "—"}</div>
        <div style={S.summaryPointsLbl}>AVERAGE FORM SCORE</div>
      </div>

      <div style={S.rangeRow}>
        {[["week", "Week"], ["month", "Month"], ["days30", "30 Days"]].map(([id, label]) => (
          <button key={id} onClick={() => setRange(id)} style={{ ...S.rangeBtn, background: range === id ? "#111" : "transparent", color: range === id ? "#fff" : "#888", borderColor: range === id ? "#111" : "#ddd" }}>{label}</button>
        ))}
      </div>

      <div style={S.subTabRow}>
        {subs.map(([id, label]) => (
          <button key={id} onClick={() => setSub(id)} style={{ ...S.subTab, background: sub === id ? "#111" : "transparent", color: sub === id ? "#fff" : "#888", borderColor: sub === id ? "#111" : "#ddd" }}>{label}</button>
        ))}
      </div>

      {sub === "overview" && (
        <>
          <div style={S.label}>FORM SCORE TREND</div>
          <Sparkline values={trendScores.map((s) => s || 0)} accent={accent} max={100} />
          <div style={S.statGrid}>
            <Stat label="DAYS LOGGED" value={monthDays.length} />
            <Stat label="AVG SCORE" value={rangeAvgScore ?? "—"} />
          </div>
          <div style={{ ...S.label, marginTop: 22 }}>HIGHLIGHTS</div>
          <div style={S.insightList}>
            {buildInsights(history, habits, profile, rangeKeys).slice(0, 6).map((ins, i) => (
              <div key={i} style={S.insightRow}><span style={{ ...S.insightCat, color: accent }}>{ins.cat}</span><span style={S.insightText}>{ins.text}</span></div>
            ))}
            {buildInsights(history, habits, profile, rangeKeys).length === 0 && <div style={S.catEmpty}>Log a few days to see your patterns here.</div>}
          </div>
        </>
      )}
      {sub === "habits" && <HabitsSummary monthDays={monthDays} habits={habits} accent={accent} />}
      {sub === "study" && <StudySummary monthDays={monthDays} habits={habits} accent={accent} F={F} />}
      {sub === "mood" && <MoodSummary monthDays={monthDays} accent={accent} />}
      {sub === "weight" && <WeightSummary monthDays={monthDays} accent={accent} profile={profile} F={F} />}
      {sub === "symptoms" && <SymptomSummary monthDays={monthDays} accent={accent} />}
      {sub === "insights" && (
        <div style={S.insightList}>
          {(() => { const ins = buildInsights(history, habits, profile, rangeKeys); return ins.length ? ins.map((x, i) => (
            <div key={i} style={S.insightRow}><span style={{ ...S.insightCat, color: accent }}>{x.cat}</span><span style={S.insightText}>{x.text}</span></div>
          )) : <div style={S.catEmpty}>Your insights will appear after a few check-ins.</div>; })()}
        </div>
      )}
    </>
  );
}

function HabitsSummary({ monthDays, habits, accent }) {
  const perHabit = habits.map((h) => ({ ...h, count: monthDays.filter(([, d]) => habitDone(h, d)).length }));
  const best = [...perHabit].sort((a, b) => b.count - a.count)[0];
  const worst = [...perHabit].sort((a, b) => a.count - b.count)[0];
  return (
    <>
      <div style={S.statGrid}><Stat label="DAYS LOGGED" value={monthDays.length} /><Stat label="HABITS TRACKED" value={habits.length} /></div>
      <div style={S.label}>COMPLETION BY HABIT</div>
      <div style={S.list}>{perHabit.map((h) => (
        <div key={h.id} style={{ padding: "10px 0", borderBottom: "1px solid #eee" }}><div style={S.barTop}><span style={{ color: "#111" }}>{h.name}</span><span>{h.count} days</span></div><div style={S.track}><div style={{ ...S.trackFill, width: `${monthDays.length ? (h.count / monthDays.length) * 100 : 0}%`, background: accent }} /></div></div>
      ))}</div>
      {best && worst && <div style={S.analysisCard}><div style={S.label}>ANALYSIS</div><p style={S.analysisText}>Strongest: <b>{best.name}</b> ({best.count} days). Weakest: <b>{worst.name}</b> ({worst.count} days). Try anchoring the weak one to a habit you already keep.</p></div>}
    </>
  );
}

function StudySummary({ monthDays, habits, accent, F }) {
  const studyHabits = habits.filter((h) => h.type === "study");
  const timerHabits = habits.filter((h) => h.type === "timer");

  // total hours + topic breakdown across study habits
  let totalHours = 0, totalSessions = 0, totalFocusMin = 0;
  const topicHours = {};
  monthDays.forEach(([, d]) => {
    studyHabits.forEach((h) => {
      const v = d.log?.[h.id];
      if (v?.hours) totalHours += v.hours;
      if (v?.topics) Object.entries(v.topics).forEach(([t, hrs]) => { topicHours[t] = (topicHours[t] || 0) + hrs; });
    });
    timerHabits.forEach((h) => {
      const v = d.log?.[h.id];
      if (v?.sessions) totalSessions += v.sessions;
      if (v?.minutes) totalFocusMin += v.minutes;
      if (v?.topics) Object.entries(v.topics).forEach(([t, m]) => { topicHours[t] = (topicHours[t] || 0) + m / 60; });
    });
  });
  const studyDays = monthDays.filter(([, d]) => studyHabits.some((h) => d.log?.[h.id]?.hours) || timerHabits.some((h) => d.log?.[h.id]?.sessions)).length;
  const sortedTopics = Object.entries(topicHours).sort((a, b) => b[1] - a[1]);
  const maxT = Math.max(...sortedTopics.map(([, h]) => h), 0.1);
  const totalAll = (totalHours + totalFocusMin / 60);

  return (
    <>
      <div style={S.statGrid}>
        <Stat label="STUDY HOURS" value={totalAll.toFixed(1)} />
        <Stat label="DAYS STUDIED" value={studyDays} />
      </div>
      <div style={S.statGrid}>
        <Stat label="POMODORO SESSIONS" value={totalSessions} />
        <Stat label="AVG HRS / STUDY DAY" value={studyDays ? (totalAll / studyDays).toFixed(1) : "—"} />
      </div>

      <div style={S.label}>HOURS BY TOPIC</div>
      {sortedTopics.length === 0 && <div style={S.catEmpty}>No topics logged yet. Tag your study sessions on the Today screen.</div>}
      <div style={S.list}>
        {sortedTopics.map(([t, hrs]) => (
          <div key={t} style={{ padding: "9px 0", borderBottom: "1px solid #eee" }}>
            <div style={S.barTop}><span style={{ color: "#111" }}>{t}</span><span>{hrs.toFixed(1)} h</span></div>
            <div style={S.track}><div style={{ ...S.trackFill, width: `${(hrs / maxT) * 100}%`, background: accent }} /></div>
          </div>
        ))}
      </div>

      {sortedTopics.length > 1 && (
        <div style={S.analysisCard}>
          <div style={S.label}>ANALYSIS</div>
          <p style={S.analysisText}>Most time went to <b>{sortedTopics[0][0]}</b> ({sortedTopics[0][1].toFixed(1)}h). Least on <b>{sortedTopics[sortedTopics.length - 1][0]}</b> ({sortedTopics[sortedTopics.length - 1][1].toFixed(1)}h). For balanced LSAT prep, consider shifting some time toward the weaker area.</p>
        </div>
      )}
    </>
  );
}

function MoodSummary({ monthDays, accent }) {
  const moods = monthDays.map(([, d]) => d.mood).filter(Boolean);
  const avg = moods.length ? (moods.reduce((a, b) => a + b, 0) / moods.length).toFixed(1) : "—";
  const dist = [1, 2, 3, 4, 5].map((v) => moods.filter((m) => m === v).length);
  const maxd = Math.max(...dist, 1);
  return (
    <>
      <div style={S.statGrid}><Stat label="AVG MOOD" value={avg} /><Stat label="DAYS RATED" value={moods.length} /></div>
      <div style={S.label}>MOOD TREND</div>
      <Sparkline values={monthDays.map(([, d]) => d.mood || 0)} accent={accent} max={5} />
      <div style={{ ...S.label, marginTop: 22 }}>DISTRIBUTION</div>
      {[5, 4, 3, 2, 1].map((v) => (
        <div key={v} style={{ padding: "7px 0" }}><div style={S.barTop}><span style={{ color: "#111" }}>{["", "Rough", "Low", "Okay", "Good", "Great"][v]}</span><span>{dist[v - 1]}</span></div><div style={S.track}><div style={{ ...S.trackFill, width: `${(dist[v - 1] / maxd) * 100}%`, background: accent }} /></div></div>
      ))}
    </>
  );
}

function WeightSummary({ monthDays, accent, profile, F }) {
  const entries = monthDays.map(([k, d]) => ({ k, w: parseFloat(d.weight) })).filter((e) => !isNaN(e.w));
  if (entries.length === 0) return <div style={S.catEmpty}>No weight entries this month. Log weight on the Today screen.</div>;
  const first = entries[0].w, last = entries[entries.length - 1].w;
  const net = (last - first).toFixed(1);
  const min = Math.min(...entries.map((e) => e.w)), max = Math.max(...entries.map((e) => e.w));
  return (
    <>
      <div style={S.statGrid}><Stat label="CURRENT" value={`${last} ${profile.weightUnit}`} /><Stat label="NET CHANGE" value={`${net > 0 ? "+" : ""}${net}`} /></div>
      <div style={S.statGrid}><Stat label="LOWEST" value={`${min}`} /><Stat label="HIGHEST" value={`${max}`} /></div>
      <div style={S.label}>TREND</div>
      <Sparkline values={entries.map((e) => e.w)} accent={accent} />
      <div style={{ ...S.label, marginTop: 22 }}>DAY-TO-DAY CHANGE</div>
      <div style={S.list}>
        {entries.slice().reverse().map((e, i, arr) => {
          const prev = arr[i + 1];
          const delta = prev ? (e.w - prev.w) : 0;
          return (
            <div key={e.k} style={S.weightRow}>
              <span style={{ ...S.weightDate, fontFamily: F }}>{fmtDay(e.k)}</span>
              <span style={S.weightVal}>{e.w} {profile.weightUnit}</span>
              <span style={{ ...S.weightDelta, color: delta > 0 ? "#c0392b" : delta < 0 ? "#2e8b57" : "#bbb" }}>{prev ? `${delta > 0 ? "▲ +" : delta < 0 ? "▼ " : "– "}${Math.abs(delta).toFixed(1)}` : "—"}</span>
            </div>
          );
        })}
      </div>
    </>
  );
}

function SymptomSummary({ monthDays, accent }) {
  const counts = {};
  monthDays.forEach(([, d]) => (d.symptoms || []).forEach((s) => { counts[s] = (counts[s] || 0) + 1; }));
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const periodDays = monthDays.filter(([, d]) => d.period).length;
  const max = Math.max(...sorted.map(([, c]) => c), 1);
  if (sorted.length === 0 && periodDays === 0) return <div style={S.catEmpty}>No symptoms logged this month.</div>;
  return (
    <>
      <div style={S.statGrid}><Stat label="SYMPTOM DAYS" value={monthDays.filter(([, d]) => d.symptoms?.length).length} /><Stat label="PERIOD DAYS" value={periodDays} /></div>
      <div style={S.label}>MOST FREQUENT SYMPTOMS</div>
      <div style={S.list}>
        {sorted.map(([s, c]) => (
          <div key={s} style={{ padding: "9px 0", borderBottom: "1px solid #eee" }}><div style={S.barTop}><span style={{ color: "#111" }}>{s}</span><span>{c}×</span></div><div style={S.track}><div style={{ ...S.trackFill, width: `${(c / max) * 100}%`, background: accent }} /></div></div>
        ))}
      </div>
    </>
  );
}

function Sparkline({ values, accent, max }) {
  if (!values.length) return null;
  const lo = Math.min(...values), hi = max || Math.max(...values);
  const range = hi - lo || 1;
  const W = 300, H = 70;
  const pts = values.map((v, i) => `${(i / (values.length - 1 || 1)) * W},${H - ((v - lo) / range) * H}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: 70 }}>
      <polyline points={pts} fill="none" stroke={accent} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {values.map((v, i) => <circle key={i} cx={(i / (values.length - 1 || 1)) * W} cy={H - ((v - lo) / range) * H} r="2.5" fill={accent} />)}
    </svg>
  );
}
function Stat({ label, value }) { return <div style={S.statBox}><div style={S.label}>{label}</div><div style={S.statValue}>{value}</div></div>; }

/* ============================ SETTINGS ============================ */
function Settings({ vivid, setVivid, themeName, setThemeName, customColors, setCustomColors, fontKey, setFontKey, gradientType, setGradientType, profile, setProfile, accent, gradient, exportData, importData, lastExport, daysSinceBackup, pinHash, setPinHash, setLocked, resetAll }) {
  const fileRef = useRef();
  const backupRef = useRef();
  const set = (patch) => setProfile({ ...profile, ...patch });
  const [pinModal, setPinModal] = useState(false);

  const extractFromImage = (file) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const w = (canvas.width = 80), h = (canvas.height = 80);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data;
      const buckets = {};
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
        if (a < 128) continue;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        const sat = max === 0 ? 0 : (max - min) / max, light = max / 255;
        if (light < 0.12 || light > 0.95) continue;
        const key = `${Math.round(r / 32)}-${Math.round(g / 32)}-${Math.round(b / 32)}`;
        if (!buckets[key]) buckets[key] = { r: 0, g: 0, b: 0, n: 0, score: 0 };
        const bk = buckets[key]; bk.r += r; bk.g += g; bk.b += b; bk.n++; bk.score += sat + 0.3;
      }
      let arr = Object.values(buckets).map((bk) => ({ r: Math.round(bk.r / bk.n), g: Math.round(bk.g / bk.n), b: Math.round(bk.b / bk.n), score: bk.score }));
      arr.sort((a, b) => b.score - a.score);
      const picks = []; const dist = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b);
      for (const c of arr) { if (picks.every((p) => dist(p, c) > 60)) picks.push(c); if (picks.length === 3) break; }
      while (picks.length < 3 && arr.length) picks.push(arr[picks.length] || arr[0]);
      setCustomColors(picks.map((c) => `rgb(${c.r},${c.g},${c.b})`));
    };
    img.src = URL.createObjectURL(file);
  };

  const Switch = ({ on, onClick }) => <button onClick={onClick} style={{ ...S.switch, background: on ? "#111" : "#ddd" }}><span style={{ ...S.switchKnob, transform: on ? "translateX(18px)" : "translateX(0)" }} /></button>;

  return (
    <>
      <div style={S.label}>APP LOCK</div>
      <div style={S.dataNote}>Add a PIN to hide your habits, journals, and health data behind a lock screen. This is a privacy gate — keep your phone's own passcode on for full protection.</div>
      <div style={S.switchRow}>
        <span style={S.switchLbl}>PIN lock {pinHash ? "(on)" : "(off)"}</span>
        <button style={{ ...S.intBtn, background: pinHash ? "transparent" : "#111", color: pinHash ? "#111" : "#fff", borderColor: "#111" }} onClick={() => setPinModal(true)}>{pinHash ? "CHANGE" : "SET PIN"}</button>
      </div>
      {pinHash && (
        <div style={S.photoRow}>
          <button style={{ ...S.intBtn, background: "transparent", color: "#111", borderColor: "#ccc" }} onClick={() => setLocked(true)}>LOCK NOW</button>
          <button style={{ ...S.intBtn, background: "transparent", color: "#c0392b", borderColor: "#e0bcbc" }} onClick={() => { if (confirm("Remove the PIN lock?")) setPinHash(null); }}>REMOVE PIN</button>
        </div>
      )}

      <div style={{ ...S.label, marginTop: 28 }}>THEME MODE</div>
      <div style={S.toggleRow}>
        <button onClick={() => { setVivid(false); setCustomColors(null); }} style={{ ...S.toggleBtn, background: !vivid && !customColors ? "#111" : "transparent", color: !vivid && !customColors ? "#fff" : "#111" }}>NEUTRAL</button>
        <button onClick={() => { setVivid(true); setCustomColors(null); }} style={{ ...S.toggleBtn, background: vivid && !customColors ? "#111" : "transparent", color: vivid && !customColors ? "#fff" : "#111" }}>VIVID</button>
      </div>
      {vivid && !customColors && (
        <>
          <div style={{ ...S.label, marginTop: 22 }}>PALETTE</div>
          <div style={S.themeGrid}>{Object.entries(VIVID_THEMES).map(([name, cols]) => (
            <button key={name} onClick={() => setThemeName(name)} style={{ ...S.themeSwatch, background: buildGradient(cols, gradientType), outline: themeName === name ? "2px solid #111" : "none", outlineOffset: 2 }}><span style={S.themeName}>{name}</span></button>
          ))}</div>
        </>
      )}
      <div style={{ ...S.label, marginTop: 22 }}>GRADIENT STYLE</div>
      <div style={S.filterRow}>{Object.keys(GRADIENT_TYPES).map((g) => (
        <button key={g} onClick={() => setGradientType(g)} style={{ ...S.chip, background: gradientType === g ? "#111" : "transparent", color: gradientType === g ? "#fff" : "#777", borderColor: gradientType === g ? "#111" : "#ddd" }}>{g.toUpperCase()}</button>
      ))}</div>
      <div style={{ ...S.gradientPreview, background: gradient }} />

      <div style={{ ...S.label, marginTop: 22 }}>THEME FROM PHOTO</div>
      <div style={S.dataNote}>Upload one of your own photos and the app pulls its vibrant colors into a gradient. A curated photo set is coming.</div>
      <div style={{ ...S.photoRow, marginTop: 10 }}>
        <button style={{ ...S.intBtn, background: "#111", color: "#fff", borderColor: "#111" }} onClick={() => fileRef.current.click()}>UPLOAD PHOTO</button>
        {customColors && <button style={{ ...S.intBtn, background: "transparent", color: "#111", borderColor: "#ccc" }} onClick={() => setCustomColors(null)}>CLEAR</button>}
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && extractFromImage(e.target.files[0])} />
      </div>
      {customColors && <div style={S.extractedRow}><div style={{ ...S.extractedPreview, background: `linear-gradient(135deg,${customColors.join(",")})` }} /><span style={S.extractedNote}>Colors from your photo</span></div>}

      <div style={{ ...S.label, marginTop: 22 }}>BUILD YOUR OWN GRADIENT</div>
      <div style={S.dataNote}>Pick each color with the wheel. The three blend into your gradient.</div>
      <div style={{ ...S.extractedRow, marginTop: 10 }}>
        <div style={{ ...S.extractedPreview, width: 110, background: `linear-gradient(135deg,${(customColors || ["#7a93d6", "#f0a85e", "#e8503a"]).join(",")})` }} />
        <div style={S.wheelRow}>
          {[0, 1, 2].map((i) => {
            const base = customColors || ["#7a93d6", "#f0a85e", "#e8503a"];
            return (
              <input key={i} type="color" value={toHex(base[i])} title={`Color ${i + 1}`}
                onChange={(e) => { const next = [...base]; next[i] = e.target.value; setCustomColors(next); }}
                style={S.wheelInput} />
            );
          })}
        </div>
      </div>
      {customColors && <button style={{ ...S.intBtn, background: "transparent", color: "#111", borderColor: "#ccc", marginTop: 10 }} onClick={() => setCustomColors(null)}>USE A PRESET INSTEAD</button>}

      <div style={{ ...S.label, marginTop: 28 }}>FONT</div>
      <div style={S.fontList}>{Object.keys(FONTS).map((name) => (
        <button key={name} onClick={() => setFontKey(name)} style={{ ...S.fontBtn, fontFamily: FONTS[name], borderColor: fontKey === name ? "#111" : "#ddd", background: fontKey === name ? "#111" : "#fff", color: fontKey === name ? "#fff" : "#111" }}>{name}</button>
      ))}</div>

      <div style={{ ...S.label, marginTop: 28 }}>PROFILE</div>
      <input style={S.input} placeholder="Your name" value={profile.name} onChange={(e) => set({ name: e.target.value })} />
      <select style={S.input} value={profile.sign} onChange={(e) => set({ sign: e.target.value })}><option value="">Star sign…</option>{ZODIAC.map((z) => <option key={z} value={z}>{z}</option>)}</select>

      <div style={{ ...S.label, marginTop: 28 }}>HEALTH TRACKING</div>
      <div style={S.switchRow}><span style={S.switchLbl}>Period & cycle tracking</span><Switch on={profile.trackPeriod} onClick={() => set({ trackPeriod: !profile.trackPeriod })} /></div>
      {profile.trackPeriod && (
        <div style={S.indent}>
          <div style={S.miniText2}>Last period start date</div>
          <input type="date" style={S.input} value={profile.cycleStart} onChange={(e) => set({ cycleStart: e.target.value })} />
          <div style={S.miniText2}>Cycle length — {profile.cycleLen} days</div>
          <input type="range" min="21" max="35" value={profile.cycleLen} onChange={(e) => set({ cycleLen: +e.target.value })} style={{ width: "100%", accentColor: "#111" }} />
          <div style={S.miniText2}>Period length — {profile.periodLen} days</div>
          <input type="range" min="2" max="8" value={profile.periodLen} onChange={(e) => set({ periodLen: +e.target.value })} style={{ width: "100%", accentColor: "#111" }} />
        </div>
      )}
      <div style={S.switchRow}><span style={S.switchLbl}>Symptom check-in</span><Switch on={profile.trackHealth} onClick={() => set({ trackHealth: !profile.trackHealth })} /></div>
      <div style={S.switchRow}><span style={S.switchLbl}>Weight tracking</span><Switch on={profile.trackWeight} onClick={() => set({ trackWeight: !profile.trackWeight })} /></div>
      {profile.trackWeight && (
        <div style={S.indent}><div style={S.miniText2}>Unit</div><div style={S.toggleRow}>{["lbs", "kg"].map((u) => <button key={u} onClick={() => set({ weightUnit: u })} style={{ ...S.toggleBtn, background: profile.weightUnit === u ? "#111" : "transparent", color: profile.weightUnit === u ? "#fff" : "#111" }}>{u.toUpperCase()}</button>)}</div></div>
      )}

      <div style={{ ...S.label, marginTop: 28 }}>STUDY GOALS</div>
      <div style={S.miniText2}>Daily goal — {profile.dailyStudyGoal} hrs</div>
      <input type="range" min="0" max="12" step="0.5" value={profile.dailyStudyGoal} onChange={(e) => set({ dailyStudyGoal: +e.target.value })} style={{ width: "100%", accentColor: "#111" }} />
      <div style={S.miniText2}>Weekly goal — {profile.weeklyStudyGoal} hrs</div>
      <input type="range" min="0" max="60" step="1" value={profile.weeklyStudyGoal} onChange={(e) => set({ weeklyStudyGoal: +e.target.value })} style={{ width: "100%", accentColor: "#111" }} />

      <div style={{ ...S.label, marginTop: 28 }}>BACKUP &amp; RESTORE</div>
      <div style={S.dataNote}>Your data lives in this browser. Export a backup file every month to keep it safe — you can restore it here anytime, or on a new device.</div>
      <div style={{ ...S.photoRow, marginTop: 12 }}>
        <button style={{ ...S.intBtn, background: "#111", color: "#fff", borderColor: "#111" }} onClick={exportData}>EXPORT BACKUP</button>
        <button style={{ ...S.intBtn, background: "transparent", color: "#111", borderColor: "#ccc" }} onClick={() => backupRef.current.click()}>RESTORE</button>
        <input ref={backupRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files[0] && importData(e.target.files[0])} />
      </div>
      <div style={S.backupStatus}>{
        daysSinceBackup === null ? "Never backed up"
        : daysSinceBackup === 0 ? "Last backup: Today"
        : daysSinceBackup === 1 ? "Last backup: Yesterday"
        : daysSinceBackup < 14 ? `Last backup: ${daysSinceBackup} days ago`
        : `Backup recommended — ${daysSinceBackup} days ago`
      }</div>

      <div style={{ ...S.label, marginTop: 28 }}>RESET</div>
      <div style={S.dataNote}>Wipe all habits, history, moods, journals, weight, and rewards back to empty. This can't be undone — export a backup first if you want to keep anything.</div>
      <button style={{ ...S.intBtn, background: "transparent", color: "#c0392b", borderColor: "#e0bcbc", marginTop: 12 }} onClick={() => { if (confirm("Erase ALL your data and start from scratch? This cannot be undone.")) resetAll(); }}>RESET ALL DATA</button>

      <div style={{ ...S.label, marginTop: 28 }}>DIAGNOSTICS</div>
      <div style={S.diagBox}>
        <div>Storage available: <b>{HAS_STORAGE ? "YES" : "NO"}</b></div>
        <div>Habits saved: <b>{(() => { try { const v = window.localStorage.getItem("form.habits"); return v ? JSON.parse(v).length : 0; } catch { return "?"; } })()}</b></div>
        <div>Days of history saved: <b>{(() => { try { const v = window.localStorage.getItem("form.history"); return v ? Object.keys(JSON.parse(v)).length : 0; } catch { return "?"; } })()}</b></div>
        <div>PIN saved: <b>{(() => { try { return window.localStorage.getItem("form.pinHash") ? "YES" : "NO"; } catch { return "?"; } })()}</b></div>
      </div>

      <div style={{ ...S.label, marginTop: 28 }}>CONTENT &amp; DATA</div>
      <div style={S.dataNote}>Horoscopes and the word of the day are bundled offline content. Habits, moods, journals, weight, symptoms, and cycle data stay on your device.</div>

      {pinModal && <PinModal hasPin={!!pinHash} onClose={() => setPinModal(false)} onSet={(hash) => { setPinHash(hash); setPinModal(false); }} />}
    </>
  );
}

/* PIN setup / change modal */
function PinModal({ hasPin, onClose, onSet }) {
  const [step, setStep] = useState("enter"); // enter -> confirm
  const [first, setFirst] = useState("");
  const [val, setVal] = useState("");
  const [error, setError] = useState("");
  const next = () => {
    if (step === "enter") {
      if (val.length < 4) { setError("PIN must be at least 4 digits"); return; }
      setFirst(val); setVal(""); setError(""); setStep("confirm");
    } else {
      if (val !== first) { setError("PINs don't match — start over"); setVal(""); setFirst(""); setStep("enter"); return; }
      onSet(hashPin(val));
    }
  };
  return (
    <Overlay onClose={onClose}>
      <div style={S.modalTitle}>{hasPin ? "CHANGE PIN" : "SET PIN"}</div>
      <div style={S.label}>{step === "enter" ? "ENTER A 4–6 DIGIT PIN" : "RE-ENTER TO CONFIRM"}</div>
      <input
        type="password" inputMode="numeric" pattern="[0-9]*" maxLength={6} autoFocus
        value={val}
        onChange={(e) => { setVal(e.target.value.replace(/\D/g, "")); setError(""); }}
        style={{ ...S.input, letterSpacing: 8, fontSize: 22, textAlign: "center" }}
        placeholder="••••"
      />
      {error && <div style={S.pinError}>{error}</div>}
      <div style={S.pinNote}>If you forget your PIN, you'll need your backup file to get back in — so keep one saved.</div>
      <button style={S.saveBtn} disabled={val.length < 4} onClick={next}>{step === "enter" ? "NEXT" : "CONFIRM"}</button>
    </Overlay>
  );
}

/* ============================ MODALS ============================ */
function HabitModal({ accent, cats, topics, setTopics, initial, onClose, onSave, onDelete }) {
  const [name, setName] = useState(initial?.name || "");
  const [cat, setCat] = useState(initial?.cat || cats[0]?.id);
  const [type, setType] = useState(initial?.type || "check");
  const [points, setPoints] = useState(initial?.points ?? 2);
  const [pointMode, setPointMode] = useState(initial?.pointMode || "flat");
  const [unit, setUnit] = useState(initial?.unit || "");
  const [workMin, setWorkMin] = useState(initial?.workMin || 25);
  const [breakMin, setBreakMin] = useState(initial?.breakMin || 5);
  const [newTopic, setNewTopic] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);

  const isAmount = type === "count" || type === "study";
  const save = () => {
    const data = { name: name.trim(), cat, type, points, pointMode: isAmount ? pointMode : (type === "timer" ? pointMode : "flat") };
    if (type === "count") data.unit = unit || "x";
    if (type === "study") data.unit = "hrs";
    if (type === "timer") { data.workMin = workMin; data.breakMin = breakMin; }
    onSave(data);
  };

  return (
    <Overlay onClose={onClose}>
      <div style={S.modalTitle}>{initial ? "EDIT HABIT" : "NEW HABIT"}</div>
      <div style={S.label}>NAME</div>
      <input style={S.input} placeholder="e.g. LSAT study" value={name} onChange={(e) => setName(e.target.value)} autoFocus />

      <div style={S.label}>TYPE</div>
      <div style={S.filterRow}>{HABIT_TYPES.map((t) => (
        <button key={t.id} onClick={() => setType(t.id)} style={{ ...S.chip, background: type === t.id ? "#111" : "transparent", color: type === t.id ? "#fff" : "#777", borderColor: type === t.id ? "#111" : "#ddd" }}>{t.label.toUpperCase()}</button>
      ))}</div>

      <div style={{ ...S.label, marginTop: 16 }}>CATEGORY</div>
      <div style={S.filterRow}>{cats.map((c) => <button key={c.id} onClick={() => setCat(c.id)} style={{ ...S.chip, background: cat === c.id ? "#111" : "transparent", color: cat === c.id ? "#fff" : "#777", borderColor: cat === c.id ? "#111" : "#ddd" }}>{c.label.toUpperCase()}</button>)}</div>

      {type === "count" && (
        <>
          <div style={{ ...S.label, marginTop: 16 }}>UNIT (what you're counting)</div>
          <input style={S.input} placeholder="e.g. questions, pages, glasses" value={unit} onChange={(e) => setUnit(e.target.value)} />
        </>
      )}

      {type === "timer" && (
        <>
          <div style={{ ...S.label, marginTop: 16 }}>FOCUS LENGTH — {workMin} min</div>
          <input type="range" min="5" max="90" step="5" value={workMin} onChange={(e) => setWorkMin(+e.target.value)} style={{ width: "100%", accentColor: "#111" }} />
          <div style={S.label}>BREAK LENGTH — {breakMin} min</div>
          <input type="range" min="1" max="30" value={breakMin} onChange={(e) => setBreakMin(+e.target.value)} style={{ width: "100%", accentColor: "#111" }} />
        </>
      )}

      {(type === "study" || type === "timer") && (
        <>
          <div style={{ ...S.label, marginTop: 16 }}>TOPICS</div>
          <div style={S.topicWrap}>
            {topics.map((t) => (
              <span key={t} style={{ ...S.topicChip, color: "#555", borderColor: "#ddd", display: "inline-flex", alignItems: "center", gap: 6 }}>
                {t}<span style={{ cursor: "pointer", color: "#c0392b" }} onClick={() => setTopics(topics.filter((x) => x !== t))}>✕</span>
              </span>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <input style={{ ...S.input, marginBottom: 0, flex: 1 }} placeholder="Add a topic…" value={newTopic} onChange={(e) => setNewTopic(e.target.value)} />
            <button style={{ ...S.intBtn, background: "#111", color: "#fff", borderColor: "#111" }} onClick={() => { const t = newTopic.trim(); if (t && !topics.includes(t)) { setTopics([...topics, t]); setNewTopic(""); } }}>ADD</button>
          </div>
        </>
      )}

      <div style={{ ...S.label, marginTop: 16 }}>POINTS</div>
      {(isAmount || type === "timer") && (
        <div style={S.toggleRow}>
          <button onClick={() => setPointMode("flat")} style={{ ...S.toggleBtn, background: pointMode === "flat" ? "#111" : "transparent", color: pointMode === "flat" ? "#fff" : "#111" }}>FLAT</button>
          <button onClick={() => setPointMode("perUnit")} style={{ ...S.toggleBtn, background: pointMode === "perUnit" ? "#111" : "transparent", color: pointMode === "perUnit" ? "#fff" : "#111" }}>PER {type === "timer" ? "SESSION" : type === "study" ? "HOUR" : "UNIT"}</button>
        </div>
      )}
      <div style={{ ...S.label, marginTop: 12 }}>
        {pointMode === "perUnit"
          ? `${points} PT${points !== 1 ? "S" : ""} PER ${type === "timer" ? "SESSION" : type === "study" ? "HOUR" : (unit || "UNIT").toUpperCase()}`
          : `${points} PT${points !== 1 ? "S" : ""} WHEN DONE`}
      </div>
      <input type="range" min="1" max="10" value={points} onChange={(e) => setPoints(+e.target.value)} style={{ width: "100%", accentColor: "#111" }} />

      <button style={S.saveBtn} disabled={!name.trim()} onClick={save}>{initial ? "SAVE CHANGES" : "ADD HABIT"}</button>
      {onDelete && !confirmDel && <button style={S.deleteBtn} onClick={() => setConfirmDel(true)}>DELETE HABIT</button>}
      {onDelete && confirmDel && (
        <div style={S.confirmBox}>
          <div style={S.confirmText}>Delete “{initial.name}”? This can't be undone.</div>
          <div style={S.confirmRow}>
            <button style={{ ...S.confirmBtn, background: "#c0392b", color: "#fff" }} onClick={onDelete}>DELETE</button>
            <button style={{ ...S.confirmBtn, background: "transparent", color: "#888" }} onClick={() => setConfirmDel(false)}>CANCEL</button>
          </div>
        </div>
      )}
    </Overlay>
  );
}
function CatModal({ onClose, onSave }) {
  const [label, setLabel] = useState("");
  return <Overlay onClose={onClose}><div style={S.modalTitle}>NEW CATEGORY</div><input style={S.input} placeholder="Category name (e.g. Creativity)" value={label} onChange={(e) => setLabel(e.target.value)} autoFocus /><button style={S.saveBtn} disabled={!label} onClick={() => onSave(label)}>ADD CATEGORY</button></Overlay>;
}
function RewardModal({ onClose, onSave }) {
  const [name, setName] = useState(""); const [cost, setCost] = useState(20);
  return <Overlay onClose={onClose}><div style={S.modalTitle}>NEW REWARD</div><input style={S.input} placeholder="Reward name" value={name} onChange={(e) => setName(e.target.value)} autoFocus /><div style={S.label}>COST — {cost} TOKENS</div><input type="range" min="5" max="100" step="5" value={cost} onChange={(e) => setCost(+e.target.value)} style={{ width: "100%", accentColor: "#111" }} /><button style={S.saveBtn} disabled={!name} onClick={() => onSave({ name, cost })}>ADD REWARD</button></Overlay>;
}
function JournalModal({ day, setDay, dateLabel, onClose, F }) {
  const [text, setText] = useState(day.journal || "");
  return <Overlay onClose={onClose}><div style={S.modalTitle}>JOURNAL</div><div style={S.label}>{dateLabel.toUpperCase()}</div>{day.mood && <div style={S.journalMood}>Mood logged: {day.mood}/5</div>}<textarea style={{ ...S.textarea, fontFamily: F }} placeholder="What happened today? How did you feel?" value={text} onChange={(e) => setText(e.target.value)} autoFocus /><button style={S.saveBtn} onClick={() => { setDay({ journal: text }); onClose(); }}>SAVE ENTRY</button></Overlay>;
}
function Overlay({ children, onClose }) {
  return <div style={S.overlay} onClick={onClose}><div style={S.modal} onClick={(e) => e.stopPropagation()}><button style={S.closeBtn} onClick={onClose}>✕</button>{children}</div></div>;
}

/* ============================ STYLES ============================ */
const css = `*{box-sizing:border-box}::-webkit-scrollbar{width:0;height:0}input,textarea,button,select{font-family:inherit}`;
const S = {
  app: { display: "flex", justifyContent: "center", padding: 20, background: "#e8e6e1", minHeight: "100vh" },
  phone: { width: 390, height: 800, background: "#faf9f6", borderRadius: 44, overflow: "hidden", display: "flex", flexDirection: "column", boxShadow: "0 30px 80px rgba(0,0,0,.25)", border: "1px solid #ddd", position: "relative" },
  gradientHead: { position: "absolute", top: 0, left: 0, right: 0, height: 150, filter: "blur(8px)", transition: "opacity .4s" },
  headOverlay: { position: "relative", padding: "22px 24px 14px", display: "flex", justifyContent: "space-between", alignItems: "flex-end", zIndex: 2 },
  brandRow: { display: "flex", alignItems: "center", gap: 5 },
  brand: { fontSize: 24, fontWeight: 800, letterSpacing: 1, color: "#111" },
  dot: { width: 6, height: 6, borderRadius: "50%", display: "inline-block" },
  headerDate: { fontFamily: MONO, fontSize: 11, letterSpacing: 1, color: "#444" },
  body: { flex: 1, overflowY: "auto", padding: "8px 24px 30px", position: "relative", zIndex: 2 },
  label: { fontFamily: MONO, fontSize: 11, letterSpacing: 1.5, color: "#999", marginBottom: 10 },
  greeting: { fontSize: 24, fontWeight: 700, color: "#111", margin: "6px 0 16px" },

  dailyCard: { borderRadius: 20, padding: 18, marginBottom: 22 },
  quoteText: { fontSize: 17, lineHeight: 1.5, fontWeight: 500, marginTop: 4 },
  dailyMeta: { borderTop: "1px solid", paddingTop: 12, marginTop: 14 },
  miniLabel: { fontFamily: MONO, fontSize: 9.5, letterSpacing: 1 },
  miniText: { fontSize: 13, lineHeight: 1.5, marginTop: 4 },

  block: { marginBottom: 22 },
  moodRow: { display: "flex", gap: 6 },
  moodBtn: { flex: 1, border: "1px solid", borderRadius: 12, padding: "10px 1px", display: "flex", flexDirection: "column", alignItems: "center", cursor: "pointer", transition: "all .15s" },
  moodNum: { fontSize: 18, fontWeight: 700, lineHeight: 1 },
  moodLbl: { fontFamily: MONO, fontSize: 7.5, letterSpacing: .3, marginTop: 4 },

  healthCard: { background: "#fff", border: "1px solid #eee", borderRadius: 16, padding: 16, marginBottom: 22 },
  healthRow: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  healthQ: { fontSize: 14, color: "#333", fontWeight: 500 },
  periodToggle: { fontFamily: MONO, fontSize: 11, letterSpacing: 1, border: "1.5px solid", borderRadius: 20, padding: "6px 14px", cursor: "pointer" },
  cycleInline: { display: "flex", flexDirection: "column", gap: 2, fontFamily: MONO, fontSize: 10.5, color: "#888", marginTop: 10, letterSpacing: .3, lineHeight: 1.5 },
  symptomWrap: { display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 },
  symptomChip: { fontFamily: MONO, fontSize: 10, letterSpacing: .5, padding: "6px 11px", borderRadius: 20, border: "1px solid", cursor: "pointer" },
  weightInputWrap: { display: "flex", alignItems: "center", gap: 6 },
  weightInput: { width: 70, padding: "8px 10px", border: "1px solid #ddd", borderRadius: 10, fontSize: 16, textAlign: "right", background: "#fff" },
  weightUnit: { fontFamily: MONO, fontSize: 11, color: "#999" },

  scoreRow: { display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 12 },
  scoreBig: { fontSize: 40, fontWeight: 800, color: "#111", lineHeight: 1, letterSpacing: -1 },
  scoreSlash: { fontSize: 16, fontWeight: 400, color: "#bbb" },
  track: { height: 6, background: "#ececec", borderRadius: 4, overflow: "hidden" },
  trackFill: { height: "100%", borderRadius: 4, transition: "width .4s" },

  catHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", margin: "26px 0 14px" },
  addCatBtn: { fontFamily: MONO, fontSize: 10, letterSpacing: 1, border: "1px solid", background: "transparent", borderRadius: 20, padding: "6px 12px", cursor: "pointer" },
  catBlock: { marginBottom: 18, paddingBottom: 4, borderRadius: 12 },
  catTitleRow: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4, paddingBottom: 6, borderBottom: "1px solid #e6e6e6" },
  catTitle: { fontFamily: MONO, fontSize: 10.5, letterSpacing: 1.5, color: "#111", fontWeight: 700 },
  catNameBtn: { display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", padding: 0, cursor: "pointer" },
  catCount: { fontFamily: MONO, fontSize: 9, color: "#bbb", background: "#f0efe9", borderRadius: 10, padding: "1px 7px" },
  catActions: { display: "flex", alignItems: "center", gap: 2 },
  catMoveBtn: { background: "none", border: "none", color: "#aaa", fontSize: 13, cursor: "pointer", padding: "2px 5px", lineHeight: 1 },
  catDelBtn: { background: "none", border: "none", color: "#ccc", fontSize: 13, cursor: "pointer", padding: "2px 4px", lineHeight: 1 },
  dateBar: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10 },
  dateArrow: { background: "#f3f2ec", border: "1px solid #e6e4dc", borderRadius: 10, width: 38, height: 38, fontSize: 20, lineHeight: 1, color: "#111", cursor: "pointer", flexShrink: 0 },
  datePickWrap: { position: "relative", flex: 1, display: "flex", justifyContent: "center", alignItems: "center", cursor: "pointer" },
  dateText: { fontFamily: MONO, fontSize: 10.5, letterSpacing: 1, color: "#111", fontWeight: 700, textAlign: "center" },
  dateInput: { position: "absolute", inset: 0, opacity: 0, width: "100%", height: "100%", cursor: "pointer", border: "none" },
  backToToday: { background: "none", border: "none", color: "#999", fontFamily: MONO, fontSize: 9.5, letterSpacing: 1, cursor: "pointer", marginBottom: 14, padding: 0 },
  catEmpty: { fontFamily: MONO, fontSize: 10.5, color: "#bbb", padding: "16px 0", letterSpacing: .5, lineHeight: 1.6 },
  row: { display: "flex", alignItems: "center", gap: 12, padding: "13px 0", borderBottom: "1px solid #f0f0f0", cursor: "pointer" },
  grip: { fontFamily: MONO, fontSize: 12, color: "#ccc", cursor: "grab", letterSpacing: -2 },
  check: { width: 22, height: 22, borderRadius: 6, border: "1.5px solid", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, transition: "all .15s" },
  checkMark: { color: "#fff", fontSize: 13, lineHeight: 1 },
  rowName: { fontSize: 15, fontWeight: 500 },
  rowCat: { fontFamily: MONO, fontSize: 9, letterSpacing: .8, color: "#bbb", marginTop: 3 },
  pts: { fontFamily: MONO, fontSize: 11, letterSpacing: .5, color: "#666", whiteSpace: "nowrap" },
  editBtn: { fontFamily: MONO, fontSize: 9, letterSpacing: .8, color: "#888", background: "#f0efe9", border: "1px solid #e0ded6", borderRadius: 8, cursor: "pointer", padding: "5px 9px", flexShrink: 0 },
  rowTall: { display: "flex", alignItems: "center", gap: 12, padding: "14px 0", borderBottom: "1px solid #f0f0f0" },
  rowSub: { fontFamily: MONO, fontSize: 9.5, letterSpacing: .5, color: "#aaa", marginTop: 3 },
  stepper: { display: "flex", alignItems: "center", gap: 8 },
  stepBtn: { width: 30, height: 30, borderRadius: 9, border: "1px solid #ddd", background: "#fff", fontSize: 18, lineHeight: 1, cursor: "pointer", color: "#111", display: "flex", alignItems: "center", justifyContent: "center" },
  stepVal: { fontFamily: MONO, fontSize: 14, fontWeight: 700, minWidth: 28, textAlign: "center", color: "#111" },
  studyCard: { padding: "14px 0", borderBottom: "1px solid #f0f0f0" },
  studyHead: { display: "flex", alignItems: "center", gap: 12 },
  topicWrap: { display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 },
  topicChip: { fontFamily: MONO, fontSize: 9.5, letterSpacing: .5, padding: "6px 11px", borderRadius: 20, border: "1px solid", cursor: "pointer", whiteSpace: "nowrap" },
  topicHint: { fontFamily: MONO, fontSize: 8.5, letterSpacing: .3, color: "#ccc", marginTop: 8 },
  timerStartBtn: { border: "none", color: "#fff", borderRadius: 10, padding: "8px 14px", fontFamily: MONO, fontSize: 10, letterSpacing: 1, fontWeight: 700, cursor: "pointer", flexShrink: 0 },
  pomoMode: { fontFamily: MONO, fontSize: 12, letterSpacing: 2, fontWeight: 700, marginBottom: 6 },
  pomoTime: { fontSize: 64, fontWeight: 800, letterSpacing: -2, lineHeight: 1, marginBottom: 18 },
  pomoStats: { fontFamily: MONO, fontSize: 10, letterSpacing: .5, color: "#999", marginTop: 10 },
  completionLine: { fontFamily: MONO, fontSize: 10, letterSpacing: .5, color: "#999", margin: "0 0 8px" },
  sectionHead: { display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", background: "none", border: "none", padding: 0, cursor: "pointer" },
  chevron: { fontSize: 12, transition: "transform .2s" },
  goalCard: { background: "#fff", border: "1px solid #eee", borderRadius: 16, padding: 16, marginTop: 22 },
  scoreCard: { borderRadius: 20, padding: "22px 24px", textAlign: "center", color: "#fff", marginBottom: 22 },
  scoreCardNum: { fontSize: 64, fontWeight: 800, lineHeight: 1, letterSpacing: -2, margin: "4px 0" },
  scoreDelta: { fontFamily: MONO, fontSize: 11, letterSpacing: .5, color: "#ffffffdd", marginBottom: 14 },
  scoreMetaRow: { display: "flex", justifyContent: "center", gap: 16, fontFamily: MONO, fontSize: 9.5, letterSpacing: .5, color: "#ffffffcc", flexWrap: "wrap" },
  insightList: { display: "flex", flexDirection: "column", gap: 12 },
  insightRow: { display: "flex", gap: 10, alignItems: "baseline" },
  insightCat: { fontFamily: MONO, fontSize: 8.5, letterSpacing: 1, fontWeight: 700, textTransform: "uppercase", minWidth: 54, flexShrink: 0 },
  insightText: { fontSize: 13.5, color: "#333", lineHeight: 1.5 },
  rangeRow: { display: "flex", gap: 8, marginBottom: 16 },
  rangeBtn: { flex: 1, padding: "9px 0", border: "1px solid", borderRadius: 10, fontFamily: MONO, fontSize: 10, letterSpacing: 1, cursor: "pointer" },
  gradientPreview: { height: 56, borderRadius: 14, marginTop: 10, border: "1px solid #eee" },
  goalRow: { display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 },
  goalLbl: { fontSize: 13, color: "#333", fontWeight: 500 },
  goalVal: { fontFamily: MONO, fontSize: 12, color: "#111", fontWeight: 700 },
  goalHit: { fontFamily: MONO, fontSize: 10.5, letterSpacing: .5, color: "#2e8b57", marginTop: 12 },
  streakBadge: { fontFamily: MONO, fontSize: 10, color: "#c0651c", background: "#fff1e6", borderRadius: 12, padding: "2px 7px", marginLeft: 4, whiteSpace: "nowrap" },
  viewToggle: { display: "flex", gap: 8, marginBottom: 18 },
  viewBtn: { flex: 1, padding: 11, border: "1px solid #111", borderRadius: 12, fontFamily: MONO, fontSize: 10.5, letterSpacing: 1.2, cursor: "pointer" },
  weekScroll: { overflowX: "auto" },
  grid: { borderCollapse: "collapse", width: "100%" },
  gridCorner: { width: 84 },
  gridHead: { fontFamily: MONO, fontSize: 10, color: "#999", padding: "0 0 10px", textAlign: "center", cursor: "pointer" },
  gridHeadNum: { fontSize: 13, color: "#111", fontWeight: 600, marginTop: 2 },
  gridRowLabel: { fontSize: 12, color: "#333", padding: "9px 8px 9px 0", whiteSpace: "nowrap", maxWidth: 84, overflow: "hidden", textOverflow: "ellipsis" },
  gridCell: { textAlign: "center", padding: "9px 0" },
  gridDot: { width: 18, height: 18, borderRadius: 6, border: "1.5px solid", display: "inline-block" },
  moodCell: { fontFamily: MONO, fontSize: 13, color: "#111", fontWeight: 600 },
  addBtn: { width: "100%", marginTop: 20, padding: 15, color: "#fff", border: "none", borderRadius: 14, fontFamily: MONO, fontSize: 12, letterSpacing: 1.5, cursor: "pointer" },
  journalBtn: { width: "100%", marginTop: 10, padding: 14, background: "transparent", color: "#111", border: "1px solid", borderRadius: 14, fontFamily: MONO, fontSize: 11, letterSpacing: 1.2, cursor: "pointer" },
  legend: { fontFamily: MONO, fontSize: 9, letterSpacing: .5, color: "#bbb", marginTop: 14, lineHeight: 1.7 },

  // journals
  journalCard: { background: "#fff", border: "1px solid #eee", borderRadius: 14, padding: 16, marginBottom: 12, cursor: "pointer" },
  journalCardHead: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  journalCardDate: { fontSize: 15, fontWeight: 600, color: "#111" },
  journalMoodTag: { fontFamily: MONO, fontSize: 10, color: "#fff", background: "#111", borderRadius: 20, padding: "3px 9px" },
  journalCardText: { fontSize: 14, lineHeight: 1.55, color: "#444" },
  journalCardMeta: { fontFamily: MONO, fontSize: 9, letterSpacing: .8, color: "#c0395b", marginTop: 8 },

  // calendar
  calNav: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 },
  calArrow: { background: "none", border: "none", fontSize: 24, color: "#111", cursor: "pointer", padding: "0 8px" },
  calMonth: { fontSize: 17, fontWeight: 700, color: "#111" },
  predictCard: { display: "flex", alignItems: "center", gap: 10, background: "#fff5f7", border: "1px solid #f3d4dc", borderRadius: 12, padding: "12px 14px", marginBottom: 16 },
  predictDot: { width: 10, height: 10, borderRadius: "50%", border: "1.5px solid #c0395b", flexShrink: 0 },
  predictText: { fontSize: 12.5, color: "#92344a", lineHeight: 1.4 },
  weekdays: { display: "grid", gridTemplateColumns: "repeat(7,1fr)", marginBottom: 6 },
  weekday: { fontFamily: MONO, fontSize: 10, color: "#bbb", textAlign: "center" },
  calGrid: { display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 4 },
  calCell: { position: "relative", aspectRatio: "1", borderRadius: 10, border: "1px solid #eee", background: "#fff", cursor: "pointer", overflow: "hidden", display: "flex", alignItems: "flex-start", justifyContent: "flex-start", padding: 4 },
  calNum: { fontFamily: MONO, fontSize: 10, color: "#444", position: "relative", zIndex: 2 },
  calFill: { position: "absolute", inset: 0, zIndex: 1 },
  calMood: { position: "absolute", bottom: 2, right: 4, fontFamily: MONO, fontSize: 9, color: "#111", fontWeight: 700, zIndex: 2 },
  periodMark: { position: "absolute", top: 4, right: 4, width: 7, height: 7, borderRadius: "50%", zIndex: 2 },

  balanceCard: { borderRadius: 20, padding: 20, marginBottom: 22, textAlign: "center" },
  balanceBig: { fontSize: 48, fontWeight: 800, letterSpacing: -1, lineHeight: 1, marginTop: 4 },
  redeemBtn: { border: "none", color: "#fff", borderRadius: 10, padding: "8px 14px", fontFamily: MONO, fontSize: 10, letterSpacing: 1, fontWeight: 700 },
  list: { display: "flex", flexDirection: "column" },

  // summary
  summaryHero: { borderRadius: 20, padding: 24, textAlign: "center", marginBottom: 18, color: "#fff" },
  summaryPoints: { fontSize: 52, fontWeight: 800, letterSpacing: -2, lineHeight: 1 },
  summaryPointsLbl: { fontFamily: MONO, fontSize: 10, letterSpacing: 1.5, color: "#ffffffcc", marginTop: 6 },
  subTabRow: { display: "flex", gap: 6, marginBottom: 20, flexWrap: "wrap" },
  subTab: { fontFamily: MONO, fontSize: 10, letterSpacing: 1, padding: "8px 14px", borderRadius: 20, border: "1px solid", cursor: "pointer" },
  statGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 },
  statBox: { background: "#fff", border: "1px solid #eee", borderRadius: 14, padding: 16 },
  statValue: { fontSize: 24, fontWeight: 800, color: "#111" },
  barTop: { display: "flex", justifyContent: "space-between", fontFamily: MONO, fontSize: 11, color: "#666", marginBottom: 6 },
  analysisCard: { background: "#fff", border: "1px solid #eee", borderRadius: 16, padding: 18, marginTop: 22 },
  analysisText: { fontSize: 13.5, lineHeight: 1.6, color: "#444", margin: 0 },
  weightRow: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "11px 0", borderBottom: "1px solid #eee" },
  weightDate: { fontSize: 13, color: "#444", flex: 1 },
  weightVal: { fontFamily: MONO, fontSize: 12, color: "#111", width: 80, textAlign: "right" },
  weightDelta: { fontFamily: MONO, fontSize: 11, width: 64, textAlign: "right" },

  toggleRow: { display: "flex", gap: 8 },
  toggleBtn: { flex: 1, padding: 12, border: "1px solid #111", borderRadius: 12, fontFamily: MONO, fontSize: 11, letterSpacing: 1.5, cursor: "pointer" },
  themeGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 },
  themeSwatch: { height: 64, borderRadius: 14, border: "none", cursor: "pointer", display: "flex", alignItems: "flex-end", padding: 10 },
  themeName: { fontFamily: MONO, fontSize: 10, letterSpacing: 1, color: "#fff", textShadow: "0 1px 4px rgba(0,0,0,.4)" },
  photoRow: { display: "flex", gap: 10 },
  extractedRow: { display: "flex", alignItems: "center", gap: 12, marginTop: 14 },
  extractedPreview: { width: 80, height: 40, borderRadius: 10 },
  extractedNote: { fontFamily: MONO, fontSize: 10, color: "#999", letterSpacing: .5 },
  wheelRow: { display: "flex", gap: 10 },
  wheelInput: { width: 44, height: 44, padding: 0, border: "1px solid #ddd", borderRadius: 12, cursor: "pointer", background: "none" },
  fontList: { display: "flex", flexDirection: "column", gap: 8 },
  fontBtn: { padding: "14px 16px", border: "1px solid", borderRadius: 12, cursor: "pointer", fontSize: 19, textAlign: "left" },
  miniText2: { fontFamily: MONO, fontSize: 10, color: "#999", margin: "12px 0 6px", letterSpacing: .5 },
  switchRow: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 0", borderTop: "1px solid #eee" },
  switchLbl: { fontSize: 15, color: "#111", fontWeight: 500 },
  switch: { width: 44, height: 26, borderRadius: 20, border: "none", cursor: "pointer", padding: 3, transition: "background .2s" },
  switchKnob: { display: "block", width: 20, height: 20, borderRadius: "50%", background: "#fff", transition: "transform .2s" },
  indent: { paddingLeft: 4, marginBottom: 6 },
  intBtn: { fontFamily: MONO, fontSize: 10, letterSpacing: 1, padding: "9px 16px", border: "1px solid", borderRadius: 10, cursor: "pointer" },
  dataNote: { fontSize: 12.5, color: "#888", lineHeight: 1.6 },
  diagBox: { fontFamily: MONO, fontSize: 11, color: "#555", lineHeight: 1.9, background: "#f3f2ec", borderRadius: 12, padding: 14 },
  backupStatus: { fontFamily: MONO, fontSize: 10, color: "#aaa", letterSpacing: .3, marginTop: 12 },
  reminderBanner: { background: "#111", borderRadius: 16, padding: 16, marginBottom: 20 },
  reminderText: { color: "#fff", fontSize: 14, lineHeight: 1.5, marginBottom: 12 },
  reminderActions: { display: "flex", gap: 8 },
  reminderBtn: { flex: 1, padding: "10px 0", border: "1px solid #fff3", borderRadius: 10, fontFamily: MONO, fontSize: 10.5, letterSpacing: 1, cursor: "pointer" },

  tabBar: { display: "flex", borderTop: "1px solid #ececec", background: "#faf9f6", position: "relative", zIndex: 2 },
  tabBtn: { flex: 1, padding: "14px 0 20px", background: "none", border: "none", borderTop: "1px solid transparent", fontFamily: MONO, fontSize: 8.5, letterSpacing: .5, cursor: "pointer" },

  overlay: { position: "fixed", inset: 0, background: "rgba(20,20,20,.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, zIndex: 100 },
  modal: { background: "#faf9f6", borderRadius: 24, padding: 26, width: "100%", maxWidth: 340, position: "relative", maxHeight: "86vh", overflowY: "auto" },
  closeBtn: { position: "absolute", top: 18, right: 18, background: "none", border: "none", fontSize: 16, color: "#999", cursor: "pointer" },
  modalTitle: { fontFamily: MONO, fontSize: 14, letterSpacing: 2, fontWeight: 700, color: "#111", marginBottom: 18 },
  filterRow: { display: "flex", flexWrap: "wrap", gap: 6 },
  chip: { fontFamily: MONO, fontSize: 9.5, letterSpacing: .8, padding: "6px 11px", borderRadius: 20, border: "1px solid", cursor: "pointer", whiteSpace: "nowrap" },
  input: { width: "100%", padding: "13px 14px", border: "1px solid #ddd", borderRadius: 12, fontSize: 16, background: "#fff", marginBottom: 14 },
  textarea: { width: "100%", minHeight: 150, padding: 14, border: "1px solid #ddd", borderRadius: 12, fontSize: 15, lineHeight: 1.6, resize: "vertical", background: "#fff", marginTop: 12, marginBottom: 4 },
  journalMood: { fontFamily: MONO, fontSize: 11, color: "#888", marginTop: 8 },
  saveBtn: { width: "100%", marginTop: 18, padding: 15, background: "#111", color: "#fff", border: "none", borderRadius: 14, fontFamily: MONO, fontSize: 12, letterSpacing: 1.5, cursor: "pointer" },
  deleteBtn: { width: "100%", marginTop: 10, padding: 13, background: "none", color: "#c0392b", border: "none", fontFamily: MONO, fontSize: 11, letterSpacing: 1, cursor: "pointer" },
  confirmBox: { marginTop: 14, padding: 14, background: "#fbeaea", border: "1px solid #f0cccc", borderRadius: 12 },
  confirmText: { fontSize: 13, color: "#a3342a", lineHeight: 1.5, marginBottom: 12 },
  confirmRow: { display: "flex", gap: 8 },
  confirmBtn: { flex: 1, padding: "10px 0", border: "1px solid #e0bcbc", borderRadius: 10, fontFamily: MONO, fontSize: 10.5, letterSpacing: 1, cursor: "pointer" },

  // lock screen
  // welcome / onboarding
  welcomeWrap: { width: 390, height: 800, background: "#faf9f6", borderRadius: 44, overflow: "hidden", position: "relative", boxShadow: "0 30px 80px rgba(0,0,0,.25)", border: "1px solid #ddd", display: "flex", alignItems: "center", justifyContent: "center" },
  welcomeGradient: { position: "absolute", top: 0, left: 0, right: 0, height: 280, filter: "blur(30px)", opacity: .9 },
  welcomeInner: { position: "relative", zIndex: 2, padding: "0 36px", width: "100%", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" },
  welcomeBrand: { fontSize: 42, fontWeight: 800, letterSpacing: 4, color: "#111", marginBottom: 10 },
  welcomeTagline: { fontSize: 15, color: "#555", marginBottom: 54, lineHeight: 1.5 },
  welcomeQ: { fontFamily: MONO, fontSize: 11, letterSpacing: 1.5, color: "#999", marginBottom: 16 },
  welcomePrimary: { width: "100%", padding: 16, background: "#111", color: "#fff", border: "none", borderRadius: 14, fontFamily: MONO, fontSize: 12, letterSpacing: 1.5, cursor: "pointer", marginBottom: 10 },
  welcomeSecondary: { width: "100%", padding: 16, background: "transparent", color: "#111", border: "1px solid #ccc", borderRadius: 14, fontFamily: MONO, fontSize: 12, letterSpacing: 1.5, cursor: "pointer" },
  welcomeNote: { fontSize: 12, color: "#999", lineHeight: 1.5, marginTop: 22 },

  lockWrap: { width: 390, height: 800, background: "#faf9f6", borderRadius: 44, overflow: "hidden", position: "relative", boxShadow: "0 30px 80px rgba(0,0,0,.25)", border: "1px solid #ddd", display: "flex", alignItems: "center", justifyContent: "center" },
  lockGradient: { position: "absolute", inset: 0, filter: "blur(20px)" },
  lockInner: { position: "relative", zIndex: 2, display: "flex", flexDirection: "column", alignItems: "center", width: "100%", padding: "0 40px" },
  lockBrand: { fontSize: 30, fontWeight: 800, letterSpacing: 3, color: "#111", marginBottom: 40 },
  lockPrompt: { fontFamily: MONO, fontSize: 11, letterSpacing: 1, color: "#444", marginBottom: 22 },
  lockDots: { display: "flex", gap: 14, marginBottom: 44 },
  lockDot: { width: 14, height: 14, borderRadius: "50%", border: "1.5px solid", transition: "all .15s" },
  keypad: { display: "grid", gridTemplateColumns: "repeat(3, 70px)", gap: 16, justifyContent: "center" },
  key: { width: 70, height: 70, borderRadius: "50%", border: "1px solid #d8d6cf", background: "rgba(255,255,255,.6)", fontSize: 26, fontWeight: 500, color: "#111", cursor: "pointer", backdropFilter: "blur(4px)" },
  keyGhost: { border: "none", background: "transparent", fontSize: 16, fontFamily: MONO, letterSpacing: 1 },
  pinError: { fontFamily: MONO, fontSize: 10.5, color: "#c0392b", letterSpacing: .5, marginTop: -6, marginBottom: 8 },
  pinNote: { fontSize: 12, color: "#999", lineHeight: 1.5, marginBottom: 4 },
};
