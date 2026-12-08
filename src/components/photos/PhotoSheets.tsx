/**
 * The pop-ups for travellers' photos: signing in first, adding a photo (the rules, then a last look, then thanks)
 * and reporting one. Agreeing to the rules before sending, and reporting, are required by Google Play for apps
 * that show what other users upload.
 */
import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Camera, Check, Flag, ImagePlus } from "lucide-react-native";
import type * as ImagePickerType from "expo-image-picker";
import { useThemeColors } from "@/theme/useThemeColors";
import { withOpacity } from "@/components/withOpacity";
import { usePhotosStore, type ReportReason, type TravellerPhoto } from "@/store/usePhotosStore";

const MAX_FONT = 1.3;
/** Matches the server's limit (about a 6 MB picture). */
const MAX_BASE64 = 8 * 1000 * 1000;

const RULES = [
  "Your own photo, taken at this place",
  "Mostly the place. You can be in it, but not just people",
  "People with you agreed. No children or close-ups of strangers",
  "No number plates or documents",
  "Nothing offensive, and no adverts or watermarks",
];

const REASONS: { id: ReportReason; label: string }[] = [
  { id: "offensive", label: "Offensive or inappropriate" },
  { id: "people", label: "Shows me, or someone who hasn't agreed" },
  { id: "notmine", label: "It's someone else's photo" },
  { id: "wrongplace", label: "It's not this place" },
  { id: "other", label: "Something else" },
];

// Loaded only when needed, so an app build without the picker still opens the page (see ChatStep.tsx).
async function loadImagePicker(): Promise<typeof ImagePickerType | null> {
  try {
    const mod = await import("expo-image-picker");
    const resolved = (mod as unknown as { default?: typeof ImagePickerType }).default ?? mod;
    return typeof resolved.launchCameraAsync === "function" ? resolved : null;
  } catch {
    return null;
  }
}

function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={{ flex: 1 }} />
        <View
          accessibilityViewIsModal
          style={{
            maxHeight: "90%", backgroundColor: c.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, borderColor: c.border,
            paddingHorizontal: 20, paddingTop: 20, paddingBottom: Math.max(insets.bottom, 16) + 8,
          }}
        >
          <ScrollView showsVerticalScrollIndicator={false}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function Title({ children }: { children: ReactNode }) {
  const c = useThemeColors();
  return (
    <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 20, lineHeight: 27, color: c.textPrimary }}>
      {children}
    </Text>
  );
}

function Body({ children }: { children: ReactNode }) {
  const c = useThemeColors();
  return (
    <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 14, lineHeight: 21, color: c.textSecondary, marginTop: 6 }}>
      {children}
    </Text>
  );
}

function Problem({ text }: { text: string | null }) {
  const c = useThemeColors();
  if (!text) return null;
  return (
    <Text accessibilityRole="alert" accessibilityLiveRegion="polite" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_600SemiBold", fontSize: 13.5, lineHeight: 20, color: c.warning, marginTop: 10 }}>
      {text}
    </Text>
  );
}

function Button({ label, onPress, icon, kind = "main", dimmed }: { label: string; onPress: () => void; icon?: ReactNode; kind?: "main" | "outline" | "quiet"; dimmed?: boolean }) {
  const c = useThemeColors();
  const main = kind === "main";
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!dimmed }}
      android_ripple={{ color: withOpacity(main ? c.onPrimary : c.primary, 0.18) }}
      style={{
        marginTop: kind === "quiet" ? 6 : 12, minHeight: kind === "quiet" ? 48 : 52, borderRadius: 14, paddingHorizontal: 16,
        flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, opacity: dimmed ? 0.5 : 1,
        backgroundColor: main ? c.primary : "transparent", borderWidth: kind === "outline" ? 1.5 : 0, borderColor: c.primary,
      }}
    >
      {icon}
      <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: kind === "quiet" ? "Poppins_600SemiBold" : "Poppins_700Bold", fontSize: 15, color: main ? c.onPrimary : kind === "outline" ? c.primary : c.textSecondary }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function SignInToAddSheet({ visible, onClose, onContinue }: { visible: boolean; onClose: () => void; onContinue: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose}>
      <Title>Sign in to add photos</Title>
      <Body>Photos come from signed-in travellers, and our team checks each one before others see it. Signing in is free and takes a minute.</Body>
      <Button label="Sign in or create an account" onPress={onContinue} />
      <Button label="Not now" kind="quiet" onPress={onClose} />
    </Sheet>
  );
}

export function AddPhotoSheet({ visible, placeId, placeName, onClose }: { visible: boolean; placeId: string; placeName: string; onClose: () => void }) {
  const c = useThemeColors();
  const [step, setStep] = useState<"rules" | "check" | "sending" | "done">("rules");
  const [agreed, setAgreed] = useState(false);
  const [picked, setPicked] = useState<{ uri: string; base64: string; ratio: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  // Every time the sheet opens, start again.
  useEffect(() => {
    if (!visible) return;
    setStep("rules");
    setAgreed(false);
    setPicked(null);
    setProblem(null);
  }, [visible]);

  const pick = async (from: "gallery" | "camera") => {
    if (!agreed) {
      setProblem("Please tick the box above first.");
      return;
    }
    const ImagePicker = await loadImagePicker();
    if (!ImagePicker) {
      setProblem("Adding photos isn't available in this version of the app. Please update it.");
      return;
    }
    try {
      if (from === "camera" && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        setProblem("The camera is switched off for Jourrrney. Allow it in your phone's settings, or choose from your gallery.");
        return;
      }
      const options: ImagePickerType.ImagePickerOptions = { mediaTypes: ["images"], base64: true, quality: 0.6, exif: false };
      const result = from === "camera" ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      const asset = result.canceled ? null : result.assets?.[0];
      if (!asset) return;
      if (!asset.base64) return setProblem("We couldn't read that photo. Please choose another one.");
      if (asset.base64.length > MAX_BASE64) return setProblem("That photo is too large. Please choose a smaller one.");
      const ratio = asset.width > 0 && asset.height > 0 ? asset.width / asset.height : 4 / 3;
      setPicked({ uri: asset.uri, base64: asset.base64, ratio });
      setProblem(null);
      setStep("check");
    } catch {
      setProblem(from === "camera" ? "Couldn't open the camera. Try choosing from your gallery." : "Couldn't open your photos. Please try again.");
    }
  };

  const send = async () => {
    if (!picked) return;
    setStep("sending");
    setProblem(null);
    const result = await usePhotosStore.getState().upload(placeId, picked.base64);
    if (result.ok) setStep("done");
    else {
      setProblem(result.error);
      setStep("check");
    }
  };

  const readTerms = () => {
    onClose();
    router.push("/profile/legal/terms" as never);
  };

  return (
    <Sheet visible={visible} onClose={step === "sending" ? () => {} : onClose}>
      {step === "rules" && (
        <>
          <Title>Add a photo of {placeName}</Title>
          <Body>Our team checks every photo. If it's approved, everyone can see it, with your first name.</Body>
          <View style={{ marginTop: 12, gap: 8 }}>
            {RULES.map((rule) => (
              <View key={rule} style={{ flexDirection: "row", gap: 10 }}>
                <Check color={c.primary} size={18} style={{ marginTop: 2 }} />
                <Text maxFontSizeMultiplier={MAX_FONT} style={{ flex: 1, fontFamily: "Poppins_500Medium", fontSize: 13.5, lineHeight: 20, color: c.textPrimary }}>{rule}</Text>
              </View>
            ))}
          </View>
          <Pressable
            onPress={() => {
              setAgreed(!agreed);
              setProblem(null);
            }}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: agreed }}
            android_ripple={{ color: withOpacity(c.primary, 0.12) }}
            style={{ marginTop: 14, flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, borderWidth: agreed ? 2 : 1, borderColor: agreed ? c.primary : c.border }}
          >
            <View style={{ width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: agreed ? c.primary : c.textSecondary, backgroundColor: agreed ? c.primary : "transparent", alignItems: "center", justifyContent: "center" }}>
              {agreed && <Check color={c.onPrimary} size={16} />}
            </View>
            <Text maxFontSizeMultiplier={MAX_FONT} style={{ flex: 1, fontFamily: "Poppins_600SemiBold", fontSize: 13.5, lineHeight: 19, color: c.textPrimary }}>
              My photo follows these rules and the Terms
            </Text>
          </Pressable>
          <Pressable onPress={readTerms} accessibilityRole="link" style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_600SemiBold", fontSize: 13, color: c.primary, textDecorationLine: "underline" }}>Read the Terms</Text>
          </Pressable>
          <Problem text={problem} />
          <Button label="Choose from gallery" icon={<ImagePlus color={c.onPrimary} size={19} />} dimmed={!agreed} onPress={() => void pick("gallery")} />
          <Button label="Take a photo" kind="outline" icon={<Camera color={c.primary} size={19} />} dimmed={!agreed} onPress={() => void pick("camera")} />
        </>
      )}

      {(step === "check" || step === "sending") && picked && (
        <>
          <Title>Send this photo?</Title>
          <Body>Check that the place fills most of it. Photos mainly of people aren't added.</Body>
          <Image source={{ uri: picked.uri }} contentFit="contain" accessibilityLabel="The photo you chose" style={{ marginTop: 12, width: "100%", aspectRatio: Math.max(picked.ratio, 1), borderRadius: 14, backgroundColor: c.surfaceAlt }} />
          <Problem text={problem} />
          {step === "sending" ? (
            <View accessibilityLiveRegion="polite" style={{ marginTop: 12, minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }}>
              <ActivityIndicator color={c.primary} />
              <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_600SemiBold", fontSize: 14.5, color: c.textPrimary }}>Sending your photo…</Text>
            </View>
          ) : (
            <>
              <Button label="Send for review" onPress={() => void send()} />
              <Button
                label="Choose another"
                kind="quiet"
                onPress={() => {
                  setStep("rules");
                  setProblem(null);
                }}
              />
            </>
          )}
        </>
      )}

      {step === "done" && (
        <>
          <Title>Thank you!</Title>
          <Body>Your photo is waiting for our team to check it. Until then only you can see it, marked "Waiting for review".</Body>
          <Button label="Done" onPress={onClose} />
        </>
      )}
    </Sheet>
  );
}

export function ReportPhotoSheet({ photo, onClose }: { photo: TravellerPhoto | null; onClose: () => void }) {
  const c = useThemeColors();
  const [about, setAbout] = useState<"photo" | "person">("photo");
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [problem, setProblem] = useState<string | null>(null);
  // Kept while the sheet closes, and after the reported photo has left the page.
  const [target, setTarget] = useState<TravellerPhoto | null>(null);

  useEffect(() => {
    if (!photo) return;
    setTarget(photo);
    setAbout("photo");
    setReason(null);
    setState("idle");
    setProblem(null);
  }, [photo]);

  const send = async () => {
    if (!target || state === "sending") return;
    if (!reason) return setProblem("Please choose a reason.");
    setState("sending");
    setProblem(null);
    const result = await usePhotosStore.getState().report(target.id, reason, about);
    if (result.ok) setState("sent");
    else {
      setProblem(result.error);
      setState("idle");
    }
  };

  return (
    <Sheet visible={!!photo} onClose={onClose}>
      {state === "sent" ? (
        <>
          <Title>Thank you</Title>
          <Body>Our team will look at it. You won't see this photo again on this phone.</Body>
          <Button label="Done" onPress={onClose} />
        </>
      ) : (
        <>
          <Title>Report</Title>
          <View accessibilityRole="radiogroup" style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
            {(["photo", "person"] as const).map((what) => {
              const on = about === what;
              return (
                <Pressable
                  key={what}
                  onPress={() => setAbout(what)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  android_ripple={{ color: withOpacity(c.primary, 0.12) }}
                  style={{ flex: 1, minHeight: 48, borderRadius: 12, alignItems: "center", justifyContent: "center", borderWidth: on ? 2 : 1, borderColor: on ? c.primary : c.border, backgroundColor: on ? withOpacity(c.primary, 0.08) : "transparent" }}
                >
                  <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: on ? "Poppins_700Bold" : "Poppins_500Medium", fontSize: 14, color: c.textPrimary }}>{what === "photo" ? "This photo" : "This person"}</Text>
                </Pressable>
              );
            })}
          </View>
          <View accessibilityRole="radiogroup" style={{ gap: 8, marginTop: 12 }}>
            {REASONS.map((r) => {
              const on = reason === r.id;
              return (
                <Pressable
                  key={r.id}
                  onPress={() => {
                    setReason(r.id);
                    setProblem(null);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  android_ripple={{ color: withOpacity(c.primary, 0.12) }}
                  style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14, borderWidth: on ? 2 : 1, borderColor: on ? c.primary : c.border }}
                >
                  <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: on ? c.primary : c.textSecondary, alignItems: "center", justifyContent: "center" }}>
                    {on && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.primary }} />}
                  </View>
                  <Text maxFontSizeMultiplier={MAX_FONT} style={{ flex: 1, fontFamily: "Poppins_500Medium", fontSize: 13.5, lineHeight: 19, color: c.textPrimary }}>{r.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Problem text={problem} />
          <Button label={state === "sending" ? "Sending…" : "Send report"} icon={<Flag color={c.onPrimary} size={18} />} onPress={() => void send()} />
          <Button label="Cancel" kind="quiet" onPress={onClose} />
        </>
      )}
    </Sheet>
  );
}
