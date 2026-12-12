import { create } from "zustand";
import { Linking } from "react-native";
import * as SecureStore from "expo-secure-store";
import { API_BASE_URL } from "@/config/api";
import { useThemeStore, type ThemeMode } from "./useThemeStore";
import { useTripDraftStore } from "./useTripDraftStore";

export type AuthProvider = "google" | "apple" | "facebook" | "email" | "phone" | null;

/** The sign-ins that open the phone's browser and come back through app/auth.tsx. */
export type SocialProvider = "facebook" | "google";
export const SOCIAL_NAME: Record<SocialProvider, string> = { facebook: "Facebook", google: "Google" };
export const isSocialProvider = (value: unknown): value is SocialProvider => value === "facebook" || value === "google";

/** The persisted-on-backend profile fields — all null until the user
 * actually sets them (a brand-new real account starts empty, not with
 * placeholder demo content). themeMode mirrors useThemeStore's own value
 * once a real account has one saved — see fetchProfile/updateProfile. */
export interface RealProfile {
  bio: string | null;
  languages: string | null;
  location: string | null;
  themeMode: ThemeMode | null;
}

const TOKEN_KEY = "journey_auth_token";
// Which button the saved session came from ("email" or "facebook"), so "Signed in with…" survives a restart.
const PROVIDER_KEY = "journey_auth_provider";
// The signed-in person's name and email, so they show at once, before the server has answered.
const USER_KEY = "journey_auth_user";
/** When to ask again if the server could not confirm a saved sign-in: the free server can take a minute to wake. */
const SESSION_RETRY_MS = [3000, 10_000, 30_000, 60_000];
const EMPTY_PROFILE: RealProfile = { bio: null, languages: null, location: null, themeMode: null };

/** What "Create account" sends along with the email. */
export interface SignupDetails {
  mode?: "signin" | "signup";
  firstName?: string;
  lastName?: string;
  ageConfirmed?: boolean;
  /** Checked by the server to be 18 or over, and not stored. */
  age?: number;
  gender?: "male" | "female" | "other";
}

/** An email sign-in whose code was right but whose account still needs age and gender. It is held in memory
 * only: the person is not signed in until saveDetails has worked. */
export interface PendingSignIn {
  token: string;
  user: { name: string | null; email: string | null; firstName?: string | null; lastName?: string | null };
}

interface ProfileState {
  isSignedIn: boolean;
  authProvider: AuthProvider;
  name: string | null;
  email: string | null;
  token: string | null;
  profile: RealProfile;
  /** True while the app is checking for a previously-saved session on
   * launch — lets screens avoid flashing "Guest" before the real answer
   * is known. */
  restoring: boolean;

  /** Checks SecureStore for a saved session token and, if found, signs the person
   * in with it straight away, then confirms it with the backend (see
   * confirmSession). Call once on app start. */
  restoreSession: () => Promise<void>;

  /** Real request to the backend: generates and stores a one-time code
   * server-side and emails it (see journey-backend/README.md; `devCode` is
   * only returned by a local development server). mode "signin" (the default)
   * needs an existing account: if there is none the answer is `noAccount: true`
   * so the screen can offer to create one. mode "signup" sends the details from
   * the create-account form (names and the 18+ tick); the account itself is only
   * made when the code is confirmed. `field` says which form field an error is about. */
  requestCode: (email: string, options?: SignupDetails) => Promise<{ ok: boolean; devCode?: string; error?: string; noAccount?: boolean; field?: string }>;

  /** Real request to the backend: verifies the code, creates the account
   * on first sign-in, and returns a real session token that's persisted
   * to SecureStore. */
  verifyCode: (email: string, code: string, name?: string) => Promise<{ ok: boolean; error?: string; needsNewCode?: boolean; pending?: PendingSignIn }>;

  /** The "One more step" screen: saves names, age and gender, and only then signs the person in.
   * `expired` means the held sign-in no longer works, so they must start again. */
  saveDetails: (pending: PendingSignIn, details: { firstName: string; lastName: string; age: number; gender: "male" | "female" | "other" }) => Promise<{ ok: boolean; error?: string; field?: string; expired?: boolean }>;

  /** Opens Facebook or Google sign-in in the phone's browser. Only resolves once the
   * browser has been opened (or says plainly why not, e.g. the provider isn't set up
   * on the server yet); the sign-in itself finishes in app/auth.tsx when the provider
   * sends the person back to the app. */
  startSocialLogin: (provider: SocialProvider) => Promise<{ ok: boolean; error?: string }>;

  /** Swaps the one-time code a Facebook or Google sign-in hands back for a real
   * session, the same one an email sign-in produces (a token saved to SecureStore). */
  completeSocialLogin: (provider: SocialProvider, code: string) => Promise<{ ok: boolean; error?: string }>;

  /** Permanently deletes the signed-in person's account and everything the server
   * keeps about them. Google Play requires that anyone who can create an account in
   * the app can also delete it. It does NOT sign this phone out: call signOut()
   * afterwards (DeleteAccountSheet does, when the person taps Done). Things saved only
   * on the phone (hearts, saved trips) are not touched. */
  deleteAccount: () => Promise<{ ok: boolean; error?: string }>;

  /** Loads the signed-in user's real profile fields from the backend —
   * also applies a saved themeMode to useThemeStore, so a saved
   * preference follows the account across reinstalls/devices, not just
   * this one's local storage. */
  fetchProfile: () => Promise<void>;

  /** Saves a partial update to the backend and updates local state from
   * its response — call with just the fields that changed. For
   * themeMode specifically, prefer setThemeMode below, which also
   * updates useThemeStore so the UI reflects it immediately. */
  updateProfile: (partial: Partial<RealProfile>) => Promise<{ ok: boolean; error?: string }>;

  /** Updates the theme locally (immediate, works for guests too) and, for
   * a real signed-in account, also persists it to the backend so it's
   * restored on other devices/reinstalls via fetchProfile. */
  setThemeMode: (mode: ThemeMode) => void;

  /** UI-only for Apple — no real sign-in is wired up for it (that needs an Apple
   * Developer Program enrollment, which only you can create), and the app doesn't
   * offer an Apple button. Marks the user as signed in locally; swap in a real
   * provider call at the same call site once credentials exist.
   * Facebook and Google are real: see startSocialLogin / completeSocialLogin. */
  signIn: (provider: Exclude<AuthProvider, null>, name?: string) => void;

  skip: () => void;
  signOut: () => Promise<void>;
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  isSignedIn: false,
  authProvider: null,
  name: null,
  email: null,
  token: null,
  profile: EMPTY_PROFILE,
  restoring: true,

  restoreSession: async () => {
    try {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      // Nothing saved, or the person has signed in afresh while this was reading.
      if (!token || get().token) {
        set({ restoring: false });
        return;
      }
      const savedProvider = await SecureStore.getItemAsync(PROVIDER_KEY).catch(() => null);
      const saved = await readSavedUser();
      set({
        isSignedIn: true,
        authProvider: isSocialProvider(savedProvider) ? savedProvider : "email",
        name: saved?.name ?? null,
        email: saved?.email ?? null,
        token,
        restoring: false,
      });
      // Not awaited: a sleeping server must not hold up the app.
      void confirmSession(token);
    } catch {
      // The phone's secure storage could not be read: carry on as a guest.
      set({ restoring: false });
    }
  },

  requestCode: async (email, options) => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/request-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, ...options }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 503) return { ok: false, error: "We can't send email codes right now. Please continue with Google or Facebook below, or try again later." };
      if (res.status === 404 && data.code === "no_account") return { ok: false, noAccount: true, error: data.error };
      if (!res.ok) return { ok: false, error: data.error ?? "Something went wrong. Please try again.", field: typeof data.field === "string" ? data.field : undefined };
      return { ok: true, devCode: data.devCode };
    } catch {
      return { ok: false, error: "We couldn't reach Jourrrney. Check your internet connection and try again." };
    }
  },

  verifyCode: async (email, code, name) => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/verify-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const said = String(data.error ?? "");
        if (res.status === 429) return { ok: false, needsNewCode: true, error: "Too many wrong tries. Ask for a new code below." };
        if (/expired|request a new code/i.test(said)) return { ok: false, needsNewCode: true, error: "That code has expired. Codes last 10 minutes. Ask for a new one below." };
        if (/incorrect/i.test(said)) return { ok: false, error: "That code didn't work. Check the 6 digits and try again." };
        return { ok: false, error: said || "Something went wrong. Please try again." };
      }

      // An older account may still need age and gender: hold the sign-in until they are given.
      if (data.needsDetails) return { ok: true, pending: { token: data.token, user: data.user } };
      await keepEmailSignIn(data.token, data.user);
      return { ok: true };
    } catch {
      return { ok: false, error: "We couldn't reach Jourrrney. Check your internet connection and try again." };
    }
  },

  saveDetails: async (pending, details) => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/details`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${pending.token}` },
        body: JSON.stringify(details),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) return { ok: false, expired: true, error: "That took too long. Please sign in again." };
      if (!res.ok) return { ok: false, error: data.error ?? "Something went wrong. Please try again.", field: typeof data.field === "string" ? data.field : undefined };
      await keepEmailSignIn(pending.token, data.user);
      return { ok: true };
    } catch {
      return { ok: false, error: "We couldn't reach Jourrrney. Check your internet connection and try again." };
    }
  },

  startSocialLogin: async (provider) => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/${provider}/status`);
      const status = res.ok ? await res.json() : null;
      if (!status?.configured) {
        return { ok: false, error: `${SOCIAL_NAME[provider]} sign-in isn't available right now. Please try another way to sign in.` };
      }
      await Linking.openURL(`${API_BASE_URL}/auth/${provider}/start`);
      return { ok: true };
    } catch {
      return { ok: false, error: "We couldn't reach Jourrrney. Check your internet connection and try again." };
    }
  },

  completeSocialLogin: async (provider, code) => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/${provider}/exchange`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error ?? "That sign-in has expired. Please try again." };

      // The server has accepted the code (and used it up), so a client that cannot keep the login (the web preview
      // has no secure storage) still signs in for this visit, the same as the email sign-in above.
      await SecureStore.setItemAsync(TOKEN_KEY, data.token).catch(() => {});
      await SecureStore.setItemAsync(PROVIDER_KEY, provider).catch(() => {});
      await saveUser(data.user);
      set({
        isSignedIn: true,
        authProvider: provider,
        name: data.user.name,
        email: data.user.email,
        token: data.token,
      });
      get().fetchProfile();
      return { ok: true };
    } catch {
      return { ok: false, error: "Can't reach the server — check your connection and try again." };
    }
  },

  deleteAccount: async () => {
    const { token } = get();
    if (!token) return { ok: false, error: "You're not signed in." };
    try {
      const res = await fetch(`${API_BASE_URL}/auth/account`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
      const data = res.ok ? {} : await res.json().catch(() => ({}));
      // "Account not found" means it is already gone, which is what the person wanted. An expired
      // sign-in is different: the account still exists, so say so rather than claim it was deleted.
      const alreadyGone = res.status === 401 && data.code === "account_not_found";
      if (!res.ok && !alreadyGone) {
        if (data.code === "session_expired") return { ok: false, error: "Your sign-in has run out. Please sign in again, then delete your account." };
        return { ok: false, error: data.error ?? "Couldn't delete your account. Please try again." };
      }
      // Not signing out here: the caller shows "your account has been deleted" first, and signing
      // out swaps the screen underneath it. It calls signOut() when the person taps Done.
      useTripDraftStore.getState().clear(); // the unfinished trip saved on this phone goes too
      return { ok: true };
    } catch {
      return { ok: false, error: "Can't reach the server — check your connection and try again." };
    }
  },

  fetchProfile: async () => {
    const { token } = get();
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/profile`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const { profile } = await res.json();
      set({ profile: { bio: profile.bio, languages: profile.languages, location: profile.location, themeMode: profile.themeMode } });
      // A saved server-side preference wins over whatever the device was
      // already showing (e.g. after a fresh install with no local theme
      // choice yet) — null means the account has never set one, so the
      // local default (system) is left alone.
      if (profile.themeMode) useThemeStore.getState().setMode(profile.themeMode);
    } catch {
      // Leave whatever profile state we already have — a failed refresh
      // shouldn't blank out fields the user can already see.
    }
  },

  updateProfile: async (partial) => {
    const { token, profile } = get();
    if (!token) return { ok: false, error: "Not signed in." };
    try {
      const res = await fetch(`${API_BASE_URL}/profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(partial),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error ?? "Couldn't save — try again." };
      set({ profile: { ...profile, ...data.profile } });
      return { ok: true };
    } catch {
      return { ok: false, error: "Can't reach the server — check your connection." };
    }
  },

  setThemeMode: (mode) => {
    useThemeStore.getState().setMode(mode);
    const { token } = get();
    // Only real accounts (a saved token: email or Facebook) have a backend
    // profile to save this to — Apple is still local-only fake auth
    // (see signIn below), and a guest has no account at all. The theme still
    // applies immediately either way via the setMode call above; this just
    // adds cross-device persistence on top for real accounts.
    if (token) {
      get().updateProfile({ themeMode: mode });
    }
  },

  signIn: (provider, name) => set({ isSignedIn: true, authProvider: provider, name: name ?? null }),

  skip: () => set({ isSignedIn: false, authProvider: null, name: null, email: null, token: null, profile: EMPTY_PROFILE }),

  signOut: async () => {
    useTripDraftStore.getState().clear();
    await endSession();
  },
}));

/** Keeps a finished email sign-in on this phone and shows the person as signed in. A phone that cannot keep the
 * login (the web preview has no secure storage) still signs in for this visit instead of failing. */
async function keepEmailSignIn(token: string, user: { name: string | null; email: string | null }) {
  await SecureStore.setItemAsync(TOKEN_KEY, token).catch(() => {});
  await SecureStore.setItemAsync(PROVIDER_KEY, "email").catch(() => {});
  await saveUser(user);
  useProfileStore.setState({ isSignedIn: true, authProvider: "email", name: user.name, email: user.email, token });
  void useProfileStore.getState().fetchProfile();
}

/** Forgets the saved sign-in on this phone. */
async function endSession() {
  useProfileStore.setState({ isSignedIn: false, authProvider: null, name: null, email: null, token: null, profile: EMPTY_PROFILE });
  for (const key of [TOKEN_KEY, PROVIDER_KEY, USER_KEY]) await SecureStore.deleteItemAsync(key).catch(() => {});
}

async function saveUser(user: { name: string | null; email: string | null }) {
  await SecureStore.setItemAsync(USER_KEY, JSON.stringify({ name: user.name, email: user.email })).catch(() => {});
}

async function readSavedUser(): Promise<{ name: string | null; email: string | null } | null> {
  try {
    const text = await SecureStore.getItemAsync(USER_KEY);
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

/**
 * Asks the server whether a saved sign-in still counts. Only its "401" (run out, or the account no longer exists)
 * signs the person out. Anything else, such as no internet or a server that is waking up, busy or failing, says
 * nothing about the sign-in: it is kept, and the question is asked again a few times.
 */
async function confirmSession(token: string, attempt = 0): Promise<void> {
  /** False once the person has signed out, or signed in again, since the question was asked. */
  const stillCurrent = () => useProfileStore.getState().token === token;
  if (!stillCurrent()) return;
  try {
    const res = await fetch(`${API_BASE_URL}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
    if (!stillCurrent()) return;
    if (res.status === 401) {
      await endSession();
      return;
    }
    if (res.ok) {
      const { user } = await res.json();
      if (!stillCurrent()) return;
      useProfileStore.setState({ name: user.name, email: user.email });
      await saveUser(user);
      await useProfileStore.getState().fetchProfile();
      return;
    }
  } catch {
    // No answer, or one that could not be read: try again below.
  }
  const delay = SESSION_RETRY_MS[attempt];
  if (delay !== undefined) setTimeout(() => void confirmSession(token, attempt + 1), delay);
}

// Exported so app/_layout.tsx can trigger the one-time session check on
// launch without every screen needing to know about restoreSession.
export function bootstrapProfileSession() {
  return useProfileStore.getState().restoreSession();
}
