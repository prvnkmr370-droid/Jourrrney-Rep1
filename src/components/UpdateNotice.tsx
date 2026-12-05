/**
 * The card at the top of the screen that says an update is ready, with "Restart now" and "Later". It never blocks the
 * app: everything underneath keeps working. When to show it is decided in hooks/useUpdateNotice.ts.
 */
import { Pressable, Text, View } from "react-native";
import { useSegments } from "expo-router";
import { RefreshCw } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useUpdateNotice } from "@/hooks/useUpdateNotice";
import { useThemeColors } from "@/theme/useThemeColors";
import { withOpacity } from "@/components/withOpacity";

const MAX_FONT = 1.3;
/** Not over the opening animation or while someone is signing in. Screens are told apart by their route files, as the
 * opening screen and the home page share the address "/". */
const QUIET_SCREENS = ["", "onboarding", "auth", "profile/sign-in"];

const WORDS = {
  app: { title: "An update is ready", body: "Restart to use it now. If you choose Later, it goes in the next time you open Jourrrney after closing it." },
  store: { title: "New version downloaded", body: "Restart to finish installing it. If you choose Later, it installs the next time you open Jourrrney after closing it." },
};

export default function UpdateNotice() {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const screen = (useSegments() as string[]).join("/");
  const { notice, restart, later } = useUpdateNotice();
  if (!notice || QUIET_SCREENS.includes(screen)) return null;
  const words = WORDS[notice];

  const button = (label: string, onPress: () => void, main: boolean) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      android_ripple={{ color: withOpacity(main ? c.onPrimary : c.primary, 0.2) }}
      style={{ flex: 1, minHeight: 46, borderRadius: 12, alignItems: "center", justifyContent: "center", paddingHorizontal: 12, backgroundColor: main ? c.primary : "transparent", borderWidth: 1.5, borderColor: main ? c.primary : withOpacity(c.primary, 0.45) }}
    >
      <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 14, color: main ? c.onPrimary : c.primary }}>{label}</Text>
    </Pressable>
  );

  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        position: "absolute", top: insets.top + 8, left: 12, right: 12, zIndex: 100,
        backgroundColor: c.surface, borderRadius: 18, borderWidth: 1, borderColor: c.border, padding: 14, gap: 10,
        shadowColor: "#000000", shadowOpacity: 0.22, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 12,
      }}
    >
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: withOpacity(c.teal, 0.12), alignItems: "center", justifyContent: "center" }}>
          <RefreshCw color={c.teal} size={20} />
        </View>
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 15, lineHeight: 21, color: c.textPrimary }}>{words.title}</Text>
          <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 12.5, lineHeight: 18, color: c.textSecondary }}>{words.body}</Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {button("Later", later, false)}
        {button("Restart now", restart, true)}
      </View>
    </View>
  );
}
