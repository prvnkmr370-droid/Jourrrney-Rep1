/**
 * "How people actually get there": a short card for places far from every airport and station, where a straight
 * "nearest airport" says little. It says in plain words: which big city most people go through (the gateway), the
 * shared taxi or bus for the road part, a helicopter where one really flies, and any permit or registration.
 *
 * Only facts a person read on an official page (or, for shared jeeps, in several travel guides) are written here, with
 * the month they were checked. A place with no entry shows nothing from this file, so nothing is guessed. Fares are left
 * out on purpose: they change and the sources disagree.
 *
 * Permits are kept per state (PERMIT_BY_STATE) so every place in that state shows them. Only states whose official
 * site was opened and read are listed. Ladakh and Sikkim are NOT listed: Ladakh's own government page says Indian
 * tourists no longer need an Inner Line Permit (an environment fee applies), and Sikkim's rules were not confirmed
 * on an official page.
 */

export interface OfficialLink {
  label: string;
  url: string;
}

export interface PermitInfo {
  /** "Permit needed", "Registration needed". */
  title: string;
  text: string;
  link?: OfficialLink;
}

export interface RemoteAccess {
  /** When the facts were last read on the official pages, e.g. "Dec 2026". */
  checked: string;
  /** Which big city most people go through, and how they get there. */
  gateway: string;
  /** The shared taxi, jeep or bus for the road part, and how long it takes. */
  road?: string;
  helicopter?: { text: string; link?: OfficialLink };
  /** Replaces the state's permit text for this place (for example a yatra registration). */
  permit?: PermitInfo;
  /** Where the facts came from, in a few words. */
  sources: string;
}

export const PERMIT_CHECKED = "Dec 2026";

/** Every place in these states. Text names who needs it and where to apply; it never states a fee (they changed and sources disagree). */
export const PERMIT_BY_STATE: Record<string, PermitInfo> = {
  "Arunachal Pradesh": {
    title: "Permit needed",
    text: "If you don't live in Arunachal Pradesh, you need an Inner Line Permit (e-ILP). Apply online; a tourist e-ILP covers up to 14 days. Foreign visitors need a Protected Area Permit.",
    link: { label: "Official e-ILP site", url: "https://eilp.arunachal.gov.in/" },
  },
  Nagaland: {
    title: "Permit needed",
    text: "If you don't live in Nagaland, you need an Inner Line Permit (ILP). Every kind of ILP can now be applied for online.",
    link: { label: "Official Nagaland ILP site", url: "https://ilp.nagaland.gov.in/" },
  },
  Manipur: {
    title: "Permit needed",
    text: "If you don't live in Manipur, you need an Inner Line Permit (ILP). Apply on the official Manipur ILP site before you travel.",
    link: { label: "Official Manipur ILP site", url: "https://manipurilponline.mn.gov.in/" },
  },
  Mizoram: {
    title: "Permit needed",
    text: "If you don't live in Mizoram, you need an Inner Line Pass (ILP). Apply on the official Mizoram site before you travel. Foreign visitors follow different rules.",
    link: { label: "Official Mizoram ILP site", url: "https://ilp.mizoram.gov.in/" },
  },
  Lakshadweep: {
    title: "Entry permit needed",
    text: "Everyone who doesn't live on the islands, Indian visitors included, needs an entry permit. Apply online well before your trip.",
    link: { label: "Official Lakshadweep e-permit site", url: "https://epermit.utl.gov.in/" },
  },
};

export const REMOTE_ACCESS: Record<string, RemoteAccess> = {
  // https://tawang.nic.in/?p=2807 (Tawang district: How to Reach), read Dec 2026; shared jeeps from several travel guides.
  tawang: {
    checked: "Dec 2026",
    gateway: "Fly or take a train to Guwahati (GAU, GHY), about 480 km away. Tezpur (TEZ, 330 km) has a few regional flights.",
    road: "Shared Sumo jeeps and buses run from Guwahati, Tezpur and Bomdila. Allow 14 to 16 hours; most people stop a night at Bomdila or Dirang. Landslides are common in July and August.",
    helicopter: {
      text: "Flies on set days from Guwahati (55 to 60 min) and Naharlagun, in clear weather only. Keep a road plan as backup.",
      link: { label: "Booking details", url: "https://tawang.nic.in/?p=2807" },
    },
    sources: "Tawang district site; travel guides for the jeeps"
  },

  // https://heliyatra.irctc.co.in/ (official: Uttarakhand + IRCTC) and https://registrationandtouristcare.uk.gov.in/ , read Dec 2026.
  // Gaurikund buses/taxis and the road end are from the reviewed card (roadEnds.ts / gateways.ts).
  kedarnath: {
    checked: "Dec 2026",
    gateway: "Fly to Dehradun (DED) or take a train to Haridwar or Rishikesh, then go by road.",
    road: "Buses and taxis run to Gaurikund from Dehradun, Rishikesh, Haridwar and Srinagar (Garhwal). The road ends there. The rest is on foot or by pony.",
    helicopter: {
      text: "Flies from Phata, Sersi and Guptkashi in the open season. Seats are sold only on the official IRCTC HeliYatra site. Check it for dates and beware of look-alike sites.",
      link: { label: "Official HeliYatra booking site", url: "https://heliyatra.irctc.co.in/" },
    },
    permit: {
      title: "Registration needed",
      text: "Register for the Char Dham yatra before you go. You also need your registration to book a helicopter.",
      link: { label: "Official yatra registration", url: "https://registrationandtouristcare.uk.gov.in/" },
    },
    sources: "official HeliYatra and yatra sites"
  },
};

export type RemoteCard =
  | { kind: "full"; access: RemoteAccess; permit?: PermitInfo }
  | { kind: "permit"; permit: PermitInfo };

/** What the card shows for a place: the full card where one was written, else just the state's permit, else nothing. */
export function getRemoteCard(destId: string, state: string): RemoteCard | undefined {
  const access = REMOTE_ACCESS[destId];
  const statePermit = PERMIT_BY_STATE[state];
  if (access) return { kind: "full", access, permit: access.permit ?? statePermit };
  if (statePermit) return { kind: "permit", permit: statePermit };
  return undefined;
}
