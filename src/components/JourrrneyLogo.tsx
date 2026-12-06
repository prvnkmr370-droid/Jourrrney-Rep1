/**
 * The Jourrrney logo: the compass from the brand artwork (see compassArtwork.ts, the same shapes as the app icon)
 * with its needle pointing north-east, on a cream rounded-square (squircle) tile, and optionally the wordmark beside it.
 * `size` is the width and height of the tile.
 */
import { View, Text } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { useEffect } from "react";
import { CENTRE, DISC, NEEDLE_ANGLE, NEEDLE_NORTH, NEEDLE_SOUTH, NORTH_LETTER, PIVOT, PIVOT_HOLE, RING_WIDTH, TICKS, TILE, TILE_VIEW_BOX } from "./compassArtwork";

const BRAND_GREEN = "#1E4739";
const RING_GREEN = "#2C4A3E";
const NEEDLE_RUST = "#C45A2A";
const DISC_CREAM = "#F5F0E8";
/** The tile behind the compass: the same cream as the dial, so the ring reads as drawn straight onto the tile. */
const TILE_CREAM = "#F5F0E8";

interface CompassMarkProps {
  size?: number;
  /** Subtle needle wobble, like a compass settling on its bearing. Off by
   * default — only the Splash screen turns this on. */
  animated?: boolean;
}

export function CompassMark({ size = 40, animated = false }: CompassMarkProps) {
  const rotation = useSharedValue(0);

  useEffect(() => {
    if (!animated) return;
    rotation.value = withRepeat(
      withSequence(
        withTiming(6, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
        withTiming(-5, { duration: 1800, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1200, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
    );
  }, [animated, rotation]);

  const needleStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const dial = (
    <>
      <Path d={TILE} fill={TILE_CREAM} />
      <Path d={DISC} fill={DISC_CREAM} />
      <Path d={DISC} fill="none" stroke={RING_GREEN} strokeWidth={RING_WIDTH} />
      {TICKS.map((tick) => (
        <Path key={tick.d} d={tick.d} fill="none" stroke={RING_GREEN} strokeWidth={tick.width} />
      ))}
      <Path d={NORTH_LETTER} fill={RING_GREEN} />
    </>
  );

  const needle = (
    <>
      <G transform={`rotate(${NEEDLE_ANGLE} ${CENTRE.x} ${CENTRE.y})`}>
        <Path d={NEEDLE_SOUTH} fill={NEEDLE_RUST} />
        <Path d={NEEDLE_NORTH} fill={RING_GREEN} />
      </G>
      <Path d={PIVOT} fill={RING_GREEN} />
      <Path d={PIVOT_HOLE} fill={DISC_CREAM} />
    </>
  );

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={TILE_VIEW_BOX} style={{ position: "absolute" }}>
        {dial}
      </Svg>
      {animated ? (
        <Animated.View style={[{ width: size, height: size }, needleStyle]}>
          <Svg width={size} height={size} viewBox={TILE_VIEW_BOX}>
            {needle}
          </Svg>
        </Animated.View>
      ) : (
        <Svg width={size} height={size} viewBox={TILE_VIEW_BOX} style={{ position: "absolute" }}>
          {needle}
        </Svg>
      )}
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
