import { dayNumber, warmth, tag, progress, parseLinks, sentence, lookup, judge, better, shareLines, shareText, nextStreak } from "./rules.js?v=7fd29291";
import { makeScene } from "../scene.js?v=7fd29291";
import { makeCard } from "../card.js?v=7fd29291";

const $ = id => document.getElementById(id);
const up = w => w.toLocaleUpperCase("tr");
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem("spark.tr." + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem("spark.tr." + k, JSON.stringify(v)); } catch { /* private mode: play on without saving */ } },
};
async function load(path, kind) {
  // build.json is always asked for anew; it names the build, and every other file is fetched as part of that build.
  const r = await (meta ? fetch(`data/${path}?v=${meta.v}`) : fetch("data/" + path, { cache: "no-cache" }));
  if (!r.ok) throw new Error(path + " " + r.status);
  return r[kind]();
}

let today, days;
let newcomer = false;                              // no road finished on this device yet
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
const farther = new Map();
/** The place of word b among the words nearest to a, or 0 beyond the last place we know. The lists are only fetched after a refusal. */
async function place(a, b) {
  const n = a >> meta.placeBits, i = a - (n << meta.placeBits);
  if (!farther.has(n)) farther.set(n, load(`p/${n}.bin`, "arrayBuffer").then(x => new Uint16Array(x)));
  try { return (await farther.get(n)).subarray(i * meta.places, (i + 1) * meta.places).indexOf(b) + 1; } catch { farther.delete(n); return -1; }
}
/** Why a word was refused: how close it is, and how close it would have to be. Closeness counts both ways, so the better of the two places is told. */
async function tooFar(from, id) {
  const [there, back] = await Promise.all([place(from, id), place(id, from)]), turn = back > 0 && !(there > 0 && there <= back);
  const n = turn ? back : there, A = up(words[turn ? from : id]), B = up(words[turn ? id : from]);
  if (n > meta.k) return `${A} ile ${B} bağlantılı, ama ancak en yakın ${n}. kelime. Oyun ilk ${meta.k} kelimeyi kabul ediyor.`;
  return n || there < 0 || back < 0 ? `Oyun ${B} ile ${A} arasında bir bağ bilmiyor. Bir şey kaybetmedin. Başka bir kelime dene.` : `${A}, ${B} kelimesine en yakın ${meta.places} kelime arasında değil. Bir şey kaybetmedin. Başka bir kelime dene.`;
}
const heat = id => warmth(ranks[id], door.has(id));

const HOME = () => dict.ids.get("yuva");
const road = () => [dict.ids.get(puzzle.start), ...S.road.map(t => t.id)];
const here = () => road().at(-1);
const won = () => here() === HOME();
const fog = () => puzzle.fog.map(w => dict.ids.get(w));

function refuse(text) { say(text); $("guess").focus(); $("guess").select(); keepInView(); }      // typing again replaces the word
/** On a phone the keyboard hides the lower part of the page: scroll just enough to keep the message and the box above it. */
function keepInView() {
  const v = globalThis.visualViewport; if (!v || document.activeElement !== $("guess")) return;
  const low = $("form").getBoundingClientRect().bottom + 10 - (v.offsetTop + v.height), high = $($("msg").textContent ? "msg" : "form").getBoundingClientRect().top - 10 - v.offsetTop;
  if (low > 0) scrollBy(0, low); else if (high < 0) scrollBy(0, high);
}
globalThis.visualViewport?.addEventListener("resize", keepInView);
function say(text, good) { $("msg").textContent = text; $("msg").className = "msg" + (good ? " good" : ""); }
function el(tagName, cls, text) { const e = document.createElement(tagName); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }

function save() {
  // Words, not ids: a later word list must not scramble a saved game.
  store.set("day." + day, { v: meta.v, start: puzzle.start, hints: S.hints, best: S.best, road: S.road.map(t => ({ ...t, id: words[t.id], from: words[t.from] })) });
}
function restore() {
  const s = store.get("day." + day), empty = { road: [], hints: [], best: null };
  if (!s || s.start !== puzzle.start || !Array.isArray(s.road)) return empty;
  const road = s.road.map(t => ({ ...t, id: dict.ids.get(t.id), from: dict.ids.get(t.from) }));
  return { road: road.some(t => t.id === undefined || t.from === undefined) ? [] : road, hints: s.hints || [], best: s.best || null };
}

/** A road saved under an older build: its steps stay, but which sentence joins two words is looked up again, because the sentence numbers change with every build. */
async function refresh() {
  if (!S.road.length || store.get("day." + day)?.v === meta.v) return;
  const was = S.road.map(t => !!t.link).join();
  for (const t of S.road) {
    const { near, links } = await wordData(t.from), at = near.indexOf(t.id);
    t.link = links.get(t.id) || 0; t.rev = at < 0; t.pos = (at < 0 ? (await wordData(t.id)).near.indexOf(t.from) : at) + 1;
  }
  const mine = { gold: S.road.map(t => !!t.link) };           // the kept result follows its road
  if (won() && (S.best?.gold.join() === was || better(mine, S.best))) S.best = mine;
  save();
}

function render() {
  const n = S.road.length, now = up(words[here()]);
  $("cur").textContent = $("bubble").textContent = now;
  $("startName").textContent = up(puzzle.start);
  // Until the first arrival, neither the number of steps nor par is told: unlit lanterns would give par away.
  const told = !!S.best;
  $("lamps").replaceChildren(...Array.from({ length: told ? Math.max(puzzle.par, n) : n }, (_, i) => el("i", i >= n ? "out" : S.road[i].link ? "gold" : "")));
  $("lampText").textContent = told ? `Yolun: ${n} adım · en kısa yol: ${puzzle.par} adım` : "";
  $("lamps").parentElement.classList.toggle("told", told);
  $("lamps").parentElement.hidden = !told && !n;
  $("fogline").replaceChildren("Bugün siste, kullanılamaz:", ...puzzle.fog.flatMap(w => [" ", el("s", "", up(w))]));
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
    const d = el("div", "d"), why = sentence(words[t.from], words[t.id], t.link, meta.say);
    d.append(el("span", "kind", why ? "altın adım" : "sade adım"), " · " + (why || (t.pos ? (t.rev ? `${F}, ${W} kelimesine en yakın ${t.pos}. kelime` : `${F} kelimesine en yakın ${t.pos}. kelime`) : `${F} ile yakın anlamlı`)) + (w ? ` · YUVAya en yakın ${ranks[t.id].toLocaleString("tr")}. kelime` : ""));
    li.append(top, d);
    return li;
  }).reverse());
  $("logTitle").hidden = $("chain").hidden = !n;
  $("scene").setAttribute("aria-label", won() ? "Kıvılcım yuvasında, evin pencerelerinde ışık yanıyor." : `${up(puzzle.start)} kelimesinden karanlık bir eve uzanan karlı bir gece yolu. Kıvılcım şu an ${now} kelimesinde.`);
  for (const id of ["guess", "go", "hint"]) $(id).disabled = won() || !here_;
  $("form").hidden = won();
  $("first").hidden = !!n || told || !newcomer;
  $("end").hidden = !won();
  if (won()) renderEnd();
}
/** Put the spark where its word belongs on the road. */
function walk(jump) { scene?.move(progress(ranks[here()], ranks[dict.ids.get(puzzle.start)], door.has(here())), won(), jump); }

/** The page may stay open past midnight: ask for the date again. */
function setToday() { today = Math.max(1, dayNumber(new Date())); $("today").hidden = day === today; }

function renderEnd() {
  setToday();
  const gold = S.road.map(t => !!t.link), n = gold.length, g = gold.filter(Boolean).length, worse = better(S.best, { gold });
  $("endLine").textContent = n === puzzle.par
    ? (g === n ? `En kısa yol bu, üstelik her adımı altın. Bugün bundan iyi bir yol yok.` : `En kısa yol bu. ${n} adımın ${g} tanesi altın. Aynı uzunlukta, her adımı altın olan bir yol da var.`)
    : (g === n ? `Her adımın altın. En kısa yol ${puzzle.par} adım sürüyor. Onu da bulabilir misin?` : `Güzel bir yol. En iyi yol ${puzzle.par} adım sürüyor ve her adımı altın.`);
  $("bestLine").textContent = worse ? "En iyi yolun hâlâ daha iyi, o yüzden o saklandı. Yeniden deneyebilirsin." : "";
  const result = { day, start: puzzle.start, par: puzzle.par, gold: S.best.gold, hints: S.hints.length };
  $("share").textContent = shareText({ ...result, link: link && day !== today ? `${link}?day=${day}` : link }); drawCard(result);
  $("again").hidden = S.best.gold.length === puzzle.par && S.best.gold.every(Boolean);
  $("paths").replaceChildren(...puzzle.roads.map(r => el("li", "", r.map(up).join(" → "))));
  if ($("paths").parentElement.open) explainRoads();
  const s = store.get("streak");
  $("streak").textContent = s && s.count > 1 ? `${s.count} gün üst üste` : "";
  $("next").textContent = day === today ? "Gece yarısı yeni bir kıvılcım yolunu kaybedecek." : "Bu geçmiş bir gündü. Başka bir günü ya da bugünün bulmacasını dene.";
}

/** Every day before today, newest first, with what this device knows of it. */
function renderPast() {
  setToday();
  const items = Array.from({ length: today - 1 }, (_, i) => today - 1 - i).map(n => {
    const p = days[(n - 1) % days.length], s = store.get("day." + n), steps = s && s.start === p.start && s.best ? s.best.gold.length : 0;
    const li = el("li"), a = el("a", "", `${n}. gün · ${up(p.start)}`); a.href = `?day=${n}`; if (n === day) a.setAttribute("aria-current", "page");
    a.append(el("span", steps ? "done" : "", steps ? `${steps} adımda yuvada` : "oynanmadı")); li.append(a); return li;
  });
  if (!items.length) $("pastNote").textContent = "Henüz geçmiş gün yok. Bugünün bulmacası yarın burada olacak.";
  $("pastDays").replaceChildren(...items);
}

/** Under each of the shortest roads: how its words are linked. The words' data is fetched only when the list is opened. */
async function explainRoads() {
  try {
    const items = await Promise.all(puzzle.roads.map(async r => {
      const ids = r.map(w => dict.ids.get(w)), data = await Promise.all(ids.map(wordData)), li = el("li"), ul = el("ul");
      li.append(el("b", "", r.map(up).join(" → ")), ul);
      for (let i = 1; i < r.length; i++) {
        const W = up(r[i]), F = up(r[i - 1]), why = sentence(r[i - 1], r[i], data[i - 1].links.get(ids[i]) || 0, meta.say);
        ul.append(el("li", "", why || `${F} → ${W}`));
      }
      return li;
    }));
    $("paths").replaceChildren(...items);
  } catch { /* the roads themselves are already shown */ }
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

let forms = null, formsHere = false;
/** houses -> house and the like: a big file, fetched while the player thinks about the first word. */
function loadForms() {
  forms ??= load("aliases.txt", "text").then(t => { for (const line of t.split("\n")) { const [base, ...all] = line.split(" "); for (const f of all) dict.alias.set(f, Number(base)); } formsHere = true; });
  forms.catch(() => { forms = null; });
  return forms;
}

async function submit(raw) {
  if (busy || won() || !here_) return;
  let found = lookup(raw, dict);
  if (found.problem === "empty") return;
  if (found.problem) {
    if (!formsHere) say("Bir saniye, kelimeye bakıyorum…");
    try { await loadForms(); } catch { return refuse("Bağlantı koptu. Lütfen kelimeyi yeniden dene."); }
    if (busy || won() || $("guess").value !== raw) return;        // another word was typed meanwhile
    found = lookup(raw, dict);
  }
  if (found.problem === "has-home") return refuse("İçinde YUVA geçen kelimeler sayılmaz.");
  if (found.problem) return refuse(`“${raw.trim()}” bu oyunun kelime listesinde yok.`);
  const id = found.id, W = up(words[id]), F = up(words[here()]);
  busy = true;
  let v, back;
  try {
    back = await wordData(id);
    v = judge(id, { near: here_.near, links: here_.links, back: back.near, road: road(), fog: fog() });
  } catch { return refuse("Bağlantı koptu. Lütfen kelimeyi yeniden dene."); }
  finally { busy = false; }
  if (v.why === "far") {
    const plain = `${W}, ${F} kelimesine yeterince yakın değil. Bir şey kaybetmedin. Başka bir kelime dene.`, from = here();
    scene?.refuse(); refuse(plain);
    const told = await tooFar(from, id);                        // on a slow line this comes later; the player may have moved on
    if ($("msg").textContent === plain) { say(told); keepInView(); }
    return;
  }
  if (!v.ok) {
    return refuse({ "on-road": `${W} zaten yolunda. Oraya dönmek için yukarıda üstüne bas.`, fog: `${W} bugün sisin içinde, kullanılamaz.` }[v.why]);
  }
  S.road.push({ id, pos: v.pos, rev: v.rev, link: v.link, from: v.from }); here_ = back;
  $("guess").value = "";
  if (won()) {
    const mine = { gold: S.road.map(t => !!t.link) };
    if (better(mine, S.best)) S.best = mine;
    store.set("seen", 1);
    if (day === dayNumber(new Date())) store.set("streak", nextStreak(store.get("streak"), day));
  }
  save();
  const why = sentence(words[v.from], words[id], v.link, meta.say);
  const [A, B] = v.rev ? [F, W] : [W, F];
  say(won() ? "" : why ? `${why}. Bu yüzden bu adım altın.` : v.pos ? `${A}, ${B} kelimesine en yakın ${v.pos}. kelime, o yüzden sayıldı. Oyunun bu bağ için cümlesi yok: sade bir adım.` : `${W} kelimesi yakın, ama oyunun bu bağı anlatan bir cümlesi yok. Sade bir adım.`, true);
  render(); walk();
  if (!won()) { $("guess").focus(); return keepInView(); }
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
$("past").addEventListener("toggle", () => { if ($("past").open && days) renderPast(); });
$("paths").parentElement.addEventListener("toggle", e => { if (e.target.open) explainRoads(); });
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
  today = Math.max(1, dayNumber(new Date()));
  const asked = Number(new URLSearchParams(location.search).get("day"));
  day = asked >= 1 && (local || asked <= today) ? asked : today;
  let list, rankBuf;
  meta = await load("build.json", "json");
  [meta.say, days, list, rankBuf] = await Promise.all([load("say.json", "json"), load("days.json", "json"), load("words.txt", "text"), load("rank.bin", "arrayBuffer")]);
  door = new Set(meta.door);
  words = list.split("\n"); ranks = new Uint16Array(rankBuf);
  dict = { ids: new Map(words.map((w, i) => [w, i])), alias: new Map() };
  loadForms().catch(() => {});                              // not needed to begin; a word that is not found waits for it
  puzzle = days[(day - 1) % days.length];
  S = restore(); await refresh(); newcomer = !store.get("seen") && !store.get("streak");
  here_ = await wordData(here());
  $("today").hidden = day === today;
  $("dayline").textContent = `${day}. gün · günlük kelime bulmacası`;
  $("lede").replaceChildren("Kıvılcımın kaybolduğu kelime: ", el("b", "", up(puzzle.start)), ". Onu ", el("b", "", "YUVA"), "ya taşı.");
  if ($("past").open) renderPast();
  say(S.road.length ? "" : `Hangi kelime hem ${up(puzzle.start)} ile yakın anlamlı hem de YUVAya biraz daha yakın?`);
  render();
  try { scene = await makeScene($("scene"), $("bubble")); walk(true); } catch { /* the game plays without the picture */ }
}
start().catch(() => say("Kelimeler yüklenemedi. Bağlantını kontrol et, sonra sayfayı yenile."));
