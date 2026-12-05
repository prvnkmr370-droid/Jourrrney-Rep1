/**
 * Who is going on a trip: the total number of people, and the ages of those under 18. Ages are collected so that,
 * once stays come with real hotel details, each stay can decide what to charge for a child. Until then every
 * traveller is counted the same in the estimate, and the app says so. Ages chosen in the picker stay on the phone:
 * they are not sent to Tia's AI or to the server. (Words typed into the chat are handled like any other message.)
 */

export const MAX_ADULTS = 60;
export const MAX_CHILDREN = 10;
export const MAX_CHILD_AGE = 17;

/** Shown wherever children are part of an estimate. */
export const CHILD_PRICE_NOTE = "This estimate counts children like adults. Child prices depend on each stay and aren't included yet.";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const ageChipLabel = (age: number) => (age === 0 ? "Under 1" : String(age));

/** "age 6", "ages 4 and 9", "ages under 1, 4 and 9" */
export function agesText(ages: number[]): string {
  const words = ages.map((a) => (a === 0 ? "under 1" : String(a)));
  if (words.length === 1) return ages[0] === 0 ? "under 1" : `age ${words[0]}`;
  return `ages ${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** The short form for chips and headers: "2 of us", or "2 adults, 1 child". */
export function partyShort(people: number, childAges: number[] = []): string {
  if (childAges.length === 0) return people === 1 ? "Just me" : people === 2 ? "2 of us" : `${people} people`;
  return `${plural(people - childAges.length, "adult", "adults")}, ${plural(childAges.length, "child", "children")}`;
}

/** The full form, with the ages: "2 adults, 2 children (ages 4 and 9)". */
export function partyLong(people: number, childAges: number[] = []): string {
  if (childAges.length === 0) return people === 1 ? "Just me" : `${people} travellers`;
  return `${partyShort(people, childAges)} (${agesText(childAges)})`;
}

const WORD_NUMBERS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const NUMBER = "(\\d{1,2}|a|an|one|two|three|four|five|six|seven|eight|nine|ten)";
const toNumber = (word: string) => WORD_NUMBERS[word] ?? Number(word);

/**
 * Reads a typed answer that mentions children ("2 adults and 2 kids aged 4 and 9"). Returns null when children are
 * not mentioned. `childAges` is only complete when an age was given for every child; otherwise the app asks.
 */
export function parseParty(text: string): { adults: number | null; children: number; childAges: number[] } | null {
  const t = text.toLowerCase();
  const kids = t.match(new RegExp(`\\b${NUMBER}\\s+(?:small |young |little )?(?:kids?|child(?:ren)?|bab(?:y|ies)|toddlers?|infants?)\\b`));
  if (!kids) return null;
  const children = toNumber(kids[1]);
  if (!(children >= 1 && children <= MAX_CHILDREN)) return null;
  const grown = t.match(new RegExp(`\\b${NUMBER}\\s+(?:adults?|grown[- ]?ups?)\\b`));
  const adults = grown ? toNumber(grown[1]) : null;
  const listed = t.slice((kids.index ?? 0) + kids[0].length).match(/^\W*(?:aged?|ages|who (?:are|is))?\s*(\d{1,2}(?:\s*(?:,|and|&)\s*\d{1,2})*)\s*(?:years?|yrs?|y\/o)?/);
  const ages = listed ? listed[1].split(/\D+/).filter(Boolean).map(Number) : [];
  const complete = ages.length === children && ages.every((a) => a <= MAX_CHILD_AGE);
  return { adults: adults !== null && adults >= 1 && adults <= MAX_ADULTS ? adults : null, children, childAges: complete ? ages : [] };
}
