/**
 * "Share my location" on the SOS & Help page: one tap finds where the phone is and opens the phone's own share sheet
 * with a map link, so the person can send it to anyone through WhatsApp, SMS or any other app. Nothing goes to our
 * server and nothing is saved. Unlike the SOS button this may ask for location permission, because the person
 * tapped it on purpose and can wait a few seconds.
 */
import { useState } from "react";
import { ActivityIndicator, Alert, Linking, Pressable, Share, Text, View } from "react-native";
import * as Location from "expo-location";
import { MapPin } from "lucide-react-native";
import { withOpacity } from "@/components/withOpacity";
import { useThemeColors } from "@/theme/useThemeColors";
import { buildShareLocationMessage } from "@/utils/sos";
import { getSosFix } from "@/utils/sosLocation";

const MAX_FONT = 1.3;
/** Longer than the SOS wait: nobody is in danger here, and a fresh, close position is worth a few seconds. */
const SHARE_WAIT_MS = 10000;

/** true when the phone will give us a position; otherwise tells the person why and returns false. */
async function allowed(): Promise<boolean> {
  try {
    if (!(await Location.hasServicesEnabledAsync())) {
      Alert.alert("Location is off", "Turn on Location in your phone's settings, then try again.");
      return false;
    }
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status === "granted") return true;
    Alert.alert(
      "Location isn't allowed",
      "Jourrrney needs your phone's location to make the map link.",
      permission.canAskAgain
        ? [{ text: "OK" }]
        : [{ text: "Not now", style: "cancel" }, { text: "Open settings", onPress: () => void Linking.openSettings().catch(() => {}) }],
    );
  } catch {
    Alert.alert("Couldn't check location", "Please try again.");
  }
  return false;
}

export default function ShareLocation() {
  const c = useThemeColors();
  const [busy, setBusy] = useState(false);

  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (!(await allowed())) return;
      const fix = await getSosFix(SHARE_WAIT_MS);
      if (!fix) {
        Alert.alert("Couldn't find your location", "Go to a spot with a clearer view of the sky, or turn on Wi-Fi, and try again.");
        return;
      }
      // The share menu stays open until the person picks an app or closes it, so stop the spinner as it opens.
      setBusy(false);
      await Share.share({ message: buildShareLocationMessage({ fix, now: Date.now() }) });
    } catch {
      Alert.alert("Couldn't share", "Sharing isn't available right now. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const tint = c.teal;
  return (
    <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 20, padding: 16 }}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 15, lineHeight: 22, color: c.textPrimary }}>Share my location</Text>
      <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 12.5, lineHeight: 18, color: c.textSecondary, marginBottom: 12 }}>
        Send a map link of where you are to a friend or family member, on WhatsApp, SMS or any app you choose. Nothing is saved or sent to Jourrrney.
      </Text>
      <Pressable
        onPress={() => void share()}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={busy ? "Finding your location" : "Share my location. Opens your share menu."}
        accessibilityState={{ disabled: busy, busy }}
        android_ripple={{ color: withOpacity(tint, 0.2) }}
        style={{ minHeight: 52, borderRadius: 14, borderWidth: 1.5, borderColor: withOpacity(tint, 0.4), backgroundColor: withOpacity(tint, 0.08), flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 10 }}
      >
        {busy ? <ActivityIndicator color={tint} /> : <MapPin color={tint} size={22} />}
        <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 14, lineHeight: 20, color: c.textPrimary }}>{busy ? "Finding your location…" : "Share my location"}</Text>
      </Pressable>
    </View>
  );
}
