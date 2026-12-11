/**
 * The rules and words behind SOS: which phone numbers are accepted, and the text that is filled in for the person to
 * send. No React and no phone features here, so it can be checked on its own (scripts/test-sos.js).
 */
export const MAX_CONTACTS = 5;
export const MAX_NAME_CHARS = 40;
/** Short on purpose: the location and link are added after it, and a long text is split into several. */
export const MAX_MESSAGE_CHARS = 120;
export const DEFAULT_SOS_MESSAGE = "I need help. Please call me.";
/** India's single emergency number. */
export const EMERGENCY_NUMBER = "112";

export interface EmergencyContact {
  id: string;
  name: string;
  /** Digits only, with a leading + when one was typed. */
  phone: string;
}

export interface SosFix {
  latitude: number;
  longitude: number;
  /** Radius in metres, when the phone says. */
  accuracy: number | null;
  /** When the phone took this position (ms since 1970). */
  timestamp: number;
  /** true: taken just now. false: the last one the phone remembered. */
  fresh: boolean;
}

export interface ContactProblem {
  field: "name" | "phone" | "list";
  message: string;
}

/** The number as it will be texted, or null if it isn't a usable mobile number. */
export function cleanPhone(raw: string): string | null {
  const text = raw.trim();
  if (!/^\+?[\d\s().-]+$/.test(text)) return null;
  const digits = text.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) return null;
  return (text.startsWith("+") ? "+" : "") + digits;
}

/** Indian numbers are shown in the usual 5 + 5 groups; others as saved. */
export function showPhone(phone: string): string {
  const indian = phone.match(/^(\+91)?(\d{5})(\d{5})$/);
  return indian ? [indian[1], indian[2], indian[3]].filter(Boolean).join(" ") : phone;
}

/** The same phone however it was typed: "+91 98765 43210", "098765 43210" and "9876543210" end the same. */
const sameNumberKey = (phone: string) => phone.replace(/\D/g, "").slice(-10);

/** What is wrong with a new contact (no id) or a changed one, or null when it can be saved. */
export function checkContact(contacts: EmergencyContact[], input: { id?: string; name: string; phone: string }): ContactProblem | null {
  if (!input.id && contacts.length >= MAX_CONTACTS) return { field: "list", message: `You can add up to ${MAX_CONTACTS} contacts.` };
  if (!input.name.trim()) return { field: "name", message: "Enter their name." };
  const phone = cleanPhone(input.phone);
  if (!phone) return { field: "phone", message: "Enter a mobile number with 10 to 15 digits." };
  const twin = contacts.find((c) => c.id !== input.id && sameNumberKey(c.phone) === sameNumberKey(phone));
  if (twin) return { field: "phone", message: `${twin.name} already has this number.` };
  return null;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "at 6:42 PM", or "on 27 Nov at 6:42 PM" when it was not today. Written by hand so every phone words it alike. */
function whenText(timestamp: number, now: number): string {
  const d = new Date(timestamp);
  const time = `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${d.getHours() < 12 ? "AM" : "PM"}`;
  return d.toDateString() === new Date(now).toDateString() ? `at ${time}` : `on ${d.getDate()} ${MONTHS[d.getMonth()]} at ${time}`;
}

/** Rounded up, so the text never claims to be more exact than the phone said. */
function accuracyText(metres: number | null): string {
  if (metres == null || !(metres > 0)) return "";
  return metres < 1000 ? ` (within ${Math.ceil(metres / 5) * 5} m)` : ` (within ${Math.ceil(metres / 1000)} km)`;
}

export const mapLink = (fix: { latitude: number; longitude: number }) => `https://maps.google.com/?q=${fix.latitude.toFixed(5)},${fix.longitude.toFixed(5)}`;

/** `medical` is the person's optional medical line (see medicalSosLine), written after the location. */
export function buildSosMessage({ message, fix, now, test = false, medical = "" }: { message: string; fix: SosFix | null; now: number; test?: boolean; medical?: string }): string {
  const lines = test ? ["TEST, no emergency. This is how my SOS message will look:"] : [];
  lines.push(message.trim() || DEFAULT_SOS_MESSAGE);
  if (fix) lines.push(`${fix.fresh ? "My location" : "My last known location,"} ${whenText(fix.timestamp, now)}${accuracyText(fix.accuracy)}:`, mapLink(fix));
  else lines.push("I couldn't add my location.");
  if (medical.trim()) lines.push(medical.trim());
  lines.push("Sent from Jourrrney");
  return lines.join("\n");
}

/** The text for "Share my location" on the SOS & Help page: no emergency wording, just where the person is. */
export function buildShareLocationMessage({ fix, now }: { fix: SosFix; now: number }): string {
  return [`${fix.fresh ? "My location" : "My last known location,"} ${whenText(fix.timestamp, now)}${accuracyText(fix.accuracy)}:`, mapLink(fix), "Sent from Jourrrney"].join("\n");
}
