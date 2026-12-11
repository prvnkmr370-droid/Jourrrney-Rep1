/**
 * "Help near you": two buttons that open the maps app searching for the nearest hospital or police station. The
 * maps app uses where the phone is, so nothing is sent to us and there is no list of places to keep up to date.
 */
import { Pressable, Text, View } from "react-native";
import { Hospital, ShieldAlert } from "lucide-react-native";
import { openMapSearch } from "@/utils/openMaps";
import { withOpacity } from "@/components/withOpacity";
import { useThemeColors } from "@/theme/useThemeColors";

const MAX_FONT = 1.3;

export default function NearbyHelp() {
  const c = useThemeColors();
  const buttons = [
    { label: "Nearest hospital", query: "hospital near me", Icon: Hospital, tint: c.teal },
    { label: "Nearest police station", query: "police station near me", Icon: ShieldAlert, tint: c.gold },
  ];
  return (
    <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 20, padding: 16 }}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 15, lineHeight: 22, color: c.textPrimary }}>Help near you</Text>
      <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 12.5, lineHeight: 18, color: c.textSecondary, marginBottom: 12 }}>Opens your maps app, which finds the closest one from where you are.</Text>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {buttons.map(({ label, query, Icon, tint }) => (
          <Pressable
            key={label}
            onPress={() => void openMapSearch(query)}
            accessibilityRole="button"
            accessibilityLabel={`${label}. Opens your maps app.`}
            android_ripple={{ color: withOpacity(tint, 0.2) }}
            style={{ flex: 1, minHeight: 84, borderRadius: 14, borderWidth: 1.5, borderColor: withOpacity(tint, 0.4), backgroundColor: withOpacity(tint, 0.08), alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 8, paddingVertical: 10 }}
          >
            <Icon color={tint} size={24} />
            <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 13, lineHeight: 18, color: c.textPrimary, textAlign: "center" }}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
