// Pure rules: no DOM, no network. Used by the page and by tests/rules.test.mjs.
export const EPOCH = [2026, 11, 28];            // day 1 = 28 Dec 2026, in the player's own calendar
const TAGS = ["yuva", "YUVAya bir adım", "YUVAya yakın", "YUVAya biraz uzak", "YUVAya uzak"];

/** Day number for a local date; UTC arithmetic keeps daylight-saving shifts out. */
export function dayNumber(date) {
  const at = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((at - Date.UTC(...EPOCH)) / 86400000) + 1;
}

/** 0 home, 1 very close … 4 far. Level 1 means exactly that HOME is one step away (`door`). */
export function warmth(rank, door) {
  return rank === 0 ? 0 : door ? 1 : rank <= 1000 ? 2 : rank <= 5000 ? 3 : 4;
}
export const tag = w => TAGS[w];

/** Where the spark stands on the road, 0 the lost place … 1 the doorstep, from the ranks of the start and of this word. */
export function progress(rank, startRank, door) {
  if (rank === 0) return 1;
  const p = Math.max(0, Math.log(startRank / rank) / Math.log(Math.max(startRank, 20) / 10));
  return door ? Math.min(.88, Math.max(.78, p)) : Math.min(.7, p);
}

/** One link shard: line n belongs to the n-th word; "id", "id:relation" (line word first) or "id:-relation" (other word first). */
export function parseLinks(line) {
  const m = new Map();
  for (const t of line.split(" ")) if (t) { const [id, r] = t.split(":"); m.set(Number(id), r ? Number(r) : 0); }
  return m;
}
export function sentence(a, b, code, say) {
  if (!code) return "";
  const [x, y] = code > 0 ? [a, b] : [b, a];
  const U = w => w.toLocaleUpperCase("tr"); return say[Math.abs(code)].replace("{A}", U(x)).replace("{B}", U(y));
}

/** Typed text -> { id } or { problem }. */
export function lookup(raw, dict) {
  const w = raw.toLocaleLowerCase("tr").replace(/[âîû]/g, c => ({ â: "a", î: "i", û: "u" })[c]).replace(/[^a-zçğıöşü]/g, "");
  if (!w) return { problem: "empty" };
  const id = dict.ids.get(w) ?? dict.alias.get(w);
  if (id !== undefined) return { id };
  return { problem: w.includes("yuva") ? "has-home" : "unknown" };
}

/**
 * Judge a word. `near` is the ordered neighbour list of the current word, `back` that of the word tried.
 * `links` holds the current word's direct links. Closeness counts both ways: either word may have the other in its list. `rev` marks a match found only in `back`.
 * `link` is the code of the sentence that joins the two words, 0 if there is none: a step with a sentence is a gold step.
 */
export function judge(id, { near, back, links, road, fog }) {
  if (road.includes(id)) return { ok: false, why: "on-road" };
  if (fog.includes(id)) return { ok: false, why: "fog" };
  const from = road[road.length - 1], at = near.indexOf(id), rev = at < 0, pos = (rev ? back.indexOf(from) : at) + 1;
  if (!pos && !links.has(id)) return { ok: false, why: "far", from };
  return { ok: true, pos, rev: rev && pos > 0, link: links.get(id) || 0, from };
}

/** A finished road is better when it is shorter; between equals, when it has more gold. `gold` is one true or false per step. */
export function better(a, b) {
  const g = r => r.gold.filter(Boolean).length;
  return !b || a.gold.length < b.gold.length || a.gold.length === b.gold.length && g(a) > g(b);
}

/** What the shared text and the card say. Never names par: someone who has not played yet may read it. */
export function shareLines({ day, start, gold, par, hints }) {
  const n = gold.length, top = n === par && gold.every(Boolean), h = hints ? ` · ${hints} ipucu` : "";
  return { title: `Kıvılcımı Yuvaya Taşı #${day}`, route: `${start.toLocaleUpperCase("tr")} → YUVA`, result: `${top ? "en iyi yol" : `${n} adım`}${h}`, ask: "Sen de yuvasına taşıyabilir misin?" };
}
export function shareText(p) {
  const l = shareLines(p);
  return `${l.title}\n${l.route}\n${p.gold.map(g => (g ? "🔥" : "▫️")).join("")} ${l.result}${p.link ? "\n" + p.link : ""}`;
}

/** Streak after bringing the spark home on `day`: { last, count, best }. */
export function nextStreak(prev, day) {
  const p = prev || { last: 0, count: 0, best: 0 };
  if (p.last === day) return p;
  const count = p.last === day - 1 ? p.count + 1 : 1;
  return { last: day, count, best: Math.max(p.best, count) };
}
