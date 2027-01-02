// Draws the pictures in /assets in the look of https://jhezratolentino.dev.
// Run: node scripts/build-static.mjs [name ...]
// Every picture with text has a second version for phones, with larger text.
// The bean pictures in scripts/art are captures of the site's own 3D beans.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { C, PAPERS, bigWord, cutoutPath, floodPath, halftone, splash, svg, text, widthOf, wrap, balance } from "./lib.mjs";

const OUT = new URL("../assets/", import.meta.url);
await mkdir(OUT, { recursive: true });
const only = process.argv.slice(2);

/** `draw` gets true for the phone version. */
async function save(name, draw, { phone = true } = {}) {
  if (only.length && !only.includes(name)) return;
  for (const small of phone ? [false, true] : [false]) {
    const file = `${name}${small ? "-phone" : ""}.svg`;
    const out = await svg(await draw(small));
    await writeFile(new URL(file, OUT), out);
    console.log(`assets/${file}  ${Math.round(out.length / 1024)} KB`);
  }
}

// ---------- pieces ----------
const art = {};
for (const name of ["hero", "hero-phone", "mosquito", "sunset", "bottle", "firefly", "three", "loose"])
  art[name] = `data:image/webp;base64,${(await readFile(new URL(`art/${name}.webp`, import.meta.url))).toString("base64")}`;

const image = (name, x, y, w, h, extra = "") => `<image href="${art[name]}" x="${x}" y="${y}" width="${w}" height="${h}" ${extra}/>`;

/** A flood of colour with printed dots, and everything that stays inside it. */
function flood(w, h, { fill, dots, seed }, inside) {
  return (
    `<defs><clipPath id="flood"><path d="${floodPath(w, h, seed)}"/></clipPath></defs>` +
    `<g clip-path="url(#flood)"><rect width="${w}" height="${h}" fill="${fill}"/>${halftone("dots", w, h, dots)}${inside}</g>`
  );
}

/**
 * Loose beans, drawn 1200 by 760. `show` is how far down they go, and `from` skips the top of the drawing.
 * A taller picture repeats the drawing, turned over each time, so that no bean grows large and hides a letter.
 */
const beans = (w, h, { flip = false, show = h, from = 0 } = {}) => {
  const move = flip ? `translate(${w} 0) scale(-1 1)` : "";
  let more = "";
  for (let i = 1; i * 760 - from < show; i++)
    more += `<use href="#loose" transform="${i % 2 ? `translate(${w} ${i * 760}) scale(-1 1)` : `translate(0 ${i * 760})`}"/>`;
  return `<svg width="${w}" height="${show}"><g transform="${move}"><g transform="translate(0 ${-from})">${image("loose", 0, 0, 1200, 760, 'id="loose"')}${more}</g></g></svg>`;
};

/**
 * An order ticket with a torn bottom edge. Blocks are [kind, ...values]:
 * small, head, body, row, list, gap and button. Returns the drawing and its height.
 */
function ticket({ x, y, w, paper, tilt = 0, k = 1, clip, blocks }) {
  const [fill, ink] = PAPERS[paper];
  const mark = { roast: C.honey, ube: C.honey, pandan: C.lemon }[paper] ?? C.deep;
  const pad = 28 * k;
  const inner = w - pad * 2;
  let top = pad * 0.85;
  let out = "";
  const line = (s, f, size, { colour = ink, left = 0, step = 1.28 } = {}) => {
    for (const l of (f === "varela" ? wrap : balance)(s, f, size, inner - left)) {
      top += size * step;
      out += text(pad + left, top - size * (step - 1), l, { f, size, fill: colour });
    }
  };
  for (const [kind, ...v] of blocks) {
    if (kind === "gap") top += v[0] * k;
    if (kind === "small") line(v[0], "courier", 18.5 * k, { colour: v[1] ?? ink });
    if (kind === "head") line(v[0], "lilita", (v[1] ?? 31) * k, { step: 1.14, colour: v[2] ?? ink });
    if (kind === "body") line(v[0], "varela", 20 * k, { step: 1.36 });
    if (kind === "list")
      for (const item of v[0]) {
        top += 7 * k;
        const middle = top + 17 * k;
        out += `<ellipse cx="${pad + 6 * k}" cy="${middle}" rx="${5 * k}" ry="${7.5 * k}" fill="${mark}" transform="rotate(28 ${pad + 6 * k} ${middle})"/>`;
        line(item, "varela", 20 * k, { left: 23 * k, step: 1.34 });
      }
    if (kind === "pair") {
      line(v[0], "lilita", 21 * k, { step: 1.2 });
      line(v[1], "varela", 18.5 * k, { step: 1.3 });
      top += 9 * k;
    }
    if (kind === "row") {
      const size = 19.5 * k;
      const [label, value] = v;
      const labelWidth = widthOf(label, "courier", size);
      const room = inner - labelWidth - 34 * k;
      const fits = widthOf(value, "courier", size) <= room;
      const lines = fits ? [value] : wrap(value, "courier", size, inner * 0.94);
      top += size * 1.55;
      const base = top - size * 0.35;
      out += text(pad, base, label, { f: "courier", size, fill: ink });
      const end = fits ? pad + inner - widthOf(value, "courier", size) - 8 * k : pad + inner;
      out += `<path d="M${pad + labelWidth + 8 * k} ${base - 3 * k}H${end}" stroke="${ink}" stroke-width="${2 * k}" stroke-dasharray="${2 * k} ${4 * k}" opacity=".6"/>`;
      lines.forEach((l, i) => {
        if (!fits) top += size * 1.25;
        out += text(pad + inner, fits ? base : top - size * 0.35, l, { f: "courier", size, fill: ink, anchor: "end" });
      });
    }
    if (kind === "button") {
      const size = 23 * k;
      const [label, colour] = v;
      const width = widthOf(label, "lilita", size) + 46 * k;
      const height = 50 * k;
      top += 14 * k;
      out += `<rect x="${pad}" y="${top}" width="${width}" height="${height}" rx="${20 * k}" fill="${PAPERS[colour][0]}"/>`;
      out += text(pad + width / 2, top + height * 0.66, label, { f: "lilita", size, fill: PAPERS[colour][1], anchor: "middle" });
      top += height;
    }
  }
  const h = top + pad;
  const teeth = Math.round(w / (17 * k));
  const tooth = w / teeth;
  const r = 12 * k;
  let d = `M0 ${r}Q0 0 ${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h}`;
  for (let i = 0; i < teeth; i++) d += `l${-tooth / 2} ${9 * k}l${-tooth / 2} ${-9 * k}`;
  const held = clip ? `<rect x="${w / 2 - 27}" y="-20" width="54" height="34" rx="6" fill="${clip}"/>` : "";
  return { h: h + 9 * k, art: `<g transform="translate(${x} ${y}) rotate(${tilt} ${w / 2} ${clip ? 0 : h / 2})"><path d="${d}Z" fill="${fill}"/>${out}${held}</g>` };
}

/** A die-cut sticker with a pale edge, and a big and a small line on it. */
function sticker({ x, y, size, shape, paper, seed = 3, tilt = 0, big, small, edge = C.foam, bigSize = 0.3 }) {
  const [fill, ink] = PAPERS[paper];
  const path = cutoutPath(shape, seed);
  const scale = size / 100;
  const lines = [].concat(big);
  const width = { cup: 66, burst: 66, splat: 70 }[shape] ?? 76;
  const fs = Math.min(bigSize * 100, ...lines.map((l) => (width / widthOf(l, "lilita", 1))));
  const notes = small ? wrap(small, "courier", 9.6, width) : [];
  const total = lines.length * fs * 0.95 + notes.length * 10.5;
  let at = 50 - total / 2 + (shape === "cup" ? 5 : 0);
  let out = "";
  for (const l of lines) out += text(50, (at += fs * 0.95) - fs * 0.18, l, { f: "lilita", size: fs, fill: ink, anchor: "middle" });
  for (const l of notes) out += text(50, (at += 10.5) - 1.5, l, { f: "courier", size: 9.6, fill: ink, anchor: "middle" });
  return (
    `<g transform="translate(${x} ${y}) rotate(${tilt} ${size / 2} ${size / 2}) scale(${scale})">` +
    `<path d="${path}" transform="translate(1.5 3)" fill="${C.ink}" stroke="${C.ink}" stroke-width="7" stroke-linejoin="round" opacity=".22"/>` +
    `<path d="${path}" fill="${fill}" stroke="${edge}" stroke-width="7" stroke-linejoin="round" paint-order="stroke"/>${out}</g>`
  );
}

/** The cup shakes a little: the contents are under pressure. */
const CUP = ".cup{animation:shake 2.8s ease-in-out infinite;transform-origin:50% 80%}@keyframes shake{0%,70%,100%{transform:none}76%{transform:rotate(-.5deg)}82%{transform:rotate(.6deg)}88%{transform:rotate(-.4deg)}94%{transform:rotate(.3deg)}}";

// ---------- the top: the cup blows up ----------
await save("hero", (phone) => {
  const title = "Jhez Café: a coffee cup explodes. Jhezra A. Tolentino, AI Engineer";
  const look = { fill: C.red, dots: "#d42205", seed: 11 };
  const name = {
    paper: "roast",
    blocks: [
      ["head", "Jhezra A. Tolentino", 42],
      ["gap", 4],
      ["head", "AI Engineer", 27, C.honey],
      ["gap", 2],
      ["small", "Computer Science, FEU Tech"],
      ["gap", 8],
      ["body", "I build AI that people can check: forecasting models, on-device search and guardrails for coding agents."],
    ],
  };
  const order = {
    paper: "foam",
    blocks: [
      ["small", "Next up", C.deep],
      ["head", "IT intern at Procter & Gamble, GBS", 23],
      ["gap", 9],
      ["small", "Exploring", C.deep],
      ["head", "On-device retrieval and agent guardrails", 23],
      ["gap", 9],
      ["small", "Looking for", C.deep],
      ["head", "AI engineering internships and research roles", 23],
    ],
  };
  if (!phone) {
    const w = 1200, h = 868;
    const body = flood(w, h, look,
      `<path d="${splash(590, 430, 620, 500, 23)}" fill="${C.caramel}"/>` +
      bigWord("JHEZCAFÉ", { x: 30, y: 26, w: 1140, h: 400, fill: C.foam, outline: 17, gap: { after: 4, width: 300 } }) +
      image("hero", 0, 0, 1200, 680, 'class="cup"'));
    return { w, h, title, css: CUP, body: body + ticket({ x: 36, y: 446, w: 400, tilt: -3, ...name }).art + ticket({ x: 806, y: 492, w: 362, tilt: 2.5, ...order }).art };
  }
  const w = 600;
  const a = ticket({ x: 26, y: 672, w: 548, tilt: -1.5, k: 1.3, ...name });
  const b = ticket({ x: 30, y: 672 + a.h + 16, w: 540, tilt: 1.2, k: 1.3, ...order });
  const h = 672 + a.h + b.h + 90;
  const body = flood(w, h, look,
    `<path d="${splash(310, 430, 420, 420, 23)}" fill="${C.caramel}"/>` +
    bigWord("JHEZ", { x: 22, y: 20, w: 556, h: 190, fill: C.foam, outline: 12, lean: 4 }) +
    bigWord("CAFÉ", { x: 22, y: 214, w: 556, h: 190, fill: C.foam, outline: 12, lean: 4, seed: 1 }) +
    image("hero-phone", -60, 16, 720, 855, 'class="cup"'));
  return { w, h, title, css: CUP, body: body + a.art + b.art };
});

// ---------- a title over a flood ----------
const TITLES = [
  ["title-barista", "BARISTA", { fill: C.honey, dots: "#f79a00", seed: 5 }, C.deep, {}],
  ["title-specials", "SPECIALS", { fill: C.red, dots: "#d42205", seed: 31 }, C.lemon, { flip: true }],
  ["title-grind", "DAILYGRIND", { fill: C.caramel, dots: "#f07400", seed: 47 }, C.roast, { from: 400 }],
];
for (const [name, word, look, letters, beanLook] of TITLES)
  await save(name, (phone) => {
    const [w, h] = phone ? [600, 232] : [1200, 330];
    const two = word === "DAILYGRIND";
    const gap = two ? { after: 5, width: w * 0.035 } : undefined;
    const box = phone ? { x: 24, y: 22, w: 552, h: 145 } : { x: 44, y: 32, w: 1112, h: 220 };
    return { w, h, title: two ? "Daily grind" : word[0] + word.slice(1).toLowerCase(), body: flood(w, h, look, bigWord(word, { ...box, fill: letters, gap }) + beans(w, h, beanLook)) };
  });

// ---------- the barista's stamps ----------
await save("stamps", (phone) => {
  const all = [
    { big: "3.8", small: "GPA", shape: "splat", paper: "red", bigSize: 0.4 },
    { big: "DOST-SEI", small: "Scholar", shape: "scallop", paper: "lemon" },
    { big: ["University", "Elite"], small: "Scholar", shape: "burst", paper: "berry" },
    { big: ["Gold", "Dean’s List"], small: "Every term", shape: "blob", paper: "honey" },
    { big: "CS ’27", small: "FEU Tech", shape: "scallop", paper: "pandan" },
    { big: "Champion", small: "PJDSC 2026", shape: "splat", paper: "ube" },
    { big: "ED3N", small: "SWE intern, 2026", shape: "cup", paper: "caramel" },
  ];
  const tilts = [-8, 5, -4, 7, -6, 4, -5];
  const size = phone ? 178 : 152;
  const place = (i) => (phone ? (i < 4 ? [8 + i * 145, 14] : [80 + (i - 4) * 150, 178]) : [14 + i * 170, 16 + (i % 2) * 14]);
  const small = phone ? 146 : size;
  return {
    w: phone ? 600 : 1200,
    h: phone ? 345 : 200,
    title: "The barista’s stamps",
    body: all.map((s, i) => sticker({ x: place(i)[0], y: place(i)[1], size: small, tilt: tilts[i], seed: 5 + i, ...s })).join(""),
  };
});

// ---------- ingredients ----------
// [skill, where it was used]
const SKILLS = [
  ["ML and retrieval: the house specialty", C.honey, [
    ["PyTorch", "KitaKo"], ["SigLIP-2 + LoRA", "KitaKo"], ["Model evaluation", "KitaKo"], ["HNSW vector search", "KitaKo"], ["ONNX + INT8", "KitaKo"],
    ["LightGBM", "EpiLag-PH"], ["Conformal prediction", "EpiLag-PH"], ["SHAP", "EpiLag-PH"],
  ]],
  ["LLMs and agents: with the safety on", C.berry, [
    ["System-prompt design", "ED3N"], ["Agent instructions", "ED3N"], ["Agent guardrails", "ED3N"], ["AI-assisted dev", "ED3N"], ["Knowledge graphs", "Archeon"], ["Cognee", "Archeon"],
  ]],
  ["Software: how people reach it", C.foam, [
    ["Python", "EpiLag-PH"], ["FastAPI", "ED3N"], ["TypeScript", "Kislap"], ["React", "Kislap"], ["Next.js", "CS Expo"], ["SQL + Supabase", "CS Expo"], ["Flutter + Dart", "KitaKo"], ["C++", "KitaKo"],
  ]],
];
await save("ingredients", (phone) => {
  const w = phone ? 600 : 1200;
  const pad = phone ? 30 : 52;
  const size = phone ? 38 : 43;
  const note = phone ? 20 : 18.5;
  let y = phone ? 190 : 290;
  let out = "";
  for (const [label, colour, items] of SKILLS) {
    out += text(pad, (y += phone ? 34 : 30), label, { f: "courier", size: phone ? 22 : 20, fill: C.foam });
    let x = pad;
    y += size * 1.2;
    for (const [skill, where] of items) {
      const width = widthOf(skill, "lilita", size);
      const all = width + 9 + widthOf(where, "courier", note);
      if (x > pad && x + all > w - pad) {
        x = pad;
        y += size * 1.24;
      }
      out += text(x, y, skill, { f: "lilita", size, fill: colour }) + text(x + width + 9, y, where, { f: "courier", size: note, fill: C.caramel });
      x += all + (phone ? 26 : 34);
    }
    y += 34;
  }
  const h = y + 66;
  const title = bigWord("INGREDIENTS", phone ? { x: 22, y: 24, w: 556, h: 138, fill: C.red } : { x: 44, y: 34, w: 1112, h: 212, fill: C.red });
  return { w, h, title: "Ingredients: the skills, each with the project that used it", body: flood(w, h, { fill: C.roast, dots: "#4a1f0d", seed: 3 }, title + beans(w, h, { show: phone ? 190 : 285, from: 220 })) + out };
});

// ---------- signature drinks ----------
const DRINKS = [
  {
    id: "epilag", word: "EPILAG", letters: C.red, look: { fill: C.foam, dots: "#ffd495", seed: 7 }, paper: "roast", button: ["Open app", "red"],
    art: ["mosquito", 760 / 810], role: "Team lead and ML engineer",
    head: "Forecasts dengue 2–8 weeks ahead across the Philippines, then tells health offices what to do.",
    rows: [["2019 outbreaks flagged", "30 of 32"], ["Head start", "4 weeks"], ["Error vs. baseline", "32–70% lower"], ["PJDSC 2026", "Champion"]],
    stack: "Python · LightGBM · SHAP · JavaScript · Three.js",
  },
  {
    id: "kitako", word: "KITAKO", letters: C.honey, look: { fill: C.ube, dots: "#4719a6", seed: 13 }, paper: "berry", button: ["See KitaKo", "red"],
    art: ["sunset", 860 / 635], role: "Thesis lead, model and ANN indexing",
    head: "Photo search that speaks Taglish and runs entirely on the phone.",
    rows: [["Right photo first", "0.27 to 0.41"], ["In Filipino", "0.10 to 0.34"], ["Search 11K photos", "353 ms"], ["Text encoder", "1.08 GB to 273 MB"]],
    stack: "PyTorch · Flutter · ONNX · C++ · SigLIP-2 · LoRA",
    search: "sunset sa beach",
    wins: [
      { big: "1st", small: "Most Innovative", shape: "splat", paper: "honey", bigSize: 0.34 },
      { big: "3rd", small: "Overall Best Thesis", shape: "scallop", paper: "foam", bigSize: 0.34, edge: C.red },
      { big: ["Best", "Thesis"], small: "Algorithms", shape: "burst", paper: "caramel", bigSize: 0.24 },
    ],
  },
  {
    id: "tessera", word: "TESSERA", letters: C.lemon, look: { fill: C.pandan, dots: "#056033", seed: 19 }, paper: "foam", button: ["Open app", "lemon"],
    art: ["bottle", 777 / 866], role: "Developer",
    head: "Turns a photo of medicine bottles into a ranked list of interaction risks.",
    rows: [["Each risk links to", "its FDA label"], ["When it is unsure", "it asks"]],
    stack: "Python · FastAPI · React Native · Expo · NVIDIA Nemotron",
  },
  {
    id: "kislap", word: "KISLAP", letters: C.deep, look: { fill: C.honey, dots: "#f79a00", seed: 29 }, paper: "ube", button: ["Play Kislap", "honey"],
    art: ["firefly", 860 / 705], role: "Lead developer, team of 4",
    head: "A free reading game for Filipino children. It listens, and their voice never leaves the device.",
    rows: [["For", "Grades 1–3"], ["Listens with", "a speech model in the browser"]],
    stack: "Transformers.js · React · TypeScript · Vite · PWA",
  },
];
for (const [i, d] of DRINKS.entries())
  await save(`drink-${d.id}`, (phone) => {
    const right = i % 2 === 1; // the word and the ticket stand on the right
    const blocks = [["small", `Signature drink No. ${i + 1}`], ["gap", 4], ["head", d.head], ["gap", 4], ["small", d.role], ["gap", 8], ...d.rows.map((r) => ["row", ...r]), ["gap", 10], ["small", d.stack], ["button", ...d.button]];
    const [name, ratio] = d.art;
    const pill = (x, y, k) => `<rect x="${x}" y="${y}" width="${330 * k}" height="${54 * k}" rx="${27 * k}" fill="${C.paper}"/><circle cx="${x + 32 * k}" cy="${y + 25 * k}" r="${9 * k}" fill="none" stroke="${C.ink}" stroke-width="${4 * k}"/><path d="M${x + 39 * k} ${y + 32 * k}l${8 * k} ${8 * k}" stroke="${C.ink}" stroke-width="${4.5 * k}" stroke-linecap="round"/>${text(x + 60 * k, y + 35 * k, d.search, { size: 23 * k })}`;
    const wins = (x, y, size, step) => d.wins.map((s, n) => sticker({ x: x + n * step, y: y + (n % 2) * 8, size, tilt: [-7, 5, -4][n], seed: 83 + n, ...s })).join("");
    const title = `${d.word}: ${d.head}`;
    if (!phone) {
      const w = 1200;
      const t = ticket({ x: right ? 618 : 42, y: 236, w: 540, tilt: right ? 1.4 : -1.4, paper: d.paper, blocks });
      const h = Math.max(236 + t.h + 78, 690);
      const aw = { mosquito: 480, sunset: 530, bottle: 440, firefly: 540 }[name];
      const ah = aw / ratio;
      const middle = (h - 46) / 2;
      const ax = { mosquito: 664, sunset: 42, bottle: 700, firefly: 36 }[name];
      const ay = d.search ? 112 : middle - ah / 2 + 12;
      const word = { x: right ? 560 : 34, y: 30, w: right ? 604 : 640, h: 214, fill: d.letters, seed: i };
      const extra = d.search ? pill(70, 40, 1) + wins(60, ay + ah + 8, 148, 168) : "";
      return { w, h, title, css: CUP, body: flood(w, h, d.look, bigWord(d.word, word) + beans(w, h, { flip: right, from: i > 1 ? 60 : 0 }) + image(name, ax, ay, aw, ah)) + extra + t.art };
    }
    const w = 600;
    const aw = { mosquito: 400, sunset: 500, bottle: 380, firefly: 470 }[name];
    const ah = aw / ratio;
    const ay = d.search ? 236 : 176;
    const ty = ay + ah + (d.search ? 192 : 14);
    const t = ticket({ x: 24, y: ty, w: 552, tilt: right ? 0.8 : -0.8, k: 1.28, paper: d.paper, blocks });
    const h = ty + t.h + 74;
    const extra = d.search ? pill(50, 172, 1.15) + wins(44, ay + ah + 12, 158, 176) : "";
    return { w, h, title, body: flood(w, h, d.look, bigWord(d.word, { x: 24, y: 24, w: 552, h: 146, fill: d.letters, seed: i, lean: 4 }) + beans(w, h, { flip: right, from: i > 1 ? 60 : 0 }) + image(name, (w - aw) / 2, ay, aw, ah)) + extra + t.art };
  });

// ---------- specials: a numbered sticker for each row of the table ----------
const SHAPES = ["splat", "cup", "blob", "burst", "scallop"];
const COLOURS = ["ube", "pandan", "caramel", "roast", "lemon", "pandan", "roast", "berry", "honey", "red", "ube"];
for (const [i, paper] of COLOURS.entries()) {
  const number = String(i + 5).padStart(2, "0");
  await save(`special-${number}`, () => ({
    w: 120, h: 120, title: `No. ${number}`,
    body: sticker({ x: 10, y: 8, size: 100, shape: SHAPES[i % 5], paper, seed: 9 + i, tilt: [-7, 5, -3, 8][i % 4], big: number, bigSize: 0.46 }),
  }), { phone: false });
}

// ---------- the roast log: tickets on a rail ----------
const JOBS = [
  ["Incoming IT Intern", "Procter & Gamble", "From January 2027", "honey", ["Joining Global Business Services (GBS)."]],
  ["Software Engineering Intern", "ED3N Ventures", "July 2026 – December 2026", "foam", [
    "Redesigned an AI agent’s onboarding prompt; 12 dissatisfied beta testers moved to full use.",
    "Built a FastAPI backend that connects agents to Telegram and WhatsApp, and grew its tests from 23 to 40.",
    "Wrote six agent instruction sets, plus guardrails for credentials, version control and regulated language.",
    "Built income verification and blind lender bidding for a pre-launch lending marketplace.",
  ]],
  ["Head of Development, Backend", "CS Expo 2026, FEU Tech", "September 2026 – November 2026", "berry", [
    "Led the backend team: modules, code review and branching rules.",
    "Built QR registration, and door scanners that catch duplicates offline.",
  ]],
  ["Lead Web Developer", "FEU Tech ACM Student Chapter", "August 2025 – August 2026", "caramel", [
    "Led beginner and junior developers who built the chapter website.",
    "Shipped the Next.js 14 merch shop that serves 400+ members.",
  ]],
  ["Director for Academics", "FEU Tech ACM Student Chapter", "August 2024 – August 2025", "ube", [
    "Ran review sessions and peer tutorials across cohorts.",
    "Designed and ran institute-wide competitions.",
  ]],
  ["BS Computer Science", "FEU Institute of Technology", "Class of 2027", "pandan", ["Software Engineering.", "GPA 3.8 out of 4.00."]],
];
await save("roast-log", (phone) => {
  const w = phone ? 600 : 1200;
  const slip = ([role, place, when, paper, notes], rest) =>
    ticket({ paper, clip: paper === "berry" || paper === "caramel" ? C.lemon : C.red, blocks: [["gap", 8], ["head", role, 27], ["gap", 5], ["small", place], ["small", when], ["gap", 4], ["list", notes]], ...rest });
  const rail = (y) => `<rect y="${y}" width="${w}" height="15" fill="#cbb9a8"/><rect y="${y}" width="${w}" height="5" fill="#f3e7da"/>`;
  let out = "";
  let y = phone ? 200 : 290;
  if (phone) {
    out += rail(y);
    for (const [i, job] of JOBS.entries()) {
      const t = slip(job, { x: 28, y: y + 14, w: 544, tilt: [0.8, -0.7, 0.6][i % 3], k: 1.28 });
      out += t.art;
      y += t.h + 36;
    }
  } else
    for (const [jobs, widths] of [[JOBS.slice(0, 3), [290, 470, 330]], [JOBS.slice(3), [370, 360, 360]]]) {
      let x = 30;
      let tallest = 0;
      out += rail(y);
      jobs.forEach((job, i) => {
        const t = slip(job, { x, y: y + 12, w: widths[i], tilt: [1.6, -0.9, 1.2][i] });
        out += t.art;
        x += widths[i] + 25;
        tallest = Math.max(tallest, t.h);
      });
      y += tallest + 54;
    }
  const h = y + 66;
  const gap = { after: 5, width: w * 0.035 };
  const title = bigWord("ROASTLOG", phone ? { x: 22, y: 24, w: 556, h: 138, gap, fill: C.caramel } : { x: 44, y: 34, w: 1112, h: 212, gap, fill: C.caramel });
  return { w, h, title: "Roast log: experience and education, as tickets on a rail", body: flood(w, h, { fill: C.roast, dots: "#4a1f0d", seed: 37 }, title + beans(w, h)) + out };
});

// ---------- the wall of fame ----------
const WINS = [
  ["Philippine Junior Data Science Challenge", "Led Team DiagNodes to the title with EpiLag-PH.", "foam"],
  ["National IT Skills Olympics", "Won the Quiz Bee.", "honey"],
  ["CyberXploit CTF", "Won FEU Tech’s Capture-the-Flag competition.", "foam"],
];
const PAPER_LISTS = [
  ["More wins", "roast", [
    ["1st Runner-Up", "GDG PUP SEEN CTF, 2026"], ["3rd Place", "P&G Next AIdeathon, 2026"], ["3rd Place", "OpenAI Campus Hackathon, 2026"],
    ["Top 10 Finalist", "CSSprint Hackathon, 2026"], ["Finalist", "Start-A-Ton 2026 and Algolympics 2025"],
    ["3rd Runner-Up", "First Gen Code Green, 2024"], ["3rd Placer", "Kode Kombat Subservience, 2023"],
  ]],
  ["Honors", "lemon", [
    ["DOST-SEI Scholar", "Science Education Institute, ongoing"], ["University Elite Scholar", "FEU Institute of Technology"], ["Gold Dean’s Lister", "Every term, 3.8 of 4.00 GPA"],
    ["Top Performing Student", "Rank 2, 3 and 8 across three years"], ["TOPCIT Level 3", "Competent, 2025"], ["DataCamp Scholar", "2024"],
  ]],
  ["Certificates", "ube", [
    ["GCI World 2026", "University of Tokyo, Matsuo-Iwasawa Lab"], ["AI Engineer for Data Scientists", "DataCamp"], ["Associate Data Analyst", "DataCamp"],
    ["IT Specialist: Python", "Certiport"], ["Project Management Ready", "PMI"], ["Cybersecurity Practitioner", "Palo Alto Networks, in progress"],
  ]],
];
await save("wall", (phone) => {
  const w = phone ? 600 : 1200;
  const k = phone ? 1.28 : 1;
  const bar = ([name, line, paper], x, y, width, tilt) => {
    const [fill, ink] = PAPERS[paper];
    const names = wrap(name, "lilita", 27 * k, width - 52);
    const lines = wrap(line, "varela", 19 * k, width - 52);
    const h = 30 + names.length * 31 * k + lines.length * 26 * k;
    return {
      h,
      art: `<g transform="translate(${x} ${y}) rotate(${tilt} ${width / 2} ${h / 2})"><rect width="${width}" height="${h}" rx="14" fill="${fill}"/>` +
        names.map((l, i) => text(26, 14 + (i + 0.8) * 31 * k, l, { f: "lilita", size: 27 * k, fill: ink })).join("") +
        lines.map((l, i) => text(26, 14 + names.length * 31 * k + (i + 0.8) * 26 * k, l, { size: 19 * k, fill: ink })).join("") + "</g>",
    };
  };
  let out = "";
  let y = phone ? 400 : 268;
  for (const [i, win] of WINS.entries()) {
    const b = bar(win, phone ? 24 : 520 + (i % 2) * 16, y, phone ? 552 : 626, [-1.2, 1, -0.7][i]);
    out += b.art;
    y += b.h + 16;
  }
  y = phone ? y + 20 : Math.max(y, 590) + 26;
  let tallest = 0;
  PAPER_LISTS.forEach(([name, paper, items], i) => {
    const t = ticket({ x: phone ? 24 : 30 + i * 385, y, w: phone ? 552 : 370, tilt: [-1, 0.8, -0.6][i], k, paper, blocks: [["head", name, 34], ["gap", 8], ...items.map((p) => ["pair", ...p])] });
    out += t.art;
    if (phone) y += t.h + 22;
    else tallest = Math.max(tallest, t.h);
  });
  const h = y + tallest + 76;
  const inside = phone
    ? bigWord("CHAMPION", { x: 22, y: 24, w: 556, h: 138, fill: "#a30d00" }) + beans(w, h) + image("three", 160, 176, 280, 208)
    : bigWord("CHAMPION", { x: 40, y: 32, w: 1120, h: 236, fill: "#a30d00" }) + beans(w, h) + image("three", 40, 224, 462, 344);
  return { w, h, title: "Three times champion, and more wins, honors and certificates", body: flood(w, h, { fill: C.berry, dots: "#ff5c90", seed: 41 }, inside) + out };
});

// ---------- the end ----------
await save("checkout", (phone) => {
  const w = phone ? 600 : 1200;
  const look = { fill: C.red, dots: "#d42205", seed: 53 };
  const blocks = [["head", "Thanks for stopping by. Come back for a refill!", 36], ["gap", 8], ["small", "jhezratolentino.dev", C.honey], ["small", "Open daily. Brewed with agents and a lot of coffee."]];
  const t = ticket({ x: phone ? 24 : 60, y: phone ? 480 : 264, w: phone ? 552 : 560, k: phone ? 1.28 : 1, tilt: -1.4, paper: "roast", blocks });
  const h = phone ? 480 + t.h + 80 : 560;
  const inside = phone
    ? `<path d="${splash(300, 330, 330, 260, 23)}" fill="${C.caramel}"/>${bigWord("CHECKOUT", { x: 22, y: 24, w: 556, h: 138, fill: C.foam, outline: 10 })}${image("hero-phone", 60, -28, 480, 570)}`
    : `<path d="${splash(890, 340, 420, 330, 23)}" fill="${C.caramel}"/>${bigWord("CHECKOUT", { x: 40, y: 34, w: 1120, h: 212, fill: C.foam, outline: 14 })}${image("hero-phone", 610, -82, 560, 665)}`;
  return { w, h, title: "Thanks for stopping by. Come back for a refill!", body: flood(w, h, look, inside) + t.art };
});

// ---------- the buttons under the cup ----------
for (const [name, label, paper, tilt] of [["cafe", "Visit the café", "red", -2], ["linkedin", "LinkedIn", "ube", 1.5], ["email", "Email", "pandan", -1.5], ["resume", "Résumé", "honey", 2]])
  await save(`button-${name}`, () => {
    const width = widthOf(label, "lilita", 34) + 62;
    const [fill, ink] = PAPERS[paper];
    const w = width + 24, h = 96;
    const rect = (extra) => `<rect x="12" y="14" width="${width}" height="62" rx="24" ${extra}/>`;
    return { w, h, title: label, body: `<g transform="rotate(${tilt} ${w / 2} ${h / 2})">${rect(`transform="translate(2 5)" opacity=".22" fill="${C.ink}" stroke="${C.ink}" stroke-width="9"`)}${rect(`fill="${fill}" stroke="${C.foam}" stroke-width="10" paint-order="stroke"`)}${text(w / 2, 57, label, { f: "lilita", size: 34, fill: ink, anchor: "middle" })}</g>` };
  }, { phone: false });
