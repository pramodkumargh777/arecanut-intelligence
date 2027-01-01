/**
 * Builds the three crop pictures in the phone menu (frontend/src/assets/crops/*-heap.webp): a small heap of each crop on a
 * transparent background, all at one size and in one light. Every nut, peppercorn and pod is cut from the photographs the
 * site already uses; nothing is drawn. Run from the repository root: node scripts/crop-heaps.mjs
 * (sharp is installed with wrangler). Sources and licences: docs/BRAND.md, "Icons".
 */
import sharp from "sharp";

const ASSETS = "frontend/src/assets/crops/", PHOTOS = "frontend/public/guide-photos/";
const WIDTH = 400, HEIGHT = 264, GRAIN = 84;

/** Round grains: centre and radii in the photograph. Pods: both tips and half the width. */
const CROPS = {
  arecanut: { photo: `${ASSETS}arecanut-tile.webp`, round: [[89, 118, 27, 27], [168, 173, 28, 26], [187, 45, 27, 25], [214, 144, 29, 26], [76, 67, 26, 23], [108, 174, 23, 26], [58, 168, 27, 24], [152, 76, 24, 23], [146, 125, 22, 21]] },
  "black-pepper": { tone: { brightness: 0.7, saturation: 0.62 }, photo: `${PHOTOS}black-pepper-dried.webp`, round: [[309, 109, 43, 44], [482, 201, 43, 45], [620, 243, 48, 48], [395, 249, 44, 43], [291, 300, 49, 45], [95, 293, 41, 45], [173, 488, 49, 51], [560, 460, 56, 56], [768, 310, 42, 41], [438, 325, 43, 43], [726, 464, 41, 37], [533, 129, 43, 40], [223, 399, 45, 42], [354, 410, 40, 41]] },
  cardamom: { photo: `${PHOTOS}cardamom-cured.webp`, pods: [[308, 197, 281, 293, 26], [468, 207, 568, 280, 23], [413, 494, 519, 467, 21], [562, 371, 634, 414, 18], [269, 337, 347, 323, 21], [26, 323, 94, 384, 25], [623, 452, 705, 449, 18], [725, 527, 769, 453, 20], [11, 542, 105, 509, 20], [365, 402, 427, 466, 19], [383, 289, 471, 257, 23], [745, 308, 855, 312, 19], [20, 48, 98, 37, 22], [623, 63, 676, 117, 21]] },
};
/** The heap from back to front: how many grains, how far down, and the gap between them. */
const ROWS = [[2, 76, 66], [4, 108, 67], [5, 146, 68], [4, 186, 70]];
/** Pods are thin, so it takes more of them, lying closer, to make a heap of the same size. */
const POD_ROWS = [[2, 68, 62], [3, 92, 72], [4, 116, 70], [5, 142, 62], [5, 168, 62], [4, 194, 68]];

/** Repeatable "random", so the pictures come out the same on every run. */
function generator(seed) { let a = seed; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 2 ** 32; }; }

/** Lit from the upper left and falling away at the rim, so a grain cut from a flat photograph looks round again. */
async function round(grain, depth) {
  const { width, height } = await sharp(grain).metadata();
  const shade = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><radialGradient id="g" cx=".42" cy=".34" r=".72"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset=".62" stop-color="#0d0802" stop-opacity="0"/><stop offset="1" stop-color="#0d0802" stop-opacity="${depth}"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`;
  return sharp(grain).composite([{ input: Buffer.from(shade), blend: "atop" }]).png().toBuffer();
}

async function cut(photo, [x, y, rx, ry]) {
  const pad = 2, left = Math.round(x - rx - pad), top = Math.round(y - ry - pad), width = Math.round(2 * (rx + pad)), height = Math.round(2 * (ry + pad));
  const mask = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><ellipse cx="${width / 2}" cy="${height / 2}" rx="${rx * 0.95}" ry="${ry * 0.95}"/></svg>`;
  const grain = await sharp(photo).extract({ left, top, width, height }).ensureAlpha().composite([{ input: Buffer.from(mask), blend: "dest-in" }]).png().toBuffer();
  return round(await sharp(grain).resize(GRAIN, GRAIN, { fit: "inside", kernel: "lanczos3" }).png().toBuffer(), 0.5);
}

async function cutPod(photo, [x1, y1, x2, y2, half]) {
  const length = Math.hypot(x2 - x1, y2 - y1), angle = Math.atan2(y2 - y1, x2 - x1), points = [];
  const at = (t, side) => { const w = half * Math.sin(Math.PI * t) ** 0.62 * side; return [x1 + (x2 - x1) * t - Math.sin(angle) * w, y1 + (y2 - y1) * t + Math.cos(angle) * w]; };
  for (let i = 0; i <= 24; i++) points.push(at(i / 24, 1));
  for (let i = 24; i >= 0; i--) points.push(at(i / 24, -1));
  const xs = points.map(([x]) => x), ys = points.map(([, y]) => y), left = Math.floor(Math.min(...xs)) - 1, top = Math.floor(Math.min(...ys)) - 1;
  const { width: w, height: h } = await sharp(photo).metadata();
  const width = Math.min(w - left, Math.ceil(Math.max(...xs)) + 2 - left), height = Math.min(h - top, Math.ceil(Math.max(...ys)) + 2 - top);
  const mask = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><path d="M${points.map(([x, y]) => `${(x - left).toFixed(1)} ${(y - top).toFixed(1)}`).join("L")}Z"/></svg>`;
  const pod = await sharp(photo).extract({ left, top, width, height }).ensureAlpha().composite([{ input: Buffer.from(mask), blend: "dest-in" }]).png().toBuffer();
  // Laid level first, so the heap decides how each one lies.
  const level = await sharp(pod).rotate(-angle * 180 / Math.PI, { background: "#0000" }).png().toBuffer();
  return round(await sharp(await sharp(level).trim().png().toBuffer()).resize({ width: Math.round(GRAIN * 1.5 * Math.min(1, Math.max(0.86, length / 100))) }).png().toBuffer(), 0.42);
}

for (const [name, crop] of Object.entries(CROPS)) {
  const grains = await Promise.all(crop.round ? crop.round.map((spot) => cut(crop.photo, spot)) : crop.pods.map((spot) => cutPod(crop.photo, spot)));
  const random = generator(name.length * 7919), layers = [];
  let next = 0;
  for (const [count, y, gap] of crop.pods ? POD_ROWS : ROWS) {
    const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => Math.abs(b - (count - 1) / 2) - Math.abs(a - (count - 1) / 2));
    for (const i of order) {
      const turn = crop.pods ? (random() - 0.5) * 110 : (random() - 0.5) * 50;
      const grain = await sharp(grains[next++ % grains.length]).rotate(turn, { background: "#0000" }).png().toBuffer();
      const { width, height } = await sharp(grain).metadata();
      const cx = WIDTH / 2 + (i - (count - 1) / 2) * gap + (random() - 0.5) * 8, cy = y + Math.abs(i - (count - 1) / 2) * 3 + (random() - 0.5) * 8;
      const left = Math.round(cx - width / 2), top = Math.round(cy - height / 2);
      // Each grain darkens those behind it, never the empty background.
      const alpha = await sharp(grain).extractChannel(3).linear(0.72).toBuffer();
      const shade = await sharp({ create: { width, height, channels: 3, background: "#140d05" } }).joinChannel(alpha).extend({ top: 10, bottom: 10, left: 10, right: 10, background: "#0000" }).png().toBuffer();
      layers.push({ input: await sharp(shade).blur(4).png().toBuffer(), left: left - 10, top: top - 15, blend: "atop" }, { input: grain, left, top });
    }
  }
  // Light from above: the foot of the heap falls into shade.
  const light = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset=".12" stop-color="#fff" stop-opacity=".10"/><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset=".92" stop-color="#0d0802" stop-opacity=".38"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`;
  const ground = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}"><filter id="b" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="7"/></filter><ellipse cx="200" cy="222" rx="140" ry="13" fill="#1a1208" opacity=".34" filter="url(#b)"/></svg>`;
  const stack = await sharp({ create: { width: WIDTH, height: HEIGHT, channels: 4, background: "#0000" } }).composite(layers).png().toBuffer();
  const heap = crop.tone ? await sharp(stack).modulate(crop.tone).png().toBuffer() : stack;
  const lit = await sharp(heap).composite([{ input: Buffer.from(light), blend: "atop" }]).png().toBuffer();
  const whole = await sharp(Buffer.from(ground)).composite([{ input: lit }]).png().toBuffer();
  const info = await sharp(whole).resize(264).webp({ quality: 82, alphaQuality: 90 }).toFile(`${ASSETS}${name}-heap.webp`);
  console.log(name, `${info.width}x${info.height}`, `${(info.size / 1024).toFixed(1)} KB`);
}
