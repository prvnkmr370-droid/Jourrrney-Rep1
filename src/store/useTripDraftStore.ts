/**
 * The trip a person was planning when the app sent them to sign in, kept on this phone so it is still there
 * when they come back. AI is for signed-in people, so a guest who reaches for it is taken to sign in, and
 * everything they had typed used to be lost on the way (the planner's answers lived only in the screen's memory).
 *
 * What is kept: the places, days, people, stay type and interests (never the chat bubbles), plus the one typed
 * message, if any, that needed AI and was turned away. It stays on this phone and is never sent to our server.
 *
 * How it is used: the planner saves it as the person answers (ChatStep). When the planner is turned away from AI
 * it notes the time (`refusedAt`); the sign-in sheet then notes `resumeAt` when the person taps Sign in. Once they
 * are signed in, the planner finds `resumeAt`, takes the draft and carries on by itself (PlanTrip): it builds
 * the AI plan, or asks the next question. The draft is dropped when the AI plan is built, on Start over, on sign
 * out or account deletion, and after three days.
 */
import { create } from "zustand";
import type { TravelStyle } from "@/screens/PlanTrip/data";
import { readJson, writeJson } from "./deviceStorage";

const STORAGE_KEY = "journey-trip-draft";
/** A draft older than this is forgotten. */
export const DRAFT_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
/** How long after tapping "Sign in" the person has to finish signing in for the planner to carry on by itself. */
export const SIGN_IN_WINDOW_MS = 30 * 60 * 1000;

export interface TripDraft {
  /** When the draft was last changed (ms since 1970). */
  savedAt: number;
  /** The destination page the trip was started from, or null when it was started from the Plan Trip tab. */
  fromDestId: string | null;
  legs: { destinationId: string; days: number | null }[];
  people: number | null;
  /** Ages of the travellers under 18 (see screens/PlanTrip/travellers.ts). Missing in drafts saved earlier. */
  childAges?: number[];
  style: TravelStyle | null;
  stayType: string | null;
  interests: string[];
  /** A typed idea that needed AI and was turned away; replayed once the person is signed in. */
  pendingText: string | null;
  /** When the planner was last turned away from AI. */
  refusedAt: number | null;
  /** When the person tapped Sign in from the planner (or its sheet): carry on once they are signed in. */
  resumeAt: number | null;
}

type DraftPatch = Partial<Omit<TripDraft, "savedAt">>;

interface TripDraftState {
  draft: TripDraft | null;
  /** The saved copy has been read back from the phone. */
  hydrated: boolean;
  /** Merges the changes into the draft (starting one if needed). */
  save: (patch: DraftPatch) => void;
  clear: () => void;
  /** Says "carry on when I am signed in". Returns false when there is nothing to carry on with. With `onlyAfterRefusal`
   * (the sign-in sheet, which any AI feature can open) it also needs the planner to have been turned away just now. */
  armResume: (onlyAfterRefusal: boolean) => boolean;
  /** The draft for the planner that asked, once, if the person signed in in time; null otherwise. The planner for a
   * destination page passes that destination's id, the Plan Trip tab passes null. */
  takeResume: (forDestId: string | null) => TripDraft | null;
  /** Where to send the person after a browser sign-in so they land back in the planner, or null for the usual place. */
  resumeRoute: () => string | null;
}

const blank = (): TripDraft => ({
  savedAt: Date.now(),
  fromDestId: null,
  legs: [],
  people: null,
  childAges: [],
  style: null,
  stayType: null,
  interests: [],
  pendingText: null,
  refusedAt: null,
  resumeAt: null,
});

/** A draft worth keeping: at least one place, or a typed idea waiting for AI. */
export const draftHasContent = (d: TripDraft | null | undefined): d is TripDraft => !!d && (d.legs.length > 0 || !!d.pendingText);
const isFresh = (d: TripDraft, now = Date.now()) => now - d.savedAt < DRAFT_MAX_AGE_MS;
export const isRecent = (t: number | null | undefined, now = Date.now()) => typeof t === "number" && now - t >= 0 && now - t < SIGN_IN_WINDOW_MS;

export const useTripDraftStore = create<TripDraftState>((set, get) => ({
  draft: null,
  hydrated: false,

  save: (patch) => set((state) => ({ draft: { ...(state.draft ?? blank()), ...patch, savedAt: Date.now() } })),

  clear: () => set({ draft: null }),

  armResume: (onlyAfterRefusal) => {
    const d = get().draft;
    if (!draftHasContent(d) || !isFresh(d)) return false;
    if (onlyAfterRefusal && !isRecent(d.refusedAt)) return false;
    set({ draft: { ...d, resumeAt: Date.now() } });
    return true;
  },

  takeResume: (forDestId) => {
    const d = get().draft;
    if (!draftHasContent(d) || !isFresh(d) || !isRecent(d.resumeAt) || d.fromDestId !== forDestId) return null;
    // Used up: another planner on screen must not build the same trip a second time.
    set({ draft: { ...d, resumeAt: null, refusedAt: null } });
    return d;
  },

  resumeRoute: () => {
    const d = get().draft;
    if (!draftHasContent(d) || !isFresh(d) || !isRecent(d.resumeAt)) return null;
    return d.fromDestId ? `/plan/${d.fromDestId}` : "/(tabs)/plan";
  },
}));

// Write-through, like the saved trips: every change is copied to the phone, but only after the saved copy has been
// read back, so the first (empty) state cannot overwrite it.
let loaded = false;
useTripDraftStore.subscribe((state) => {
  if (loaded) void writeJson(STORAGE_KEY, state.draft);
});

/** Resolves once the saved draft has been read back. A sign-in that returns through a cold start waits on it. */
export const tripDraftReady: Promise<void> = readJson<TripDraft>(STORAGE_KEY)
  .then((stored) => {
    const usable =
      !!stored && Array.isArray(stored.legs) && Array.isArray(stored.interests) && typeof stored.savedAt === "number" && Date.now() - stored.savedAt < DRAFT_MAX_AGE_MS;
    // Something saved while the read was in flight is newer than what was on the phone.
    if (usable && !useTripDraftStore.getState().draft) useTripDraftStore.setState({ draft: { ...blank(), ...stored } });
  })
  .catch(() => {})
  .then(() => {
    loaded = true;
    useTripDraftStore.setState({ hydrated: true });
    void writeJson(STORAGE_KEY, useTripDraftStore.getState().draft);
  });
