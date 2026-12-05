/**
 * Ratings on a place's page: the line under its name (RatingLine) and the card where a person starts, changes or
 * removes their review (PlaceRatingCard). A tapped star opens the review screen (screens/Review). Every number comes
 * from signed-in people (useRatingsStore.ts).
 */
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { Star } from "lucide-react-native";
import { useThemeColors } from "@/theme/useThemeColors";
import { withOpacity } from "@/components/withOpacity";
import { useProfileStore } from "@/store/useProfileStore";
import { useRatingsStore } from "@/store/useRatingsStore";
import RatingStars from "./RatingStars";
import { SignInToRateSheet } from "./RatingSheets";

const MAX_FONT = 1.3;

/** Under the place's name, over the photo: the real average once there is one, otherwise how things stand. */
export function RatingLine({ placeId }: { placeId: string }) {
  const known = useRatingsStore((s) => s.known);
  const summary = useRatingsStore((s) => s.places[placeId]);
  // Nothing is claimed until the app has actually read the ratings.
  if (!known) return <View style={{ flexShrink: 1 }} />;
  if (summary && summary.average !== null) {
    return (
      <View accessible accessibilityLabel={`Rated ${summary.average.toFixed(1)} out of 5 by ${summary.count} people`} style={{ flexShrink: 1, flexDirection: "row", alignItems: "center", gap: 3 }}>
        <Star color="#FBBF24" fill="#FBBF24" size={12} />
        <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 12, color: "#FFFFFF" }}>{summary.average.toFixed(1)}</Text>
        <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 11, color: "rgba(255,255,255,0.75)" }}>
          ({summary.count.toLocaleString("en-IN")} ratings)
        </Text>
      </View>
    );
  }
  return (
    <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: "Poppins_500Medium", fontSize: 12, color: "rgba(255,255,255,0.85)" }}>
      {summary && summary.count > 0 ? "Not enough ratings yet" : "No ratings yet"}
    </Text>
  );
}

function Link({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  const c = useThemeColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" android_ripple={{ color: withOpacity(c.primary, 0.14) }} style={{ minHeight: 44, minWidth: 88, paddingHorizontal: 14, borderRadius: 12, alignItems: "center", justifyContent: "center" }}>
      <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 14, color: danger ? c.danger : c.primary }}>{label}</Text>
    </Pressable>
  );
}

export function PlaceRatingCard({ placeId, placeName, onMessage }: { placeId: string; placeName: string; onMessage: (message: string) => void }) {
  const c = useThemeColors();
  const focused = useIsFocused();
  const token = useProfileStore((s) => s.token);
  const mine = useRatingsStore((s) => s.mine[placeId]);
  const mineLoaded = useRatingsStore((s) => s.mineLoaded);
  const waitingSince = useRatingsStore((s) => (s.pending?.placeId === placeId ? s.pending.at : null));
  const [askSignIn, setAskSignIn] = useState<number | null>(null);
  const [removing, setRemoving] = useState<"no" | "ask" | "working">("no");

  useEffect(() => {
    void useRatingsStore.getState().refresh();
    if (token && !mineLoaded) void useRatingsStore.getState().refreshMine();
  }, [token, placeId]);

  const review = (stars?: number) => router.push(`/review/${placeId}${stars ? `?stars=${stars}` : ""}` as never);

  // Back from signing in with stars waiting: open the review with them, once this page is on screen again.
  useEffect(() => {
    if (!focused || !token || waitingSince === null) return;
    const stars = useRatingsStore.getState().takePending(placeId);
    if (stars) review(stars);
  }, [focused, token, waitingSince, placeId]);

  const pick = (stars: number) => (token ? review(stars) : setAskSignIn(stars));

  const remove = async () => {
    setRemoving("working");
    const result = await useRatingsStore.getState().remove(placeId);
    setRemoving("no");
    onMessage(result.ok ? "Your review has been removed." : result.error);
  };

  return (
    <View style={{ marginHorizontal: 16, marginTop: 14, borderRadius: 16, borderWidth: 1, borderColor: c.borderSoft, backgroundColor: c.surfaceAlt, paddingHorizontal: 14, paddingVertical: 14, alignItems: "center" }}>
      {token && mine ? (
        <>
          <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 16, lineHeight: 22, color: c.textPrimary, marginBottom: 8 }}>Your rating</Text>
          <RatingStars value={mine} size={30} />
          {removing === "no" ? (
            <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
              <Link label="Change" onPress={() => review()} />
              <Link label="Remove" onPress={() => setRemoving("ask")} />
            </View>
          ) : (
            <View style={{ alignItems: "center", marginTop: 8 }}>
              <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_500Medium", fontSize: 13.5, color: c.textSecondary }}>
                {removing === "working" ? "Removing…" : "Remove your review?"}
              </Text>
              {removing === "ask" ? (
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Link label="Yes, remove" onPress={remove} danger />
                  <Link label="Keep it" onPress={() => setRemoving("no")} />
                </View>
              ) : null}
            </View>
          )}
        </>
      ) : (
        <>
          <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 16, lineHeight: 22, color: c.textPrimary, textAlign: "center" }}>Been to {placeName}?</Text>
          <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 13, lineHeight: 19, color: c.textSecondary, marginTop: 2, marginBottom: 4 }}>Tap a star to start your review.</Text>
          <RatingStars value={0} onPick={pick} />
        </>
      )}

      <SignInToRateSheet
        stars={askSignIn}
        onClose={() => setAskSignIn(null)}
        onContinue={(stars) => {
          useRatingsStore.getState().keepForSignIn(placeId, stars);
          setAskSignIn(null);
          router.push("/profile/sign-in");
        }}
      />
    </View>
  );
}
