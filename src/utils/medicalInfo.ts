/**
 * The medical details a person can keep on the SOS & Help page so they, or someone helping them, can read them fast.
 * Plain data and clean-up rules only; storage is in store/useMedicalInfoStore.ts. Kept on the phone, never sent anywhere.
 */

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

/** Letters allowed in each free-text box. Short on purpose: it has to be read in a hurry. */
export const MAX_MEDICAL_CHARS = 200;

export interface MedicalInfo {
  /** "" when not set. */
  bloodGroup: BloodGroup | "";
  allergies: string;
  medicines: string;
  conditions: string;
}

export const EMPTY_MEDICAL_INFO: MedicalInfo = { bloodGroup: "", allergies: "", medicines: "", conditions: "" };

/** Trims, turns runs of blank lines into one line break, and cuts to the limit. */
export function cleanMedicalText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_MEDICAL_CHARS);
}

/** Turns anything read back from the phone into a safe MedicalInfo (unknown blood groups are dropped). */
export function cleanMedicalInfo(value: Partial<Record<keyof MedicalInfo, unknown>> | null | undefined): MedicalInfo {
  const v = value ?? {};
  const blood = typeof v.bloodGroup === "string" && (BLOOD_GROUPS as readonly string[]).includes(v.bloodGroup) ? (v.bloodGroup as BloodGroup) : "";
  return { bloodGroup: blood, allergies: cleanMedicalText(v.allergies), medicines: cleanMedicalText(v.medicines), conditions: cleanMedicalText(v.conditions) };
}

export function isMedicalInfoEmpty(info: MedicalInfo): boolean {
  return !info.bloodGroup && !info.allergies && !info.medicines && !info.conditions;
}

/**
 * Longest piece of each field that goes into the SOS text. A long text is split into several messages (and costs more),
 * and the text must stay readable for whoever receives it. The full details stay on the card.
 */
export const SOS_FIELD_CHARS = 80;

/** One line, no stray punctuation at the end, cut to SOS_FIELD_CHARS with "..." (plain characters, so the text stays a normal SMS). */
function forText(value: string): string {
  const flat = value.replace(/[.,;]?\s*\n\s*/g, ", ").replace(/\s+/g, " ").replace(/[\s.,;]+$/, "");
  return flat.length <= SOS_FIELD_CHARS ? flat : `${flat.slice(0, SOS_FIELD_CHARS - 3).trimEnd()}...`;
}

/**
 * The line added to the SOS text when the person has switched that on, or "" when there is nothing to add. Most urgent
 * first: blood group, allergies, conditions, medicines.
 */
export function medicalSosLine(info: MedicalInfo): string {
  const parts: string[] = [];
  if (info.bloodGroup) parts.push(`Blood group ${info.bloodGroup}`);
  if (forText(info.allergies)) parts.push(`Allergies: ${forText(info.allergies)}`);
  if (forText(info.conditions)) parts.push(`Conditions: ${forText(info.conditions)}`);
  if (forText(info.medicines)) parts.push(`Medicines: ${forText(info.medicines)}`);
  return parts.length ? `My medical info: ${parts.join("; ")}` : "";
}

