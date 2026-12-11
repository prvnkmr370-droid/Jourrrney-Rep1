import { router } from "expo-router";
import SosHelpScreen from "@/screens/WomenSafety/SosHelpScreen";

export default function SosHelpRoute() {
  return (
    <SosHelpScreen
      onBack={() => router.back()}
      onEmergencyContacts={() => router.push("/profile/safety-guard")}
    />
  );
}
