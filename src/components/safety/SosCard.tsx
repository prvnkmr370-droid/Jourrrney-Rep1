/**
 * The SOS button on the SOS & Help page (the red card on Home). Holding it for two seconds opens a ready-written text to the person's
 * emergency contacts, with their location; they tap Send in their own messaging app. A short tap does nothing but
 * explain, so it can't go off in a pocket. "Call 112" is always beside it. See utils/sos.ts.
 */
import { useRef, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Alert, Animated, Easing, Linking, Platform, Pressable, Text, Vibration, View } from "react-native";
import { useThemeColors } from "@/theme/useThemeColors";
import { withOpacity } from "@/components/withOpacity";
import { useSafetyGuardStore } from "@/store/useSafetyGuardStore";
import { medicalInfoReady, medicalLineForSos, useMedicalInfoStore } from "@/store/useMedicalInfoStore";
import { isMedicalInfoEmpty } from "@/utils/medicalInfo";
import { buildSosMessage, EMERGENCY_NUMBER, type SosFix } from "@/utils/sos";
import { getSosFix } from "@/utils/sosLocation";
import { openSosText } from "@/utils/sendSos";

const MAX_FONT = 1.3;
const HOLD_MS = 2000;
/** The same strong red in light and dark, with white lettering. */
export const SOS_RED = "#C81E1E";

type Phase = "idle" | "tooShort" | "working" | "opened" | "failed";

export function callEmergency() {
  Linking.openURL(`tel:${EMERGENCY_NUMBER}`).catch(() => Alert.alert(`Call ${EMERGENCY_NUMBER}`, `Open your phone app and dial ${EMERGENCY_NUMBER}.`));
}

export default function SosCard({ onManageContacts }: { onManageContacts: () => void }) {
  const c = useThemeColors();
  const count = useSafetyGuardStore((s) => s.contacts.length);
  const hydrated = useSafetyGuardStore((s) => s.hydrated);
  const withMedical = useMedicalInfoStore((s) => s.includeInSos && !isMedicalInfoEmpty(s.info));
  const [phase, setPhase] = useState<Phase>("idle");
  const progress = useRef(new Animated.Value(0)).current;
  const pendingFix = useRef<Promise<SosFix | null> | null>(null);
  const busy = useRef(false);
  const ready = hydrated && count > 0;

  const stopFill = () => {
    progress.stopAnimation();
    progress.setValue(0);
  };

  const pressIn = () => {
    if (!ready || busy.current) return;
    // Start looking for the location while the finger is still down, so there is less to wait for afterwards.
    pendingFix.current = getSosFix();
    Animated.timing(progress, { toValue: 1, duration: HOLD_MS, easing: Easing.linear, useNativeDriver: Platform.OS !== "web" }).start();
  };

  const send = async () => {
    if (!ready || busy.current) return;
    busy.current = true;
    setPhase("working");
    Vibration.vibrate(200);
    try {
      const fix = await (pendingFix.current ?? getSosFix());
      const { contacts, message } = useSafetyGuardStore.getState();
      // The saved medical info is read from the phone's storage; wait for it, but never hold an SOS up for more than a moment.
      await Promise.race([medicalInfoReady, new Promise((resolve) => setTimeout(resolve, 1000))]);
      const opened = await openSosText(contacts.map((person) => person.phone), buildSosMessage({ message, fix, now: Date.now(), medical: medicalLineForSos() }));
      setPhase(opened ? "opened" : "failed");
    } finally {
      pendingFix.current = null;
      busy.current = false;
      stopFill();
    }
  };

  const shortPress = async () => {
    if (busy.current) return;
    // Holding is hard with a screen reader, so there a double tap asks for confirmation instead. (Browsers can't say
    // whether one is on: react-native-web always answers yes.)
    if (Platform.OS !== "web" && (await AccessibilityInfo.isScreenReaderEnabled().catch(() => false))) {
      Alert.alert("Send SOS?", "Your messaging app will open with a message to your emergency contacts.", [
        { text: "Cancel", style: "cancel" },
        { text: "Open message", onPress: () => void send() },
      ]);
    } else setPhase("tooShort");
  };

  const title = !hydrated ? "Loading your contacts…" : count === 0 ? "Add a contact to use SOS" : `Alert your ${count} emergency contact${count === 1 ? "" : "s"}`;
  const explain = count === 0 ? "SOS writes a text to the people you choose, with your location. You tap Send." : `Opens a ready-written text with your location${withMedical ? " and medical info" : ""}. You tap Send.`;
  const status: Record<Exclude<Phase, "idle">, string> = {
    tooShort: "Keep holding for 2 seconds.",
    working: "Getting your location…",
    opened: "Your messaging app was opened. Check that you tapped Send.",
    failed: `This device couldn't open a text message. Call ${EMERGENCY_NUMBER} or contact someone directly.`,
  };
  const button = { flex: 1, minHeight: 48, borderRadius: 14, borderWidth: 1.5, alignItems: "center", justifyContent: "center", paddingHorizontal: 8, paddingVertical: 8 } as const;

  return (
    <View style={{ backgroundColor: c.surface, borderWidth: 1.5, borderColor: withOpacity(SOS_RED, 0.35), borderRadius: 20, padding: 16, alignItems: "center" }}>
      <View style={{ width: 162, height: 162, borderRadius: 81, alignItems: "center", justifyContent: "center", backgroundColor: ready ? withOpacity(SOS_RED, 0.18) : c.surfaceAlt }}>
        <Pressable
          onPressIn={pressIn}
          onPressOut={() => { if (!busy.current) stopFill(); }}
          onLongPress={() => void send()}
          delayLongPress={HOLD_MS}
          onPress={() => void shortPress()}
          disabled={!ready}
          accessibilityRole="button"
          accessibilityLabel="SOS, alert your emergency contacts"
          accessibilityHint="Press and hold for two seconds"
          accessibilityState={{ disabled: !ready, busy: phase === "working" }}
          style={{ width: 142, height: 142, borderRadius: 71, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: ready ? SOS_RED : "#6B7280" }}
        >
          {/* Fills from the middle while the button is held. */}
          <Animated.View pointerEvents="none" style={{ position: "absolute", width: 142, height: 142, borderRadius: 71, backgroundColor: "#7F1D1D", transform: [{ scale: progress }] }} />
          <Text maxFontSizeMultiplier={1.1} style={{ fontFamily: "Poppins_800ExtraBold", fontSize: 34, lineHeight: 42, letterSpacing: 2, color: "#FFFFFF" }}>SOS</Text>
          <Text maxFontSizeMultiplier={1.1} style={{ fontFamily: "Poppins_600SemiBold", fontSize: 11.5, color: "#FFFFFF" }}>Hold 2 seconds</Text>
        </Pressable>
      </View>

      <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 14, lineHeight: 20, color: c.textPrimary, textAlign: "center", marginTop: 12 }}>{title}</Text>
      <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 12.5, lineHeight: 19, color: c.textSecondary, textAlign: "center", marginTop: 2 }}>{explain}</Text>

      {phase !== "idle" && (
        <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", alignSelf: "stretch", marginTop: 10, padding: 10, borderRadius: 12, backgroundColor: c.surfaceAlt }}>
          {phase === "working" && <ActivityIndicator size="small" color={c.textPrimary} />}
          <Text maxFontSizeMultiplier={MAX_FONT} style={{ flexShrink: 1, fontFamily: "Poppins_600SemiBold", fontSize: 12.5, lineHeight: 19, color: c.textPrimary, textAlign: "center" }}>{status[phase]}</Text>
        </View>
      )}

      <View style={{ flexDirection: "row", gap: 10, alignSelf: "stretch", marginTop: 14 }}>
        <Pressable onPress={callEmergency} accessibilityRole="button" android_ripple={{ color: "rgba(255,255,255,0.25)" }} style={{ ...button, backgroundColor: SOS_RED, borderColor: SOS_RED }}>
          <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 13.5, color: "#FFFFFF" }}>Call {EMERGENCY_NUMBER}</Text>
        </Pressable>
        <Pressable onPress={onManageContacts} accessibilityRole="button" android_ripple={{ color: withOpacity(c.primary, 0.12) }} style={{ ...button, borderColor: c.primary }}>
          <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 13.5, color: c.primary }}>{hydrated && count === 0 ? "Add contact" : "My contacts"}</Text>
        </Pressable>
      </View>
    </View>
  );
}
