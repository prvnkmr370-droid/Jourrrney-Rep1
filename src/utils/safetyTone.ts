/**
 * The friendly voice of the "Safety tips and help" page and its home-page row.
 *
 * The guide's own data (womenSafety, journeyGuides) is written in many voices, so
 * this file only decides the wording the app puts around it: a plain, kind verdict
 * for each stay level, a one-line teaser for the home row, and a gentle rewrite of
 * the commonest blunt openings ("Avoid ..." -> "Better to skip ..."). It never hides
 * a risk: restricted areas, bad air and scams are still listed, with the reason.
 */
import type { Destination } from "@/data/destinations";
import { getJourneyGuide } from "@/data/journeyGuides";

/** Placeholders in the avoid / safe lists ("N/A — a well-managed attraction") are not places. */
const PLACEHOLDER = /^(n\/a|none|no specific|nothing)/i;
const AFTER_DARK = /night|dark|after \d|evening|late|9pm|10pm|11pm/i;

export function cleanAreas(items: string[] | undefined): string[] {
  return (items ?? []).map((s) => s.trim()).filter((s) => s && !PLACEHOLDER.test(s));
}

/** "Avoid X" -> "Better to skip X"; "Don't X" / "Never X" -> "Best not to X". */
export function softened(text: string): string {
  return text
    .replace(/^Avoid /i, "Better to skip ")
    .replace(/^(Don't|Do not|Never|Do NOT) /i, "Best not to ");
}

/** Our guide has something to say about evenings here (an area to skip, or a night-worded tip). */
export function hasEveningTips(d: Destination): boolean {
  const ws = d.womenSafety;
  return cleanAreas(ws.avoidAreas).length > 0 || ws.precautions.some((p) => AFTER_DARK.test(p));
}

/** The one line under "Safety tips and help" on the place's page. It comes from the guide's tips, not from any score. */
export function safetyTeaser(d: Destination): string {
  return hasEveningTips(d) ? "Helplines and easy habits · evenings best in busy areas" : "Helplines, easy habits and who to call";
}

/** Notes in the guide's advisory that it marks as a warning (air quality, restricted areas...). */
export function headsUpCount(d: Destination): number {
  return getJourneyGuide(d.id)?.travelAdvisory?.alerts.filter((a) => a.level === "warning").length ?? 0;
}
