// Brews the live stats cards from the GitHub GraphQL API.
//   GITHUB_TOKEN=... GH_USER=Romeo-04 node scripts/brew-stats.mjs [outDir]
import { mkdir, writeFile } from "node:fs/promises";
import { C, svg, text as t, widthOf } from "./lib.mjs";

const USER = process.env.GH_USER || "Romeo-04";
const TOKEN = process.env.GITHUB_TOKEN;
const OUT = process.argv[2] || "dist";
if (!TOKEN) throw new Error("GITHUB_TOKEN is required");

async function gql(query, variables) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${TOKEN}`, "Content-Type": "application/json", "User-Agent": "cafe-readme" },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data;
}

const { user } = await gql(
  `query($login:String!){ user(login:$login){
    createdAt
    followers{ totalCount }
    pullRequests{ totalCount }
    issues{ totalCount }
    contributionsCollection{
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      totalPullRequestReviewContributions totalRepositoriesWithContributedCommits
      contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount } } }
    }
  } }`,
  { login: USER }
);

// Owned, non-fork public repos (paginated) for stars + language bytes.
let repos = [], cursor = null;
do {
  const d = await gql(
    `query($login:String!,$after:String){ user(login:$login){ repositories(first:100, after:$after, ownerAffiliations:OWNER, isFork:false, privacy:PUBLIC){
      totalCount pageInfo{ hasNextPage endCursor }
      nodes{ stargazerCount languages(first:10, orderBy:{field:SIZE, direction:DESC}){ edges{ size node{ name } } } }
    } } }`,
    { login: USER, after: cursor }
  );
  const r = d.user.repositories;
  repos.push(...r.nodes);
  cursor = r.pageInfo.hasNextPage ? r.pageInfo.endCursor : null;
} while (cursor);

// ---------- numbers ----------
const cc = user.contributionsCollection;
const days = cc.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
let longest = 0, run = 0;
for (const d of days) { run = d.contributionCount ? run + 1 : 0; longest = Math.max(longest, run); }
// current streak: today may still be empty, so start from yesterday in that case
let current = 0;
let i = days.length - 1;
if (days[i]?.contributionCount === 0) i--;
for (; i >= 0 && days[i].contributionCount > 0; i--) current++;
const stars = repos.reduce((a, r) => a + r.stargazerCount, 0);
const busiest = days.reduce((a, d) => (d.contributionCount > a.contributionCount ? d : a), days[0]);
const weeks = cc.contributionCalendar.weeks.slice(-16).map((w) => w.contributionDays.reduce((a, d) => a + d.contributionCount, 0));

// Blend score = sqrt(bytes) * sqrt(repo count), so one giant repo can't drown out the rest.
const bytes = {}, count = {};
for (const r of repos)
  for (const e of r.languages.edges) {
    bytes[e.node.name] = (bytes[e.node.name] || 0) + e.size;
    count[e.node.name] = (count[e.node.name] || 0) + 1;
  }
const langs = Object.fromEntries(Object.keys(bytes).map((n) => [n, Math.sqrt(bytes[n]) * Math.sqrt(count[n])]));
const totalBytes = Object.values(langs).reduce((a, b) => a + b, 0) || 1;
const sorted = Object.entries(langs).sort((a, b) => b[1] - a[1]);
const top = sorted.slice(0, 6).map(([n, b]) => [n, b / totalBytes]);
const other = 1 - top.reduce((a, [, p]) => a + p, 0);
if (other > 0.005) top.push(["Other", other]);

const fmt = (n) => n.toLocaleString("en-US");
const now = new Date();
const stamp = now.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Manila" }).toUpperCase();
const fmtDay = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" }).toUpperCase();

const W = 590, H = 660, pad = 42;

/** An order ticket that fills the picture, torn at the bottom. */
function slip(paper) {
  const teeth = 32;
  let d = `M8 20Q8 6 22 6H${W - 22}Q${W - 8} 6 ${W - 8} 20V${H - 20}`;
  for (let i = 0; i < teeth; i++) d += `l${-(W - 16) / teeth / 2} 11l${-(W - 16) / teeth / 2} -11`;
  return `<path d="${d}Z" fill="${paper}"/>`;
}
const dots = (y, from, to, colour) => `<path d="M${from} ${y}H${to}" stroke="${colour}" stroke-width="2" stroke-dasharray="2 4" opacity=".6"/>`;

/** A label and a value with dots between them. */
function row(y, label, value, { size = 20, fill = C.ink } = {}) {
  const from = pad + widthOf(label, "courier", size) + 9;
  const to = W - pad - widthOf(value, "courier", size) - 9;
  return t(pad, y, label, { f: "courier", size, fill }) + dots(y - 4, from, to, fill) + t(W - pad, y, value, { f: "courier", size, fill, anchor: "end" });
}

// =====================================================================
// TODAY'S TAB: the year on an order ticket
// =====================================================================
async function tab() {
  const rows = [
    ["Commits", fmt(cc.totalCommitContributions)],
    ["Pull requests", fmt(cc.totalPullRequestContributions)],
    ["Issues opened", fmt(cc.totalIssueContributions)],
    ["Code reviews", fmt(cc.totalPullRequestReviewContributions)],
    ["Repos contributed to", fmt(cc.totalRepositoriesWithContributedCommits)],
    ["Current streak", `${current} day${current === 1 ? "" : "s"}`],
    ["Longest streak", `${longest} days`],
    ["Busiest day", `${busiest.contributionCount} on ${fmtDay(busiest.date)}`],
  ];
  const max = Math.max(...weeks, 1);
  const bw = (W - pad * 2) / weeks.length;
  const bars = weeks
    .map((v, k) => {
      const h = Math.max(4, (v / max) * 84);
      return `<rect class="bar" style="animation-delay:${k * 0.05}s" x="${pad + k * bw + 2}" y="${552 - h}" width="${bw - 4}" height="${h}" rx="5" fill="${k === weeks.length - 1 ? C.red : C.ink}"/>`;
    })
    .join("");
  const body =
    slip(C.honey) +
    t(pad, 76, "Today’s tab", { f: "lilita", size: 50, fill: C.ink }) +
    t(pad, 106, `The past 12 months, brewed ${stamp}`, { f: "courier", size: 17 }) +
    rows.map(([k, v], n) => row(150 + n * 33, k, v)).join("") +
    t(pad, 428, "Last 16 weeks", { f: "courier", size: 17 }) +
    bars +
    t(pad, 600, `${fmt(cc.contributionCalendar.totalContributions)} contributions`, { f: "lilita", size: 35, fill: "#a30d00" }) +
    t(pad, 627, `${fmt(stars)} stars, ${fmt(user.followers.totalCount)} regulars, ${fmt(repos.length)} repos`, { f: "courier", size: 17 });
  const css = `.bar{transform-box:fill-box;transform-origin:50% 100%;animation:grow .7s ease-out both}@keyframes grow{from{transform:scaleY(0)}}`;
  return svg({ w: W, h: H, body, css, title: `${USER}’s contributions: ${cc.contributionCalendar.totalContributions} in the past year` });
}

// =====================================================================
// THE HOUSE BLEND: languages
// =====================================================================
async function blend() {
  const colours = [C.red, C.honey, C.berry, C.lemon, C.caramel, "#8a63e0", C.foam];
  const width = W - pad * 2;
  let x = pad;
  const parts = top
    .map(([, p], k) => {
      const w = Math.max(p * width, 3);
      const part = `<rect x="${x}" y="132" width="${w}" height="54" fill="${colours[k]}"/>`;
      x += w;
      return part;
    })
    .join("");
  const list = top
    .map(([name, p], k) => {
      const y = 246 + k * 50;
      const value = `${(p * 100).toFixed(1)}%`;
      return (
        `<ellipse cx="${pad + 11}" cy="${y - 10}" rx="9" ry="13" fill="${colours[k]}" transform="rotate(28 ${pad + 11} ${y - 10})"/>` +
        t(pad + 36, y, name, { f: "lilita", size: 30, fill: colours[k] === C.red ? "#ff6a4d" : colours[k] === "#8a63e0" ? "#b79bff" : colours[k] }) +
        dots(y - 6, pad + 50 + widthOf(name, "lilita", 30), W - pad - widthOf(value, "courier", 23) - 10, C.foam) +
        t(W - pad, y, value, { f: "courier", size: 23, fill: C.foam, anchor: "end" })
      );
    })
    .join("");
  const body =
    slip(C.roast) +
    t(pad, 76, "House blend", { f: "lilita", size: 50, fill: C.caramel }) +
    t(pad, 106, `${repos.length} repos ground, by bytes and repos`, { f: "courier", size: 17, fill: C.foam }) +
    `<clipPath id="bar"><rect x="${pad}" y="132" width="${width}" height="54" rx="16"/></clipPath><g clip-path="url(#bar)">${parts}</g>` +
    list +
    t(pad, 622, "Roasted daily from the GitHub API", { f: "courier", size: 17, fill: C.foam });
  return svg({ w: W, h: H, body, title: `Language blend: ${top.map(([n, p]) => `${n} ${(p * 100).toFixed(1)}%`).join(", ")}` });
}

await mkdir(OUT, { recursive: true });
await writeFile(`${OUT}/todays-tab.svg`, await tab());
await writeFile(`${OUT}/house-blend.svg`, await blend());
console.log(`brewed: ${cc.contributionCalendar.totalContributions} contributions, streak ${current}/${longest}, ${stars} stars, ${repos.length} repos`);
console.log(top.map(([n, p]) => `${n} ${(p * 100).toFixed(1)}%`).join(" | "));
