/**
 * "How to get there" on a destination's home page, straight under Places Near.
 * Every destination has the same row of tabs (Fly, Train, Road, and Ferry or Trek
 * where there is one) so one tap switches between the ways of travelling.
 *
 * Places whose nearest airport, station and bus station are known show them
 * (tabs/how-to-reach/GettingThere.tsx); the rest show what the place's own guide
 * says (tabs/how-to-reach/GuideTabs.tsx). Under the tabs: how to get from there to
 * the main sight, what getting around costs once you are there, and a button to
 * the route planner page once a starting city is chosen.
 *
 * The phone is asked for location only when "Use my current location" is tapped,
 * and a refusal never blocks anything. Sizes follow the redesign's rules: nothing
 * under 12pt, buttons of at least 44pt, and text that wraps at 130%.
 */
import { useEffect, useState } from "react";
import { View, Text, Pressable, useWindowDimensions } from "react-native";
import { Bike, Bus, Car, Compass, Footprints, Route, Ship } from "lucide-react-native";
import type { Destination } from "@/data/destinations";
import { getJourneyGuide } from "@/data/journeyGuides";
import { localModes, personalise, reachModes, sightText, type LocalIcon, type PersonalMode } from "@/utils/howToReach";
import { getLocationPermission, useDetectLocation, type DetectResult } from "@/hooks/useDetectLocation";
import { useOriginStore } from "@/store/useOriginStore";
import { getGateways, getRoadEnd } from "@/data/placeGateways";
import { ISLAND_TEXT, islandsOf } from "@/data/roadEnds";
import GettingThere from "./tabs/how-to-reach/GettingThere";
import GuideTabs, { extraTabInfo, GuideWay } from "./tabs/how-to-reach/GuideTabs";
import { estimateRouteInfoLocally } from "./tabs/how-to-reach/localRouteEstimate";
import type { RouteInfoResult } from "./tabs/how-to-reach/routeInfo";
import OriginPicker, { shortCity } from "./OriginPicker";
import RemoteAccessCard from "./RemoteAccessCard";
import { useThemeColors } from "@/theme/useThemeColors";
import { withOpacity } from "@/components/withOpacity";

const MAX_FONT = 1.3;

const LOCAL_ICON: Record<LocalIcon, typeof Car> = { ship: Ship, bike: Bike, bus: Bus, footprints: Footprints, car: Car };
const ESTIMATES = new Map<string, RouteInfoResult | null>();
const REFRESH_AFTER_MS = 30 * 60 * 1000;

const NOTICE: Record<Extract<DetectResult, { ok: false }>["reason"], string> = {
  "services-off": "Location is switched off on your phone. Turn it on, or choose your city instead.",
  denied: "Location is off for this app. No problem: choose your city instead. You can turn it on later in your phone's Settings.",
  blocked: "Location is off for this app. No problem: choose your city instead. You can turn it on later in your phone's Settings.",
  "no-fix": "We couldn't find you just now (the signal may be weak). Try again, or choose your city instead.",
  failed: "Something went wrong finding your location. Please choose your city instead.",
};
export default function HowToGetThere({ destination: d, onOpenPlanner }: { destination: Destination; onOpenPlanner: () => void }) {
  const c = useThemeColors();
  const { width } = useWindowDimensions();
  const guide = getJourneyGuide(d.id);
  const placeName = d.name.replace(/\s*\([^)]*\)/g, "").trim();
  const originCity = useOriginStore((st) => st.originCity);
  const originSource = useOriginStore((st) => st.originSource);
  const originPoint = useOriginStore((st) => st.originPoint);
  const originFixedAt = useOriginStore((st) => st.originFixedAt);
  const recentOrigins = useOriginStore((st) => st.recentOrigins);
  const setOrigin = useOriginStore((st) => st.setOrigin);
  const originShort = originCity ? shortCity(originCity) : "";
  const exact = originSource === "gps" && originPoint ? originPoint : null;
  const { locating, detectQuietly } = useDetectLocation();
  const [permission, setPermission] = useState<"granted" | "denied" | "unasked">("unasked");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [estimate, setEstimate] = useState<RouteInfoResult | null>(null);
  const [estimateState, setEstimateState] = useState<"idle" | "loading" | "done" | "failed">("idle");

  useEffect(() => {
    void getLocationPermission().then(setPermission);
  }, []);

  // The routes from the chosen city: worked out on the phone from the nearest airport / station lists
  // and map distance (no server, no AI), remembered for the session so changing places is instant.
  useEffect(() => {
    if (!originCity) {
      setEstimate(null);
      setEstimateState("idle");
      return;
    }
    const key = exact ? `${d.id}|gps:${exact.lat.toFixed(3)},${exact.lon.toFixed(3)}` : `${d.id}|${originCity}`;
    if (ESTIMATES.has(key)) {
      const hit = ESTIMATES.get(key) ?? null;
      setEstimate(hit);
      setEstimateState(hit ? "done" : "failed");
      return;
    }
    let cancelled = false;
    setEstimateState("loading");
    void estimateRouteInfoLocally(originCity, { id: d.id, name: d.name, state: d.state }, exact ? { lat: exact.lat, lon: exact.lon } : null)
      .catch(() => null)
      .then((result) => {
        ESTIMATES.set(key, result);
        if (cancelled) return;
        setEstimate(result);
        setEstimateState(result ? "done" : "failed");
      });
    return () => {
      cancelled = true;
    };
  }, [originCity, exact?.lat, exact?.lon, d.id, d.name, d.state]);

  const useMyLocation = async () => {
    setNotice(null);
    const result = await detectQuietly();
    if (result.ok) {
      setOrigin(result.city, "gps", { lat: result.lat, lon: result.lon, approximate: result.approximate });
      setPermission("granted");
      setPickerOpen(false);
      return;
    }
    if (result.reason === "denied" || result.reason === "blocked") setPermission("denied");
    setNotice(NOTICE[result.reason]);
  };

  // A start that came from the phone's position goes stale when the person moves, so (only if the phone already
  // allows it, and at most every 30 minutes) it is quietly read again when the section opens.
  useEffect(() => {
    if (originSource !== "gps" || permission !== "granted" || Date.now() - originFixedAt < REFRESH_AFTER_MS) return;
    let cancelled = false;
    void detectQuietly().then((result) => {
      if (cancelled || !result.ok) return;
      setOrigin(result.city, "gps", { lat: result.lat, lon: result.lon, approximate: result.approximate });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [originSource, permission]);
  const choose = (city: string) => {
    setOrigin(city, "picked");
    setNotice(null);
    setPickerOpen(false);
  };

  const [tab, setTab] = useState<string | null>(null);
  const baseModes = reachModes(d, guide);
  // To a place no road reaches, a map estimate's departure points and times would be for a journey that does not exist.
  const roadEnd = getRoadEnd(d.id);
  const modes: PersonalMode[] = personalise(baseModes, originCity && estimateState === "done" && !roadEnd ? estimate : null, originShort, !!exact);
  // Places with a known nearest airport, station and bus station show those; the rest show their guide's text. Same tabs for both.
  const found = getGateways(d.id);
  const islands = islandsOf(d.state);
  const noRail = islands ? ISLAND_TEXT[islands].noRail : undefined;
  const gateways = found && noRail && !found.rail.length ? { ...found, railNone: noRail } : found;
  const way = (m: PersonalMode) => <GuideWay key={m.key} mode={m} place={placeName} origin={originShort} fromLocation={originSource === "gps"} />;
  // Beside the hubs: ferries, treks and the like get their own tab, and a helicopter service sits under Fly.
  const extraTabs = extraTabInfo(modes).map((t) => ({ ...t, content: <View style={{ gap: 12 }}>{modes.filter((m) => m.kind === t.id).map(way)}</View> }));
  const helicopters = modes.filter((m) => m.kind === "flight" && /helicopter/i.test(m.label));
  const sight = sightText(guide);
  const local = localModes(d);
  const tileWidth = (width - 32 - 10) / 2;

  return (
    <View style={{ marginTop: 24 }}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 20, lineHeight: 27, color: c.textPrimary, paddingHorizontal: 20 }}>
        How to get there
      </Text>
      <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 13, lineHeight: 19, color: c.textSecondary, paddingHorizontal: 20, marginTop: 2, marginBottom: 12 }}>
        {gateways ? "Pick how you'll travel. We show the nearest place to book to, then the short transfer." : "Pick how you'll travel. One tap switches between them."}
      </Text>

      <RemoteAccessCard destId={d.id} state={d.state} />

      <View style={{ marginHorizontal: 16 }}>
        {gateways ? (
          <GettingThere
            place={placeName}
            gateways={gateways}
            origin={originShort}
            onChangeOrigin={() => setPickerOpen(true)}
            pickerOpen={pickerOpen}
            extraTabs={extraTabs}
            extraAir={helicopters.length ? <View style={{ gap: 12 }}>{helicopters.map(way)}</View> : null}
          />
        ) : (
          <GuideTabs
            // Keyed by the start city and the lookup state so the text is laid out afresh whenever the start changes
            // (on iPhone paragraphs were otherwise left clipped by the earlier layout).
            key={`tabs-${originCity}-${estimateState}`}
            modes={modes}
            place={placeName}
            origin={originShort}
            fromLocation={originSource === "gps"}
            exact={exact}
            estimate={estimate}
            estimateState={estimateState}
            tab={tab}
            onTab={setTab}
            onChangeOrigin={() => setPickerOpen(true)}
            roadEnd={roadEnd}
            noRail={noRail}
            reach={islands ? ISLAND_TEXT[islands].reach : undefined}
          />
        )}
      </View>

      {sight ? (
        // Keyed by the start city and the lookup state so it is laid out afresh when the rows above it change
        // (on iPhone its last line was left clipped after the "From" chip appeared).
        <View key={`sights-${originCity}-${estimateState}`} style={{ marginHorizontal: 16, marginTop: 12, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: withOpacity(c.teal, 0.3), backgroundColor: withOpacity(c.teal, 0.08) }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <Compass color={c.teal} size={18} />
            <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 14.5, lineHeight: 21, color: c.teal }}>From there to the sights</Text>
          </View>
          <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 14, lineHeight: 22, color: c.textPrimary }}>{sight}</Text>
        </View>
      ) : null}

      {local.length > 0 ? (
        <>
          <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 17, lineHeight: 24, color: c.textPrimary, paddingHorizontal: 20, marginTop: 22, marginBottom: 8 }}>
            Getting around once you're there
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, paddingHorizontal: 16 }}>
            {local.map((l) => {
              const Icon = LOCAL_ICON[l.icon];
              return (
                <View key={l.key} style={{ width: tileWidth, minHeight: 84, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: c.borderSoft, backgroundColor: c.surfaceAlt }}>
                  <Icon color={c.gold} size={20} />
                  <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 13.5, lineHeight: 19, color: c.textPrimary, marginTop: 6 }}>{l.mode}</Text>
                  {l.cost ? (
                    <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 13.5, lineHeight: 19, color: c.gold }}>{l.cost}</Text>
                  ) : null}
                </View>
              );
            })}
          </View>
          <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 12.5, lineHeight: 18, color: c.textSecondary, paddingHorizontal: 20, marginTop: 8 }}>
            Fares are typical. Agree the price before you get in.
          </Text>
        </>
      ) : null}

      {originCity ? (
        <>
          <Pressable
            onPress={onOpenPlanner}
            accessibilityRole="button"
            accessibilityLabel={`See the full route from ${originShort} to ${placeName}`}
            android_ripple={{ color: withOpacity(c.onPrimary, 0.2) }}
            style={{
              marginHorizontal: 16, marginTop: 14, minHeight: 52, borderRadius: 12, backgroundColor: c.primary,
              flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 8,
            }}
          >
            <Route color={c.onPrimary} size={19} />
            <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 14.5, lineHeight: 20, color: c.onPrimary }}>See the full route from {originShort}</Text>
          </Pressable>
          <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 12.5, lineHeight: 18, color: c.textSecondary, paddingHorizontal: 20, marginTop: 6 }}>
            Add stops along the way and see more options.
          </Text>
        </>
      ) : null}

      {pickerOpen ? (
        <OriginPicker
          visible
          onClose={() => setPickerOpen(false)}
          onPick={choose}
          onUseLocation={() => void useMyLocation()}
          detecting={locating}
          notice={notice}
          permission={permission}
          recents={recentOrigins}
        />
      ) : null}
    </View>
  );
}
