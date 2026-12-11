/**
 * "Medical info" on the SOS & Help page: blood group, allergies, medicines and conditions, so the person or someone
 * helping them can read them quickly. Saved on this phone only (store/useMedicalInfoStore.ts), never sent to our server.
 * Shows a short prompt when empty, a summary when filled, and a small form to add, change or delete it. When filled it
 * also offers a switch (off until the person turns it on) to write the details into their SOS text.
 */
import { useState } from "react";
import { Alert, Pressable, Switch, Text, TextInput, View } from "react-native";
import { HeartPulse } from "lucide-react-native";
import { useMedicalInfoStore } from "@/store/useMedicalInfoStore";
import { BLOOD_GROUPS, isMedicalInfoEmpty, MAX_MEDICAL_CHARS, medicalSosLine, type MedicalInfo } from "@/utils/medicalInfo";
import { withOpacity } from "@/components/withOpacity";
import { useThemeColors } from "@/theme/useThemeColors";

const MAX_FONT = 1.3;

const FIELDS: { key: "allergies" | "medicines" | "conditions"; label: string; hint: string }[] = [
  { key: "allergies", label: "Allergies", hint: "For example: penicillin, peanuts" },
  { key: "medicines", label: "Medicines you take", hint: "Name and how often" },
  { key: "conditions", label: "Health conditions", hint: "For example: asthma, diabetes" },
];

export default function MedicalInfoCard() {
  const c = useThemeColors();
  const info = useMedicalInfoStore((s) => s.info);
  const hydrated = useMedicalInfoStore((s) => s.hydrated);
  const includeInSos = useMedicalInfoStore((s) => s.includeInSos);
  const saveFailed = useMedicalInfoStore((s) => s.saveFailed);
  const [draft, setDraft] = useState<MedicalInfo | null>(null);
  const empty = isMedicalInfoEmpty(info);

  const regular = { fontFamily: "Poppins_400Regular", fontSize: 12.5, lineHeight: 18, color: c.textSecondary } as const;
  const bold = { fontFamily: "Poppins_700Bold", fontSize: 14, lineHeight: 20, color: c.textPrimary } as const;
  const tap = { minHeight: 48, borderRadius: 14, borderWidth: 1.5, alignItems: "center", justifyContent: "center", paddingHorizontal: 14, paddingVertical: 8 } as const;

  const startEditing = () => setDraft({ ...info });
  const save = () => {
    if (!draft) return;
    useMedicalInfoStore.getState().save(draft);
    setDraft(null);
  };
  const remove = () =>
    Alert.alert("Delete medical info?", "It will be removed from this phone. This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => { useMedicalInfoStore.getState().clear(); setDraft(null); } },
    ]);

  return (
    <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 20, padding: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <HeartPulse color={c.danger} size={20} />
        <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={{ flex: 1, fontFamily: "Poppins_700Bold", fontSize: 15, lineHeight: 22, color: c.textPrimary }}>Medical info</Text>
      </View>

      {saveFailed && (
        <Text accessibilityRole="alert" maxFontSizeMultiplier={MAX_FONT} style={{ ...regular, fontFamily: "Poppins_600SemiBold", color: c.danger, marginTop: 8 }}>
          Your last change couldn't be saved on this phone. It may be gone after you close the app.
        </Text>
      )}

      {draft ? (
        <View style={{ marginTop: 10 }}>
          <Text maxFontSizeMultiplier={MAX_FONT} style={{ ...bold, fontSize: 13 }}>Blood group</Text>
          <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6, marginBottom: 12 }}>
            {BLOOD_GROUPS.map((group) => {
              const selected = draft.bloodGroup === group;
              return (
                <Pressable
                  key={group}
                  onPress={() => setDraft({ ...draft, bloodGroup: selected ? "" : group })}
                  accessibilityRole="radio"
                  accessibilityLabel={`Blood group ${group}`}
                  accessibilityState={{ selected }}
                  android_ripple={{ color: withOpacity(c.primary, 0.15) }}
                  style={{ minWidth: 56, minHeight: 44, borderRadius: 12, borderWidth: 1.5, borderColor: selected ? c.primary : c.border, backgroundColor: selected ? withOpacity(c.primary, 0.14) : "transparent", alignItems: "center", justifyContent: "center", paddingHorizontal: 10 }}
                >
                  <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 14, color: selected ? c.primary : c.textPrimary }}>{group}</Text>
                </Pressable>
              );
            })}
          </View>

          {FIELDS.map(({ key, label, hint }) => (
            <View key={key} style={{ marginBottom: 12 }}>
              <Text maxFontSizeMultiplier={MAX_FONT} style={{ ...bold, fontSize: 13 }}>{label}</Text>
              <TextInput
                value={draft[key]}
                onChangeText={(text) => setDraft({ ...draft, [key]: text })}
                accessibilityLabel={label}
                placeholder={hint}
                placeholderTextColor={c.textMuted}
                multiline
                maxLength={MAX_MEDICAL_CHARS}
                style={{ minHeight: 48, marginTop: 6, borderWidth: 1, borderColor: c.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontFamily: "Poppins_400Regular", fontSize: 14, lineHeight: 21, color: c.textPrimary, textAlignVertical: "top" }}
              />
            </View>
          ))}

          <Text maxFontSizeMultiplier={MAX_FONT} style={regular}>Saved on this phone only. It is not sent to Jourrrney.</Text>
          <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
            <Pressable onPress={() => setDraft(null)} accessibilityRole="button" android_ripple={{ color: withOpacity(c.primary, 0.12) }} style={{ ...tap, flex: 1, borderColor: c.border }}>
              <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 13.5, color: c.textPrimary }}>Cancel</Text>
            </Pressable>
            <Pressable onPress={save} accessibilityRole="button" android_ripple={{ color: "rgba(255,255,255,0.25)" }} style={{ ...tap, flex: 1, borderColor: c.primary, backgroundColor: c.primary }}>
              <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 13.5, color: c.onPrimary }}>Save</Text>
            </Pressable>
          </View>
          {!empty && (
            <Pressable onPress={remove} accessibilityRole="button" style={{ minHeight: 44, alignItems: "center", justifyContent: "center", marginTop: 6 }}>
              <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 13, color: c.danger }}>Delete my medical info</Text>
            </Pressable>
          )}
        </View>
      ) : empty ? (
        <View style={{ marginTop: 6 }}>
          <Text maxFontSizeMultiplier={MAX_FONT} style={regular}>Add your blood group, allergies and medicines so you, or someone helping you, can read them quickly. Saved on this phone only.</Text>
          <Pressable onPress={startEditing} disabled={!hydrated} accessibilityRole="button" android_ripple={{ color: withOpacity(c.primary, 0.12) }} style={{ ...tap, marginTop: 12, borderColor: c.primary }}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 13.5, color: c.primary }}>Add medical info</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ marginTop: 10 }}>
          {info.bloodGroup ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 }}>
              <View style={{ minWidth: 56, alignItems: "center", paddingVertical: 6, paddingHorizontal: 10, borderRadius: 12, backgroundColor: withOpacity(c.danger, 0.14) }}>
                <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_800ExtraBold", fontSize: 16, lineHeight: 22, color: c.danger }}>{info.bloodGroup}</Text>
              </View>
              <Text maxFontSizeMultiplier={MAX_FONT} style={bold}>Blood group</Text>
            </View>
          ) : null}
          {FIELDS.filter(({ key }) => info[key]).map(({ key, label }) => (
            <View key={key} style={{ marginBottom: 10 }}>
              <Text maxFontSizeMultiplier={MAX_FONT} style={{ ...regular, fontFamily: "Poppins_600SemiBold" }}>{label}</Text>
              <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 14, lineHeight: 21, color: c.textPrimary }}>{info[key]}</Text>
            </View>
          ))}
          <Text maxFontSizeMultiplier={MAX_FONT} style={regular}>Saved on this phone only.</Text>

          <Pressable
            onPress={() => useMedicalInfoStore.getState().setIncludeInSos(!includeInSos)}
            accessibilityRole="switch"
            accessibilityLabel="Add my medical info to my SOS text"
            accessibilityState={{ checked: includeInSos }}
            android_ripple={{ color: withOpacity(c.primary, 0.12) }}
            style={{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, marginTop: 8, paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.borderSoft }}
          >
            <View style={{ flex: 1 }}>
              <Text maxFontSizeMultiplier={MAX_FONT} style={bold}>Add to my SOS text</Text>
              <Text maxFontSizeMultiplier={MAX_FONT} style={regular}>
                {includeInSos ? "On. Your emergency contacts will see these details in the text." : "Off. Turn on to write these details into the text your emergency contacts get."}
              </Text>
            </View>
            {/* The whole row is the button; the switch only shows its state. */}
            <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              <Switch value={includeInSos} trackColor={{ false: c.border, true: c.primary }} thumbColor="#FFFFFF" />
            </View>
          </Pressable>
          {includeInSos ? (
            <View style={{ borderRadius: 12, backgroundColor: c.surfaceAlt, padding: 10, marginBottom: 4 }}>
              <Text maxFontSizeMultiplier={MAX_FONT} style={{ ...regular, fontFamily: "Poppins_600SemiBold" }}>This line is added to the text:</Text>
              <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 12.5, lineHeight: 18, color: c.textPrimary }}>{medicalSosLine(info)}</Text>
            </View>
          ) : null}

          <Pressable onPress={startEditing} accessibilityRole="button" android_ripple={{ color: withOpacity(c.primary, 0.12) }} style={{ ...tap, marginTop: 10, borderColor: c.primary }}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 13.5, color: c.primary }}>Edit</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}
