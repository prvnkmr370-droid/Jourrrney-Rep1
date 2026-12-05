/**
 * Helpers around the saved trip draft (see src/store/useTripDraftStore.ts): turning the saved ids back into the
 * app's places, and saying in plain words what is saved ("Goa, 3 days, 2 people").
 */
import { DESTINATIONS, type Destination } from "@/data/destinations";
import type { TripDraft } from "@/store/useTripDraftStore";
import { STAY_GENERIC } from "./steps/ChatWidgets";
import { partyShort } from "./travellers";

const plainName = (d: Destination) => d.name.replace(/\s*\([^)]*\)/g, "").trim();

/** The draft's places that still exist in the app, with the days saved for each. */
export function draftLegs(draft: TripDraft): { destination: Destination; days: number | null }[] {
  return draft.legs.flatMap((leg) => {
    const destination = DESTINATIONS.find((d) => d.id === leg.destinationId);
    return destination ? [{ destination, days: leg.days }] : [];
  });
}

/** Every answer is saved and every place still exists: the trip can be built without asking anything. */
export function draftIsComplete(draft: TripDraft): boolean {
  const legs = draftLegs(draft);
  return legs.length > 0 && legs.length === draft.legs.length && legs.every((l) => l.days !== null) && !!draft.people && !!draft.style;
}

/** "Goa, 3 days, 2 people, Hotel" — only what has been answered so far. */
export function describeTripDraft(draft: TripDraft, withStay = false): string {
  const legs = draftLegs(draft);
  const parts: string[] = [];
  if (legs.length > 0) parts.push(legs.map((l) => plainName(l.destination)).join(" → "));
  const days = legs.reduce((sum, l) => sum + (l.days ?? 0), 0);
  if (legs.length > 0 && legs.every((l) => l.days !== null) && days > 0) parts.push(`${days} day${days === 1 ? "" : "s"}`);
  if (draft.people) parts.push(draft.childAges?.length ? partyShort(draft.people, draft.childAges) : `${draft.people} ${draft.people === 1 ? "person" : "people"}`);
  if (withStay && draft.style) parts.push(STAY_GENERIC[draft.style].toLowerCase());
  return parts.join(", ");
}

/** The line under the sign-in sheet's title: what is waiting for the person after they sign in. */
export function savedTripLine(draft: TripDraft): string {
  const what = describeTripDraft(draft);
  return what ? `Your trip is saved on this phone: ${what}. It will be waiting for you.` : "Your message to Tia is saved on this phone. It will be waiting for you.";
}
