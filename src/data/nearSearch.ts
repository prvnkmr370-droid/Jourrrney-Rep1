/**
 * Searches such as "waterfalls near Bangalore" or "beaches in Kerala". The name search
 * (matchDestination.ts) only matches place names and states, so these found nothing.
 *
 * A distance is shown only where the app holds one: by road when the place's travel card lists a
 * station or airport in that town, otherwise a straight line between two map points. Many places
 * have neither, so those in the same state are listed apart, with no distance.
 */
import { DESTINATIONS, type Destination } from "./destinations";
import { DESTINATION_COORDS } from "./destinationCoords";
import { DESTINATION_COORDS_GEOCODED } from "./destinationCoordsGeocoded";
import { MAJOR_AIRPORTS } from "./majorAirports";
import { MAJOR_RAILWAY_STATIONS } from "./majorRailwayStations";
import { matchNonIndiaPlace } from "./matchDestination";
import { getGateways } from "./placeGateways";

export interface NearResult {
  destination: Destination;
  /** Under the place's name, e.g. "≈ 168 km by road · Karnataka". */
  caption: string;
}

export interface NearSearch {
  title: string;
  note: string;
  results: NearResult[];
  /** Same kind of place in the same state, where the app has no distance. */
  others: Destination[];
  othersTitle: string;
}

interface Kind {
  /** What people type. */
  words: RegExp;
  label: string;
  name?: RegExp;
  categories?: string[];
}

const KINDS: Kind[] = [
  { words: /^(water ?falls?|falls)$/, label: "Waterfalls", name: /\bfalls?\b|waterfall/i, categories: ["Waterfall"] },
  { words: /^beach(es)?$/, label: "Beaches", name: /\bbeach/i, categories: ["Beach", "Beaches"] },
  { words: /^(hill ?stations?|hills)$/, label: "Hill stations", categories: ["Hill Station", "Hills", "Hill Town", "Hill Retreat"] },
  { words: /^(temples?|mandirs?)$/, label: "Temples", name: /temple|mandir|kovil/i, categories: ["Temple"] },
  { words: /^forts?$/, label: "Forts", name: /\bfort\b|\bqila\b|\bkilla\b/i, categories: ["Fort"] },
  { words: /^lakes?$/, label: "Lakes", name: /\blake\b|\btal\b|\btso\b|\bjheel\b/i, categories: ["Lake"] },
  { words: /^dams?$/, label: "Dams", name: /\bdam\b/i, categories: ["Dam", "Dam & Reservoir"] },
  { words: /^caves?$/, label: "Caves", name: /\bcaves?\b|\bgufa\b/i, categories: ["Caves"] },
  {
    words: /^(wildlife|safaris?|sanctuar(y|ies)|national parks?|tiger reserves?|bird sanctuar(y|ies))$/,
    label: "Wildlife places",
    name: /sanctuary|national park|tiger reserve/i,
    categories: ["Wildlife", "National Park", "Tiger Reserve", "Sanctuary", "Safari", "Birdwatching", "Birding"],
  },
  { words: /^(treks?|trekking|hikes?|hiking)$/, label: "Treks", name: /\btrek/i, categories: ["Trek", "Trekking"] },
  { words: /^museums?$/, label: "Museums", name: /museum/i, categories: ["Museum", "Museums"] },
  { words: /^islands?$/, label: "Islands", name: /\bisland/i, categories: ["Island"] },
];

const ANY: Kind = { words: /^((tourist |best |good )?(places?|spots?)( to (visit|see))?|things to (do|see)|(weekend )?(getaways?|trips?)|)$/, label: "Places" };

/** Older or other spellings of the same town. */
const SAME_TOWN: string[][] = [
  ["bengaluru", "bangalore"],
  ["mysuru", "mysore"],
  ["mumbai", "bombay"],
  ["chennai", "madras"],
  ["kolkata", "calcutta"],
  ["kochi", "cochin", "ernakulam"],
  ["thiruvananthapuram", "trivandrum"],
  ["mangaluru", "mangalore"],
  ["puducherry", "pondicherry"],
  ["visakhapatnam", "vizag"],
  ["vadodara", "baroda"],
  ["varanasi", "banaras", "benares"],
  ["pune", "poona"],
  ["tiruchirappalli", "trichy"],
  ["hosapete", "hospet"],
  ["shivamogga", "shimoga"],
  ["belagavi", "belgaum"],
  ["delhi", "new delhi"],
];

type Point = { lat: number; lon: number };

const plain = (text: string) => text.toLowerCase().replace(/\s*\([^)]*\)/g, "").trim();
const titleCase = (text: string) => text.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
const pointOf = (d: Destination): Point | undefined => DESTINATION_COORDS[d.id] ?? DESTINATION_COORDS_GEOCODED[d.id];

function straightKm(a: Point, b: Point): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

function findTown(typed: string) {
  const names = SAME_TOWN.find((group) => group.includes(typed)) ?? [typed];
  const hub =
    MAJOR_RAILWAY_STATIONS.find((s) => names.includes(plain(s.city))) ??
    MAJOR_AIRPORTS.find((a) => a.city.split("/").some((city) => names.includes(plain(city))));
  const own = DESTINATIONS.filter((d) => names.includes(plain(d.name)) || (d.aliases ?? []).some((a) => names.includes(plain(a))));
  const ownPoint = own.map(pointOf).find(Boolean);
  const point: Point | undefined = hub ?? ownPoint;
  if (!point) return null;
  return { name: titleCase(names[0]), names, point, state: own[0]?.state ?? nearestState(point), ownIds: new Set(own.map((d) => d.id)) };
}

/** The state of the closest place with a map point: good enough to list "also in this state". */
function nearestState(point: Point): string | undefined {
  let best: { state: string; km: number } | undefined;
  for (const d of DESTINATIONS) {
    const at = pointOf(d);
    if (!at) continue;
    const km = straightKm(point, at);
    if (!best || km < best.km) best = { state: d.state, km };
  }
  return best?.state;
}

const isKind = (d: Destination, kind: Kind) =>
  kind === ANY || !!kind.name?.test(d.name) || d.category.some((c) => kind.categories?.includes(c));

const byListOrder = (a: Destination, b: Destination) => b.listOrder - a.listOrder;
const message = (title: string, note: string): NearSearch => ({ title, note, results: [], others: [], othersTitle: "" });

/** null when the words are not this kind of search, so the ordinary name search handles them. */
export function runNearSearch(query: string): NearSearch | null {
  const text = query.toLowerCase().replace(/[?.!,]+/g, " ").replace(/\s+/g, " ").trim();
  const parts = text.match(/^(.*?)\s*\b(near|nearby|around|close to|in)\s+(.+)$/);
  if (!parts) return null;
  const [, thing, word, where] = parts;
  const kind = [...KINDS, ANY].find((k) => k.words.test(thing.replace(/^(the|some|any) /, "").trim()));
  if (!kind || (word === "in" && !thing)) return null;

  const inside = word === "in";
  const title = (place: string) => `${kind.label} ${inside ? "in" : "near"} ${place}`;

  if (where === "me") {
    return message(`${kind.label} near you`, `I can't tell where you are. Type a town instead, for example “${kind.label.toLowerCase()} near Mysuru”.`);
  }
  if (matchNonIndiaPlace(where)) {
    return message(title(titleCase(where)), "We're currently focused on destinations within India.");
  }

  const stateName = inside ? DESTINATIONS.find((d) => plain(d.state) === where)?.state : undefined;
  if (stateName) {
    // Places whose own name says they are one ("Varkala Beach") come before those only tagged with it.
    const named = (d: Destination) => (kind.name?.test(d.name) ? 1 : 0);
    const found = DESTINATIONS.filter((d) => d.state === stateName && isKind(d, kind))
      .sort((a, b) => named(b) - named(a) || byListOrder(a, b))
      .slice(0, 25);
    const place = titleCase(plain(stateName));
    return {
      title: title(place),
      note: found.length ? "From the places in the app. Some may be missing." : "None found in the app. Try another kind of place.",
      results: found.map((destination) => ({ destination, caption: `${destination.state} · ${destination.category[0]}` })),
      others: [],
      othersTitle: "",
    };
  }

  const town = findTown(where);
  if (!town) {
    return message(title(titleCase(where)), `I don't know a town called “${titleCase(where)}”. Finish typing it, or try a bigger town close by.`);
  }

  const townWords = new RegExp(`\\b(${town.names.join("|")})\\b`, "i");
  type Measured = { destination: Destination; km: number; how: "road" | "airport" | "line" | "named" };
  const measured: Measured[] = [];
  const unmeasured: Destination[] = [];
  for (const destination of DESTINATIONS) {
    if (!isKind(destination, kind) || town.ownIds.has(destination.id)) continue;
    const cards = getGateways(destination.id);
    // The station or airport must be the town's own: a note that merely mentions the town is not enough.
    const isTowns = (h: { name: string; area?: string }) => townWords.test(h.name) || town.names.includes(plain(h.area ?? ""));
    const station = cards?.rail.find(isTowns);
    const airport = cards?.air.find(isTowns);
    const at = pointOf(destination);
    if (station) measured.push({ destination, km: Math.round(station.km), how: "road" });
    else if (airport) measured.push({ destination, km: Math.round(airport.km), how: "airport" });
    else if (at) measured.push({ destination, km: Math.round(straightKm(town.point, at)), how: "line" });
    else if (townWords.test(destination.name)) measured.push({ destination, km: 0, how: "named" });
    else if (destination.state === town.state) unmeasured.push(destination);
  }
  // A road runs longer than a straight line, so lines are stretched before the two are sorted together.
  const asRoad = (r: Measured) => (r.how === "line" ? r.km * 1.3 : r.km);
  measured.sort((a, b) => asRoad(a) - asRoad(b));

  const limit = inside ? 80 : 400;
  const close = measured.filter((r) => asRoad(r) <= limit).slice(0, 25);
  const shown = close.length >= 3 || inside ? close : measured.slice(0, 5);
  const note = !shown.length
    ? "Nothing found with a known distance."
    : shown === close
      ? "Nearest first. Distances are approximate, and some places may be missing."
      : "Not much close by. These are the nearest we know of.";
  const distance = (r: Measured) =>
    r.how === "named"
      ? `In ${town.name}`
      : `≈ ${r.km} km ${r.how === "road" ? "by road" : r.how === "airport" ? "from the airport" : "straight line"}`;

  return {
    title: title(town.name),
    note,
    results: shown.map((r) => ({
      destination: r.destination,
      caption: `${distance(r)} · ${r.destination.state}`,
    })),
    others: unmeasured.sort(byListOrder).slice(0, 10),
    othersTitle: town.state ? `Also in ${plain(town.state).replace(/\b[a-z]/g, (l) => l.toUpperCase())} (distance not known)` : "",
  };
}
