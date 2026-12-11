/**
 * "Emergency contacts" (route profile/safety-guard): who gets the SOS text, the words it starts with, a test message,
 * and location permission, asked for here so no pop-up appears during an emergency. Opened from the Comfort Index
 * tab and from Profile > Settings > Safety alerts. Everything stays on the phone (store/useSafetyGuardStore.ts).
 */
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, AppState, Linking, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft } from "lucide-react-native";
import * as Location from "expo-location";
import { useSafetyGuardStore } from "@/store/useSafetyGuardStore";
import { withOpacity } from "@/components/withOpacity";
import { useThemeColors } from "@/theme/useThemeColors";
import ContactSheet, { type ContactDraft } from "@/components/safety/ContactSheet";
import { buildSosMessage, DEFAULT_SOS_MESSAGE, MAX_CONTACTS, MAX_MESSAGE_CHARS, showPhone } from "@/utils/sos";
import { getSosFix } from "@/utils/sosLocation";
import { openSosText } from "@/utils/sendSos";
import { medicalLineForSos } from "@/store/useMedicalInfoStore";

const MAX_FONT = 1.3;

interface Props {
  onBack: () => void;
}

export default function SafetyGuardSetup({ onBack }: Props) {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const { contacts, message, hydrated, saveFailed, removeContact, setMessage } = useSafetyGuardStore();
  const [sheet, setSheet] = useState<ContactDraft | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [wording, setWording] = useState<string | null>(null); // the message while it is being changed
  const [test, setTest] = useState<"idle" | "working" | "opened" | "failed">("idle");
  const [permission, setPermission] = useState<Location.LocationPermissionResponse | null>(null);

  const readPermission = useCallback(() => {
    Location.getForegroundPermissionsAsync().then(setPermission).catch(() => {});
  }, []);

  // Read it again on coming back to the app, which may be from the phone's settings.
  useEffect(() => {
    readPermission();
    const sub = AppState.addEventListener("change", (state) => { if (state === "active") readPermission(); });
    return () => sub.remove();
  }, [readPermission]);

  const allowed = permission?.status === "granted";
  const mustUseSettings = !!permission && !allowed && !permission.canAskAgain;

  const askForLocation = () => {
    if (mustUseSettings) Linking.openSettings().catch(() => {});
    else Location.requestForegroundPermissionsAsync().then(setPermission).catch(() => {});
  };

  // The first contact is the moment to ask, so there is nothing to answer later in an emergency.
  const contactSaved = () => {
    if (permission?.status === "undetermined") askForLocation();
  };

  const sendTest = async () => {
    if (test === "working" || contacts.length === 0) return;
    setTest("working");
    const fix = await getSosFix();
    const opened = await openSosText(contacts.map((person) => person.phone), buildSosMessage({ message, fix, now: Date.now(), test: true, medical: medicalLineForSos() }));
    setTest(opened ? "opened" : "failed");
  };

  const regular = { fontFamily: "Poppins_400Regular", fontSize: 12.5, lineHeight: 19, color: c.textSecondary } as const;
  const strong = { fontFamily: "Poppins_700Bold", fontSize: 14, lineHeight: 20, color: c.textPrimary } as const;
  const card = { backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 16, padding: 16 } as const;
  const linkTap = { minHeight: 44, justifyContent: "center", paddingHorizontal: 8 } as const;
  const link = { fontFamily: "Poppins_700Bold", fontSize: 13, color: c.primary } as const;
  const wideButton = { minHeight: 52, borderRadius: 14, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 } as const;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 10 }}>
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, alignItems: "center", justifyContent: "center" }}>
          <ArrowLeft color={c.textPrimary} size={18} />
        </Pressable>
        <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={{ flex: 1, fontFamily: "Poppins_700Bold", fontSize: 18, color: c.textPrimary }}>Emergency contacts</Text>
      </View>
      <Text maxFontSizeMultiplier={MAX_FONT} style={regular}>Saved on this phone only. They are not sent to Jourrrney. To use SOS, hold the button on the SOS & Help page (the red card on Home).</Text>

      <Label c={c}>{`WHO GETS THE MESSAGE (${contacts.length} OF ${MAX_CONTACTS})`}</Label>
      {saveFailed && (
        <Text accessibilityRole="alert" maxFontSizeMultiplier={MAX_FONT} style={{ ...regular, fontFamily: "Poppins_600SemiBold", color: c.danger, marginBottom: 10 }}>
          Your last change couldn't be saved on this phone. It may be gone after you close the app.
        </Text>
      )}
      <View style={{ gap: 10 }}>
        {contacts.map((person) => (
          <View key={person.id} style={card}>
            {removing === person.id ? (
              <>
                <Text maxFontSizeMultiplier={MAX_FONT} style={strong}>Remove {person.name}?</Text>
                <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 12 }}>
                  <Pressable onPress={() => setRemoving(null)} accessibilityRole="button" style={linkTap}>
                    <Text maxFontSizeMultiplier={MAX_FONT} style={link}>Keep</Text>
                  </Pressable>
                  <Pressable onPress={() => { removeContact(person.id); setRemoving(null); }} accessibilityRole="button" accessibilityLabel={`Yes, remove ${person.name}`} style={linkTap}>
                    <Text maxFontSizeMultiplier={MAX_FONT} style={{ ...link, color: c.danger }}>Yes, remove</Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <View style={{ flex: 1 }}>
                  <Text maxFontSizeMultiplier={MAX_FONT} style={strong}>{person.name}</Text>
                  <Text maxFontSizeMultiplier={MAX_FONT} style={regular}>{showPhone(person.phone)}</Text>
                </View>
                <Pressable onPress={() => setSheet(person)} accessibilityRole="button" accessibilityLabel={`Edit ${person.name}`} style={linkTap}>
                  <Text maxFontSizeMultiplier={MAX_FONT} style={link}>Edit</Text>
                </Pressable>
                <Pressable onPress={() => setRemoving(person.id)} accessibilityRole="button" accessibilityLabel={`Remove ${person.name}`} style={linkTap}>
                  <Text maxFontSizeMultiplier={MAX_FONT} style={{ ...link, color: c.danger }}>Remove</Text>
                </Pressable>
              </View>
            )}
          </View>
        ))}
        {contacts.length < MAX_CONTACTS ? (
          <Pressable
            onPress={() => setSheet({ name: "", phone: "" })}
            disabled={!hydrated}
            accessibilityRole="button"
            android_ripple={{ color: withOpacity(c.primary, 0.12) }}
            style={{ backgroundColor: c.surface, borderWidth: 1.5, borderColor: withOpacity(c.primary, 0.45), borderStyle: "dashed", borderRadius: 16, minHeight: 52, alignItems: "center", justifyContent: "center", opacity: hydrated ? 1 : 0.5 }}
          >
            <Text maxFontSizeMultiplier={MAX_FONT} style={link}>+ Add a contact</Text>
          </Pressable>
        ) : (
          <Text maxFontSizeMultiplier={MAX_FONT} style={regular}>You've added {MAX_CONTACTS}, the most allowed.</Text>
        )}
      </View>

      <Label c={c}>YOUR MESSAGE</Label>
      <View style={card}>
        {wording === null ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ flex: 1 }}>
              <Text maxFontSizeMultiplier={MAX_FONT} style={{ ...strong, fontFamily: "Poppins_600SemiBold" }}>{message || DEFAULT_SOS_MESSAGE}</Text>
              <Text maxFontSizeMultiplier={MAX_FONT} style={regular}>Your location and the time are added for you.</Text>
            </View>
            <Pressable onPress={() => setWording(message || DEFAULT_SOS_MESSAGE)} accessibilityRole="button" accessibilityLabel="Edit your message" style={linkTap}>
              <Text maxFontSizeMultiplier={MAX_FONT} style={link}>Edit</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <TextInput
              value={wording}
              onChangeText={setWording}
              accessibilityLabel="Your message"
              multiline
              autoFocus
              maxLength={MAX_MESSAGE_CHARS}
              style={{ minHeight: 72, borderWidth: 1, borderColor: c.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontFamily: "Poppins_400Regular", fontSize: 14, lineHeight: 21, color: c.textPrimary, textAlignVertical: "top" }}
            />
            <Text maxFontSizeMultiplier={MAX_FONT} style={{ ...regular, marginTop: 6 }}>
              {wording.length} of {MAX_MESSAGE_CHARS} letters. Leave it empty to use the standard words.
            </Text>
            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 12 }}>
              <Pressable onPress={() => setWording(null)} accessibilityRole="button" style={linkTap}>
                <Text maxFontSizeMultiplier={MAX_FONT} style={link}>Cancel</Text>
              </Pressable>
              <Pressable onPress={() => { setMessage(wording); setWording(null); }} accessibilityRole="button" accessibilityLabel="Save your message" style={linkTap}>
                <Text maxFontSizeMultiplier={MAX_FONT} style={link}>Save</Text>
              </Pressable>
            </View>
          </>
        )}
      </View>

      <Pressable
        onPress={() => void sendTest()}
        disabled={contacts.length === 0 || test === "working"}
        accessibilityRole="button"
        accessibilityState={{ disabled: contacts.length === 0 || test === "working" }}
        android_ripple={{ color: withOpacity(c.onPrimary, 0.2) }}
        style={{ ...wideButton, marginTop: 12, backgroundColor: contacts.length ? c.primary : withOpacity(c.primary, 0.3) }}
      >
        {test === "working" && <ActivityIndicator size="small" color={c.onPrimary} />}
        <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 14.5, color: c.onPrimary }}>{test === "working" ? "Getting your location…" : "Send a test message"}</Text>
      </Pressable>
      <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={MAX_FONT} style={{ ...regular, textAlign: "center", marginTop: 8 }}>
        {contacts.length === 0
          ? "Add a contact first."
          : test === "opened"
            ? "Your messaging app was opened. Tap Send there to finish the test."
            : test === "failed"
              ? "This device couldn't open a text message."
              : "The test is clearly marked TEST, so nobody worries."}
      </Text>

      <Label c={c}>LOCATION</Label>
      <View style={card}>
        <Text maxFontSizeMultiplier={MAX_FONT} style={strong}>{allowed ? "Allowed while using the app" : "Not allowed yet"}</Text>
        <Text maxFontSizeMultiplier={MAX_FONT} style={regular}>
          {allowed
            ? "It is added to your message. Keep your phone's location switched on."
            : mustUseSettings
              ? "Without it, your message goes without your location. Turn it on in your phone's settings."
              : "Without it, your message goes without your location. Allow it now, so there is no pop-up in an emergency."}
        </Text>
        {!allowed && (
          <Pressable onPress={askForLocation} accessibilityRole="button" android_ripple={{ color: withOpacity(c.primary, 0.12) }} style={{ ...wideButton, marginTop: 12, borderWidth: 1.5, borderColor: c.primary }}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={link}>{mustUseSettings ? "Open phone settings" : "Allow location"}</Text>
          </Pressable>
        )}
      </View>

      <ContactSheet draft={sheet} onClose={() => setSheet(null)} onSaved={contactSaved} />
    </ScrollView>
  );
}

function Label({ children, c }: { children: string; c: ReturnType<typeof useThemeColors> }) {
  return (
    <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 11.5, color: c.textSecondary, letterSpacing: 0.6, marginTop: 22, marginBottom: 10 }}>
      {children}
    </Text>
  );
}
