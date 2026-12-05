/**
 * Reviewing a place: the star rating, seven one-tap comfort questions (any can be skipped), two optional questions
 * about the trip, the confirmation that the person has been there, and Save. One review per person and place, so
 * opening it again shows their earlier answers to change. The Comfort Index comes from these answers alone.
 */
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { ArrowLeft, Check, CircleCheck } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import RatingStars from "@/components/ratings/RatingStars";
import { withOpacity } from "@/components/withOpacity";
import { COMFORT_QUESTIONS, COMPANIONS, type Companion, type ComfortAnswers, type ComfortKey, type ComfortValue } from "@/data/comfort";
import { useProfileStore } from "@/store/useProfileStore";
import { useRatingsStore } from "@/store/useRatingsStore";
import { useThemeColors } from "@/theme/useThemeColors";

const MAX_FONT = 1.3;
const STAR_WORDS = ["", "Poor", "Fair", "Okay", "Good", "Loved it"];
const SKIPPED = -1;
/** What was tapped for each question: an answer, or SKIPPED for "Not sure" and the like. */
type Picks = Partial<Record<ComfortKey, ComfortValue | typeof SKIPPED>>;

export default function ReviewScreen({ placeId, placeName, startStars }: { placeId: string; placeName: string; startStars: number }) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const token = useProfileStore((s) => s.token);
  const mine = useRatingsStore((s) => s.mine[placeId]);
  const mineComfort = useRatingsStore((s) => s.mineComfort[placeId]);
  const mineLoaded = useRatingsStore((s) => s.mineLoaded);

  const [stars, setStars] = useState(startStars || mine || 0);
  const [picks, setPicks] = useState<Picks>(() => mineComfort?.answers ?? {});
  const [companion, setCompanion] = useState<Companion | null>(mineComfort?.companion ?? null);
  const [woman, setWoman] = useState(mineComfort?.woman ?? false);
  const [visited, setVisited] = useState(mine !== undefined);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  /** The person has changed something about their trip answers on this visit. */
  const touched = useRef(false);

  useEffect(() => {
    // Stars waiting from before a sign-in are used up by being here.
    const waiting = useRatingsStore.getState().takePending(placeId);
    if (waiting) setStars(waiting);
    if (token && !useRatingsStore.getState().mineLoaded) void useRatingsStore.getState().refreshMine();
  }, [token, placeId]);

  // An earlier review that arrives after the screen opened fills in whatever has not been touched.
  useEffect(() => {
    if (!mineLoaded) return;
    if (mine !== undefined) {
      setStars((s) => s || mine);
      setVisited(true);
    }
    if (mineComfort) {
      setPicks((p) => ({ ...mineComfort.answers, ...p }));
      if (!touched.current) {
        setCompanion(mineComfort.companion);
        setWoman(mineComfort.woman);
      }
    }
  }, [mineLoaded]);

  const back = () => (router.canGoBack() ? router.back() : router.replace(`/destination/${placeId}`));
  const answered = COMFORT_QUESTIONS.filter((q) => picks[q.key] !== undefined).length;

  const save = async () => {
    if (saving) return;
    if (!stars) return setProblem("Tap a star at the top to rate it.");
    if (!visited) return setProblem("Tick the box to confirm you have visited.");
    setSaving(true);
    setProblem(null);
    const answers: ComfortAnswers = {};
    for (const q of COMFORT_QUESTIONS) {
      const pick = picks[q.key];
      if (pick !== undefined && pick !== SKIPPED) answers[q.key] = pick;
    }
    // If the earlier review has not been read yet and nothing was tapped, leave the saved answers as they are.
    const keepEarlier = !useRatingsStore.getState().mineLoaded && !touched.current;
    const result = await useRatingsStore.getState().save(placeId, stars, keepEarlier ? undefined : { answers, companion, woman });
    setSaving(false);
    if (result.ok) setSaved(true);
    else setProblem(result.error);
  };

  const remove = async () => {
    if (saving) return;
    setSaving(true);
    setProblem(null);
    const result = await useRatingsStore.getState().remove(placeId);
    setSaving(false);
    if (result.ok) back();
    else setProblem(result.error);
  };

  const text = (size: number, weight: "400Regular" | "500Medium" | "600SemiBold" | "700Bold", color: string) => ({ fontFamily: `Poppins_${weight}`, fontSize: size, lineHeight: Math.round(size * 1.45), color });

  const header = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingTop: insets.top + 10, paddingBottom: 10 }}>
      <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Back" android_ripple={{ color: withOpacity(c.primary, 0.14), borderless: true }} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.surface, alignItems: "center", justifyContent: "center" }}>
        <ArrowLeft color={c.textPrimary} size={20} />
      </Pressable>
      <Text accessibilityRole="header" numberOfLines={2} maxFontSizeMultiplier={MAX_FONT} style={[text(17, "700Bold", c.textPrimary), { flex: 1 }]}>Review {placeName}</Text>
    </View>
  );

  const mainButton = (label: string, onPress: () => void, dimmed = false) => (
    <Pressable onPress={onPress} accessibilityRole="button" android_ripple={{ color: withOpacity(c.onPrimary, 0.2) }} style={{ minHeight: 52, borderRadius: 14, backgroundColor: c.primary, opacity: dimmed ? 0.55 : 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 }}>
      <Text maxFontSizeMultiplier={MAX_FONT} style={text(15, "700Bold", c.onPrimary)}>{label}</Text>
    </Pressable>
  );

  if (saved) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        {header}
        <View accessibilityLiveRegion="polite" style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, gap: 12 }}>
          <CircleCheck color={c.success} size={56} />
          <Text maxFontSizeMultiplier={MAX_FONT} style={[text(20, "700Bold", c.textPrimary), { textAlign: "center" }]}>Thanks. Your review is saved.</Text>
          <Text maxFontSizeMultiplier={MAX_FONT} style={[text(14, "400Regular", c.textSecondary), { textAlign: "center" }]}>You can change or remove it at any time.</Text>
          <View style={{ alignSelf: "stretch", marginTop: 8 }}>{mainButton("Done", back)}</View>
        </View>
      </View>
    );
  }

  if (!token) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        {header}
        <View style={{ paddingHorizontal: 20, paddingTop: 20, gap: 14 }}>
          <Text maxFontSizeMultiplier={MAX_FONT} style={text(20, "700Bold", c.textPrimary)}>Sign in to review</Text>
          <Text maxFontSizeMultiplier={MAX_FONT} style={text(14.5, "400Regular", c.textSecondary)}>
            Reviews come from signed-in travellers, so each person counts once. It's free and takes a minute.
          </Text>
          {mainButton("Sign in or create an account", () => {
            useRatingsStore.getState().keepForSignIn(placeId, stars);
            router.push("/profile/sign-in");
          })}
        </View>
      </View>
    );
  }

  /** A choice that works like a radio button. */
  const chip = (label: string, on: boolean, onPress: () => void, quiet = false) => (
    <Pressable
      key={label}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      aria-checked={on}
      android_ripple={{ color: withOpacity(c.primary, 0.16) }}
      style={{
        minHeight: 44, justifyContent: "center", paddingHorizontal: 15, borderRadius: 999, borderWidth: 1.5,
        borderStyle: quiet && !on ? "dashed" : "solid",
        borderColor: on ? c.primary : quiet ? c.textMuted : withOpacity(c.primary, 0.4),
        backgroundColor: on ? c.primary : c.surface,
      }}
    >
      <Text maxFontSizeMultiplier={MAX_FONT} style={text(13, "600SemiBold", on ? c.onPrimary : quiet ? c.textSecondary : c.primary)}>{label}</Text>
    </Pressable>
  );

  const box = (label: string, on: boolean, onPress: () => void) => (
    <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={label} android_ripple={{ color: withOpacity(c.primary, 0.12) }} style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10 }}>
      <View style={{ width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: c.primary, backgroundColor: on ? c.primary : "transparent", alignItems: "center", justifyContent: "center" }}>
        {on ? <Check color={c.onPrimary} size={16} strokeWidth={3} /> : null}
      </View>
      <Text maxFontSizeMultiplier={MAX_FONT} style={[text(14.5, "500Medium", c.textPrimary), { flex: 1 }]}>{label}</Text>
    </Pressable>
  );

  const card = { backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 16, padding: 14 } as const;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {header}
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: Math.max(insets.bottom, 16) + 24, gap: 12 }}>
        <View style={[card, { alignItems: "center" }]}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={[text(15, "700Bold", c.textPrimary), { marginBottom: 6 }]}>Your rating</Text>
          <RatingStars value={stars} onPick={(n) => { setStars(n); setProblem(null); }} size={34} />
          <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={MAX_FONT} style={text(13.5, "500Medium", c.textSecondary)}>{stars ? STAR_WORDS[stars] : "Tap a star"}</Text>
        </View>

        <View>
          <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={text(16, "700Bold", c.textPrimary)}>How comfortable and easy was it?</Text>
          <Text maxFontSizeMultiplier={MAX_FONT} style={text(12.5, "400Regular", c.textSecondary)}>
            Optional, one tap each. Your answers make up the Comfort Index. {answered} of {COMFORT_QUESTIONS.length} answered.
          </Text>
          <View style={{ height: 7, borderRadius: 4, backgroundColor: c.surfaceAlt, marginTop: 8, overflow: "hidden" }}>
            <View style={{ width: `${(answered / COMFORT_QUESTIONS.length) * 100}%`, height: 7, backgroundColor: c.teal }} />
          </View>
        </View>

        {COMFORT_QUESTIONS.map((q, i) => {
          const choose = (value: ComfortValue | typeof SKIPPED) => {
            touched.current = true;
            setPicks((p) => ({ ...p, [q.key]: value }));
            setProblem(null);
          };
          return (
            <View key={q.key} style={card}>
              <Text maxFontSizeMultiplier={MAX_FONT} style={[text(14, "600SemiBold", c.textPrimary), { marginBottom: 10 }]}>{i + 1}. {q.ask(placeName)}</Text>
              <View accessibilityRole="radiogroup" accessibilityLabel={q.ask(placeName)} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {q.options.map((label, n) => chip(label, picks[q.key] === 2 - n, () => choose((2 - n) as ComfortValue)))}
                {chip(q.skip, picks[q.key] === SKIPPED, () => choose(SKIPPED), true)}
              </View>
            </View>
          );
        })}

        <View style={card}>
          <Text maxFontSizeMultiplier={MAX_FONT} style={[text(14, "600SemiBold", c.textPrimary), { marginBottom: 10 }]}>Who did you go with? (optional)</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel="Who did you go with?" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {COMPANIONS.map((x) => chip(x.label, companion === x.id, () => { touched.current = true; setCompanion(companion === x.id ? null : x.id); }))}
          </View>
          <View style={{ marginTop: 8 }}>{box("I'm a woman (optional)", woman, () => { touched.current = true; setWoman((w) => !w); })}</View>
          <Text maxFontSizeMultiplier={MAX_FONT} style={text(12, "400Regular", c.textSecondary)}>
            Used only for the index for women and solo travellers, and shown only as part of a total. Saved only if you answer at least one question above.
          </Text>
          <Pressable onPress={() => router.push("/profile/legal/privacy" as never)} accessibilityRole="link" style={{ minHeight: 44, justifyContent: "center" }}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={text(13, "700Bold", c.primary)}>How we use your review</Text>
          </Pressable>
        </View>

        {box(`I have visited ${placeName}`, visited, () => { setVisited((v) => !v); setProblem(null); })}
        {problem ? <Text accessibilityLiveRegion="assertive" maxFontSizeMultiplier={MAX_FONT} style={[text(13, "600SemiBold", c.danger), { textAlign: "center" }]}>{problem}</Text> : null}
        {mainButton(saving ? "Saving…" : "Save my review", save, saving || !visited || !stars)}
        {mine !== undefined ? (
          <Pressable onPress={remove} accessibilityRole="button" android_ripple={{ color: withOpacity(c.danger, 0.12) }} style={{ minHeight: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" }}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={text(14, "700Bold", c.danger)}>Remove my review</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}
