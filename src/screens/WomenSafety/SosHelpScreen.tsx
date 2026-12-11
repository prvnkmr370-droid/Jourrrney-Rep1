/**
 * The "SOS & Help" page, opened from the red card on Home. It holds only SOS and help: the SOS button (with Call 112 and
 * the emergency contacts link), share my location, the emergency numbers, nearest hospital / police station, and the person's own medical
 * info. Travel Safe, Trip Prep and the Comfort Index scores live on the Comfort Index tab
 * (SafetySearchHome), so nobody has to dig past other things to reach the SOS button.
 */
import { View, Text, Pressable, ScrollView } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft } from "lucide-react-native";
import { useThemeColors } from "@/theme/useThemeColors";
import SosCard from "@/components/safety/SosCard";
import ShareLocation from "@/components/safety/ShareLocation";
import EmergencyNumbersList from "@/components/safety/EmergencyNumbersList";
import NearbyHelp from "@/components/safety/NearbyHelp";
import MedicalInfoCard from "@/components/safety/MedicalInfoCard";

interface Props {
  onBack: () => void;
  onEmergencyContacts: () => void;
}

export default function SosHelpScreen({ onBack, onEmergencyContacts }: Props) {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <LinearGradient colors={["#0D5C63", "#1A8A94"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingTop: insets.top + 12, paddingBottom: 24, paddingHorizontal: 20 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Back"
            hitSlop={8}
            android_ripple={{ color: "rgba(255,255,255,0.25)", borderless: true }}
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" }}
          >
            <ArrowLeft color="#FFFFFF" size={20} />
          </Pressable>
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={{ flex: 1, fontFamily: "Poppins_700Bold", fontSize: 22, color: "#FFFFFF" }}>SOS & Help</Text>
        </View>
        <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 12, color: "rgba(255,255,255,0.75)", marginBottom: 14 }}>
          Travel India with confidence & assurance
        </Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <StatPill label="Tap-to-call helplines" />
        </View>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <SosCard onManageContacts={onEmergencyContacts} />
        <ShareLocation />
        <EmergencyNumbersList />
        <NearbyHelp />
        <MedicalInfoCard />
      </ScrollView>
    </View>
  );
}

function StatPill({ label }: { label: string }) {
  return (
    <View style={{ backgroundColor: "rgba(255,255,255,0.18)", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 }}>
      <Text style={{ fontFamily: "Poppins_600SemiBold", fontSize: 10, color: "#FFFFFF" }}>{label}</Text>
    </View>
  );
}
