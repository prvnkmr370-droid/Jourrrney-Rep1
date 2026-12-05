/**
 * The Comfort Index: how comfortable and easy a place is to travel, according ONLY to travellers who have been there.
 * The server works the numbers out from their answers (journey-backend/src/lib/comfort.js, which holds the rules);
 * nothing in the app's own guide data counts towards it. This file holds what people are asked and how the result
 * is worded. The question keys and companion ids must match the server's.
 */

export type ComfortKey = "reach" | "around" | "day" | "night" | "hassle" | "toilets" | "stay";
export type Companion = "solo" | "partner" | "family" | "friends";
/** 2 is the best answer, 1 in between, 0 the worst. */
export type ComfortValue = 0 | 1 | 2;
export type ComfortAnswers = Partial<Record<ComfortKey, ComfortValue>>;

/** A person's own answers about one place. */
export interface MyComfort {
  answers: ComfortAnswers;
  companion: Companion | null;
  woman: boolean;
}

/** What the server says about a place. `index` stays null until enough travellers have answered. */
export interface ComfortSummary {
  count: number;
  index: number | null;
  questions: Partial<Record<ComfortKey, number>>;
  womenSolo: { count: number; index: number } | null;
}

/** Matches the server: how many travellers must answer before an index is shown. */
export const MIN_REVIEWS = 5;

interface Question {
  key: ComfortKey;
  /** The name beside its bar on the place's page. */
  short: string;
  ask: (place: string) => string;
  /** Best first, so their values are 2, 1, 0. */
  options: [string, string, string];
  skip: string;
}

const EASE: Question["options"] = ["Easy", "Manageable", "Difficult"];
const AT_EASE: Question["options"] = ["At ease", "Mostly", "Uneasy"];

export const COMFORT_QUESTIONS: Question[] = [
  { key: "reach", short: "Getting there", ask: (p) => `How easy was it to get to ${p}?`, options: EASE, skip: "Not sure" },
  { key: "around", short: "Getting around", ask: () => "How easy was it to get around once there?", options: EASE, skip: "Not sure" },
  { key: "day", short: "By day", ask: () => "How at ease did you feel during the day?", options: AT_EASE, skip: "Not sure" },
  { key: "night", short: "After dark", ask: () => "How at ease did you feel after dark?", options: AT_EASE, skip: "Didn't go out" },
  { key: "hassle", short: "Free from hassle", ask: () => "Were you bothered by touts, overcharging or unwanted attention?", options: ["Not at all", "A little", "A lot"], skip: "Not sure" },
  { key: "toilets", short: "Clean toilets", ask: () => "Could you find a clean toilet when you needed one?", options: ["Easily", "With effort", "No"], skip: "Didn't need" },
  { key: "stay", short: "Places to stay", ask: () => "How easy was it to find a comfortable place to stay?", options: EASE, skip: "Didn't stay" },
];

export const COMPANIONS: { id: Companion; label: string }[] = [
  { id: "solo", label: "On my own" },
  { id: "partner", label: "Partner" },
  { id: "family", label: "Family" },
  { id: "friends", label: "Friends" },
];

export function comfortGrade(index: number): string {
  if (index >= 8) return "Excellent";
  if (index >= 6) return "Good";
  if (index >= 4) return "Moderate";
  return "Exercise Caution";
}

/** Which theme colour goes with a score. It always comes with a number or a word, never colour alone. */
export function comfortTone(score: number): "success" | "warning" | "danger" {
  return score >= 6 ? "success" : score >= 4 ? "warning" : "danger";
}

/** "7.4/10 · Good" */
export const comfortLabel = (index: number) => `${index.toFixed(1)}/10 · ${comfortGrade(index)}`;
