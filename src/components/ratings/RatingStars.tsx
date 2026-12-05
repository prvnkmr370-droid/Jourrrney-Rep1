/** Five stars: tappable when `onPick` is given, otherwise just showing a rating. */
import { Pressable, View } from "react-native";
import { Star } from "lucide-react-native";
import { useThemeColors } from "@/theme/useThemeColors";
import { withOpacity } from "@/components/withOpacity";

const STARS = [1, 2, 3, 4, 5];

export default function RatingStars({ value, onPick, size = 32 }: { value: number; onPick?: (stars: number) => void; size?: number }) {
  const c = useThemeColors();
  const star = (n: number) => <Star size={size} color={c.gold} fill={n <= value ? c.gold : "transparent"} strokeWidth={1.8} />;

  if (!onPick) {
    return (
      <View accessible accessibilityLabel={`${value} out of 5 stars`} style={{ flexDirection: "row", justifyContent: "center", gap: 6 }}>
        {STARS.map((n) => <View key={n}>{star(n)}</View>)}
      </View>
    );
  }
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: "row", justifyContent: "center" }}>
      {STARS.map((n) => (
        <Pressable
          key={n}
          onPress={() => onPick(n)}
          accessibilityRole="radio"
          accessibilityState={{ checked: value === n }}
          aria-checked={value === n}
          accessibilityLabel={`${n} out of 5 stars`}
          android_ripple={{ color: withOpacity(c.gold, 0.22), borderless: true }}
          style={{ width: 50, height: 48, alignItems: "center", justifyContent: "center" }}
        >
          {star(n)}
        </Pressable>
      ))}
    </View>
  );
}
