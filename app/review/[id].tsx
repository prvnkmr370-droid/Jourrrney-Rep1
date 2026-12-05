import { useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";
import { DESTINATIONS } from "@/data/destinations";
import ReviewScreen from "@/screens/Review/ReviewScreen";
import { useThemeColors } from "@/theme/useThemeColors";

export default function ReviewRoute() {
  const c = useThemeColors();
  const { id, stars } = useLocalSearchParams<{ id: string; stars?: string }>();
  const destination = DESTINATIONS.find((d) => d.id === id);

  if (!destination) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: c.bg }}>
        <Text style={{ fontFamily: "Poppins_600SemiBold", fontSize: 16, color: c.textPrimary }}>
          No destination with id "{id}"
        </Text>
      </View>
    );
  }

  const tapped = Number(stars);
  return (
    <ReviewScreen
      placeId={destination.id}
      placeName={destination.name.replace(/\s*\([^)]*\)/g, "").trim()}
      startStars={Number.isInteger(tapped) && tapped >= 1 && tapped <= 5 ? tapped : 0}
    />
  );
}
