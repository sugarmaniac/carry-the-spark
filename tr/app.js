import { dayNumber, warmth, tag, progress, parseLinks, sentence, lookup, judge, better, shareLines, shareText, nextStreak } from "./rules.js?v=8b6b0788";
import { makeScene } from "../scene.js?v=8b6b0788";
import { makeCard } from "../card.js?v=8b6b0788";

const $ = id => document.getElementById(id);
const up = w => w.toLocaleUpperCase("tr");
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem("spark.tr." + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem("spark.tr." + k, JSON.stringify(v)); } catch { /* private mode: play on without saving */ } },
};
async function load(path, kind) {
  // meta.json is always asked for anew; it names the build, and every other file is fetched as part of that build.
  const r = await (meta ? fetch(`data/${path}?v=${meta.v}`) : fetch("data/" + path, { cache: "no-cache" }));
  if (!r.ok) throw new Error(path + " " + r.status);
  return r[kind]();
}

let meta, words, dict, ranks, puzzle, day, S, here_ = null, busy = false, door, scene;
const shards = new Map();

/** Everything the game knows about one word: its ordered neighbours and its direct links. */
async function wordData(id) {
  const n = id >> meta.shardBits, i = id - (n << meta.shardBits);
  if (!shards.has(n)) shards.set(n, Promise.all([load(`n-${n}.bin`, "arrayBuffer").then(b => new Uint16Array(b)), load(`l-${n}.txt`, "text").then(t => t.split("\n"))]));
  try {
    const [near, links] = await shards.get(n);
    return { near: Array.from(near.subarray(i * meta.k, (i + 1) * meta.k)), links: parseLinks(links[i] || "") };
  } catch (e) { shards.delete(n); throw e; }
}
const heat = id => warmth(ranks[id], door.has(id));

const HOME = () => dict.ids.get("yuva");
const road = () => [dict.ids.get(puzzle.start), ...S.road.map(t => t.id)];
const here = () => road().at(-1);
const won = () => here() === HOME();
const fog = () => puzzle.fog.map(w => dict.ids.get(w));

function refuse(text) { say(text); $("guess").focus(); $("guess").select(); }      // typing again replaces the word
function say(text, good) { $("msg").textContent = text; $("msg").className = "msg" + (good ? " good" : ""); }
function el(tagName, cls, text) { const e = document.createElement(tagName); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }

function save() {
  // Words, not ids: a later word list must not scramble a saved game.
  store.set("day." + day, { start: puzzle.start, hints: S.hints, best: S.best, road: S.road.map(t => ({ ...t, id: words[t.id], from: words[t.from] })) });
}
function restore() {
  const s = store.get("day." + day), empty = { road: [], hints: [], best: null };
  if (!s || s.start !== puzzle.start || !Array.isArray(s.road)) return empty;
  const road = s.road.map(t => ({ ...t, id: dict.ids.get(t.id), from: dict.ids.get(t.from) }));
  return { road: road.some(t => t.id === undefined || t.from === undefined) ? [] : road, hints: s.hints || [], best: s.best || null };
}

function render() {
  const n = S.road.length, now = up(words[here()]);
  $("cur").textContent = $("bubble").textContent = now;
  $("startName").textContent = up(puzzle.start);
  // Until the first arrival, neither the number of steps nor par is told: unlit lanterns would give par away.
  const told = !!S.best;
  $("lamps").replaceChildren(...Array.from({ length: told ? Math.max(puzzle.par, n) : n }, (_, i) => el("i", i >= n ? "out" : S.road[i].link ? "gold" : "")));
  $("lampText").textContent = told ? `${n} adım · en kısa yol ${puzzle.par} adım` : "";
  $("lamps").parentElement.hidden = !told && !n;
  $("fogline").replaceChildren("Bugünün sisi:", ...puzzle.fog.flatMap(w => [" ", el("s", "", up(w))]));
  // The road as a chain: every earlier word is a button that leads back to it.
  $("chain").replaceChildren(...road().map((id, i) => {
    const li = el("li", i && S.road[i - 1].link ? "gold" : ""), last = i === n, b = el(last ? "b" : "button", "", up(words[id]));
    if (!last) { b.type = "button"; b.setAttribute("aria-label", `${up(words[id])} kelimesine geri dön`); b.addEventListener("click", () => goBack(i)); }
    li.append(b); return li;
  }));
  $("log").replaceChildren(...S.road.map(t => {
    const li = el("li", t.link ? "gold" : ""), top = el("div", "top"), W = up(words[t.id]), F = up(words[t.from]), w = heat(t.id);
    top.append(el("span", "w", W));
    if (w) top.append(el("span", "t w" + w, tag(w)));
    const why = sentence(words[t.from], words[t.id], t.link, meta.say) || (t.pos ? (t.rev ? `${F}, ${W} kelimesine en yakın ${t.pos}. kelime` : `${F} kelimesine en yakın ${t.pos}. kelime`) : `${F} ile bağlantılı`);
    li.append(top, el("div", "d", why + (w ? ` · YUVAya yakınlıkta ${ranks[t.id].toLocaleString("tr")}. sırada` : "")));
    return li;
  }).reverse());
  $("logTitle").hidden = $("chain").hidden = !n;
  $("scene").setAttribute("aria-label", won() ? "Kıvılcım yuvasında, evin pencerelerinde ışık yanıyor." : `${up(puzzle.start)} kelimesinden karanlık bir eve uzanan karlı bir gece yolu. Kıvılcım şu an ${now} kelimesinde.`);
  for (const id of ["guess", "go", "hint"]) $(id).disabled = won() || !here_;
  $("form").hidden = won();
  $("end").hidden = !won();
  if (won()) renderEnd();
}
/** Put the spark where its word belongs on the road. */
function walk(jump) { scene?.move(progress(ranks[here()], ranks[dict.ids.get(puzzle.start)], door.has(here())), won(), jump); }

function renderEnd() {
  const gold = S.road.map(t => !!t.link), n = gold.length, g = gold.filter(Boolean).length, worse = better(S.best, { gold });
  $("endLine").textContent = n === puzzle.par
    ? (g === n ? `En kısa yol bu, üstelik her adımı altın. Bugün bundan iyi bir yol yok.` : `En kısa yol bu. ${n} adımın ${g} tanesi altın. Aynı uzunlukta, her adımı altın olan bir yol da var.`)
    : (g === n ? `Her adımın altın. En kısa yol ${puzzle.par} adım sürüyor. Onu da bulabilir misin?` : `Güzel bir yol. En iyi yol ${puzzle.par} adım sürüyor ve her adımı altın.`);
  $("bestLine").textContent = worse ? "En iyi yolun hâlâ daha iyi, o yüzden o saklandı. Yeniden deneyebilirsin." : "";
  const result = { day, start: puzzle.start, par: puzzle.par, gold: S.best.gold, hints: S.hints.length };
  $("share").textContent = shareText({ ...result, link }); drawCard(result);
  $("again").hidden = S.best.gold.length === puzzle.par && S.best.gold.every(Boolean);
  $("paths").replaceChildren(...puzzle.roads.map(r => el("li", "", r.map(up).join(" → "))));
  const s = store.get("streak");
  $("streak").textContent = s && s.count > 1 ? `${s.count} gün üst üste` : "";
  $("next").textContent = "Gece yarısı yeni bir kıvılcım yolunu kaybedecek.";
}

let picture = null, drawn = "";
const local = ["localhost", "127.0.0.1"].includes(location.hostname), address = local ? "" : (location.host + location.pathname).replace(/\/(index\.html)?$/, ""), link = address && `https://${address}/`;
/** The card is made as soon as the road is finished: the browser only opens its share sheet straight after a press. */
async function drawCard(result) {
  const key = JSON.stringify(result); if (key === drawn) return;
  drawn = key; picture = null;
  try {
    const family = e => getComputedStyle(document.querySelector(e)).fontFamily;
    const c = await makeCard({ lines: { ...shareLines(result), address }, gold: result.gold, fonts: { head: family("h1"), body: family("button") } }), blob = await new Promise(ok => c.toBlob(ok, "image/png"));
    if (key !== drawn) return;                           // a newer road was finished meanwhile
    picture = new File([blob], `spark-${day}.png`, { type: "image/png" });
    URL.revokeObjectURL($("card").src); $("card").src = URL.createObjectURL(blob); $("card").alt = shareText(result);
  } catch { drawn = ""; }                                // the text can still be copied
  $("card").hidden = $("keep").hidden = !picture; $("send").hidden = !picture || !(canSend() || globalThis.ClipboardItem);
  $("send").textContent = canSend() ? "Paylaş" : "Resmi kopyala";
}
const canSend = () => !!navigator.canShare?.({ files: [picture] });

/** Return to the i-th word of the road and drop the steps after it. */
async function goBack(i) {
  if (busy || !here_) return;
  busy = true;
  try { here_ = await wordData(road()[i]); }
  catch { return say("Bağlantı koptu. Lütfen yeniden dene."); }
  finally { busy = false; }
  S.road.length = i; save(); render(); walk();
  say(`Kıvılcım ${up(words[here()])} kelimesine geri döndü.`);
  $("guess").focus();
}

async function submit(raw) {
  if (busy || won() || !here_) return;
  const found = lookup(raw, dict);
  if (found.problem === "empty") return;
  if (found.problem === "has-home") return refuse("İçinde YUVA geçen kelimeler sayılmaz.");
  if (found.problem) return refuse(`“${raw.trim()}” bu oyunun kelime listesinde yok.`);
  const id = found.id, W = up(words[id]);
  busy = true;
  let v, back;
  try {
    back = await wordData(id);
    v = judge(id, { near: here_.near, links: here_.links, back: back.near, road: road(), fog: fog() });
  } catch { return refuse("Bağlantı koptu. Lütfen kelimeyi yeniden dene."); }
  finally { busy = false; }
  if (!v.ok) {
    if (v.why === "far") scene?.refuse();
    return refuse({ "on-road": `${W} zaten yolunda. Oraya dönmek için yukarıda üstüne bas.`, fog: `${W} bugün sisin içinde, kullanılamaz.`, far: `${W} ile ${up(words[here()])} birbirine çok uzak. Bir şey kaybetmedin. Yeniden dene.` }[v.why]);
  }
  S.road.push({ id, pos: v.pos, rev: v.rev, link: v.link, from: v.from }); here_ = back;
  $("guess").value = "";
  if (won()) {
    const mine = { gold: S.road.map(t => !!t.link) };
    if (better(mine, S.best)) S.best = mine;
    if (day === dayNumber(new Date())) store.set("streak", nextStreak(store.get("streak"), day));
  }
  save();
  say(won() ? "" : v.link ? `Kıvılcım ${W} kelimesine geçti. Bu adım altın.` : `Kıvılcım ${W} kelimesine geçti. Sade bir adım.`, true);
  render(); walk();
  if (!won()) return $("guess").focus();
  $("end").focus({ preventScroll: true });
  setTimeout(() => $("end").scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }), 1700);   // let the windows light first
}

function hint() {
  if (won() || !here_) return;
  const open = [...new Set([...here_.near, ...here_.links.keys()])].filter(id => id !== HOME() && !road().includes(id) && !fog().includes(id));
  const known = open.filter(id => id < 9000);                         // ids run from the most to the least common word
  const pool = known.length >= 3 ? known : open;
  const best = [...pool].sort((a, b) => ranks[a] - ranks[b])[Math.min(2, pool.length - 1)];   // one useful way on, not the very best
  const rest = pool.filter(id => id !== best).slice(0, 2);
  if (!S.hints.includes(words[here()])) S.hints.push(words[here()]);
  save();
  say(`${up(words[here()])} kelimesine yakın olanlar: ${[best, ...rest].sort((a, b) => a - b).map(id => up(words[id])).join(", ")}.`);
  $("guess").focus();
}

$("lang").href += location.search;                          // the same day in the other language
$("form").addEventListener("submit", e => { e.preventDefault(); submit($("guess").value); });
$("hint").addEventListener("click", hint);
$("again").addEventListener("click", () => goBack(0));
function flash(id, text) { const b = $(id), was = b.textContent; b.textContent = text; b.disabled = true; setTimeout(() => { b.textContent = was; b.disabled = false; }, 1600); }
$("copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("share").textContent); flash("copy", "Kopyalandı"); }
  catch { $("share").hidden = false; getSelection().selectAllChildren($("share")); flash("copy", "Seçildi, şimdi kopyala"); }
});
$("send").addEventListener("click", async () => {
  try {
    if (canSend()) return await navigator.share({ files: [picture], text: $("share").textContent });
    await navigator.clipboard.write([new ClipboardItem({ "image/png": picture })]); flash("send", "Kopyalandı");
  } catch (e) { if (e.name !== "AbortError") keepPicture(); }   // closing the share sheet is not an error
});
function keepPicture() { const a = el("a"); a.href = $("card").src; a.download = picture.name; a.click(); }
$("keep").addEventListener("click", keepPicture);

async function start() {
  const today = dayNumber(new Date());
  const asked = Number(new URLSearchParams(location.search).get("day"));
  day = asked >= 1 && (local || asked <= today) ? asked : Math.max(1, today);
  let days, list, alias, rankBuf;
  meta = await load("meta.json", "json");
  [days, list, alias, rankBuf] = await Promise.all([load("days.json", "json"), load("words.txt", "text"), load("aliases.txt", "text"), load("rank.bin", "arrayBuffer")]);
  door = new Set(meta.door);
  words = list.split("\n"); ranks = new Uint16Array(rankBuf);
  dict = { ids: new Map(words.map((w, i) => [w, i])), alias: new Map() };
  for (const line of alias.split("\n")) { const [base, ...forms] = line.split(" "); for (const f of forms) dict.alias.set(f, Number(base)); }
  puzzle = days[(day - 1) % days.length];
  S = restore();
  here_ = await wordData(here());
  $("dayline").textContent = `${day}. gün · günlük kelime bulmacası`;
  $("lede").replaceChildren("Kıvılcımın kaybolduğu kelime: ", el("b", "", up(puzzle.start)), ". Onu ", el("b", "", "YUVA"), "ya taşı.");
  say(S.road.length ? "" : `Hangi kelime hem ${up(puzzle.start)} ile yakın anlamlı hem de YUVAya biraz daha yakın?`);
  render();
  try { scene = await makeScene($("scene"), $("bubble")); walk(true); } catch { /* the game plays without the picture */ }
}
start().catch(() => say("Kelimeler yüklenemedi. Bağlantını kontrol et, sonra sayfayı yenile."));
