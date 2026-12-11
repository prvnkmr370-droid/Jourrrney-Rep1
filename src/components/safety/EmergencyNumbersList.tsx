/**
 * "Emergency numbers" on the SOS & Help page: one row per helpline, the whole row is a tap to call. The list is in
 * data/emergencyNumbers.ts (government pages only, with the month they were checked).
 */
import { Alert, Linking, Pressable, Text, View } from "react-native";
import { Phone } from "lucide-react-native";
import { EMERGENCY_NUMBERS, EMERGENCY_NUMBERS_CHECKED, type EmergencyNumber } from "@/data/emergencyNumbers";
import { withOpacity } from "@/components/withOpacity";
import { useThemeColors } from "@/theme/useThemeColors";

const MAX_FONT = 1.3;

function callNumber(number: string) {
  Linking.openURL(`tel:${number}`).catch(() => Alert.alert(`Call ${number}`, `Open your phone app and dial ${number}.`));
}

function NumberRow({ item, first }: { item: EmergencyNumber; first: boolean }) {
  const c = useThemeColors();
  // 112 is the number to try first, so it gets the strong colour; the rest use the calm one.
  const tint = item.number === "112" ? c.danger : c.teal;
  return (
    <Pressable
      onPress={() => callNumber(item.number)}
      accessibilityRole="button"
      accessibilityLabel={`Call ${item.number}, ${item.name}. ${item.when}`}
      android_ripple={{ color: withOpacity(tint, 0.15) }}
      style={{ minHeight: 64, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.borderSoft }}
    >
      <View style={{ minWidth: 62, alignItems: "center", justifyContent: "center", paddingVertical: 6, paddingHorizontal: 8, borderRadius: 12, backgroundColor: withOpacity(tint, 0.14) }}>
        <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_800ExtraBold", fontSize: 16, lineHeight: 22, color: tint }}>{item.number}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 14, lineHeight: 20, color: c.textPrimary }}>{item.name}</Text>
        <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 12.5, lineHeight: 18, color: c.textSecondary }}>{item.when}</Text>
      </View>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: withOpacity(tint, 0.14), alignItems: "center", justifyContent: "center" }}>
        <Phone color={tint} size={18} />
      </View>
    </Pressable>
  );
}

export default function EmergencyNumbersList() {
  const c = useThemeColors();
  return (
    <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 20, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12 }}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 15, lineHeight: 22, color: c.textPrimary }}>Emergency numbers</Text>
      <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 12.5, lineHeight: 18, color: c.textSecondary, marginBottom: 4 }}>Tap a number to call. If you are not sure which one, call 112.</Text>
      {EMERGENCY_NUMBERS.map((item, i) => (
        <NumberRow key={item.number} item={item} first={i === 0} />
      ))}
      <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 12, lineHeight: 17, color: c.textSecondary, marginTop: 6 }}>
        Checked {EMERGENCY_NUMBERS_CHECKED} on government pages. Numbers can change.
      </Text>
    </View>
  );
}
