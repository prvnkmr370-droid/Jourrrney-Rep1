#!/usr/bin/env node
/**
 * Looks for freely licensed photos of particular places through Openverse's
 * public search (which covers Flickr and others besides Wikimedia). It only
 * collects candidates: every one must still be looked at before it is used.
 *
 *   node scripts/image-campaign/search-openverse.mjs <places.json> <candidates.json>
 *
 * places.json: [{ id, name, state, district }]
 *
 * Only licences that allow commercial use and cropping are asked for (CC BY,
 * CC BY-SA, CC0, public domain mark). A photo is kept only if its own title or
 * tags carry the place's name and say where it is.
 */
import { readFileSync, writeFileSync } from "node:fs";

const [placesFile, outFile] = process.argv.slice(2);
if (!placesFile || !outFile) {
  console.error("usage: search-openverse.mjs <places.json> <candidates.json>");
  process.exit(1);
}
const UA = "TravelDataCheck/1.0";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Words that many places share, so they don't identify one.
const GENERIC = new Set(
  "the of and at a an ancient old new site temple mandir shrine tomb tombs fort fortress palace museum garden park farm farms house golf course club resort resorts gurudwara gurudawara gurdwara church mosque masjid dargah falls fall waterfall dam peak cave lake village mound gate tank talab baoli complex group national memorial centre center sanctuary beach bird station stadium shri sri devi mata baba".split(" "),
);
const norm = (s) => String(s ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&#\d+;|[^a-z0-9]+/g, " ").trim();
const words = (s) => norm(s).split(" ").filter(Boolean);

async function search(q) {
  const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&license=by,by-sa,cc0,pdm&page_size=20&mature=false`;
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (res.status === 429) {
      const wait = Number(res.headers.get("retry-after") ?? 30);
      if (wait > 600) throw new Error("Openverse's daily limit is used up; try again tomorrow");
      await sleep((wait + 1) * 1000);
      continue;
    }
    if (res.status >= 500) {
      await sleep(3000 * (attempt + 1));
      continue;
    }
    if (!res.ok) return [];
    return (await res.json()).results ?? [];
  }
  return [];
}

const places = JSON.parse(readFileSync(placesFile, "utf8"));
const out = {};
let n = 0;
for (const p of places) {
  const plainName = p.name.replace(/&#\d+;/g, " ").replace(/\(.*?\)/g, " ").split(",")[0].trim();
  const own = words(plainName).filter((w) => !GENERIC.has(w) && w.length > 2);
  // Where it is: the town after the comma, the district, and the state without "(UT)".
  const where = [p.name.split(",")[1], p.district, p.state?.replace(/\(.*?\)/, "")].map(norm).filter(Boolean);
  const results = [...(await search(`"${plainName}"`)), ...(await (sleep(700).then(() => search(`${plainName} ${where[0] ?? ""}`))))];
  const seen = new Set();
  const keep = [];
  for (const r of results) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    const text = ` ${norm([r.title, ...(r.tags ?? []).map((t) => t.name)].join(" "))} `;
    const named = own.length ? own.every((w) => text.includes(` ${w} `)) : text.includes(` ${norm(plainName)} `);
    const placed = where.some((w) => text.includes(` ${w} `));
    if (!named || !placed || (r.width ?? 0) < 700) continue;
    keep.push({ title: r.title, author: r.creator || "", licence: `${r.license} ${r.license_version ?? ""}`.trim(), source: r.source, url: r.url, thumb: r.thumbnail, pageUrl: r.foreign_landing_url, width: r.width, height: r.height });
    if (keep.length >= 6) break;
  }
  if (keep.length) out[p.id] = { name: p.name, state: p.state, district: p.district, candidates: keep };
  if (++n % 20 === 0) console.log(`${n}/${places.length}, with candidates: ${Object.keys(out).length}`);
  await sleep(700);
}
writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(`done: ${places.length} places searched, ${Object.keys(out).length} have candidates, ${Object.values(out).reduce((a, v) => a + v.candidates.length, 0)} photos to look at`);
