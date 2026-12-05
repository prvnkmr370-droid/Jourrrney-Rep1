/** Source of truth: Figma "3.1 Safety Search Home". */
import { useEffect, useMemo, useState } from "react";
import { View, Text, Pressable, TextInput, ScrollView } from "react-native";
import DestImage from "@/components/DestImage";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronRight, Search, X } from "lucide-react-native";
import { ComfortIcon } from "@/components/ComfortIcon";
import { DESTINATIONS, type Destination } from "@/data/destinations";
import { comfortGrade, comfortTone } from "@/data/comfort";
import { useRatingsStore } from "@/store/useRatingsStore";
import { findLiveMatches, matchNonIndiaPlace } from "@/data/matchDestination";
import { withOpacity } from "@/components/withOpacity";
import { useThemeColors } from "@/theme/useThemeColors";
import SosCard from "@/components/safety/SosCard";

interface Props {
  onSelectDestination: (d: Destination) => void;
  onTravelSafeSteps: () => void;
  onTripPrep: () => void;
  onEmergencyContacts: () => void;
  tabBarHeight?: number;
}

export default function SafetySearchHome({ onSelectDestination, onTravelSafeSteps, onTripPrep, onEmergencyContacts, tabBarHeight = 0 }: Props) {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const places = useRatingsStore((s) => s.places);
  useEffect(() => {
    void useRatingsStore.getState().refresh();
  }, []);

  const [query, setQuery] = useState("");

  /** The place's Comfort Index from travellers' reviews, or null while it has none. */
  const indexOf = (d: Destination) => places[d.id]?.comfort?.index ?? null;

  // Places travellers have given a Comfort Index come first, highest first.
  const rated = useMemo(
    () =>
      DESTINATIONS.filter((d) => places[d.id]?.comfort?.index != null).sort(
        (a, b) => places[b.id].comfort!.index! - places[a.id].comfort!.index!,
      ),
    [places],
  );

  // Rendering every destination at once (in a plain ScrollView, with no
  // virtualization) is slow, so below the rated places the default view shows
  // one place per state/UT that is still waiting for reviews, by state name.
  // Typing a query searches the full dataset with the same matcher as the main
  // Search screen, so every destination is still reachable.
  const waiting = useMemo(() => {
    const onePerState = new Map<string, Destination>();
    for (const d of DESTINATIONS) {
      if (d.hidden || places[d.id]?.comfort?.index != null) continue;
      const current = onePerState.get(d.state);
      if (!current || d.listOrder > current.listOrder) onePerState.set(d.state, d);
    }
    return [...onePerState.values()].sort((a, b) => a.state.localeCompare(b.state));
  }, [places]);

  // A query naming a well-known place outside India (e.g. "dubai") must
  // never silently surface a coincidental fuzzy match (e.g. "Dubdi
  // Monastery") as its safety card — see matchNonIndiaPlace's doc comment
  // in matchDestination.ts. Without this, the fuzzy matcher rarely
  // returns zero results for real-word input, so the "No destinations
  // match" empty state below almost never fires for exactly the queries
  // that most need it.
  const nonIndiaPlace = useMemo(() => matchNonIndiaPlace(query), [query]);
  const matches = useMemo(() => {
    if (!query.trim() || nonIndiaPlace) return [];
    return findLiveMatches(query, 20); // best match first
  }, [query, nonIndiaPlace]);

  const searching = query.trim().length > 0;
  const sections = searching
    ? [{ title: null, list: matches }]
    : [
        { title: "Rated by travellers", list: rated },
        { title: "Waiting for reviews", list: waiting },
      ].filter((s) => s.list.length > 0);

  const row = (d: Destination) => {
    const index = indexOf(d);
    const tone = index === null ? null : c[comfortTone(index)];
    return (
      <Pressable
        key={d.id}
        accessibilityRole="button"
        accessibilityLabel={`${d.name}, ${d.state}. ${index === null ? "No reviews yet" : `Comfort Index ${index.toFixed(1)} out of 10, ${comfortGrade(index)}`}`}
        onPress={() => onSelectDestination(d)}
        style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 16, padding: 12 }}
      >
        <DestImage source={{ uri: d.image }} style={{ width: 56, height: 64, borderRadius: 12 }} contentFit="cover" />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 14, color: c.textPrimary }}>{d.name}</Text>
          <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 12, color: c.textSecondary }}>{d.state}</Text>
        </View>
        {index !== null && tone ? (
          <View style={{ alignItems: "center", minWidth: 68, backgroundColor: withOpacity(tone, 0.15), borderRadius: 12, paddingVertical: 6, paddingHorizontal: 10 }}>
            <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 15, color: tone }}>{index.toFixed(1)}</Text>
            <Text style={{ fontFamily: "Poppins_600SemiBold", fontSize: 10, color: tone }}>{comfortGrade(index)}</Text>
          </View>
        ) : (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Text style={{ fontFamily: "Poppins_600SemiBold", fontSize: 11.5, color: c.primary }}>No reviews yet</Text>
            <ChevronRight color={c.primary} size={16} />
          </View>
        )}
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <LinearGradient colors={["#0D5C63", "#1A8A94"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingTop: insets.top + 20, paddingBottom: 24, paddingHorizontal: 20 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <ComfortIcon color="#FFFFFF" size={24} />
          <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 22, color: "#FFFFFF" }}>Comfort Index</Text>
        </View>
        <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 12, color: "rgba(255,255,255,0.75)", marginBottom: 14 }}>
          Travel India with confidence & assurance
        </Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <StatPill label="24/7 Helplines" />
          <StatPill label="8 Solo Tips" />
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: 40 + tabBarHeight }} showsVerticalScrollIndicator={false}>
        <SosCard onManageContacts={onEmergencyContacts} />

        <Pressable
          onPress={onTravelSafeSteps}
          style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: withOpacity(c.teal, 0.08), borderWidth: 1.5, borderColor: withOpacity(c.teal, 0.35), borderRadius: 16, padding: 14 }}
        >
          <ComfortIcon color={c.teal} size={26} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 13, color: c.teal }}>Travel Safe — 5 Steps</Text>
            <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 11, color: c.textSecondary }}>Habits that go a long way, solo or not</Text>
          </View>
          <ChevronRight color={c.teal} size={16} />
        </Pressable>

        <Pressable
          onPress={onTripPrep}
          style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: withOpacity(c.gold, 0.08), borderWidth: 1.5, borderColor: withOpacity(c.gold, 0.35), borderRadius: 16, padding: 14 }}
        >
          <Text style={{ fontSize: 24 }}>🎒</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 13, color: c.gold }}>Trip Prep & Packing</Text>
            <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 11, color: c.textSecondary }}>What to carry, by season</Text>
          </View>
          <ChevronRight color={c.gold} size={16} />
        </Pressable>

        <View>
          <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 15, color: c.textPrimary, marginBottom: 12 }}>Comfort Index by Destination</Text>
          <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 12, lineHeight: 18, color: c.textSecondary, marginTop: -8, marginBottom: 12 }}>
            From travellers' reviews only. Open a place to review it.
          </Text>

          <View
            style={{
              flexDirection: "row", alignItems: "center", gap: 12, height: 52, borderRadius: 18, paddingHorizontal: 16, marginBottom: 14,
              backgroundColor: c.surface, borderWidth: 1.5, borderColor: query ? c.primary : c.border,
            }}
          >
            <Search color={c.textSecondary} size={16} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search any destination..."
              placeholderTextColor={c.textMuted}
              style={{
                flex: 1, fontFamily: "Poppins_400Regular", fontSize: 14, color: c.textPrimary,
                paddingVertical: 0, textAlignVertical: "center", includeFontPadding: false,
              }}
            />
            {query.length > 0 && (
              <Pressable onPress={() => setQuery("")} hitSlop={8}>
                <X color={c.textSecondary} size={16} />
              </Pressable>
            )}
          </View>

          {query.trim().length > 0 && nonIndiaPlace && (
            <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 13, color: c.textSecondary, marginBottom: 10 }}>
              We're currently focused on destinations within India — happy to help you check safety info anywhere in India though!
            </Text>
          )}
          {query.trim().length > 0 && !nonIndiaPlace && matches.length === 0 && (
            <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 13, color: c.textSecondary, marginBottom: 10 }}>
              No destinations match "{query.trim()}".
            </Text>
          )}

          <View style={{ gap: 10 }}>
            {sections.map((section) => (
              <View key={section.title ?? "search"} style={{ gap: 10 }}>
                {section.title ? (
                  <Text accessibilityRole="header" style={{ fontFamily: "Poppins_700Bold", fontSize: 13, color: c.textSecondary, marginTop: 4 }}>{section.title}</Text>
                ) : null}
                {section.list.map(row)}
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function StatPill({ label }: { label: string }) {
  return (
    <View style={{ backgroundColor: "rgba(255,255,255,0.18)", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 }}>
      <Text style={{ fontFamily: "Poppins_600SemiBold", fontSize: 10, color: "#FFFFFF" }}>{label}</Text>
    </View>
  );
}
