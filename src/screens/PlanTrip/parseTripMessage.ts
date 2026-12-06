/**
 * Turns a free-text chat message ("I want to go to Mysore for 5 days",
 * "Help me plan a trip to Bali") into whatever structured trip info can be
 * pulled out of it — a destination match (reusing the same fuzzy/prefix
 * matcher that powers Home and Search, so "araku vally" still resolves the
 * same way here), a day count, and a rough scan for stated interests.
 * Deliberately simple regex/keyword parsing rather than another AI round-
 * trip — good enough for these patterns, and instant (no network wait)
 * for what's meant to feel like a live conversation.
 */
import { DESTINATIONS, type Destination } from "@/data/destinations";
import { findLiveMatches, resolveUnambiguousMatch, matchNonIndiaPlace } from "@/data/matchDestination";
import { PREFERENCES } from "./data";

// Everything up to and including these words is the request, not part of the place name: "can you plan a trip to
// goa", "plan trip to goa" and "i want to visit goa" all name "goa".
const REQUEST_FRAME = /^.*?\b(?:(?:trip|tour|holiday|vacation|getaway)\s+(?:to|in|at)|(?:go|going|travel|travelling|traveling)\s+to|visit|visiting)\s+/;

function stripLeadIn(text: string): string {
  let out = text.toLowerCase().trim();
  // Repeated for "a trip to visit goa".
  while (REQUEST_FRAME.test(out)) out = out.replace(REQUEST_FRAME, "").trim();
  return out;
}

// What people add after the place that says nothing about where: "... next month", "... with my family", "please".
const TRAILING_EXTRAS =
  /\s*\b(?:please|pls|plz|tia|tomorrow|(?:this|next)\s+(?:week|weekend|month|year)|for\s+(?:a|the)\s+(?:week|weekend)|in\s+(?:january|february|march|april|may|june|july|august|september|october|november|december)|with\s+(?:my\s+)?(?:family|friends|kids|children|wife|husband|partner|parents)|for\s+(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:people|persons?|adults?|travell?ers?|of us))$/;

// Words that surround a place in a request with no "to": "plan a Goa trip", "Goa holiday please".
const REQUEST_WORDS = new Set([
  "hi", "hello", "hey", "tia", "please", "pls", "plz", "can", "could", "would", "will", "you", "u", "i", "i'd", "id", "i'm", "im",
  "we", "want", "wanna", "like", "love", "need", "to", "a", "an", "the", "my", "our", "me", "us", "for", "help", "let's", "lets",
  "plan", "planning", "create", "make", "build", "do", "organise", "organize", "arrange", "trip", "tour", "holiday", "vacation",
  "getaway", "itinerary",
]);

function trimRequestWords(text: string): string {
  const words = text.split(/\s+/).filter(Boolean);
  while (words.length && REQUEST_WORDS.has(words[0])) words.shift();
  while (words.length && REQUEST_WORDS.has(words[words.length - 1])) words.pop();
  return words.join(" ");
}

/** True when the text is exactly a place, another name for one, a state, or a well-known place abroad. */
function isKnownName(text: string): boolean {
  return (
    !!text &&
    (!!matchNonIndiaPlace(text) ||
      DESTINATIONS.some((d) => d.name.toLowerCase() === text || d.state.toLowerCase() === text || (d.aliases ?? []).some((a) => a.toLowerCase() === text)))
  );
}

function withoutExtras(text: string): string {
  let out = text.replace(/[.!?,]+$/, "").trim();
  while (TRAILING_EXTRAS.test(out)) out = out.replace(TRAILING_EXTRAS, "").replace(/[.!?,]+$/, "").trim();
  return out;
}

/** The part of a message that names the place. */
function placeText(raw: string): string {
  const lower = raw.toLowerCase().trim().replace(/[.!?,]+$/, "");
  if (isKnownName(lower)) return lower;
  const framed = REQUEST_FRAME.test(lower);
  const base = stripDayClause(stripLeadIn(lower));
  const tidy = stripDayClause(withoutExtras(base));
  if (isKnownName(tidy)) return tidy;
  const bare = trimRequestWords(tidy);
  if (isKnownName(bare)) return bare;
  // Not an exact name. With a "trip to ..." in front, what follows is the place (typos included). Without one the
  // message is left as it was, so a vague idea ("beaches in December") still goes to the AI in full.
  return framed ? tidy : base;
}

// Also strip a trailing day-count clause ("... for 5 days", "... 5 days")
// before destination-matching, so "mysore for 5 days" matches on "mysore"
// alone rather than the whole uncut phrase. A day count can also lead
// ("3 days in Mysore" — the natural phrasing for a multi-leg message
// like "3 days in Mysore, then 2 days in Coorg") — stripping that leaves
// a dangling "in", which the second replace here also cleans up so
// "in mysore" still resolves to "mysore".
function stripDayClause(text: string): string {
  return text
    .replace(/\bfor\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\s*-?\s*days?\b/i, "")
    .replace(/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\s*-?\s*days?\b/i, "")
    .trim()
    .replace(/^(?:in|at|to)\s+/i, "")
    .trim();
}

export interface ParsedTripMessage {
  /** Set only when the message unambiguously resolved to one destination. */
  destination: Destination | null;
  /** A handful of candidates when the message named a place but more than
   * one destination plausibly matches — caller shows these as quick-reply
   * chips rather than guessing. Empty whenever `destination` is set. */
  candidates: Destination[];
  /** True when the message seems to be naming a real place (has enough
   * letters to be an attempt at one) but nothing in the database matched
   * it at all — the signal for "we're India-focused for now" rather than
   * silently doing nothing. */
  unmatchedPlaceAttempt: boolean;
  /** Set (to the matched place's display name) when the message names a
   * well-known place outside India — checked BEFORE the fuzzy Indian-
   * destination matcher runs, so e.g. "Dubai" can't accidentally
   * fuzzy-match a same-length Indian name (like "Dubdi Monastery") and
   * get silently treated as if that's what was asked for. See
   * matchNonIndiaPlace below. */
  nonIndiaPlace: string | null;
  /** True when the message isn't attempting to name a place at all —
   * small talk or a question about the assistant/app itself ("who are
   * you", "can I ask u anything"). Lets the caller steer the
   * conversation back to travel instead of showing the "we're
   * India-focused" place-not-supported response, which would be a
   * non-sequitur here. Mutually exclusive with `unmatchedPlaceAttempt`. */
  offTopic: boolean;
  days: number | null;
  /** How many are going, when the message said ("for 4 people"). */
  people: number | null;
  /** Set when the message named a whole state; `candidates` are then places in it. */
  stateName: string | null;
  /** PREFERENCES ids opportunistically found by keyword in the message. */
  interests: string[];
  /** Starting city when the message said where the trip begins ("Coorg from
   * Bangalore", "from Pune to Goa"), tidied to Title Case. Null otherwise. */
  origin: string | null;
}

// Spelled-out counts ("two days", "four people") are just as common in
// natural chat replies as digits, especially for small numbers — without
// this, a bare "two" reply to "How many days?" fails every digit-only
// pattern below and the user gets told to type a number they just typed.
export const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20,
};

/** A bare number word ("two") or digit string ("2") to its numeric value. */
export function wordToNumber(text: string): number | null {
  const t = text.trim().toLowerCase();
  if (/^\d{1,2}$/.test(t)) return Number(t);
  return NUMBER_WORDS[t] ?? null;
}

const NUMBER_TOKEN = `(\\d{1,2}|${Object.keys(NUMBER_WORDS).join("|")})`;

const DAY_PATTERNS = [
  new RegExp(`\\bfor\\s+${NUMBER_TOKEN}\\s*-?\\s*days?\\b`, "i"),
  new RegExp(`\\b${NUMBER_TOKEN}\\s*-?\\s*days?\\b`, "i"),
  new RegExp(`\\b${NUMBER_TOKEN}\\s*-?\\s*d\\b`, "i"), // "5d"
];

// Not a "realistic trip" ceiling — the local template planner (see
// generateItinerary in data.ts) loops cleanly for any day count, so an
// extended-stay request (a month-plus somewhere) is genuinely answerable.
// This is only a sanity bound against junk input ("9999999 days"); it's
// set well above what the AI itinerary generator can reliably produce
// inside its free-tier time budget on purpose — a request past what it
// can finish in time just times out and falls back to the local planner,
// same as any other AI failure, rather than rendering a broken response.
export const MAX_TRIP_DAYS = 90;

export function extractDays(text: string): number | null {
  for (const re of DAY_PATTERNS) {
    const m = text.match(re);
    if (m) {
      const n = wordToNumber(m[1]);
      if (n && n >= 1 && n <= MAX_TRIP_DAYS) return n;
    }
  }
  return null;
}

const INTEREST_KEYWORDS: Record<string, string[]> = {
  heritage: ["heritage", "history", "historical", "temple", "fort", "monument"],
  nature: ["nature", "outdoor", "hill", "mountain", "forest", "wildlife"],
  food: ["food", "cuisine", "eat", "foodie"],
  adventure: ["adventure", "trek", "trekking", "hike", "hiking", "sport"],
  wellness: ["wellness", "spa", "relax", "ayurveda", "yoga"],
  photography: ["photo", "photography"],
  offbeat: ["offbeat", "hidden", "unexplored", "quiet"],
  shopping: ["shopping", "shop", "market"],
};

function extractInterests(text: string): string[] {
  const lower = text.toLowerCase();
  return PREFERENCES.filter((p) => (INTEREST_KEYWORDS[p.id] ?? []).some((kw) => lower.includes(kw))).map((p) => p.id);
}

// Generic trip-chat words that carry no place information on their own —
// used to tell "Plan a trip" (nothing but filler, not a failed place
// attempt) apart from "Take me to Narnia" (a real, if unsupported, place
// name) after everything else has failed to match. Not exhaustive; the
// bar is "does at least one word look like it's trying to name
// something," not perfect grammar parsing.
const FILLER_WORDS = new Set([
  "plan", "planning", "trip", "trips", "help", "me", "my", "the", "a", "an", "to", "for", "of", "in", "on",
  "go", "going", "want", "wanna", "would", "like", "please", "hi", "hello", "hey", "ok", "okay", "yes", "no",
  "sure", "thanks", "thank", "you", "i", "i'd", "id", "can", "could", "should", "need", "looking", "look",
  "somewhere", "some", "place", "places", "idea", "ideas", "suggest", "suggestion", "suggestions",
  "recommend", "recommendation", "anywhere", "dreaming", "travel", "traveling", "travelling",
  "vacation", "holiday", "visit", "journey", "dream", "new", "and", "with", "that", "this",
]);

function hasRealPlaceContent(cleaned: string): boolean {
  return cleaned.split(/\s+/).some((w) => w.length >= 3 && !FILLER_WORDS.has(w));
}

// Common phrasings for a message that isn't attempting to name a place at
// all — small talk, or a question about the assistant/app itself ("Can I
// ask u anything", "who are you", "tell me a joke"). Without this, a
// message like that has no filler-word overlap with FILLER_WORDS (none of
// "ask"/"anything"/"u" are in that list), so hasRealPlaceContent reads it
// as a genuine unsupported-place attempt and the chat wrongly replies
// "we're currently focused on India" — a non-sequitur for a question that
// was never about a destination. Not exhaustive; covers the common
// conversational patterns rather than attempting full intent detection.
const OFF_TOPIC_PATTERNS: RegExp[] = [
  /\b(can|could|may)\s+i\s+ask\s+(you|u)\b/i,
  /\bask\s+(you|u)\s+(anything|something|a\s+question)\b/i,
  /\bwho\s+are\s+(you|u)\b/i,
  /\bwhat\s+are\s+(you|u)\b/i,
  /\bare\s+(you|u)\s+(a|an)?\s*(ai|bot|robot|human|real|person|alive)\b/i,
  /\bwhat('?s|\s+is)\s+your\s+name\b/i,
  /\bwhat\s+can\s+(you|u)\s+do\b/i,
  /\bhow\s+(do|does)\s+(you|u)\s+work\b/i,
  /\btell\s+me\s+a\s+joke\b/i,
  /\bhow\s+are\s+(you|u)\b/i,
  /\bhow('?s|\s+is)\s+the\s+weather\b/i,
  /\bwhat\s+time\s+is\s+it\b/i,
  /\bhow\s+old\s+are\s+(you|u)\b/i,
  /\bwho\s+(made|created|built)\s+(you|u)\b/i,
];

function isOffTopicMessage(raw: string): boolean {
  return OFF_TOPIC_PATTERNS.some((re) => re.test(raw));
}

/** A plausible city name typed as a starting point — letters, spaces and a few
 * name punctuation marks only, so stray text can't become an origin. */
function tidyOrigin(text: string): string | null {
  const cleaned = stripDayClause(text).replace(/[.!?,]+$/, "").trim();
  if (cleaned.length < 2 || cleaned.length > 40) return null;
  if (!/^[A-Za-z][A-Za-z .'-]*$/.test(cleaned)) return null;
  return cleaned
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

/** Splits "<destination> from <origin>" or "from <origin> to <destination>"
 * into its two halves. Returns the text with the origin part removed (so the
 * existing destination matching sees only the place), or the original text
 * untouched when there is no usable origin. */
function splitOrigin(raw: string): { rest: string; origin: string | null } {
  const text = raw.trim();
  // "from Pune to Goa", also after a request ("plan a trip from Pune to Goa"). Not when a place comes before
  // "from" ("Coorg from Bangalore to relax").
  const fromTo = text.match(/^(.*?)\bfrom\s+(.+?)\s+to\s+(.+)$/i);
  if (fromTo && !trimRequestWords(stripDayClause(fromTo[1].toLowerCase()))) {
    const origin = tidyOrigin(fromTo[2]);
    if (origin) return { rest: fromTo[3], origin };
  }
  const destFrom = text.match(/^(.+?)\s+from\s+(.+)$/i);
  if (destFrom) {
    const origin = tidyOrigin(destFrom[2]);
    if (origin) return { rest: destFrom[1], origin };
  }
  return { rest: text, origin: null };
}

function extractPeople(text: string): number | null {
  const m = text.match(new RegExp(`\\b${NUMBER_TOKEN}\\s*(?:people|persons?|adults?|travell?ers?|of us|pax)\\b`, "i"));
  const n = m ? wordToNumber(m[1]) : null;
  return n && n >= 1 && n <= 20 ? n : null;
}

export function parseTripMessage(raw: string): ParsedTripMessage {
  const { rest, origin } = splitOrigin(raw);
  // Days and interests are read from the whole message ("Coorg from Bangalore
  // for 3 days" keeps its 3 days even though that clause trails the origin).
  const parsed = parsePlacePart(rest, extractDays(raw), extractInterests(raw));
  return { ...parsed, origin, people: extractPeople(raw) };
}

function parsePlacePart(raw: string, days: number | null, interests: string[]): Omit<ParsedTripMessage, "origin" | "people"> {
  const stateName: string | null = null;
  if (isOffTopicMessage(raw)) {
    return { destination: null, candidates: [], unmatchedPlaceAttempt: false, nonIndiaPlace: null, offTopic: true, days, interests, stateName };
  }

  const cleaned = placeText(raw);
  // A bare day-count reply ("5 days", "5") to a follow-up question has
  // nothing left to match as a place once the day clause is stripped —
  // don't treat empty leftover text as a failed place-name attempt.
  if (!cleaned) {
    return { destination: null, candidates: [], unmatchedPlaceAttempt: false, nonIndiaPlace: null, offTopic: false, days, interests, stateName };
  }

  // Checked before the fuzzy Indian-destination matcher below — see
  // matchNonIndiaPlace's doc comment for why this has to come first.
  const nonIndiaPlace = matchNonIndiaPlace(cleaned);
  if (nonIndiaPlace) {
    return { destination: null, candidates: [], unmatchedPlaceAttempt: false, nonIndiaPlace, offTopic: false, days, interests, stateName };
  }

  const exact = resolveUnambiguousMatch(cleaned);
  if (exact) {
    return { destination: exact, candidates: [], unmatchedPlaceAttempt: false, nonIndiaPlace: null, offTopic: false, days, interests, stateName };
  }

  // A whole state: offer its best-known places rather than pick one.
  const inState = DESTINATIONS.filter((d) => d.state.toLowerCase() === cleaned && !d.hidden);
  if (inState.length > 1) {
    const candidates = inState.sort((a, b) => b.listOrder - a.listOrder).slice(0, 4);
    return { destination: null, candidates, unmatchedPlaceAttempt: false, nonIndiaPlace: null, offTopic: false, days, interests, stateName: inState[0].state };
  }

  const live = findLiveMatches(cleaned, 4);
  if (live.length === 1) {
    return { destination: live[0], candidates: [], unmatchedPlaceAttempt: false, nonIndiaPlace: null, offTopic: false, days, interests, stateName };
  }
  if (live.length > 1) {
    return { destination: null, candidates: live, unmatchedPlaceAttempt: false, nonIndiaPlace: null, offTopic: false, days, interests, stateName };
  }

  // Nothing matched at all. Only call this a "place attempt" (triggering
  // the India-focused message) when a real, non-filler word is left —
  // "any word 3+ letters" used to be the bar here, but "plan", "trip",
  // "help", "me" are all 3+ letters too, so a plain "Plan a trip" (no
  // place named at all) was wrongly read the same as someone naming an
  // unsupported destination.
  const looksLikePlaceAttempt = hasRealPlaceContent(cleaned);
  return { destination: null, candidates: [], unmatchedPlaceAttempt: looksLikePlaceAttempt, nonIndiaPlace: null, offTopic: false, days, interests, stateName };
}

// Used only for the "did you mean one of these Indian destinations"
// nudge after an unmatched place attempt — the first few in list order, as
// used elsewhere (Home autocomplete, Plan Trip's old
// "Popular" row).
export const SUGGESTED_DESTINATIONS: Destination[] = [...DESTINATIONS]
  .filter((d) => !d.hidden)
  .sort((a, b) => b.listOrder - a.listOrder)
  .slice(0, 4);

export interface TripSegment {
  destination: Destination;
  days: number | null;
}

// Only these explicit sequencing words split a message into multiple
// legs — deliberately NOT splitting on bare "and" or commas, since
// those show up constantly inside a genuinely single-destination
// message ("Mysore, Karnataka", "temples and palaces") without meaning
// "then go somewhere else". "then"/"followed by"/"after that" are
// unambiguous sequencing signals in normal English.
const MULTI_DESTINATION_SPLIT = /\s*(?:,?\s*and\s+then\s+|,?\s*then\s+|\s+followed\s+by\s+|\s+after\s+that\s+)\s*/i;

// One segment must resolve *unambiguously* to count for multi-
// destination parsing — an ambiguous segment (multiple candidates)
// would need its own disambiguation UI per leg, which multi-destination
// parsing deliberately doesn't attempt; the caller just falls back to
// treating the whole message as a single (likely failing) destination
// parse in that case, same as any other unmatched message.
function matchSegment(raw: string): TripSegment | null {
  const days = extractDays(raw);
  const cleaned = placeText(raw);
  if (!cleaned) return null;

  // A non-India leg ("Dubai then Goa") must fail to match here — same
  // reasoning as the top-level check in parseTripMessage above — so the
  // whole multi-destination parse falls back to single-message handling,
  // which is what actually shows the "we're India-only" message.
  if (matchNonIndiaPlace(cleaned)) return null;

  const exact = resolveUnambiguousMatch(cleaned);
  if (exact) return { destination: exact, days };

  const live = findLiveMatches(cleaned, 4);
  if (live.length === 1) return { destination: live[0], days };
  return null;
}

/**
 * "Mysore then Coorg", "3 days in Mysore, then 2 days in Coorg" — returns
 * null (not an empty array) whenever the message isn't genuinely multi-
 * destination, so callers can use `parsed !== null` as the trigger for
 * multi-leg chat flow without a separate length check everywhere.
 */
export function parseMultiDestinationMessage(raw: string): TripSegment[] | null {
  const segments = raw.split(MULTI_DESTINATION_SPLIT).map((s) => s.trim()).filter(Boolean);
  if (segments.length < 2) return null;

  const matches = segments.map(matchSegment);
  if (matches.some((m) => m === null)) return null;
  const resolved = matches as TripSegment[];

  // "Mysore then Mysore" isn't a real multi-leg trip — likely a mis-split
  // of a single-destination message that happened to contain "then" for
  // an unrelated reason.
  const uniqueIds = new Set(resolved.map((m) => m.destination.id));
  if (uniqueIds.size !== resolved.length) return null;

  return resolved;
}
