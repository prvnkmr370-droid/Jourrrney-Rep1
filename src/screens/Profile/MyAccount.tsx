/**
 * No Figma frame — ported from the Make prototype's ProfileScreen.tsx
 * ("My Account": header + Searches/Profile/Settings tabs), per reference
 * screenshots the user supplied. Replaces the earlier Figma-based
 * "5.1 Profile Hub" entirely as the /profile destination.
 *
 * The header shows only what is true of this person: their name, email,
 * initials and how many trips and places they have saved. A guest sees
 * "Guest" and a way to sign in.
 */
import { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, User, Settings, ChevronRight, UserRound, Briefcase, type LucideIcon } from "lucide-react-native";
import { useProfileStore } from "@/store/useProfileStore";
import { useSavedTripsStore } from "@/store/useSavedTripsStore";
import { useFavourites } from "@/hooks/useFavourites";
import { useThemeColors } from "@/theme/useThemeColors";
import { DESTINATIONS } from "@/data/destinations";
import { initialsOf } from "@/utils/initials";

import MyTripsTab from "./tabs/MyTripsTab";
import ProfileInfoTab from "./tabs/ProfileInfoTab";
import SettingsTab from "./tabs/SettingsTab";

type Section = "trips" | "profile" | "settings";
// (The Searches tab was removed: recent searches still show on Home, and
// "Clear search history" now lives in Settings.)
const TABS: { id: Section; label: string; icon: LucideIcon }[] = [
  { id: "trips", label: "Trips", icon: Briefcase },
  { id: "profile", label: "Profile", icon: User },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function MyAccount() {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const { isSignedIn, name, email } = useProfileStore();
  const favourites = useFavourites();
  // Counted as the Trips tab lists them: a trip to a place no longer in the app isn't shown there.
  const savedTrips = useSavedTripsStore((s) => s.trips.filter((t) => DESTINATIONS.some((d) => d.id === t.plan.destinationId)).length);
  const stats = [
    { value: savedTrips, label: "Saved trips" },
    { value: favourites.ids.length, label: "Saved places" },
  ];
  const [section, setSection] = useState<Section>("trips");
  const displayName = name || email || "Your account";
  const initials = initialsOf(name, email);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.border, paddingTop: insets.top + 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, marginBottom: 20 }}>
          <Pressable onPress={() => router.back()} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
            <ArrowLeft color={c.textPrimary} size={16} />
          </Pressable>
          <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 16, color: c.textPrimary }}>My Account</Text>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: 20, marginBottom: 20 }}>
          <View
            style={{
              width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center",
              backgroundColor: isSignedIn && initials ? "#333C81" : "#D6D3D1",
            }}
          >
            {isSignedIn && initials ? (
              <Text style={{ fontFamily: "Poppins_800ExtraBold", fontSize: 22, color: "#FFFFFF" }}>{initials}</Text>
            ) : (
              // Fixed dark icon color, not c.textSecondary — the circle
              // behind it is a fixed light gray regardless of theme, so
              // the icon needs to stay dark rather than flip light and
              // wash out against it in dark mode.
              <UserRound color="#78716C" size={26} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: "Poppins_800ExtraBold", fontSize: 18, color: c.textPrimary }}>{isSignedIn ? displayName : "Guest"}</Text>
            {isSignedIn ? (
              // Not repeated when the email is already standing in for the name.
              email && email !== displayName ? (
                <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 12, color: c.textSecondary, marginTop: 4 }}>{email}</Text>
              ) : null
            ) : (
              <Pressable
                onPress={() => router.push("/profile/sign-in")}
                style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4, alignSelf: "flex-start" }}
              >
                <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 12, color: c.primary }}>Sign in to save your profile</Text>
                <ChevronRight color={c.primary} size={13} />
              </Pressable>
            )}
          </View>
        </View>

        {isSignedIn && (
          <View style={{ flexDirection: "row", marginHorizontal: 20, marginBottom: 20, backgroundColor: c.bg, borderWidth: 1, borderColor: c.border, borderRadius: 16, overflow: "hidden" }}>
            {stats.map((s, i) => (
              <View key={s.label} style={{ flex: 1, alignItems: "center", paddingVertical: 12, borderRightWidth: i < stats.length - 1 ? 1 : 0, borderRightColor: c.border }}>
                <Text style={{ fontFamily: "Poppins_800ExtraBold", fontSize: 20, color: c.textPrimary }}>{s.value}</Text>
                <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 11, color: c.textSecondary, marginTop: 2 }}>{s.label}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={{ flexDirection: "row", paddingHorizontal: 20, gap: 4 }}>
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = section === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => setSection(t.id)}
                style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: active ? c.primary : "transparent" }}
              >
                <Icon color={active ? c.primary : c.textSecondary} size={14} />
                <Text style={{ fontFamily: "Poppins_600SemiBold", fontSize: 13, color: active ? c.primary : c.textSecondary }}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {section === "trips" && <MyTripsTab />}
      {section === "profile" && <ProfileInfoTab />}
      {section === "settings" && <SettingsTab />}
    </View>
  );
}
