/**
 * The same one-tap tabs as GettingThere.tsx, for places whose nearest hubs have
 * not been worked out: each tab shows what the place's own guide says about that
 * way of travelling (where to arrive, time, fare, tip, last steps). Nothing is
 * called "nearest" here, and no ticket search is offered, because the guide's
 * airport or station has not been checked.
 */
import { ActivityIndicator, Text, View } from "react-native";
import { Bike, BusFront, Car, Footprints, Info, MapPin, Plane, Route, Ship, TrainFront, type LucideIcon } from "lucide-react-native";
import type { PersonalMode, ReachKind, StepIcon } from "@/utils/howToReach";
import { useThemeColors } from "@/theme/useThemeColors";
import { openMapDirections, openMapSearch } from "@/utils/openMaps";
import type { RouteInfoResult } from "./routeInfo";
import type { RoadEnd } from "@/data/roadEnds";
import { Accordion, HubCard, ModeTabs, Note, OriginRow, OtherRow, RoadEndCard, Tag, type Stat } from "./GettingThere";

const MAX_FONT = 1.3;
const STEP_ICON: Record<StepIcon, typeof Car> = { bike: Bike, car: Car, bus: BusFront, footprints: Footprints, pin: MapPin };
const TAB: Record<ReachKind, { label: string; Icon: LucideIcon; hub: string; route: string }> = {
  flight: { label: "Fly", Icon: Plane, hub: "the airport", route: "a flight" },
  train: { label: "Train", Icon: TrainFront, hub: "the station", route: "a train" },
  road: { label: "Road", Icon: BusFront, hub: "the bus stand", route: "a road" },
  water: { label: "Ferry", Icon: Ship, hub: "the jetty", route: "a ferry" },
  other: { label: "Other", Icon: Route, hub: "where you arrive", route: "another" },
};

/** A text that starts with a time: "~2h", "10-min", "1.5–3h", "4–7 days", "~15–20 min". */
const CLEAR_TIME = /^(~?\s?\d[\d.,]*\s?(?:h|min)?(?:\s?[–-]\s?~?\d[\d.,]*)?\+?[\s-]?(?:h|hrs?|hours?|mins?|minutes|days?)\b(?:\s?\d+\s?(?:m|min)\b)?\+?)(.*)$/i;

/**
 * The time box, only when the whole text is one time with at most a few words after it.
 * "1–3h depending on origin" -> box "1–3h / depending on origin".
 * Anything with a second leg or a choice is printed in full instead, so the first
 * number is never shown as if it were the whole journey ("1.5h from Delhi plus a ~2h drive"),
 * and a note such as "Jammu Airport is ~88 km away" is never called a travel time.
 */
function timeParts(full: string, origin: string): { stat: Stat | null; line: string } {
  const text = full.trim();
  const m = CLEAR_TIME.exec(text);
  const rest = m ? m[2].trim().replace(/^flight\b\s*/i, "") : "";
  if (m && !rest) return { stat: { value: m[1], label: origin ? `from ${origin}` : "travel time" }, line: "" };
  const oneLeg = rest.length <= 28 && !/[\d;,(+/]|\b(plus|then|or|and)\b/i.test(rest) && /^(from|by|depending|via|each|road|total|round)\b/i.test(rest);
  return m && oneLeg ? { stat: { value: m[1], label: rest }, line: "" } : { stat: null, line: text };
}

/** One way of travelling as the place's guide describes it: the card, its tip and the last steps. */
export function GuideWay({ mode: m, place, origin, fromLocation }: { mode: PersonalMode; place: string; origin: string; fromLocation: boolean }) {
  const c = useThemeColors();
  const small = { fontFamily: "Poppins_400Regular", fontSize: 13, lineHeight: 19, color: c.textSecondary } as const;
  const arrival = m.arrivalName;
  const code = /\(([A-Z]{2,5})\)/.exec(arrival)?.[1];
  const title = arrival ? arrival.replace(/\s*\([A-Z]{2,5}\)/, "").trim() : m.label;
  // The guide's own time is read in full, so a sentence is never cut off half way.
  const time = timeParts(m.departure ? m.personalTime : m.duration, m.departure ? origin : "");
  const stats: Stat[] = [];
  if (time.stat) stats.push(time.stat);
  // "₹1,200–₹3,500 cab / ₹400–₹700 bus" is two fares: written out in full, never as one "typical fare".
  const severalFares = (m.cost.match(/₹/g)?.length ?? 0) > 2 || /₹.*\/.*₹/.test(m.cost);
  if (m.costShort && !severalFares) stats.push({ value: m.costShort, label: "typical fare" });
  return (
    <View style={{ gap: 12 }}>
      {origin && m.departure ? (
        <>
          <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_800ExtraBold", fontSize: 13, lineHeight: 19, letterSpacing: 0.8, color: c.textSecondary }}>LEAVE FROM</Text>
          <OtherRow
            title={m.departure.name}
            meta={m.departure.distance}
            button="Directions"
            spoken={`Directions to ${m.departure.name}. Opens your maps app.`}
            onPress={() => {
              const from = m.departure!.name.replace(/\s*\(.*\)\s*$/, "");
              // Started from the phone's position: directions from where you are, not a search near a city.
              if (fromLocation) void openMapDirections(from);
              else void openMapSearch(`${from}, ${origin}`);
            }}
          />
        </>
      ) : null}
      <HubCard
        chip={arrival ? "ARRIVE AT" : "THE ROUTE"}
        title={title}
        code={code}
        area={arrival ? m.arrivalDistance : undefined}
        stats={stats}
        mapQuery={arrival ? `${arrival.split(/ — /)[0]}, ${place}` : undefined}
      >
        {arrival && m.label.includes("+") ? <Text maxFontSizeMultiplier={MAX_FONT} style={small}>{m.label}</Text> : null}
        {m.fastest || m.cheapest || m.bookAhead ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {m.fastest ? <Tag text="Fastest" tone="green" /> : null}
            {m.cheapest ? <Tag text="Cheapest" tone="green" /> : null}
            {m.bookAhead ? <Tag text="Book ahead" tone="amber" /> : null}
          </View>
        ) : null}
        {time.line ? <Text maxFontSizeMultiplier={MAX_FONT} style={small}>{time.line}</Text> : null}
        {m.cost && (severalFares || m.cost !== m.costShort) ? (
          <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_600SemiBold", fontSize: 14, lineHeight: 21, color: c.textPrimary }}>Fares: {m.cost.replace(/\s+\/\s+/g, " · ")}</Text>
        ) : null}
      </HubCard>
      {m.tip ? <Note text={m.tip} /> : null}
      {m.steps.length > 0 ? (
        <Accordion title={`From ${TAB[m.kind].hub} to ${place}`}>
          {m.steps.map((s, i) => {
            const Icon = STEP_ICON[s.icon];
            return (
              <View key={`${i}-${s.action}`} style={{ flexDirection: "row", gap: 10, paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderTopColor: c.borderSoft }}>
                <Icon color={c.textSecondary} size={16} style={{ marginTop: 3 }} />
                <View style={{ flex: 1 }}>
                  <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 14, lineHeight: 21, color: c.textPrimary }}>{s.action}</Text>
                  {s.cost || s.duration ? <Text maxFontSizeMultiplier={MAX_FONT} style={small}>{[s.cost, s.duration].filter(Boolean).join(" · ")}</Text> : null}
                </View>
              </View>
            );
          })}
        </Accordion>
      ) : null}
    </View>
  );
}

/** The ferry and trek (or other) tabs a place needs besides Fly, Train and Road. */
export function extraTabInfo(modes: PersonalMode[]) {
  return (["water", "other"] as const)
    .filter((k) => modes.some((m) => m.kind === k))
    .map((k) => ({ id: k as ReachKind, Icon: TAB[k].Icon, label: k === "other" && modes.some((m) => m.kind === "other" && /trek/i.test(m.label)) ? "Trek" : TAB[k].label }));
}

interface Props {
  modes: PersonalMode[];
  place: string;
  origin: string;
  fromLocation: boolean;
  exact: { approximate?: boolean } | null;
  estimate: RouteInfoResult | null;
  estimateState: "idle" | "loading" | "done" | "failed";
  tab: string | null;
  onTab: (kind: string) => void;
  onChangeOrigin: () => void;
  /** Set for a place no road reaches: said on every tab, and the Road tab names where the road stops. */
  roadEnd?: RoadEnd;
  /** Set where there is no railway at all (the islands). */
  noRail?: string;
  /** Said on the Fly tab of an island place whose guide lists no flight. */
  reach?: string;
}

export default function GuideTabs({ modes, place, origin, fromLocation, exact, estimate, estimateState, tab, onTab, onChangeOrigin, roadEnd, noRail, reach }: Props) {
  const c = useThemeColors();
  // Fly, Train and Road are always there; Ferry and the rest only where the place has them.
  const tabs = [...(["flight", "train", "road"] as ReachKind[]).map((k) => ({ id: k, Icon: TAB[k].Icon, label: TAB[k].label })), ...extraTabInfo(modes)];
  const kinds = tabs.map((t) => t.id);
  const selected = kinds.find((k) => k === tab) ?? kinds.find((k) => modes.some((m) => m.kind === k)) ?? "flight";
  const shown = modes.filter((m) => m.kind === selected);
  const who = exact ? "you" : origin;
  const small = { fontFamily: "Poppins_400Regular", fontSize: 13, lineHeight: 19, color: c.textSecondary } as const;

  return (
    <View style={{ gap: 12 }}>
      <ModeTabs tabs={tabs} selected={selected} onSelect={onTab} />
      <OriginRow origin={origin} onChange={onChangeOrigin} />
      {roadEnd ? <Note tone="red" text={roadEnd.note} /> : null}

      {origin && exact?.approximate ? <Note text="Your phone shared only an approximate location, so the nearest airport and station may be a little off." /> : null}
      {origin && estimateState === "loading" ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 4 }}>
          <ActivityIndicator size="small" color={c.textSecondary} />
          <Text maxFontSizeMultiplier={MAX_FONT} style={small}>Finding routes from {who}…</Text>
        </View>
      ) : origin && estimateState === "done" && estimate ? (
        <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 4 }}>
          <Route color={c.gold} size={15} style={{ marginTop: 3 }} />
          <Text maxFontSizeMultiplier={MAX_FONT} style={[small, { flex: 1 }]}>
            <Text style={{ fontFamily: "Poppins_700Bold", color: c.textPrimary }}>About {estimate.distanceKm.toLocaleString("en-IN")} km</Text> from {who}. Estimated from the map.
          </Text>
        </View>
      ) : origin && estimateState === "failed" ? (
        <Note text={`We couldn't work out routes from ${who} just now, so these are the general ways.`} />
      ) : null}

      {roadEnd && selected === "road" ? <RoadEndCard end={roadEnd} /> : null}
      {noRail && selected === "train" ? (
        <Note tone="red" text={noRail} />
      ) : reach && selected === "flight" && shown.length === 0 ? (
        <Note tone="teal" text={reach} />
      ) : roadEnd && selected === "road" && shown.length === 0 ? null : shown.length === 0 ? (
        <View style={{ backgroundColor: c.surface, borderWidth: 1.5, borderStyle: "dashed", borderColor: c.border, borderRadius: 20, padding: 14, gap: 8 }}>
          <Tag text="NOT LISTED" tone="grey" />
          <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 18, lineHeight: 25, color: c.textPrimary }}>
            This guide doesn't list {TAB[selected].route} route to {place}
          </Text>
          <Text maxFontSizeMultiplier={MAX_FONT} style={small}>Try the other tabs.</Text>
        </View>
      ) : (
        shown.map((m) => <GuideWay key={m.key} mode={m} place={place} origin={origin} fromLocation={fromLocation} />)
      )}

      <View style={{ flexDirection: "row", gap: 6 }}>
        <Info color={c.textSecondary} size={13} style={{ marginTop: 3 }} />
        <Text maxFontSizeMultiplier={MAX_FONT} style={{ flex: 1, fontFamily: "Poppins_400Regular", fontSize: 12, lineHeight: 18, color: c.textSecondary }}>
          From this place's guide, not checked place by place. Distances and fares are approximate. Please check before you travel.
        </Text>
      </View>
    </View>
  );
}
