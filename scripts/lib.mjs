// Shared helpers for the README pictures.
// The colours, shapes and blown-apart letters are the ones on https://jhezratolentino.dev
// (components/front and lib/front in Romeo-04/portfolio-website).
import { readFileSync } from "node:fs";

// The outlines of the capital letters in Lilita One, and letter widths, per 1000 units.
const { letters: LETTERS, widths: WIDTHS } = JSON.parse(readFileSync(new URL("letters.json", import.meta.url), "utf8"));

export const C = {
  red: "#f5330f",
  deep: "#c91c04",
  ink: "#220c04",
  roast: "#2a0f06",
  foam: "#fff1da",
  paper: "#fff8ea",
  honey: "#ffb81c",
  ube: "#5b2bc2",
  pandan: "#07753f",
  berry: "#ff7fa8",
  lemon: "#ffe14d",
  caramel: "#ff8a1f",
};

/** Cut-out colours: the paper, and the text that stays readable on it. */
export const PAPERS = {
  red: [C.red, C.ink],
  ube: [C.ube, C.foam],
  pandan: [C.pandan, C.foam],
  berry: [C.berry, C.ink],
  lemon: [C.lemon, C.ink],
  roast: [C.roast, C.foam],
  caramel: [C.caramel, C.ink],
  honey: [C.honey, C.ink],
  foam: [C.paper, C.ink],
};

// ---------- text ----------
// family -> Google Fonts css2 query
const FAMILIES = {
  lilita: { name: "Lilita One", q: "Lilita+One", fallback: "'Arial Rounded MT Bold', sans-serif" },
  varela: { name: "Varela Round", q: "Varela+Round", fallback: "'Segoe UI', sans-serif" },
  courier: { name: "Courier Prime", q: "Courier+Prime:wght@700", fallback: "'Courier New', monospace" },
};
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

// Subset a Google font down to exactly the glyphs an SVG uses, inline as base64 woff2.
async function fontFace(key, text) {
  const { name, q } = FAMILIES[key];
  const chars = [...new Set(text + " ")].sort().join("");
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${q}&text=${encodeURIComponent(chars)}`, { headers: { "User-Agent": UA } })).text();
  const src = css.match(/url\(([^)]+)\)/)?.[1];
  if (!src) throw new Error(`No font file for ${name}`);
  const file = Buffer.from(await (await fetch(src, { headers: { "User-Agent": UA } })).arrayBuffer());
  return `@font-face{font-family:'${name}';src:url(data:font/woff2;base64,${file.toString("base64")}) format('woff2')}`;
}

const decode = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Text elements name their font with class f-lilita, f-varela or f-courier. */
async function embedFonts(body) {
  const used = {};
  for (const [, key, text] of body.matchAll(/<text[^>]*class="f-(\w+)"[^>]*>([^<]*)</g)) used[key] = (used[key] ?? "") + decode(text);
  const faces = await Promise.all(Object.entries(used).map(([key, text]) => fontFace(key, text)));
  return faces.join("") + Object.keys(used).map((key) => `.f-${key}{font-family:'${FAMILIES[key].name}',${FAMILIES[key].fallback}}`).join("");
}

export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/'/g, "&apos;");
const n1 = (v) => String(Math.round(v * 10) / 10);

export function text(x, y, s, { f = "varela", size = 20, fill = C.ink, anchor = "start", ls = 0 } = {}) {
  return (
    `<text x="${n1(x)}" y="${n1(y)}" class="f-${f}" font-size="${n1(size)}" fill="${fill}"` +
    `${anchor === "start" ? "" : ` text-anchor="${anchor}"`}${ls ? ` letter-spacing="${ls}"` : ""}>${esc(s)}</text>`
  );
}

export function widthOf(s, f, size) {
  if (f === "courier") return s.length * size * 0.6;
  return ([...s].reduce((sum, c) => sum + (WIDTHS[f][c] ?? 600), 0) * size) / 1000;
}

export function wrap(s, f, size, width) {
  const lines = [];
  let line = "";
  for (const word of s.split(/ (?![·–] )/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && widthOf(next, f, size) > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  return line ? [...lines, line] : lines;
}

/** The same number of lines as wrap(), with lines of about the same length. */
export function balance(s, f, size, width) {
  const lines = wrap(s, f, size, width);
  for (let w = width; w > width / 2; w -= 6) {
    const next = wrap(s, f, size, w);
    if (next.length > lines.length) break;
    lines.splice(0, lines.length, ...next);
  }
  return lines;
}

// ---------- shapes ----------
const TAU = Math.PI * 2;

/** A repeatable random source: the same seed gives the same numbers. */
export function seeded(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const polar = (angle, radius) => [50 + Math.cos(angle) * radius, 50 + Math.sin(angle) * radius];
const at = (p) => `${n1(p[0])},${n1(p[1])}`;

function smooth(points) {
  const middle = (i) => {
    const a = points[i % points.length];
    const b = points[(i + 1) % points.length];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  return `M${at(middle(0))}${points.map((_, i) => `Q${at(points[(i + 1) % points.length])} ${at(middle(i + 1))}`).join("")}Z`;
}

/** The die-cut shapes, in a 100 by 100 box. */
export function cutoutPath(shape, seed = 1) {
  const random = seeded(seed);
  const points = [];
  if (shape === "cup") return "M9 5H91Q95 5 95 10V17Q95 20 91 20L84 92Q83 97 78 97H22Q17 97 16 92L9 20Q5 20 5 17V10Q5 5 9 5Z";
  if (shape === "scallop") for (let i = 0; i < 28; i++) points.push(polar((i / 28) * TAU, i % 2 ? 40 : 50));
  if (shape === "blob") for (let i = 0; i < 9; i++) points.push(polar((i / 9) * TAU, 46 + random() * 7));
  if (shape === "splat")
    for (let i = 0; i < 11; i++) {
      const a = ((i + (random() - 0.5) * 0.3) / 11) * TAU;
      const tip = 45 + random() * 7;
      points.push(polar(a - 0.21, 39), polar(a - 0.07, tip), polar(a + 0.07, tip), polar(a + 0.21, 39));
    }
  if (shape === "burst") {
    for (let i = 0; i < 30; i++) points.push(polar((i / 30) * TAU, i % 2 ? 40 : 49 - random() * 3));
    return `M${points.map(at).join("L")}Z`;
  }
  return smooth(points);
}

/** A flood of paint with a straight top, and drips at the bottom that run over the page. */
export function floodPath(width, height, seed, drip = 46, radius = 22) {
  const random = seeded(seed);
  const edge = height - drip;
  let x = width;
  let d = `M0 ${radius}Q0 0 ${radius} 0H${width - radius}Q${width} 0 ${width} ${radius}V${edge}`;
  while (x > 0) {
    let w = 24 + random() * 46;
    const gap = 16 + random() * 30;
    if (x - w - gap < 30) w = x;
    const r = Math.min(w / 2, drip * 0.7);
    const long = Math.min(drip - r, random() < 0.4 ? 14 + random() * drip * 0.7 : 2 + random() * 9);
    d += `V${n1(edge + long)}a${n1(w / 2)} ${n1(r)} 0 0 1 ${n1(-w)} 0V${edge}`;
    x -= w;
    if (x <= 0) break;
    d += `a${n1(gap / 2)} ${n1(Math.min(gap / 2, 14))} 0 0 0 ${n1(-gap)} 0`;
    x -= gap;
  }
  return `${d}Z`;
}

/** An uneven comic splash around a point. */
export function splash(cx, cy, rx, ry, seed, spikes = 13) {
  const random = seeded(seed);
  const bend = (p, q) => [(p[0] + q[0]) * 0.45 + cx * 0.1, (p[1] + q[1]) * 0.45 + cy * 0.1];
  let d = "";
  let last;
  for (let i = 0; i < spikes; i++) {
    const a = ((i + (random() - 0.5) * 0.45) / spikes) * TAU;
    const b = ((i + 0.5) / spikes) * TAU;
    const far = 0.72 + random() * 0.38;
    const tip = [cx + Math.cos(a) * rx * far, cy + Math.sin(a) * ry * far];
    const near = [cx + Math.cos(b) * rx * 0.5, cy + Math.sin(b) * ry * 0.5];
    d += `${last ? `Q${at(bend(last, tip))} ` : "M"}${at(tip)}Q${at(bend(tip, near))} ${at(near)}`;
    last = near;
  }
  return `${d}Z`;
}

/**
 * A word set letter by letter, like the big words on the site: each letter is
 * stretched to fill its box, and grows and leans outward away from the middle.
 */
export function bigWord(word, { x, y, w, h, fill, outline = 0, gap, lean = 5, seed = 0 }) {
  const chars = [...word];
  const space = w * 0.008;
  const ink = (c) => LETTERS[c].box[2] - LETTERS[c].box[0];
  const gapWidth = gap?.width ?? 0;
  const scale = (w - gapWidth - space * (chars.length - 1)) / chars.reduce((sum, c) => sum + ink(c), 0);
  let left = x;
  return chars
    .map((c, i) => {
      if (gap && i === gap.after) left += gapWidth;
      const { box, d } = LETTERS[c];
      const width = ink(c) * scale;
      const side = ((left + width / 2 - x) / w) * 2 - 1;
      const tall = h * (0.74 + 0.3 * Math.abs(side) ** 1.3);
      const top = y + (h - tall) / 2 + (((i * 37 + seed * 11) % 7) - 3) * h * 0.008;
      const sy = tall / (box[3] - box[1]);
      const path = d
        .map(([op, ...v]) => op + v.map((n, k) => n1(k % 2 ? (box[3] - n) * sy - tall / 2 : (n - box[0]) * scale - width / 2)).join(" "))
        .join("");
      const tilt = side * lean + (((i * 53 + seed * 7) % 5) - 2) * 1.1;
      const at = `translate(${n1(left + width / 2)} ${n1(top + tall / 2)}) rotate(${n1(tilt)})`;
      left += width + space;
      const stroke = outline ? ` stroke="${C.ink}" stroke-width="${outline}" stroke-linejoin="round" paint-order="stroke"` : "";
      return `<g transform="${at}"><path class="letter" style="animation-delay:${n1(-((i * 1.7) % 5))}s" d="${path}" fill="${fill}"${stroke}/></g>`;
    })
    .join("");
}

/** Printed dots that fade out towards the middle. */
export function halftone(id, width, height, colour, size = 26) {
  return (
    `<defs><pattern id="${id}p" width="${size}" height="${size}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
    `<circle cx="${size / 2}" cy="${size / 2}" r="${n1(size * 0.3)}" fill="${colour}"/></pattern>` +
    `<radialGradient id="${id}g" cx=".5" cy=".5" r=".72"><stop offset=".25" stop-color="#000"/><stop offset=".95" stop-color="#fff"/></radialGradient>` +
    `<mask id="${id}m"><rect width="${width}" height="${height}" fill="url(#${id}g)"/></mask></defs>` +
    `<rect width="${width}" height="${height}" fill="url(#${id}p)" mask="url(#${id}m)"/>`
  );
}

// ---------- the file ----------
/** Letters breathe slowly. Nothing moves for people who ask for less motion. */
const MOTION = `.letter{animation:sway 5s ease-in-out infinite;transform-origin:0 0}@keyframes sway{50%{transform:rotate(1.6deg) scale(1.018)}}`;

export async function svg({ w, h, body, css = "", title }) {
  const fonts = await embedFonts(body);
  const still = "@media (prefers-reduced-motion:reduce){*{animation:none!important}}";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n1(w)}" height="${n1(h)}" viewBox="0 0 ${n1(w)} ${n1(h)}" role="img" aria-label="${esc(title)}">` +
    `<title>${esc(title)}</title><style>${fonts}${body.includes('class="letter"') ? MOTION : ""}${css}${still}</style>${body}</svg>`
  );
}
