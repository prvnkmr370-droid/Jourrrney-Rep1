/**
 * Calls journey-backend's POST /plan-trip/ai (see that file for the
 * Gemini-backed implementation, now with a Groq failsafe) to get a real
 * AI-generated itinerary. Deliberately never throws — every failure mode
 * (no network, neither GEMINI_API_KEY nor GROQ_API_KEY configured, both
 * free tiers exhausted/down, malformed response, timeout) resolves to
 * `null`, so the caller can always fall back to the local rule-based
 * generateItinerary() and the "Plan My Trip" button never just breaks
 * because a third-party API had a bad day.
 */
import { API_BASE_URL } from "@/config/api";
import type { Destination } from "@/data/destinations";
import { fetchAiJson } from "./aiRequest";
import type { StyleConfig, GeneratedDay } from "./data";
import { buildKnownPlaces } from "./stops";

// Backend budget is Gemini (12s) + Groq fallback (10s) back-to-back on a
// Gemini failure — give this comfortably more than that ~22s worst case.
const REQUEST_TIMEOUT_MS = 28000;

export interface AiPlanResult {
  /** `stops` here are the raw place names the AI wrote for that day (if any);
   * PlanTrip.tsx matches them against the destination's own data (stops.ts). */
  itinerary: (Pick<GeneratedDay, "day" | "title" | "morning" | "afternoon" | "evening" | "estimatedCost"> & { stops?: string[] })[];
  tips: string[];
}

export async function tryGenerateAiItinerary(
  dest: Destination,
  sc: StyleConfig,
  days: number,
  people: number,
  preferences: string[],
  origin: string,
  startDate: string | null,
  dailyBudget: number,
  onWaking?: () => void,
  /** One id for everything one "Plan my trip" does (a trip with several stops makes one call per stop): they count as one free prompt. */
  promptId?: string,
): Promise<AiPlanResult | null> {
  const res = await fetchAiJson(
    `${API_BASE_URL}/plan-trip/ai`,
    {
      destination: {
        id: dest.id, // lets the server add this place's Comfort Index from travellers' reviews, if it has one
        name: dest.name,
        state: dest.state,
        description: dest.description,
        bestSeason: dest.bestSeason,
        mustEat: dest.mustEat,
        packingTips: dest.packingTips,
        // Our own highlights + nearby places, so the AI prefers real places we
        // already cover (see stops.ts).
        knownPlaces: buildKnownPlaces(dest).map((p) => ({ name: p.name, type: p.type, distance: p.distance })),
      },
      style: { label: sc.label, transport: sc.transport, stay: sc.stay, local: sc.local },
      days,
      people,
      preferences,
      origin,
      startDate,
      dailyBudget,
    },
    REQUEST_TIMEOUT_MS,
    onWaking,
    promptId,
  );
  if (!res || !res.ok) return null;

  try {
    const data = await res.json();
    if (!Array.isArray(data?.itinerary) || data.itinerary.length === 0) return null;

    // Basic shape validation — an LLM occasionally drops a field or
    // returns the wrong type despite the JSON-mode prompt; better to fall
    // back to the local planner than render a broken day card.
    const valid = data.itinerary.every(
      (d: unknown): d is AiPlanResult["itinerary"][number] =>
        !!d && typeof d === "object" &&
        typeof (d as Record<string, unknown>).day === "number" &&
        typeof (d as Record<string, unknown>).title === "string" &&
        typeof (d as Record<string, unknown>).morning === "string" &&
        typeof (d as Record<string, unknown>).afternoon === "string" &&
        typeof (d as Record<string, unknown>).evening === "string" &&
        typeof (d as Record<string, unknown>).estimatedCost === "number",
    );
    if (!valid) return null;

    // `stops` is optional (an older backend, or a model that skipped it,
    // simply returns none) — keep only plain strings so a bad value can never
    // fail an otherwise good plan.
    const itinerary = data.itinerary.map((d: AiPlanResult["itinerary"][number]) => ({
      ...d,
      stops: Array.isArray(d.stops) ? d.stops.filter((n: unknown): n is string => typeof n === "string") : [],
    }));
    return { itinerary, tips: Array.isArray(data.tips) ? data.tips.filter((t: unknown) => typeof t === "string") : [] };
  } catch {
    return null;
  }
}
