/**
 * The Jourrrney logo: the "JN" circle-and-road mark (supplied by the owner, 11 December 2026) navy on a white
 * rounded-square (squircle) tile, and optionally the wordmark beside it.
 * `size` is the width and height of the tile.
 *
 * The tile is a picture (assets/logo-tile.png, 512 px) made from the supplied logo file, so it matches the app icon.
 * The earlier drawn compass is saved in journey-publish-records/logo-before-new-logo-2026-12-11.
 */
import { View, Text, Image } from "react-native";

const BRAND_GREEN = "#1E4739";
const LOGO_TILE = require("../../assets/logo-tile.png");

interface CompassMarkProps {
  size?: number;
  /** Kept so existing callers still compile; the new mark has no needle to move. */
  animated?: boolean;
}

/** The logo tile. (The name is from the old compass, kept so the three screens that use it need no change.) */
export function CompassMark({ size = 40 }: CompassMarkProps) {
  return (
    <View style={{ width: size, height: size }}>
      <Image source={LOGO_TILE} style={{ width: size, height: size }} resizeMode="contain" accessibilityLabel="Jourrrney logo" />
    </View>
  );
}

interface Props {
  size?: number;
  variant?: "mark" | "lockup";
  wordmarkColor?: string;
  animated?: boolean;
}

export default function JourrrneyLogo({ size = 40, variant = "mark", wordmarkColor = BRAND_GREEN, animated = false }: Props) {
  if (variant === "mark") return <CompassMark size={size} animated={animated} />;

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: size * 0.28 }}>
      <CompassMark size={size} animated={animated} />
      <Text
        style={{
          fontFamily: "Poppins_700Bold",
          fontSize: size * 0.52,
          color: wordmarkColor,
          letterSpacing: 0.5,
        }}
      >
        Jourrrney
      </Text>
    </View>
  );
}
