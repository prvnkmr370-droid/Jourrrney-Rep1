#!/usr/bin/env node
/**
 * Checks every Wikimedia picture the destination cards show: does the file still
 * exist, is it free to reuse, does its photographer ask for the credit to sit
 * beside the picture, and is it credited on the Photo credits screen. It changes
 * no pictures and no cards.
 *
 *   node scripts/check-photo-credits.mjs            (report only)
 *   node scripts/check-photo-credits.mjs --write    (also save missing credits and tidy names)
 *   add --missing-only to ask only about uncredited pictures (much quicker; leaves the problem list alone)
 *
 * Afterwards regenerate src/data/photoCredits.ts:
 *   echo '[]' > /tmp/none.json && node scripts/apply-verified-images.mjs /tmp/none.json
 *
 * Anything that needs a person to look is listed in
 * scripts/data/photo-credit-problems.json.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ts = createRequire(import.meta.url)("typescript");
const CREDITS_JSON = join(ROOT, "scripts/data/photo-credits.json");
const PROBLEMS_JSON = join(ROOT, "scripts/data/photo-credit-problems.json");
const UA = "TravelDataCheck/1.0";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function load(file) {
  const js = ts.transpileModule(readFileSync(join(ROOT, "src", file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const m = { exports: {} };
  new Function("module", "exports", "require", js)(m, m.exports, (name) => {
    try {
      return load(name.replace(/^@\//, "").replace(/^\.\//, "data/") + ".ts");
    } catch {
      return {};
    }
  });
  return m.exports;
}

/** The wiki that holds a picture, and its file name there. Null for pictures from anywhere else. */
function wikiFile(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const parts = u.pathname.split("/").filter(Boolean);
  let wiki = null;
  let name = null;
  if (u.hostname === "upload.wikimedia.org" || u.hostname === "thumb.wikimedia.org") {
    wiki = parts[1] === "commons" ? "commons.wikimedia.org" : `${parts[1]}.wikipedia.org`;
    name = parts[2] === "thumb" ? parts[5] : parts[parts.length - 1];
  } else if (/(^|\.)(wikimedia|wikipedia)\.org$/.test(u.hostname) && /Special:(FilePath|Redirect)/.test(u.pathname)) {
    wiki = u.hostname;
    name = parts[parts.length - 1];
  }
  if (!wiki || !name) return null;
  try {
    name = decodeURIComponent(name);
  } catch {
    /* keep as written */
  }
  return { wiki, name: name.replace(/_/g, " ").trim() };
}

// Wikimedia file names are case-sensitive apart from the first letter: "Beach.jpg" and "beach.jpg" are different photos.
const key = (name) => name.replace(/_/g, " ").trim().replace(/^./, (c) => c.toUpperCase());

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const plain = (html) =>
  String(html ?? "")
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/\s+/g, " ")
    .trim();

/** The photographer's name out of a field that may hold a whole notice, an e-mail address or a link. */
function creator(raw) {
  let a = raw;
  const signed = a.match(/©\s*([^/©]+?)\s*\/\s*Wikimedia Commons/i);
  if (signed) a = signed[1];
  const notice = a.match(/^This (?:photo|picture|photograph|image) (?:was|has been) (?:taken|created|made) by (.+?)(?:\s+\.|\.(?=\s+(?:Feel|Contact|You|Image|I)\b)|\s+and released|$)/i);
  if (notice) a = notice[1];
  const assumed = a.match(/^No machine-readable author provided\.\s*(.+?) assumed \(based on copyright claims\)/i);
  if (assumed) a = assumed[1];
  a = a
    .replace(/^\S+\.(?:jpe?g|png|tiff?)\s*:\s*/i, "")
    .replace(/[;\s]*\s(derivative work:)/i, "; $1")
    .replace(/\(?\s*[\w.+-]+@[\w-]+(?:\.[\w-]+)+\s*\)?/g, " ")
    .replace(/\(\s*https?:\/\/[^)]*\)/g, " ")
    .replace(/https?:\/\/(?:www\.)?/g, "")
    .replace(/\/+$/, "")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;])/g, "$1")
    .trim();
  return a.length <= 100 ? a : `${a.slice(0, 99).replace(/\s+\S*$/, "")}…`;
}

const BESIDE = /next to (?:the |this |my )?(?:image|photo|picture|file)|close relation to the (?:image|photo|picture)|in the (?:immediate )?vicinity|directly (?:below|under|beneath) the|adjacent to the (?:image|photo|picture)|near the (?:image|photo|picture)/i;

/** upload.wikimedia.org files sit in folders named from the file name, so a made-up address shows up at once. */
function wrongFolder(url, name) {
  const m = new URL(url).pathname.match(/^\/wikipedia\/[a-z-]+\/(?:thumb\/)?([0-9a-f])\/([0-9a-f]{2})\//);
  if (!m) return false;
  const hash = createHash("md5").update(name.replace(/ /g, "_")).digest("hex");
  return m[1] !== hash[0] || m[2] !== hash.slice(0, 2);
}

async function ask(wiki, names) {
  const body = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    prop: "imageinfo",
    iiprop: "url|user|extmetadata",
    iiextmetadatafilter: "Artist|Credit|Attribution|LicenseShortName|NonFree|Restrictions",
    titles: names.map((n) => `File:${n}`).join("|"),
  });
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(`https://${wiki}/w/api.php`, { method: "POST", headers: { "User-Agent": UA }, body });
    if (res.status === 429 || res.status >= 500) {
      await sleep(5000 * (attempt + 1));
      continue;
    }
    if (!res.ok) throw new Error(`${wiki} answered ${res.status}`);
    return res.json();
  }
  throw new Error(`${wiki} kept refusing; try again later`);
}

// ---- every Wikimedia picture on the cards, and whether it is credited
const { DESTINATIONS } = load("data/destinations.ts");
const credits = JSON.parse(readFileSync(CREDITS_JSON, "utf8"));
const uses = [];
for (const d of DESTINATIONS) {
  const have = new Set((credits[d.id] ?? []).map((c) => key(c.title)));
  // A card's own `imageCredit` doesn't count for a Wikimedia picture: many of those lines are research notes.
  const seen = new Set();
  for (const url of new Set([d.image, d.heroImage, ...(d.gallery ?? [])].filter(Boolean))) {
    const f = wikiFile(url);
    if (!f || seen.has(key(f.name))) continue;
    seen.add(key(f.name));
    uses.push({ id: d.id, place: d.name, state: d.state, url, ...f, credited: have.has(key(f.name)) });
  }
}

// ---- ask Wikimedia, 50 files at a time
const found = new Map(); // "wiki|name" -> page
const missingOnly = process.argv.includes("--missing-only");
if (missingOnly) uses.splice(0, uses.length, ...uses.filter((u) => !u.credited));
const byWiki = new Map();
for (const u of uses) byWiki.set(u.wiki, (byWiki.get(u.wiki) ?? new Set()).add(u.name));
for (const [wiki, set] of byWiki) {
  const names = [...set];
  for (let i = 0; i < names.length; i += 50) {
    const answer = await ask(wiki, names.slice(i, i + 50));
    const renamed = new Map((answer.query?.normalized ?? []).map((n) => [n.to, n.from]));
    for (const page of answer.query?.pages ?? []) {
      const asked = (renamed.get(page.title) ?? page.title).replace(/^File:/, "");
      found.set(`${wiki}|${key(asked)}`, page);
    }
    if (i % 1000 === 0) process.stderr.write(`${wiki}: ${i}/${names.length}\n`);
    await sleep(700);
  }
}

// ---- sort into "credit it" and "look at it"
const add = [];
const problems = [];
for (const u of uses) {
  const { credited, ...m } = u;
  const info = found.get(`${m.wiki}|${key(m.name)}`)?.imageinfo?.[0];
  if (!info) {
    problems.push({ ...m, problem: "file not found at Wikimedia (the picture does not load)" });
    continue;
  }
  if (wrongFolder(m.url, m.name)) problems.push({ ...m, problem: "address is wrong (the picture does not load)", pageUrl: info.descriptionurl });
  const meta = info.extmetadata ?? {};
  const licence = plain(meta.LicenseShortName?.value);
  const fields = [meta.Attribution?.value, meta.Artist?.value, meta.Credit?.value].map(plain);
  let author = creator(fields.find(Boolean) ?? "");
  const nonFree = /^(true|1)$/i.test(String(meta.NonFree?.value ?? "")) || /fair use|non-?free|\bNC\b|\bND\b/i.test(licence);
  const isOpen = /^(public domain|cc0|pd)/i.test(licence);
  let problem = null;
  if (nonFree) problem = "not free to reuse";
  else if (!licence) problem = "no licence stated";
  else if (/^GFDL/i.test(licence)) problem = "GFDL only (needs the full licence text)";
  const detail = { ...m, licence, author, pageUrl: info.descriptionurl };
  if (problem) {
    problems.push({ ...detail, problem });
    continue;
  }
  // A licence asks for the creator's name only if one is given; say plainly when it is not.
  if (!author && !isOpen) author = detail.author = `Author not named (uploaded by ${info.user ?? "an unknown user"})`.slice(0, 100);
  if (!isOpen && fields.some((f) => BESIDE.test(f))) problems.push({ ...detail, problem: "photographer asks for the credit beside the picture" });
  if (!credited) add.push({ id: m.id, entry: { title: m.name, author: author || "Unknown author", licence, pageUrl: info.descriptionurl } });
}

const tally = (list, of) => list.reduce((t, x) => ((t[of(x)] = (t[of(x)] ?? 0) + 1), t), {});
let tidied = 0;
for (const list of Object.values(credits)) {
  for (const c of list) {
    const name = creator(c.author);
    if (name && name !== c.author) {
      c.author = name;
      tidied++;
    }
  }
}
console.log(`Wikimedia pictures on cards: ${uses.length} (${new Set(uses.map((u) => u.url)).size} different files)`);
console.log(`without a credit: ${uses.filter((u) => !u.credited).length}; can be credited now: ${add.length}`);
console.log("their licences:", tally(add, (a) => a.entry.licence));
console.log(`saved names that need tidying: ${tidied}`);
console.log(`need a look: ${problems.length}`, tally(problems, (p) => p.problem));

if (process.argv.includes("--write")) {
  for (const a of add) (credits[a.id] ??= []).push(a.entry);
  writeFileSync(CREDITS_JSON, JSON.stringify(credits, null, 1) + "\n");
  console.log("credits saved.");
}
if (!missingOnly) writeFileSync(PROBLEMS_JSON, JSON.stringify(problems, null, 1) + "\n");
