/**
 * Reviews of places (star ratings and the comfort answers saved with them), all given by signed-in people
 * (journey-backend/src/routes/ratings.js).
 *
 * `places` is the public summary: how many rated each place, the average stars once five have, and the place's
 * Comfort Index figures. A copy is kept on the phone so they still show offline. `mine` and `mineComfort` are the
 * signed-in person's own stars and answers. `pending` holds where a guest was before being sent to sign in (with the
 * stars they tapped, or 0), so their review can open when they are back.
 */
import { create } from "zustand";
import { API_BASE_URL } from "@/config/api";
import { useProfileStore } from "./useProfileStore";
import { readJson, writeJson } from "./deviceStorage";
import type { ComfortSummary, MyComfort } from "@/data/comfort";

export interface PlaceSummary {
  count: number;
  /** null until enough people have rated the place. */
  average: number | null;
  /** Missing until someone has answered the comfort questions. */
  comfort?: ComfortSummary;
}

export type RatingResult = { ok: true } | { ok: false; error: string };

const STORAGE_KEY = "journey-ratings";
const REFRESH_AFTER_MS = 5 * 60 * 1000;
/** The free server can take most of a minute to wake up. */
const TIMEOUT_MS = 60_000;
const WAKE_RETRY_DELAY_MS = 4000;
/** How long a guest has to finish signing in for their tapped stars to still be waiting. */
export const PENDING_WINDOW_MS = 30 * 60 * 1000;
const SAVE_FAILED = "Couldn't save your review. Try again.";

interface Pending {
  placeId: string;
  stars: number;
  at: number;
}

interface RatingsState {
  places: Record<string, PlaceSummary>;
  /** False until a summary has been read (from the server or the phone). Until then the app must not claim a place
   * has "No ratings yet". */
  known: boolean;
  mine: Record<string, number>;
  mineComfort: Record<string, MyComfort>;
  /** The signed-in person's reviews have been read. */
  mineLoaded: boolean;
  pending: Pending | null;
  /** Reads the public summary, at most every few minutes unless forced. */
  refresh: (force?: boolean) => Promise<void>;
  refreshMine: () => Promise<void>;
  /** Saves or changes a review. Calling it means the person has confirmed they visited. `comfort` replaces their
   * earlier answers; leave it out to keep them. */
  save: (placeId: string, stars: number, comfort?: MyComfort) => Promise<RatingResult>;
  remove: (placeId: string) => Promise<RatingResult>;
  keepForSignIn: (placeId: string, stars: number) => void;
  /** The stars waiting for this place (0 if none were tapped), once; null if nothing is waiting or the sign-in took too long. */
  takePending: (placeId: string) => number | null;
  /** The page to return to after a browser sign-in, if a review is waiting. */
  pendingRoute: () => string | null;
}

interface Answer {
  status: number;
  body: any;
}

async function request(path: string, init: RequestInit = {}): Promise<Answer | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(`${API_BASE_URL}${path}`, { ...init, signal: controller.signal });
      // While the server wakes, the host answers 502 or 503 itself: worth one more try.
      if (attempt === 0 && (res.status === 502 || res.status === 503)) {
        await new Promise((resolve) => setTimeout(resolve, WAKE_RETRY_DELAY_MS));
        continue;
      }
      return { status: res.status, body: await res.json().catch(() => null) };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

const signedInHeaders = (): Record<string, string> | null => {
  const token = useProfileStore.getState().token;
  return token ? { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } : null;
};

/** The summary with one place replaced (or dropped, when nobody rates it any more). */
function withPlace(places: Record<string, PlaceSummary>, placeId: string, summary: PlaceSummary): Record<string, PlaceSummary> {
  const next = { ...places };
  if (summary.count > 0) next[placeId] = summary;
  else delete next[placeId];
  return next;
}

const failure = (answer: Answer | null): RatingResult => {
  if (answer?.status === 401) return { ok: false, error: "Your sign-in has run out. Sign in again to rate." };
  // The server explains itself in plain words when it refuses (too many changes, unknown place).
  if (answer && (answer.status === 429 || answer.status === 404) && typeof answer.body?.error === "string") return { ok: false, error: answer.body.error };
  return { ok: false, error: SAVE_FAILED };
};

const isRecent = (at: number) => Date.now() - at >= 0 && Date.now() - at < PENDING_WINDOW_MS;

let lastRefresh = 0;
/** When this phone last saved or removed a rating: a reply to an older question must not undo it. */
let changedAt = 0;

export const useRatingsStore = create<RatingsState>((set, get) => ({
  places: {},
  known: false,
  mine: {},
  mineComfort: {},
  mineLoaded: false,
  pending: null,

  refresh: async (force = false) => {
    if (!force && Date.now() - lastRefresh < REFRESH_AFTER_MS) return;
    const asked = Date.now();
    lastRefresh = asked;
    const answer = await request("/ratings/summary");
    if (answer?.status === 200 && answer.body?.places && changedAt < asked) set({ places: answer.body.places, known: true });
    else lastRefresh = 0; // try again next time
  },

  refreshMine: async () => {
    const headers = signedInHeaders();
    if (!headers) return;
    const asked = Date.now();
    const answer = await request("/ratings/mine", { headers });
    // Ignore an answer that arrives after the person has signed out or switched account.
    if (answer?.status === 200 && answer.body?.ratings && changedAt < asked && signedInHeaders()?.Authorization === headers.Authorization) {
      set({ mine: answer.body.ratings, mineComfort: answer.body.comfort ?? {}, mineLoaded: true });
    }
  },

  save: async (placeId, stars, comfort) => {
    const headers = signedInHeaders();
    if (!headers) return { ok: false, error: "Please sign in to rate." };
    const answer = await request(`/ratings/${encodeURIComponent(placeId)}`, { method: "PUT", headers, body: JSON.stringify({ stars, visited: true, comfort }) });
    if (answer?.status !== 200 || !answer.body?.place) return failure(answer);
    changedAt = Date.now();
    set((state) => {
      const mineComfort = { ...state.mineComfort };
      // The server keeps answers only when at least one question was answered.
      if (comfort && Object.keys(comfort.answers).length > 0) mineComfort[placeId] = comfort;
      else if (comfort) delete mineComfort[placeId];
      return { mine: { ...state.mine, [placeId]: stars }, mineComfort, places: withPlace(state.places, placeId, answer.body.place), known: true };
    });
    return { ok: true };
  },

  remove: async (placeId) => {
    const headers = signedInHeaders();
    if (!headers) return { ok: false, error: "Please sign in to change your rating." };
    const answer = await request(`/ratings/${encodeURIComponent(placeId)}`, { method: "DELETE", headers });
    if (answer?.status !== 200 || !answer.body?.place) {
      const result = failure(answer);
      return result.ok || result.error !== SAVE_FAILED ? result : { ok: false, error: "Couldn't remove your review. Try again." };
    }
    changedAt = Date.now();
    set((state) => {
      const mine = { ...state.mine };
      const mineComfort = { ...state.mineComfort };
      delete mine[placeId];
      delete mineComfort[placeId];
      return { mine, mineComfort, places: withPlace(state.places, placeId, answer.body.place) };
    });
    return { ok: true };
  },

  keepForSignIn: (placeId, stars) => set({ pending: { placeId, stars, at: Date.now() } }),

  takePending: (placeId) => {
    const waiting = get().pending;
    if (!waiting || waiting.placeId !== placeId) return null;
    set({ pending: null });
    return isRecent(waiting.at) ? waiting.stars : null;
  },

  pendingRoute: () => {
    const waiting = get().pending;
    if (!waiting || !isRecent(waiting.at)) return null;
    // With stars tapped on the place's page, go back there (its card opens the review); otherwise to the review.
    return waiting.stars > 0 ? `/destination/${waiting.placeId}` : `/review/${waiting.placeId}`;
  },
}));

// The summary and any waiting stars are kept on the phone (written only after the saved copy has been read back).
let loaded = false;
useRatingsStore.subscribe((state) => {
  if (loaded) void writeJson(STORAGE_KEY, { places: state.places, known: state.known, pending: state.pending });
});

/** Resolves once the saved copy has been read. A sign-in that returns through a cold start waits on it. */
export const ratingsReady: Promise<void> = readJson<{ places?: Record<string, PlaceSummary>; known?: boolean; pending?: Pending | null }>(STORAGE_KEY)
  .then((stored) => {
    const now = useRatingsStore.getState();
    if (stored?.known && stored.places && !now.known) useRatingsStore.setState({ places: stored.places, known: true });
    if (stored?.pending && isRecent(stored.pending.at) && !now.pending) useRatingsStore.setState({ pending: stored.pending });
  })
  .catch(() => {})
  .then(() => {
    loaded = true;
  });

// Whose ratings are "mine" follows the sign-in. Signing out (or deleting the account) forgets them and rereads the
// summary; signing in keeps any waiting stars and reads that person's ratings.
useProfileStore.subscribe((state, previous) => {
  if (state.token === previous.token) return;
  if (!state.token) {
    useRatingsStore.setState({ mine: {}, mineComfort: {}, mineLoaded: false, pending: null });
    void useRatingsStore.getState().refresh(true);
  } else {
    useRatingsStore.setState({ mine: {}, mineComfort: {}, mineLoaded: false });
    void useRatingsStore.getState().refreshMine();
  }
});
