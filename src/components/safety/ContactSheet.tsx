/** The sheet for adding or changing one emergency contact: a name and a mobile number. */
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useThemeColors } from "@/theme/useThemeColors";
import { withOpacity } from "@/components/withOpacity";
import { useSafetyGuardStore } from "@/store/useSafetyGuardStore";
import { MAX_NAME_CHARS, type ContactProblem } from "@/utils/sos";

const MAX_FONT = 1.3;

/** No id: a new contact. */
export interface ContactDraft {
  id?: string;
  name: string;
  phone: string;
}

export default function ContactSheet({ draft, onClose, onSaved }: { draft: ContactDraft | null; onClose: () => void; onSaved: () => void }) {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [problem, setProblem] = useState<ContactProblem | null>(null);

  // Every time the sheet opens, start from what was passed in.
  useEffect(() => {
    if (draft) { setName(draft.name); setPhone(draft.phone); setProblem(null); }
  }, [draft]);

  const save = () => {
    const found = useSafetyGuardStore.getState().saveContact({ id: draft?.id, name, phone });
    if (found) return setProblem(found);
    onClose();
    onSaved();
  };

  const label = { fontFamily: "Poppins_700Bold", fontSize: 13, color: c.textPrimary, marginTop: 14, marginBottom: 6 } as const;
  const input = (wrong: boolean) =>
    ({ minHeight: 50, borderWidth: wrong ? 2 : 1, borderColor: wrong ? c.danger : c.border, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, fontFamily: "Poppins_400Regular", fontSize: 15, color: c.textPrimary }) as const;
  const button = { flex: 1, minHeight: 50, borderRadius: 14, borderWidth: 1.5, alignItems: "center", justifyContent: "center" } as const;

  return (
    <Modal visible={!!draft} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={{ flex: 1 }} />
        <View
          accessibilityViewIsModal
          style={{ backgroundColor: c.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, borderColor: c.border, maxHeight: "88%", paddingTop: 22, paddingHorizontal: 20, paddingBottom: Math.max(insets.bottom, 16) + 8 }}
        >
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 19, lineHeight: 26, color: c.textPrimary }}>
              {draft?.id ? "Change contact" : "Add emergency contact"}
            </Text>

            <Text maxFontSizeMultiplier={MAX_FONT} style={label}>Name</Text>
            <TextInput
              value={name}
              onChangeText={(t) => { setName(t); setProblem(null); }}
              accessibilityLabel="Name"
              placeholder="Their name"
              placeholderTextColor={c.textSecondary}
              autoCapitalize="words"
              maxLength={MAX_NAME_CHARS}
              style={input(problem?.field === "name")}
            />
            <Text maxFontSizeMultiplier={MAX_FONT} style={label}>Mobile number</Text>
            <TextInput
              value={phone}
              onChangeText={(t) => { setPhone(t); setProblem(null); }}
              accessibilityLabel="Mobile number"
              placeholder="10-digit mobile number"
              placeholderTextColor={c.textSecondary}
              keyboardType="phone-pad"
              autoComplete="tel"
              maxLength={24}
              onSubmitEditing={save}
              style={input(problem?.field === "phone")}
            />

            {problem ? (
              <Text accessibilityRole="alert" accessibilityLiveRegion="polite" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_600SemiBold", fontSize: 13.5, lineHeight: 20, color: c.danger, marginTop: 10 }}>
                {problem.message}
              </Text>
            ) : null}
            <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 12.5, lineHeight: 19, color: c.textSecondary, marginTop: 10 }}>
              Ask them first. They should know to expect your message.
            </Text>

            <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
              <Pressable onPress={onClose} accessibilityRole="button" android_ripple={{ color: withOpacity(c.primary, 0.12) }} style={{ ...button, borderColor: c.primary }}>
                <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 14, color: c.primary }}>Cancel</Text>
              </Pressable>
              <Pressable onPress={save} accessibilityRole="button" android_ripple={{ color: withOpacity(c.onPrimary, 0.2) }} style={{ ...button, borderColor: c.primary, backgroundColor: c.primary }}>
                <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 14, color: c.onPrimary }}>Save contact</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
