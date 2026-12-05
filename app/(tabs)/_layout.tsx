import { View, Pressable, Text } from "react-native";
import { Tabs, router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Menu, UserRound } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import BottomTabBar from "@/components/BottomTabBar";
import { useThemeColors } from "@/theme/useThemeColors";
import { useProfileStore } from "@/store/useProfileStore";
import { initialsOf } from "@/utils/initials";

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  // A signed-in person's own initials; a person icon for a guest.
  const initials = useProfileStore((s) => (s.isSignedIn ? initialsOf(s.name, s.email) : ""));

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        tabBar={(props) => <BottomTabBar {...props} />}
        // Same fix as the root Stack's contentStyle (see app/_layout.tsx) —
        // without it, each tab screen's own native container defaults to
        // white, which shows as a patch behind BottomTabBar's floating
        // pill wherever its transparent inset-padding leaves the true
        // window edge exposed.
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg } }}
      >
        <Tabs.Screen name="index" options={{ title: "Discover" }} />
        <Tabs.Screen name="plan" options={{ title: "Plan Trip" }} />
        {/* "Plan My Trip" from a destination page — a hidden tab (no bar button of its
            own) so it shares the Plan Trip tab's bottom bar and profile pill. */}
        <Tabs.Screen name="plan/[destId]" options={{ href: null }} />
        <Tabs.Screen name="favourites" options={{ title: "Favourites" }} />
        <Tabs.Screen name="safety" options={{ title: "Comfort Index" }} />
      </Tabs>

      {/* Persistent profile pill — avatar + hamburger, rendered above every
          tab (a solid pill + shadow, since a translucent-white pill only
          reads correctly over Home's dark photo, not Plan/Safety's light
          background) so it stays visible when switching tabs. */}
      <Pressable
        onPress={() => router.push("/profile")}
        accessibilityRole="button"
        accessibilityLabel="My account"
        style={{
          position: "absolute", top: insets.top + 8, right: 20,
          flexDirection: "row", alignItems: "center", gap: 6,
          height: 36, borderRadius: 18, paddingLeft: 4, paddingRight: 10,
          backgroundColor: c.surface,
          shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
          elevation: 4,
        }}
      >
        {initials ? (
          <LinearGradient
            colors={["#333C81", "#0D5C63"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" }}
          >
            <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: "Poppins_800ExtraBold", fontSize: 10, color: "#FFFFFF" }}>{initials}</Text>
          </LinearGradient>
        ) : (
          // The same fixed grey and dark icon as the guest circle on My Account, in light and dark.
          <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "#D6D3D1" }}>
            <UserRound color="#57534E" size={16} />
          </View>
        )}
        <Menu color={c.textPrimary} size={14} />
      </Pressable>
    </View>
  );
}
