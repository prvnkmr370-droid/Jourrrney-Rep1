/**
 * A person's medical details (blood group, allergies, medicines, conditions) for the SOS & Help page. Kept on this
 * phone only (never sent to our server) and read back when the app starts. Signing out does not remove them; the
 * person can delete them from the card. Same write-through pattern as useSafetyGuardStore.
 *
 * `includeInSos` is the person's own switch for writing these details into the SOS text. It starts off, and it turns
 * itself off when the details are deleted or emptied.
 */
import { create } from "zustand";
import { readJson, writeJson } from "./deviceStorage";
import { cleanMedicalInfo, EMPTY_MEDICAL_INFO, isMedicalInfoEmpty, medicalSosLine, type MedicalInfo } from "@/utils/medicalInfo";

const STORAGE_KEY = "journey-medical";

interface MedicalInfoState {
  info: MedicalInfo;
  /** Write the details into the SOS text. Off until the person turns it on. */
  includeInSos: boolean;
  /** The saved copy has been read back from the phone. */
  hydrated: boolean;
  /** The last change could not be written to the phone, so it would be gone after the app closes. */
  saveFailed: boolean;
  save: (next: MedicalInfo) => void;
  setIncludeInSos: (on: boolean) => void;
  clear: () => void;
}

export const useMedicalInfoStore = create<MedicalInfoState>((set) => ({
  info: EMPTY_MEDICAL_INFO,
  includeInSos: false,
  hydrated: false,
  saveFailed: false,
  save: (next) => {
    const info = cleanMedicalInfo(next);
    set((state) => ({ info, includeInSos: isMedicalInfoEmpty(info) ? false : state.includeInSos }));
  },
  setIncludeInSos: (on) => set((state) => ({ includeInSos: on && !isMedicalInfoEmpty(state.info) })),
  clear: () => set({ info: EMPTY_MEDICAL_INFO, includeInSos: false }),
}));

// Write-through, but only after the saved copy has been read back, so the first (empty) state cannot overwrite it.
let loaded = false;
useMedicalInfoStore.subscribe((state, previous) => {
  if (!loaded || (state.info === previous.info && state.includeInSos === previous.includeInSos)) return;
  void writeJson(STORAGE_KEY, { ...state.info, includeInSos: state.includeInSos }).then((ok) => useMedicalInfoStore.setState({ saveFailed: !ok }));
});

/** Resolves once the saved details have been read back. */
export const medicalInfoReady: Promise<void> = readJson<Partial<MedicalInfo> & { includeInSos?: unknown }>(STORAGE_KEY)
  .then((stored) => {
    if (!stored) return;
    const info = cleanMedicalInfo(stored);
    useMedicalInfoStore.setState({ info, includeInSos: stored.includeInSos === true && !isMedicalInfoEmpty(info) });
  })
  .catch(() => {})
  .then(() => {
    loaded = true;
    useMedicalInfoStore.setState({ hydrated: true });
  });

/** The line to add to an SOS text right now: "" unless the person turned the option on and has something saved. */
export function medicalLineForSos(): string {
  const { info, includeInSos } = useMedicalInfoStore.getState();
  return includeInSos ? medicalSosLine(info) : "";
}
