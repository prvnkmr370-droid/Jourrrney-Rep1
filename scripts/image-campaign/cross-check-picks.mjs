#!/usr/bin/env node
/**
 * Second check for a photo someone has already looked at: does the photo's own
 * Wikimedia record say it was taken at THIS place? Looking at a picture can't
 * tell one "Hanuman Temple" from another; the record often can.
 *
 *   node scripts/image-campaign/cross-check-picks.mjs <picks.json> <checked.json>
 *
 * picks.json: [{ id, url, ... }]  (extra fields are kept)
 *
 * Each pick gets `verdict`:
 *   "confirmed"  the record names the place AND puts it in the right district or town
 *                (or the photo's own GPS position is at the place);
 *   "named"      the record names a distinctive place name and nothing in it points elsewhere,
 *                but it doesn't say where;
 *   "doubtful"   anything else. Don't use it without finding better evidence.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const ts = createRequire(join(ROOT, "package.json"))("typescript");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function load(file) {
  const js = ts.transpileModule(readFileSync(join(ROOT, "src", file), "utf8"), { compilerOptions: { module: 1, target: 9 } }).outputText;
  const m = { exports: {} };
  new Function("module", "exports", "require", js)(m, m.exports, (n) => {
    try {
      return load(n.replace(/^@\//, "").replace(/^\.\//, "data/") + ".ts");
    } catch {
      return {};
    }
  });
  return m.exports;
}

const { DESTINATIONS } = load("data/destinations.ts");
const coords = { ...(load("data/destinationCoordsGeocoded.ts").DESTINATION_COORDS_GEOCODED ?? {}), ...(load("data/destinationCoords.ts").DESTINATION_COORDS ?? {}) };
const sourced = load("data/destinationSourceAddresses.ts").DESTINATION_SOURCE_ADDRESSES ?? {};
const full = load("data/destinationAddresses.ts").DESTINATION_ADDRESSES ?? {};

const HARYANA = "ambala bhiwani dadri faridabad fatehabad gurugram gurgaon hisar jhajjar jind kaithal karnal kurukshetra mahendragarh narnaul nuh mewat palwal panchkula panipat rewari rohtak sirsa sonipat sonepat yamunanagar yamuna".split(" ");
const SAME = [["gurugram", "gurgaon"], ["sonipat", "sonepat"], ["nuh", "mewat"], ["mahendragarh", "narnaul"], ["yamunanagar", "yamuna"], ["bhiwani", "dadri"]];
// Words many places share, so on their own they don't identify one.
const GENERIC = new Set(
  "the of and at a an ancient old new site temple mandir shrine tomb tombs fort fortress palace museum garden park farm house golf course club resort gurudwara gurudawara gurdwara church mosque masjid dargah falls fall waterfall dam peak cave lake village mound gate tank talab baoli complex group national memorial centre center sanctuary beach bird station shri sri devi mata baba hanuman shiv shiva durga kali jama jami rose wildlife reserve forest hill hills point view valley safari goa india state bada chhota the our lady saint st".split(" "),
);
const norm = (s) => String(s ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/<[^>]*>|&#?\w+;/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
const tokens = (s) => norm(s).split(" ").filter((w) => w.length > 2);

function wikiName(url) {
  const m = url.match(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/?#]+)/);
  return m ? decodeURIComponent(m[1]).replace(/_/g, " ") : null;
}
function km(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const x = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}

const [picksFile, outFile] = process.argv.slice(2);
if (!picksFile || !outFile) {
  console.error("usage: cross-check-picks.mjs <picks.json> <checked.json>");
  process.exit(1);
}
const picks = JSON.parse(readFileSync(picksFile, "utf8"));

const records = new Map();
const names = [...new Set(picks.map((p) => wikiName(p.url)).filter(Boolean))];
for (let i = 0; i < names.length; i += 40) {
  const body = new URLSearchParams({ action: "query", format: "json", formatversion: "2", prop: "imageinfo", iiprop: "url|extmetadata", iiextmetadatafilter: "ImageDescription|Categories|GPSLatitude|GPSLongitude|ObjectName", titles: names.slice(i, i + 40).map((n) => `File:${n}`).join("|") });
  let res;
  for (let attempt = 0; attempt < 8; attempt++) {
    res = await fetch("https://commons.wikimedia.org/w/api.php", { method: "POST", headers: { "User-Agent": "TravelDataCheck/1.0" }, body });
    if (res.status !== 429 && res.status < 500) break;
    await sleep(Math.max(5000 * (attempt + 1), 1000 * Number(res.headers.get("retry-after") ?? 0)));
  }
  const j = await res.json();
  const back = new Map((j.query.normalized ?? []).map((n) => [n.to, n.from]));
  for (const page of j.query.pages) records.set((back.get(page.title) ?? page.title).replace(/^File:/, "").replace(/_/g, " "), page.imageinfo?.[0]);
  await sleep(2000);
}

const out = picks.map((p) => {
  const d = DESTINATIONS.find((x) => x.id === p.id);
  const name = wikiName(p.url);
  const info = name ? records.get(name) : null;
  if (!d || !info) return { ...p, verdict: "doubtful", why_verdict: "no Wikimedia record to check against" };
  const meta = info.extmetadata ?? {};
  const record = ` ${norm([name, meta.ObjectName?.value, meta.ImageDescription?.value, meta.Categories?.value].join(" "))} `;
  const has = (w) => record.includes(` ${w} `);

  const titles = [d.name, ...(d.aliases ?? [])].map((n) => n.replace(/\(.*?\)/g, " ").split(",")[0]);
  const own = titles.map((t) => tokens(t).filter((w) => !GENERIC.has(w))).filter((l) => l.length);
  const named = own.some((l) => l.every(has)) || titles.some((t) => norm(t).length > 8 && record.includes(norm(t)));
  const distinctive = own.some((l) => l.length >= 2 || l[0].length >= 7);

  // Where the card says it is: official-source address, checked address, a town after the comma, or a district it mentions.
  const said = norm([sourced[d.id]?.[0], full[d.id], d.name.split(",").slice(1).join(" ")].join(" "));
  const mentioned = d.state === "Haryana" ? HARYANA.filter((x) => ` ${norm(`${d.description} ${d.tagline}`)} `.includes(` ${x} `)) : [];
  const where = new Set([...said.split(" "), ...mentioned].filter((w) => w.length > 2 && !GENERIC.has(w) && !["haryana", "district", "pradesh", "road", "near", "from", "meghalaya", "manipur", "karnataka"].includes(w)));
  for (const group of SAME) if (group.some((g) => where.has(g))) group.forEach((g) => where.add(g));
  const located = [...where].filter(has);
  const elsewhere = d.state === "Haryana" && where.size ? HARYANA.filter((x) => has(x) && !where.has(x)) : [];

  const c = coords[d.id];
  const lat = parseFloat(meta.GPSLatitude?.value);
  const lon = parseFloat(meta.GPSLongitude?.value);
  const geoKm = c && Number.isFinite(lat) && Number.isFinite(lon) ? +km([c.lat, c.lon], [lat, lon]).toFixed(1) : null;

  let verdict = "doubtful";
  if (named && !elsewhere.length && (located.length || (geoKm !== null && geoKm <= 5))) verdict = "confirmed";
  else if (named && !elsewhere.length && (distinctive || (own.length && record.includes(` ${norm(d.state.replace(/\(.*?\)/, ""))} `))) && !(geoKm !== null && geoKm > 25)) verdict = "named";
  return {
    ...p,
    place: d.name,
    state: d.state,
    verdict,
    evidence: { named, located, geoKm, elsewhere, cardSaysWhere: [...where] },
    record: { title: name, description: norm(meta.ImageDescription?.value).slice(0, 200), categories: String(meta.Categories?.value ?? "").slice(0, 220) },
    pageUrl: info.descriptionurl,
  };
});
writeFileSync(outFile, JSON.stringify(out, null, 1));
const tally = out.reduce((t, o) => ((t[o.verdict] = (t[o.verdict] ?? 0) + 1), t), {});
console.log("cross-checked:", out.length, tally);
