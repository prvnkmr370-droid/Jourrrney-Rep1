/**
 * The people who get a person's SOS text, and the words it starts with. Kept on this phone only (never sent to our
 * server) and read back when the app starts, so they are there in an emergency. Signing out does not remove them.
 */
import { create } from "zustand";
import { readJson, writeJson } from "./deviceStorage";
import { checkContact, cleanPhone, DEFAULT_SOS_MESSAGE, MAX_CONTACTS, MAX_MESSAGE_CHARS, MAX_NAME_CHARS, type ContactProblem, type EmergencyContact } from "@/utils/sos";

const STORAGE_KEY = "journey-safety";

interface Saved {
  contacts: EmergencyContact[];
  /** "" means the standard words. */
  message: string;
}

interface SafetyGuardState extends Saved {
  /** The saved copy has been read back from the phone. */
  hydrated: boolean;
  /** The last change could not be written to the phone, so it would be gone after the app closes. */
  saveFailed: boolean;
  /** Adds a contact, or changes the one with this id. Returns what is wrong, or null when saved. */
  saveContact: (input: { id?: string; name: string; phone: string }) => ContactProblem | null;
  removeContact: (id: string) => void;
  setMessage: (text: string) => void;
}

export const useSafetyGuardStore = create<SafetyGuardState>((set, get) => ({
  contacts: [],
  message: "",
  hydrated: false,
  saveFailed: false,

  saveContact: ({ id, name, phone }) => {
    const { contacts } = get();
    const problem = checkContact(contacts, { id, name, phone });
    if (problem) return problem;
    const contact = { id: id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name: name.trim().slice(0, MAX_NAME_CHARS), phone: cleanPhone(phone)! };
    set({ contacts: id ? contacts.map((c) => (c.id === id ? contact : c)) : [...contacts, contact] });
    return null;
  },

  removeContact: (id) => set((state) => ({ contacts: state.contacts.filter((c) => c.id !== id) })),

  setMessage: (text) => {
    const message = text.trim().slice(0, MAX_MESSAGE_CHARS);
    set({ message: message === DEFAULT_SOS_MESSAGE ? "" : message });
  },
}));

// Write-through: every change is copied to the phone, but only after the saved copy has been read back, so the first
// (empty) state cannot overwrite it.
let loaded = false;
useSafetyGuardStore.subscribe((state, previous) => {
  if (!loaded || (state.contacts === previous.contacts && state.message === previous.message)) return;
  void writeJson(STORAGE_KEY, { contacts: state.contacts, message: state.message }).then((ok) => useSafetyGuardStore.setState({ saveFailed: !ok }));
});

/** Resolves once the saved contacts have been read back. */
export const safetyContactsReady: Promise<void> = readJson<Saved>(STORAGE_KEY)
  .then((stored) => {
    if (!stored || !Array.isArray(stored.contacts)) return;
    const contacts = stored.contacts
      .filter((c) => c && typeof c.id === "string" && typeof c.name === "string" && typeof c.phone === "string" && cleanPhone(c.phone))
      .slice(0, MAX_CONTACTS);
    useSafetyGuardStore.setState({ contacts, message: typeof stored.message === "string" ? stored.message.slice(0, MAX_MESSAGE_CHARS) : "" });
  })
  .catch(() => {})
  .then(() => {
    loaded = true;
    useSafetyGuardStore.setState({ hydrated: true });
  });
