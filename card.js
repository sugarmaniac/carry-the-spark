// The share card: a 1080 x 1080 picture drawn in the browser. It names the day, the lost word and the player's own steps, never the words of the road or par.
import { loadArt, paintBack, GROUND, H } from "./scene.js?v=8b6b0788";
const SIZE = 1080, WIDE = 200, K = 5, X = 40, Y = 168;           // the scene is WIDE x H art pixels, drawn K times as large at X, Y

export function night(img, gold, W = WIDE) {
  const c = document.createElement("canvas"), shade = document.createElement("canvas"); c.width = shade.width = W; c.height = shade.height = H;
  const g = c.getContext("2d"), s = shade.getContext("2d"), hx = W - 46, put = (n, x, y, w, h, f = 0) => g.drawImage(img[n], f * w, 0, w, h, Math.round(x), Math.round(y), w, h);
  g.imageSmoothingEnabled = false; paintBack(g, img, W);
  put("house", hx, GROUND - 28, 32, 32, 1); put("crow", 44, GROUND - 38, 16, 16); put("hare", W * .7, GROUND + 5, 16, 16);
  // One spark in the sky for each step, from the ruin to the chimney.
  const n = gold.length, shown = gold.slice(0, 12), at = shown.map((_, i) => { const p = (i + 1) / (shown.length + 1); return [30 + p * (hx - 22), GROUND - 26 - Math.sin(p * Math.PI) * 30]; });
  const hole = (x, y, r, a) => { const q = s.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(.45, `rgba(0,0,0,${a * .7})`); q.addColorStop(1, "rgba(0,0,0,0)"); s.fillStyle = q; s.fillRect(x - r, y - r, r * 2, r * 2); };
  const glow = (x, y, r, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(242,122,43,${a})`); q.addColorStop(1, "rgba(242,122,43,0)"); g.globalCompositeOperation = "lighter"; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = "source-over"; };
  s.fillStyle = "rgba(14,11,34,.5)"; s.fillRect(0, 0, W, H); s.globalCompositeOperation = "destination-out"; hole(hx + 16, GROUND - 10, 90, 1);
  at.forEach(([x, y], i) => hole(x, y, shown[i] ? 26 : 14, .9)); g.drawImage(shade, 0, 0);
  glow(hx + 16, GROUND - 6, 70, .3);
  at.forEach(([x, y], i) => { if (shown[i]) glow(x, y, 20, .45); g.globalAlpha = shown[i] ? 1 : .55; put("spark", x - 8, y - 8, 16, 16, i % 4); g.globalAlpha = 1; });
  for (let i = 0; i < 40; i++) { g.fillStyle = i % 5 ? "#C5C8D8" : "#F6F2E6"; g.fillRect((i * 73) % W, (i * 41) % H, 1, 1); }
  return c;
}

/** lines: { title, route, result, ask, address }; gold: one true or false per step; fonts: { head, body } as CSS families. */
export async function makeCard({ lines, gold, fonts }) {
  const img = await loadArt(["icon", "lantern"]);
  await Promise.all([document.fonts.load(`600 60px ${fonts.head}`), document.fonts.load(`700 60px ${fonts.body}`)]).catch(() => {});
  const c = document.createElement("canvas"); c.width = c.height = SIZE; const g = c.getContext("2d");
  const text = (t, x, y, weight, size, family, color, align = "left", room = SIZE - 2 * X) => {
    g.textAlign = align; g.fillStyle = color;
    do g.font = `${weight} ${size}px ${family}`; while (g.measureText(t).width > room && (size -= 2) > 20);
    g.fillText(t, x, y);
  };
  const sky = g.createLinearGradient(0, 0, 0, SIZE); [[0, "#0E0B16"], [.3, "#14121F"], [.8, "#21182A"], [1, "#2B1B1E"]].forEach(s => sky.addColorStop(...s)); g.fillStyle = sky; g.fillRect(0, 0, SIZE, SIZE);
  g.imageSmoothingEnabled = false;
  g.drawImage(img.icon, X, 48, 80, 80); text(lines.title, X + 100, 107, 600, 56, fonts.head, "#FFCB45", "left", SIZE - 2 * X - 100);
  g.fillStyle = "rgba(0,0,0,.4)"; g.fillRect(X + 8, Y + 8, WIDE * K, H * K);
  g.drawImage(night(img, gold), X, Y, WIDE * K, H * K); g.strokeStyle = "#4A3540"; g.lineWidth = 6; g.strokeRect(X, Y, WIDE * K, H * K);
  text(lines.route, SIZE / 2, 756, 700, 72, fonts.body, "#F6F2E6", "center");
  // Lanterns, one per step: bright for gold, dim for a plain step.
  const n = gold.length, step = Math.min(92, (SIZE - 2 * X) / n), size = Math.min(96, Math.floor(step / 16) * 16 + 16), f = img.lantern.height;
  gold.forEach((on, i) => {
    const mid = SIZE / 2 + (i - (n - 1) / 2) * step, r = size * .8;
    if (on) {                                            // drawn by hand: Safari cuts a canvas shadow off at the edge of the picture
      const q = g.createRadialGradient(mid, 840, size * .2, mid, 840, r); q.addColorStop(0, "rgba(255,203,69,.5)"); q.addColorStop(1, "rgba(255,203,69,0)"); g.fillStyle = q; g.fillRect(mid - r, 840 - r, r * 2, r * 2);
    }
  });
  gold.forEach((on, i) => {
    g.globalAlpha = on ? 1 : .5; g.drawImage(img.lantern, on ? f : 0, 0, f, f, Math.round(SIZE / 2 + (i - (n - 1) / 2) * step - size / 2), 840 - size / 2, size, size); g.globalAlpha = 1;
  });
  text(lines.result, SIZE / 2, 948, 700, 50, fonts.body, "#FFCB45", "center");
  text(lines.ask, SIZE / 2, lines.address ? 1004 : 1022, 400, 40, fonts.body, "#EDC796", "center");
  if (lines.address) text(lines.address, SIZE / 2, 1050, 400, 30, fonts.body, "#A9ABBE", "center");
  return c;
}
