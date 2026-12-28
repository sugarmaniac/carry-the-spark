// The night road: a small pixel scene. The spark stands nearer to the house the nearer its word is to HOME.
export const H = 96, GROUND = 74;                     // height and ground line, in art pixels
const NAMES = ["spark", "sparks", "tower", "deadtree", "pine", "bank", "drift", "snow_a", "snow_b", "path", "mist", "crow", "hare", "house"];
const still = matchMedia("(prefers-reduced-motion: reduce)");

export async function loadArt(more = []) {
  const img = {};
  await Promise.all([...NAMES, ...more].map(n => new Promise((ok, no) => { const i = new Image(); i.onload = ok; i.onerror = no; i.src = new URL(`img/${n}.png`, import.meta.url); img[n] = i; })));
  return img;
}

const put = (c, img, x, y, w, h, f = 0) => c.drawImage(img, f * w, 0, w, h, Math.round(x), Math.round(y), w, h);

/** Everything that stands still: sky, hills, snow, the ruin and the pines, W art pixels wide. */
export function paintBack(b, img, W) {
  ["#0E0B16", "#14121F", "#1A1830", "#1E2144", "#222B52"].forEach((c, i) => { b.fillStyle = c; b.fillRect(0, i * 14, W, H); });
  for (let i = 0; i < W / 5; i++) { b.fillStyle = i % 4 ? "#575870" : i % 8 ? "#F6F2E6" : "#FFCB45"; b.fillRect((i * 61) % W, (i * 37) % 44, 1, 1); }
  const hill = (y, a, l, c) => { b.fillStyle = c; for (let x = 0; x < W; x++) { const t = Math.round(y - a * (Math.sin(x / l) + Math.sin(x / l / 2.3 + 2)) / 2); b.fillRect(x, t, 1, H - t); } };
  hill(56, 12, 31, "#1E1C2C"); hill(63, 7, 19, "#2A2A44");
  for (let x = 0; x < W; x += 16) for (let y = GROUND - 4; y < H; y += 16) put(b, img[y < GROUND + 8 && y > GROUND ? "path" : (x / 16 + y) % 3 ? "snow_a" : "snow_b"], x, y, 16, 16);
  for (let x = 0; x < W; x += 16) put(b, img.path, x, GROUND + 2, 16, 16);
  for (let x = W * .3; x < W - 74; x += 23) put(b, img.pine, x + (x * 7) % 9, GROUND - 32 + (x * 3) % 4, 16, 32);
  put(b, img.tower, 0, GROUND - 45, 32, 48); put(b, img.deadtree, 34, GROUND - 29, 32, 32);
  put(b, img.bank, 8, GROUND - 9, 32, 16); put(b, img.drift, W * .52, GROUND - 11, 32, 16);
  put(b, img.pine, W - 14, GROUND - 28, 16, 32); put(b, img.pine, W - 60, GROUND - 30, 16, 32);
}

export async function makeScene(canvas, label) {
  const img = await loadArt();
  const g = canvas.getContext("2d"), back = document.createElement("canvas"), shade = document.createElement("canvas");
  let W = 0, at = 0, from = 0, to = 0, began = 0, home = false, shiver = 0, visible = true, last = 0;
  const flakes = Array.from({ length: 46 }, (_, i) => ({ x: (i * 73) % 997 / 997, y: (i * 41) % 97 / 97, v: 3 + (i * 7) % 5, s: i % 5 ? 1 : 2 }));

  const xOf = p => 30 + p * (W - 84);          // from beside the ruin to the doorstep

  function layout() {
    const css = canvas.clientWidth; if (!css) return;
    const k = css < 560 ? 2 : 3;
    W = Math.ceil(css / k); canvas.width = back.width = shade.width = W; canvas.height = back.height = shade.height = H;
    canvas.style.height = H * k + "px";
    const b = back.getContext("2d"); b.imageSmoothingEnabled = false;
    paintBack(b, img, W);
  }

  function light(c, x, y, r, a) {
    const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(.45, `rgba(0,0,0,${a * .7})`); q.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function glow(x, y, r, a) {
    const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(242,122,43,${a})`); q.addColorStop(1, "rgba(242,122,43,0)");
    g.globalCompositeOperation = "lighter"; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = "source-over";
  }

  function draw(ms) {
    if (!W) return;
    const calm = still.matches, t = calm ? 0 : ms / 1000, u = calm ? 1 : Math.min(1, (ms - began) / 1100), e = u * u * (3 - 2 * u);
    at = from + (to - from) * e;
    const arrived = home && u === 1, rise = u < 1 ? Math.sin(u * Math.PI) * 16 : 0;       // the spark flies, it does not walk
    const shake = !calm && ms < shiver ? Math.round(Math.sin(ms / 28) * 2) : 0;
    const x = Math.round(xOf(at)) + shake, y = GROUND - 16 - Math.round(rise + (calm ? 0 : Math.sin(t * 1.7) * 2)), hx = W - 46, pulse = calm ? 0 : Math.sin(t * 3) * 2;
    g.imageSmoothingEnabled = false; g.drawImage(back, 0, 0);
    put(g, img.house, hx, GROUND - 28, 32, 32, arrived ? 1 : 0);
    put(g, img.crow, 44, GROUND - 38, 16, 16, 0); put(g, img.hare, W * .7, GROUND + 5, 16, 16, 0);
    const s = shade.getContext("2d"); s.globalCompositeOperation = "source-over"; s.clearRect(0, 0, W, H); s.fillStyle = "rgba(14,11,34,.58)"; s.fillRect(0, 0, W, H);
    s.globalCompositeOperation = "destination-out"; light(s, x + 8, y + 8, 40 + pulse, 1); if (arrived) light(s, hx + 16, GROUND - 10, 90 + pulse * 2, 1);
    g.drawImage(shade, 0, 0);
    glow(x + 8, y + 8, 26 + pulse, .42); if (arrived) glow(hx + 16, GROUND - 6, 70 + pulse, .3);
    if (!arrived && u < 1) for (let i = 1; i < 4; i++) {          // sparks left behind along the flight
      const v = u - i * .09; if (v < 0) continue;
      const w = from + (to - from) * v * v * (3 - 2 * v);
      put(g, img.sparks, xOf(w), GROUND - 16 - Math.sin(v * Math.PI) * 16, 16, 16, i);
    }
    if (!arrived) put(g, img.spark, x, y, 16, 16, calm ? 0 : Math.floor(t * 5) % 4);
    if (!arrived) for (let i = -1; i < 2; i++) { g.globalAlpha = .5; put(g, img.mist, W - 74 + i * 30 + Math.sin(t / 3 + i) * 5, GROUND - 10 + i * 3, 32, 16, i & 1); }
    g.globalAlpha = 1;
    for (const f of flakes) { g.fillStyle = f.s > 1 ? "#F6F2E6" : "#C5C8D8"; g.fillRect(Math.round((f.x * W + Math.sin(t + f.y * 9) * 3 + W) % W), Math.round((f.y * H + t * f.v) % H), 1, 1); }
    const k = canvas.clientWidth / W, half = label.offsetWidth / 2;
    label.style.left = Math.max(half + 4, Math.min(canvas.clientWidth - half - 4, (arrived ? hx + 16 : x + 8) * k)) + "px";
    label.style.top = Math.max(label.offsetHeight + 4, canvas.offsetTop + (arrived ? GROUND - 40 : y - 8) * k) + "px";      // a phone cuts off some sky
  }
  function loop(ms) { if (visible && ms - last > 33) { last = ms; draw(ms); } if (!still.matches) requestAnimationFrame(loop); }
  const redraw = () => { if (still.matches) draw(performance.now()); };

  new ResizeObserver(() => { layout(); draw(performance.now()); }).observe(canvas);
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(canvas);
  still.addEventListener("change", () => still.matches ? redraw() : requestAnimationFrame(loop));
  layout(); requestAnimationFrame(still.matches ? draw : loop);
  return {
    /** p: 0 the lost place … 1 the doorstep. */
    move(p, isHome, jump) { from = jump ? p : at; to = p; home = isHome; began = performance.now() - (jump ? 5000 : 0); redraw(); },
    refuse() { shiver = performance.now() + 420; redraw(); },
  };
}
