/**
 * Travellers' photos on places' pages (journey-backend/src/routes/photos.js). Nothing is public until a moderator
 * has approved it.
 *
 * `places` is what everyone sees. `mine` is the signed-in person's own photos with what happened to each. `hidden`
 * (people whose photos this person chose not to see) and `reported` (photos they reported) stay on the phone.
 * `pending` remembers where a guest was before being sent to sign in, so they can carry on when they are back.
 */
import { create } from "zustand";
import { API_BASE_URL } from "@/config/api";
import { useProfileStore } from "./useProfileStore";
import { readJson, writeJson } from "./deviceStorage";

export interface TravellerPhoto {
  id: string;
  url: string;
  width: number;
  height: number;
  /** The uploader's first name. */
  by: string;
  /** A code standing for the uploader, used to hide their photos. */
  uploader: string;
  date: string;
}

export interface MyPhoto {
  id: string;
  placeId: string;
  status: "pending" | "approved" | "rejected";
  /** Why a photo was turned down, in plain words. */
  reason?: string;
  /** Missing once a photo has been turned down: the picture is deleted. */
  url?: string;
  width: number;
  height: number;
}

export type ReportReason = "offensive" | "people" | "notmine" | "wrongplace" | "other";
export type PhotoResult = { ok: true } | { ok: false; error: string };

const STORAGE_KEY = "journey-photos";
/** The free server can take most of a minute to wake up, and a photo takes a while to send. */
const TIMEOUT_MS = 90_000;
const PENDING_WINDOW_MS = 30 * 60 * 1000;

/** The full web address of a picture the server named. */
export const photoUri = (url: string) => `${API_BASE_URL}${url}`;

interface Answer {
  status: number;
  body: any;
}

async function request(path: string, init: RequestInit = {}): Promise<Answer | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, { ...init, signal: controller.signal });
    return { status: res.status, body: await res.json().catch(() => null) };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const signedInHeaders = (): Record<string, string> | null => {
  const token = useProfileStore.getState().token;
  return token ? { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } : null;
};

function failure(answer: Answer | null, otherwise: string): PhotoResult {
  if (answer?.status === 401) return { ok: false, error: "Your sign-in has run out. Please sign in again." };
  if (answer?.status === 413) return { ok: false, error: "That photo is too large. Please choose a smaller one." };
  // The server explains itself in plain words when it refuses.
  if (typeof answer?.body?.error === "string") return { ok: false, error: answer.body.error };
  return { ok: false, error: otherwise };
}

const isRecent = (at: number) => Date.now() - at >= 0 && Date.now() - at < PENDING_WINDOW_MS;

interface PhotosState {
  places: Record<string, { enabled: boolean; photos: TravellerPhoto[] }>;
  mine: MyPhoto[];
  hidden: string[];
  reported: string[];
  pending: { placeId: string; at: number } | null;
  load: (placeId: string) => Promise<void>;
  loadMine: () => Promise<void>;
  /** Sends a photo for review. Calling it means the person agreed to the photo rules. */
  upload: (placeId: string, base64: string) => Promise<PhotoResult>;
  remove: (photoId: string) => Promise<PhotoResult>;
  report: (photoId: string, reason: ReportReason, about: "photo" | "person") => Promise<PhotoResult>;
  hide: (uploader: string) => void;
  unhide: (uploaders: string[]) => void;
  keepForSignIn: (placeId: string) => void;
  /** True once, if this page was waiting for the person to come back signed in. */
  takePending: (placeId: string) => boolean;
  /** The page to return to after a browser sign-in, if someone was about to add a photo. */
  pendingRoute: () => string | null;
}

export const usePhotosStore = create<PhotosState>((set, get) => ({
  places: {},
  mine: [],
  hidden: [],
  reported: [],
  pending: null,

  load: async (placeId) => {
    const answer = await request(`/photos/place/${encodeURIComponent(placeId)}`);
    // A server without photos answers "not found": the section then simply isn't shown.
    if (answer?.status !== 200 || !Array.isArray(answer.body?.photos)) return;
    set((state) => ({ places: { ...state.places, [placeId]: { enabled: answer.body.enabled === true, photos: answer.body.photos } } }));
  },

  loadMine: async () => {
    const headers = signedInHeaders();
    if (!headers) return;
    const answer = await request("/photos/mine", { headers });
    // Ignore an answer that arrives after the person has signed out or switched account.
    if (answer?.status === 200 && Array.isArray(answer.body?.photos) && signedInHeaders()?.Authorization === headers.Authorization) set({ mine: answer.body.photos });
  },

  upload: async (placeId, base64) => {
    const headers = signedInHeaders();
    if (!headers) return { ok: false, error: "Please sign in to add a photo." };
    const answer = await request(`/photos/${encodeURIComponent(placeId)}`, { method: "POST", headers, body: JSON.stringify({ image: base64, accepted: true }) });
    if (answer?.status !== 201 || !answer.body?.photo) return failure(answer, "Couldn't send your photo. Check your connection and try again.");
    set((state) => ({ mine: [answer.body.photo, ...state.mine] }));
    return { ok: true };
  },

  remove: async (photoId) => {
    const headers = signedInHeaders();
    if (!headers) return { ok: false, error: "Please sign in to remove your photo." };
    const answer = await request(`/photos/${encodeURIComponent(photoId)}`, { method: "DELETE", headers });
    // "Not found" means it is already gone, which is what was wanted.
    if (answer?.status !== 200 && answer?.status !== 404) return failure(answer, "Couldn't remove your photo. Try again.");
    set((state) => ({
      mine: state.mine.filter((p) => p.id !== photoId),
      places: Object.fromEntries(Object.entries(state.places).map(([id, place]) => [id, { ...place, photos: place.photos.filter((p) => p.id !== photoId) }])),
    }));
    return { ok: true };
  },

  report: async (photoId, reason, about) => {
    const answer = await request(`/photos/${encodeURIComponent(photoId)}/report`, {
      method: "POST",
      headers: signedInHeaders() ?? { "Content-Type": "application/json" },
      body: JSON.stringify({ reason, about }),
    });
    if (answer?.status !== 201 && answer?.status !== 404) return failure(answer, "Couldn't send your report. Try again.");
    set((state) => ({ reported: state.reported.includes(photoId) ? state.reported : [...state.reported, photoId].slice(-200) }));
    return { ok: true };
  },

  hide: (uploader) => set((state) => ({ hidden: state.hidden.includes(uploader) ? state.hidden : [...state.hidden, uploader] })),
  unhide: (uploaders) => set((state) => ({ hidden: state.hidden.filter((u) => !uploaders.includes(u)) })),

  keepForSignIn: (placeId) => set({ pending: { placeId, at: Date.now() } }),
  takePending: (placeId) => {
    const waiting = get().pending;
    if (!waiting || waiting.placeId !== placeId) return false;
    set({ pending: null });
    return isRecent(waiting.at);
  },
  pendingRoute: () => {
    const waiting = get().pending;
    return waiting && isRecent(waiting.at) ? `/destination/${waiting.placeId}` : null;
  },
}));

// Written only after the saved copy has been read back.
let loaded = false;
usePhotosStore.subscribe((state) => {
  if (loaded) void writeJson(STORAGE_KEY, { hidden: state.hidden, reported: state.reported, pending: state.pending });
});

/** Resolves once the saved copy has been read. A sign-in that returns through a cold start waits on it. */
export const photosReady: Promise<void> = readJson<{ hidden?: string[]; reported?: string[]; pending?: PhotosState["pending"] }>(STORAGE_KEY)
  .then((stored) => {
    const now = usePhotosStore.getState();
    usePhotosStore.setState({
      hidden: [...new Set([...(stored?.hidden ?? []), ...now.hidden])],
      reported: [...new Set([...(stored?.reported ?? []), ...now.reported])],
      pending: now.pending ?? (stored?.pending && isRecent(stored.pending.at) ? stored.pending : null),
    });
  })
  .catch(() => {})
  .then(() => {
    loaded = true;
  });

// "Mine" follows the sign-in: signing out (or deleting the account) forgets it.
useProfileStore.subscribe((state, previous) => {
  if (state.token === previous.token) return;
  usePhotosStore.setState(state.token ? { mine: [] } : { mine: [], pending: null });
  if (state.token) void usePhotosStore.getState().loadMine();
});
