/**
 * Emergency and help numbers shown on the SOS & Help page, each one tap to call.
 *
 * Only numbers read on a government page are listed (checked Dec 2026): 112 and the numbers it replaced (PIB, 112
 * ERSS), 108 (India.gov.in directory), 181 (PIB / Ministry of Women and Child Development), 1091 (Ministry of Home
 * Affairs advisory, 2026), 1363 (Ministry of Tourism), 1033 (NHAI via PIB), 139 (Indian Railways via PIB), 1930
 * (India.gov.in directory).
 *
 * Left out on purpose: 1078 (disaster line, not confirmed on an official page) and the old railway security line 182
 * (Railways said in 2021 it was merged into 139, and no later source confirmed it still works).
 * 1091 is run by state police, so the text says it can vary by state.
 */

export interface EmergencyNumber {
  /** Digits to dial. */
  number: string;
  name: string;
  /** One plain sentence on when to call it. */
  when: string;
}

export const EMERGENCY_NUMBERS_CHECKED = "Dec 2026";

export const EMERGENCY_NUMBERS: EmergencyNumber[] = [
  { number: "112", name: "Any emergency", when: "Police, fire or ambulance. One number for all three." },
  { number: "108", name: "Ambulance", when: "A medical emergency, an accident or a serious injury." },
  { number: "181", name: "Women's helpline", when: "Round-the-clock help for women facing violence. Connects you to police, hospitals and legal aid." },
  { number: "1091", name: "Women in distress", when: "Police help for a woman in danger. It is run by state police, so it can vary by state." },
  { number: "1363", name: "Tourist helpline", when: "Travel help in 12 languages, any time. Toll free from any phone as 1800 11 1363 too." },
  { number: "1033", name: "Highway helpline", when: "An ambulance, crane or patrol on a national highway." },
  { number: "139", name: "Railway helpline", when: "Help, enquiries and complaints during a train journey." },
  { number: "1930", name: "Cyber crime", when: "Online fraud or a scam." },
];
