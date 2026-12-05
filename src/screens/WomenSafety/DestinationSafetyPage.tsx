/** Source of truth: Figma "3.2 Destination Safety Page". */
import { View, Text, Pressable, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, CheckCircle, AlertTriangle, Phone } from "lucide-react-native";
import type { Destination } from "@/data/destinations";
import { withOpacity } from "@/components/withOpacity";
import { useThemeColors } from "@/theme/useThemeColors";
import SafetyDetailCards from "@/screens/DestinationDetail/SafetyDetailCards";
import ComfortIndexCard from "@/components/comfort/ComfortIndexCard";

interface Props {
  destination: Destination;
  onBack: () => void;
}

export default function DestinationSafetyPage({ destination: d, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
      <Pressable onPress={onBack} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.surface, alignItems: "center", justifyContent: "center", marginBottom: 20 }}>
        <ArrowLeft color={c.textPrimary} size={18} />
      </Pressable>

      <Text accessibilityRole="header" style={{ fontFamily: "Poppins_700Bold", fontSize: 22, lineHeight: 30, color: c.textPrimary }}>{d.name}</Text>
      <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 13, color: c.textSecondary, marginBottom: 14 }}>{d.state}</Text>

      <View style={{ marginBottom: 24 }}>
        <ComfortIndexCard placeId={d.id} placeName={d.name.replace(/\s*\([^)]*\)/g, "").trim()} />
      </View>

      <SafetyDetailCards destination={d} />

      <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 15, color: c.textPrimary, marginBottom: 12 }}>Safety Highlights</Text>
      <View style={{ gap: 8, marginBottom: 24 }}>
        {d.womenSafety.highlights.slice(0, 3).map((h) => (
          <View key={h} style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: withOpacity(c.success, 0.1), borderRadius: 12, padding: 12 }}>
            <CheckCircle color={c.success} size={15} />
            <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 12, color: c.textPrimary, flex: 1 }}>{h}</Text>
          </View>
        ))}
      </View>

      <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 15, color: c.textPrimary, marginBottom: 12 }}>Precautions</Text>
      <View style={{ gap: 8, marginBottom: 24 }}>
        {d.womenSafety.precautions.slice(0, 2).map((p) => (
          <View key={p} style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: withOpacity(c.warning, 0.1), borderRadius: 12, padding: 12 }}>
            <AlertTriangle color={c.warning} size={15} />
            <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 12, color: c.textPrimary, flex: 1 }}>{p}</Text>
          </View>
        ))}
      </View>

      <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 14, color: c.success, marginBottom: 10 }}>Safe Zones</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 20 }}>
        {d.womenSafety.safeZones.map((z) => (
          <View key={z} style={{ backgroundColor: withOpacity(c.success, 0.12), borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}>
            <Text style={{ fontFamily: "Poppins_500Medium", fontSize: 11, color: c.success }}>{z}</Text>
          </View>
        ))}
      </View>

      <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 14, color: c.danger, marginBottom: 10 }}>Avoid After Dark</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 24 }}>
        {d.womenSafety.avoidAreas.map((z) => (
          <View key={z} style={{ backgroundColor: withOpacity(c.danger, 0.1), borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}>
            <Text style={{ fontFamily: "Poppins_500Medium", fontSize: 11, color: c.danger }}>{z}</Text>
          </View>
        ))}
      </View>

      <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 15, color: c.textPrimary, marginBottom: 12 }}>Emergency Contacts</Text>
      <View style={{ gap: 10 }}>
        {d.womenSafety.emergencyContacts.map((contact) => (
          <View
            key={contact.label}
            style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: withOpacity(c.danger, 0.08), borderWidth: 1, borderColor: withOpacity(c.danger, 0.25), borderRadius: 14, padding: 14 }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Phone color={c.danger} size={15} />
              <Text style={{ fontFamily: "Poppins_500Medium", fontSize: 13, color: c.textPrimary }}>{contact.label}</Text>
            </View>
            <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 13, color: c.danger }}>{contact.number}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
