/**
 * The pop-up that asks a guest to sign in after tapping a star. Signed-in people go straight to the review screen
 * (screens/Review). Opened by PlaceRatingCard.
 */
import type { ReactNode } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { Star } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useThemeColors } from "@/theme/useThemeColors";
import { withOpacity } from "@/components/withOpacity";

const MAX_FONT = 1.3;

function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={{ flex: 1 }} />
        <View
          accessibilityViewIsModal
          style={{
            backgroundColor: c.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, borderColor: c.border,
            paddingHorizontal: 20, paddingTop: 22, paddingBottom: Math.max(insets.bottom, 16) + 8,
          }}
        >
          {children}
        </View>
      </View>
    </Modal>
  );
}

function MainButton({ label, onPress, dimmed }: { label: string; onPress: () => void; dimmed?: boolean }) {
  const c = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      android_ripple={{ color: withOpacity(c.onPrimary, 0.2) }}
      style={{ marginTop: 14, minHeight: 52, borderRadius: 14, backgroundColor: c.primary, opacity: dimmed ? 0.55 : 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 }}
    >
      <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 15, color: c.onPrimary }}>{label}</Text>
    </Pressable>
  );
}

function QuietButton({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useThemeColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" android_ripple={{ color: withOpacity(c.primary, 0.12) }} style={{ marginTop: 6, minHeight: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" }}>
      <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_600SemiBold", fontSize: 14.5, color: c.textSecondary }}>{label}</Text>
    </Pressable>
  );
}

export function SignInToRateSheet({ stars, onClose, onContinue }: { stars: number | null; onClose: () => void; onContinue: (stars: number) => void }) {
  const c = useThemeColors();
  return (
    <Sheet visible={stars !== null} onClose={onClose}>
      <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: withOpacity(c.gold, 0.16), alignItems: "center", justifyContent: "center", marginBottom: 14 }}>
        <Star color={c.gold} size={26} />
      </View>
      <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 20, lineHeight: 27, color: c.textPrimary }}>
        Sign in to review
      </Text>
      <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 14.5, lineHeight: 22, color: c.textSecondary, marginTop: 6 }}>
        {`Reviews come from signed-in travellers, so each person counts once. It's free and takes a minute. Your ${stars ?? 0} ${stars === 1 ? "star" : "stars"} will be waiting.`}
      </Text>
      <MainButton label="Sign in or create an account" onPress={() => onContinue(stars ?? 0)} />
      <QuietButton label="Not now" onPress={onClose} />
    </Sheet>
  );
}
