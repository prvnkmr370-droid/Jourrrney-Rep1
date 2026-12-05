/**
 * A place's Comfort Index, from travellers' reviews and nothing else: the number once enough people have answered,
 * what they said question by question, the women-and-solo figure, and the way to add your own review. Until then it
 * says plainly that there is no Comfort Index yet.
 */
import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { COMFORT_QUESTIONS, MIN_REVIEWS, comfortGrade, comfortLabel, comfortTone } from "@/data/comfort";
import { useRatingsStore } from "@/store/useRatingsStore";
import { useProfileStore } from "@/store/useProfileStore";
import { useThemeColors } from "@/theme/useThemeColors";
import { withOpacity } from "@/components/withOpacity";

const MAX_FONT = 1.3;
const WHITE_SOFT = "rgba(255,255,255,0.9)";

export default function ComfortIndexCard({ placeId, placeName }: { placeId: string; placeName: string }) {
  const c = useThemeColors();
  const known = useRatingsStore((s) => s.known);
  const comfort = useRatingsStore((s) => s.places[placeId]?.comfort);
  const reviewed = useRatingsStore((s) => s.mine[placeId] !== undefined);
  const token = useProfileStore((s) => s.token);
  const mineLoaded = useRatingsStore((s) => s.mineLoaded);

  useEffect(() => {
    void useRatingsStore.getState().refresh();
    if (token && !mineLoaded) void useRatingsStore.getState().refreshMine();
  }, [token, placeId]);

  const index = comfort?.index ?? null;
  const count = comfort?.count ?? 0;
  const why =
    count >= MIN_REVIEWS
      ? "Travellers need to answer more of the questions before it can be shown."
      : `It comes only from travellers' reviews. It appears once ${MIN_REVIEWS} people have reviewed ${placeName}.${count > 0 ? ` ${count} so far.` : ""}`;

  return (
    <View style={{ gap: 12 }}>
      <LinearGradient colors={["#0D5C63", "#1A8A94"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 20, padding: 20 }}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_500Medium", fontSize: 13, color: WHITE_SOFT }}>Comfort Index</Text>
        {index !== null ? (
          <View accessible accessibilityLabel={`Comfort Index ${index.toFixed(1)} out of 10, ${comfortGrade(index)}, from ${count} travellers`}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 42, lineHeight: 56, color: "#FFFFFF" }}>{index.toFixed(1)}</Text>
            <View style={{ alignSelf: "flex-start", backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 }}>
              <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 12, color: "#FFFFFF" }}>{comfortGrade(index)}</Text>
            </View>
            <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 12.5, lineHeight: 18, color: WHITE_SOFT, marginTop: 10 }}>
              From {count.toLocaleString("en-IN")} travellers, past 2 years
            </Text>
          </View>
        ) : (
          <>
            <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 22, lineHeight: 30, color: "#FFFFFF", marginTop: 6 }}>
              {known ? "No Comfort Index yet" : "Checking reviews…"}
            </Text>
            {known ? <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 13, lineHeight: 20, color: WHITE_SOFT, marginTop: 4 }}>{why}</Text> : null}
          </>
        )}
      </LinearGradient>

      {index !== null ? (
        <>
          <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 16, padding: 14 }}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 15, lineHeight: 21, color: c.textPrimary, marginBottom: 4 }}>What travellers said</Text>
            {COMFORT_QUESTIONS.map((q) => {
              const score = comfort?.questions[q.key];
              if (score === undefined) return null;
              return (
                <View key={q.key} accessible accessibilityLabel={`${q.short}: ${score.toFixed(1)} out of 10`} style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8 }}>
                  <Text maxFontSizeMultiplier={MAX_FONT} style={{ width: 120, fontFamily: "Poppins_400Regular", fontSize: 12.5, lineHeight: 17, color: c.textPrimary }}>{q.short}</Text>
                  <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: c.surfaceAlt, overflow: "hidden" }}>
                    <View style={{ width: `${score * 10}%`, height: 8, backgroundColor: c[comfortTone(score)] }} />
                  </View>
                  <Text maxFontSizeMultiplier={MAX_FONT} style={{ width: 30, textAlign: "right", fontFamily: "Poppins_700Bold", fontSize: 13, color: c.textPrimary }}>{score.toFixed(1)}</Text>
                </View>
              );
            })}
          </View>
          <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 16, padding: 14 }}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 14, lineHeight: 20, color: c.textPrimary }}>Women and solo travellers</Text>
            <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 12.5, lineHeight: 19, color: c.textSecondary }}>
              {comfort?.womenSolo
                ? `${comfortLabel(comfort.womenSolo.index)}, from ${comfort.womenSolo.count} of them`
                : `Shown once ${MIN_REVIEWS} of them have reviewed ${placeName}.`}
            </Text>
          </View>
        </>
      ) : null}

      <Pressable
        onPress={() => router.push(`/review/${placeId}` as never)}
        accessibilityRole="button"
        android_ripple={{ color: withOpacity(c.onPrimary, 0.2) }}
        style={{ minHeight: 52, borderRadius: 14, backgroundColor: c.primary, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 }}
      >
        <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 15, color: c.onPrimary, textAlign: "center" }}>
          {reviewed ? "Change your review" : `Been to ${placeName}? Review it`}
        </Text>
      </Pressable>
    </View>
  );
}
