/**
 * Makes a travel style fit the place being planned. STYLE_CONFIGS (data.ts) describe a style in
 * general ("2AC Train or Budget Flight"), which was wrong for places with no station. The lines the
 * plan shows (getting there, where to stay, getting around, booking checklist) are worked out here
 * from the place's own data: its airports and stations (placeGateways.ts), its stay guide and its
 * local transport. Where the app holds nothing, it says so rather than guessing.
 */
import type { Destination } from "@/data/destinations";
import { getGateways } from "@/data/placeGateways";
import type { StyleConfig, TravelStyle } from "./data";

/** A station this close is the way in; further off, a junction nearby is usually the better one. */
const STATION_AT_HAND_KM = 30;
/** Further than this, a "nearest station" is no help (Ladakh's would be Jammu Tawi). */
const STATION_TOO_FAR_KM = 300;

export function stayFor(dest: Destination, style: TravelStyle) {
  const index = style === "backpacker" ? 0 : style === "comfortable" ? 1 : Math.min(2, dest.accommodation.length - 1);
  return dest.accommodation[index] ?? dest.accommodation[0];
}

const airportName = (name: string) => `${name.replace(/\s+(International\s+)?Airport\b.*$/i, "")} airport`;
const stationName = (name: string) => (/(junction|central|terminus|station|\bjn\.?)$/i.test(name) ? name : `${name} station`);
const km = (value: number) => `${Math.round(value)} km`;
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const nightly = (price: string) => (/night/i.test(price) ? price : `${price} a night`);

function hubsFor(dest: Destination) {
  const g = getGateways(dest.id);
  const airport = g?.air.find((a) => a.service !== "few") ?? g?.air[0];
  const nearest = g?.rail[0] && g.rail[0].km <= STATION_TOO_FAR_KM ? g.rail[0] : undefined;
  const station = !nearest
    ? undefined
    : nearest.km <= STATION_AT_HAND_KM
      ? nearest
      : (g!.rail.find((r) => r.junction && r.km <= Math.min(nearest.km * 1.6 + 20, STATION_TOO_FAR_KM)) ?? nearest);
  return { g, airport, station };
}

function gettingThere(dest: Destination, style: TravelStyle): string {
  const { g, airport, station } = hubsFor(dest);
  if (!airport && !station) return "See the Fly, Train and Road tabs for this place";

  const air = airport && `${airportName(airport.name)} (${km(airport.km)})`;
  const rail = station && `${stationName(station.name)} (${km(station.km)})`;
  const stationAtHand = !!station && station.km <= STATION_AT_HAND_KM;

  // Where the road stops short (a trek, a boat), say where to get to and what comes after.
  const end = g?.roadEnd;
  const onward = end ? ` to ${end.name}, then ${lowerFirst(end.step)}` : "";
  const byRoad = end ? `, then by road${onward}` : "";

  if (style === "backpacker") {
    if (stationAtHand) return `Train to ${rail}${byRoad}`;
    if (rail) return `Train to ${rail}, then bus or shared cab${onward}`;
    return `Fly to ${air}, then bus or shared cab${onward}`;
  }
  if (style === "premium") {
    if (air) return `Fly to ${air}, then a private cab${onward}`;
    return `Train to ${rail}, then a private cab${onward}`;
  }
  if (stationAtHand && air) return `Train to ${rail}, or fly to ${air}${byRoad}`;
  if (air && rail) return `Fly to ${air} or train to ${rail}, then by road${onward}`;
  return air ? `Fly to ${air}, then by road${onward}` : `Train to ${rail}, then by road${onward}`;
}

const plainMode = (mode: string) => mode.replace(/\s*\([^)]*\)/g, "").trim();

function gettingAround(dest: Destination, style: TravelStyle): string {
  const modes = dest.localTransport.filter((t) => t.available !== false).map((t) => plainMode(t.mode));
  if (modes.length === 0) return "Ask your stay how to get around";
  if (style === "backpacker") {
    const cheap = modes.filter((m) => /bus|auto|rickshaw|shared|metro|ferry|walk/i.test(m));
    return (cheap.length ? cheap : modes).slice(0, 2).join(" · ");
  }
  if (style === "premium" && modes.some((m) => /cab|taxi|car/i.test(m))) return "Private cab with a driver";
  return modes.slice(0, 2).join(" · ");
}

function checklist(dest: Destination, style: TravelStyle): string[] {
  const { g, airport, station } = hubsFor(dest);
  const list: string[] = [];
  // Only the first sentence ("There is no railway close by."): the second can name a different station
  // from the one suggested here, and the two would read as a contradiction.
  const noRail = g?.railNone ? (g.railNone.match(/^[^.]*\./)?.[0] ?? g.railNone) : "";
  if (station) {
    list.push(`${noRail ? `${noRail} ` : ""}Book trains to ${stationName(station.name)} on IRCTC early; holiday dates fill up.`);
  } else if (noRail) {
    list.push(`${noRail} Book your bus or flight early.`);
  } else {
    list.push("Check the Fly, Train and Road tabs for this place before you book.");
  }
  if (airport && style !== "backpacker") {
    list.push(`Compare flights to ${airportName(airport.name)} (${airport.code}) on a few dates before booking.`);
  }
  list.push("Book your stay with free cancellation, so you can change plans.");
  if (style === "backpacker") {
    list.push("Carry some cash for buses, autos and small eateries.", "Download an offline map before you leave.");
  } else {
    list.push("Agree the cab fare, or the day rate, before you start.");
  }
  return list;
}

/**
 * Whether the place's own stay list answers the choice made in the chat. The chat shows a place's own
 * three stay types when it has them; otherwise it shows the app's general three, and only the cheapest
 * of those can safely be matched to what the place lists.
 */
const hasOwnStay = (dest: Destination, style: TravelStyle) => dest.accommodation.length >= 3 || style === "backpacker";

/** Short name of the stay for one stop of a multi-stop trip. */
export function stayName(dest: Destination, base: StyleConfig): string {
  return (hasOwnStay(dest, base.id) && stayFor(dest, base.id)?.type) || base.stay;
}

function stayLine(dest: Destination, base: StyleConfig): string {
  const stay = stayFor(dest, base.id);
  if (!stay) return base.stay;
  if (hasOwnStay(dest, base.id)) return `${stay.type} · ${nightly(stay.priceRange)}`;
  return `${base.stay}. Stays we list here: ${dest.accommodation.map((a) => a.type).join(", ")}`;
}

export function placeStyleConfig(dest: Destination, base: StyleConfig): StyleConfig {
  return {
    ...base,
    transport: gettingThere(dest, base.id),
    stay: stayLine(dest, base),
    local: gettingAround(dest, base.id),
    bookingTips: checklist(dest, base.id),
  };
}

/** Big cities a guide's first day starts from. The traveller may be starting somewhere else. */
const ASSUMED_START = /^Arrive from (?:Bengaluru|Bangalore|Delhi|New Delhi|Mumbai|Chennai|Kolkata|Hyderabad|Pune|Ahmedabad)(?:\/[A-Za-z]+)?(?=[.,;])/;

/** "Arrive from Bengaluru." becomes the traveller's own start, or just "Arrive." when none was given. */
export function fromTravellersStart(text: string, origin: string): string {
  const own = origin.trim();
  return text.replace(ASSUMED_START, own ? `Arrive from ${own}` : "Arrive");
}
