/**
 * Ported from the Make prototype's SettingsTab, with the rows that
 * overlap earlier-built screens merged into those real screens instead
 * of being duplicated as disconnected toggles:
 *  - "Safety alerts" opens Emergency contacts (who gets the SOS text,
 *    its words, a test message and location permission).
 *  - "Account & privacy" opens Settings & Privacy (sign in/out lives
 *    there); "Privacy policy" opens the Privacy Policy document.
 * Only things that work are listed. Notifications, offline maps and travel
 * documents have no rows until they are real (OfflineMaps.tsx is kept).
 *
 * "Dark mode" is a real 3-way System/Light/Dark control backed by
 * useThemeStore — a plain on/off Switch can't represent "follow system"
 * (the default), so this is a segmented control, same visual pattern as
 * Budget tab's tier selector. For a real (email) account, picking a mode
 * also persists to journey-backend via useProfileStore.setThemeMode, so
 * the choice follows the account across reinstalls/devices — for guests
 * it still applies instantly, just without that cross-device sync (no
 * backend account to save it to).
 */
import { useState } from "react";
import { View, Text, Pressable, ScrollView, Alert } from "react-native";
import { router } from "expo-router";
import * as Updates from "expo-updates";
import { Shield, Lock, ChevronRight, Sparkles, Images, History, Trash2 } from "lucide-react-native";
import { ComfortIcon, type IconComponent } from "@/components/ComfortIcon";
import { useProfileStore } from "@/store/useProfileStore";
import DeleteAccountSheet from "@/components/DeleteAccountSheet";
import { useRecentSearchesStore } from "@/store/useRecentSearchesStore";
import { API_BASE_URL } from "@/config/api";
import { useThemeStore, type ThemeMode } from "@/store/useThemeStore";
import { useThemeColors } from "@/theme/useThemeColors";
import { withOpacity } from "@/components/withOpacity";

const MODE_OPTIONS: { id: ThemeMode; label: string }[] = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

export default function SettingsTab() {
  const c = useThemeColors();
  const { isSignedIn, signOut, setThemeMode } = useProfileStore();
  // Only a real account (a saved sign-in token) has anything on the server to delete.
  const hasRealAccount = useProfileStore((s) => !!s.token);
  const mode = useThemeStore((s) => s.mode);
  const [showDelete, setShowDelete] = useState(false);

  // The backend remembers a signed-in user's own earlier AI requests to
  // personalise later answers (journey-backend/src/lib/aiMemory.js). This
  // lets them wipe that history at any time.
  const handleClearAiHistory = () => {
    Alert.alert("Clear AI history?", "This deletes what the trip planner remembers from your earlier questions. It can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear",
        style: "destructive",
        onPress: async () => {
          try {
            const token = useProfileStore.getState().token;
            const res = await fetch(`${API_BASE_URL}/ai-memory`, { method: "DELETE", headers: token ? { Authorization: `Bearer ${token}` } : {} });
            Alert.alert(res.ok ? "AI history cleared" : "Couldn't clear AI history", res.ok ? "The planner no longer remembers your earlier requests." : "Please try again in a moment.");
          } catch {
            Alert.alert("Couldn't clear AI history", "Check your connection and try again.");
          }
        },
      },
    ]);
  };

  // Recent searches show on Home and in search. They live on this phone only; this is
  // the one place to wipe them (it used to be a button on the Searches tab).
  const recentSearchCount = useRecentSearchesStore((s) => s.searches.length);
  const handleClearSearches = () => {
    if (recentSearchCount === 0) {
      Alert.alert("Nothing to clear", "There are no recent searches on this phone.");
      return;
    }
    Alert.alert("Clear search history?", "This removes your recent searches from this phone. It can't be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Clear", style: "destructive", onPress: () => useRecentSearchesStore.getState().clearAll() },
    ]);
  };

  const handleLogout = async () => {
    // signOut() now also clears the real session token from SecureStore,
    // so it's worth waiting for before navigating away.
    await signOut();
    router.replace("/(tabs)");
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 16 }} showsVerticalScrollIndicator={false}>
      <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 16, overflow: "hidden" }}>
        <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 11, letterSpacing: 1, color: c.textSecondary, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 }}>
          PREFERENCES
        </Text>

        <NavRow icon={ComfortIcon} label="Safety alerts" sub="Emergency contacts and SOS message" onPress={() => router.push("/profile/safety-guard")} c={c} />

        <View style={{ paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: c.borderSoft }}>
          <Text style={{ fontFamily: "Poppins_600SemiBold", fontSize: 13, color: c.textPrimary, marginBottom: 2 }}>Appearance</Text>
          <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 11, color: c.textSecondary, marginBottom: 10 }}>
            "System" matches your phone's own setting
          </Text>
          <View style={{ flexDirection: "row", gap: 6, backgroundColor: c.surfaceAlt, borderRadius: 12, padding: 4 }}>
            {MODE_OPTIONS.map((opt) => {
              const active = mode === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setThemeMode(opt.id)}
                  style={{ flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: 9, backgroundColor: active ? c.primary : "transparent" }}
                >
                  <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 12, color: active ? c.onPrimary : c.textSecondary }}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 16, overflow: "hidden" }}>
        <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 11, letterSpacing: 1, color: c.textSecondary, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 }}>
          ACCOUNT
        </Text>
        <NavRow icon={Lock} label="Account & privacy" sub={isSignedIn ? "Sign out, delete account, policies" : "Sign in and policies"} onPress={() => router.push("/profile/settings")} c={c} />
        <NavRow icon={Shield} label="Privacy policy" sub="How we use your information" onPress={() => router.push("/profile/legal/privacy")} c={c} />
        <NavRow icon={Images} label="Photo credits" sub="Who took the photos in this app" onPress={() => router.push("/profile/photo-credits")} c={c} />
        <NavRow icon={History} label="Clear search history" sub="Remove your recent searches from this phone" onPress={handleClearSearches} c={c} />
        {isSignedIn && (
          <NavRow icon={Sparkles} label="Clear AI history" sub="Forget what the trip planner remembers about you" onPress={handleClearAiHistory} c={c} />
        )}
        {hasRealAccount && (
          <NavRow icon={Trash2} label="Delete my account" sub="Permanently remove your account and data" onPress={() => setShowDelete(true)} c={c} danger />
        )}
      </View>

      {isSignedIn && (
        <Pressable onPress={handleLogout} style={{ borderWidth: 1.5, borderColor: "rgba(220,38,38,0.25)", borderRadius: 16, paddingVertical: 14, alignItems: "center" }}>
          <Text style={{ fontFamily: "Poppins_600SemiBold", fontSize: 13, color: c.danger }}>Log out</Text>
        </Pressable>
      )}

      <View style={{ alignItems: "center", gap: 2 }}>
        <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 11, color: c.textMuted, textAlign: "center" }}>
          Jourrrney · v1.0.0
        </Text>
        {/* Which code this phone is actually running — a change can be
            published yet not reach a phone, and this is how to tell. */}
        <Text selectable style={{ fontFamily: "Poppins_400Regular", fontSize: 11, color: c.textMuted, textAlign: "center" }}>
          {describeBuild()}
        </Text>
      </View>

      <DeleteAccountSheet
        visible={showDelete}
        onClose={() => setShowDelete(false)}
        onDeleted={() => {
          setShowDelete(false);
          router.replace("/(tabs)");
        }}
      />
    </ScrollView>
  );
}

function NavRow({ icon: Icon, label, sub, onPress, c, danger }: { icon: IconComponent; label: string; sub: string; onPress: () => void; c: ReturnType<typeof useThemeColors>; danger?: boolean }) {
  const accent = danger ? c.danger : c.teal;
  return (
    <Pressable onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 48, borderTopWidth: 1, borderTopColor: c.borderSoft }}>
      <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: withOpacity(accent, 0.12), alignItems: "center", justifyContent: "center" }}>
        <Icon color={accent} size={16} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: "Poppins_600SemiBold", fontSize: 13, color: danger ? c.danger : c.textPrimary }}>{label}</Text>
        <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 11, color: c.textSecondary }}>{sub}</Text>
      </View>
      <ChevronRight color={c.textMuted} size={16} />
    </Pressable>
  );
}

/** One line saying where this app's code came from: built into the install, or
 * an over-the-air update (with its id and publish time), plus the channel and
 * runtime it listens to. */
function describeBuild(): string {
  if (!Updates.isEnabled) return "Development build";
  const source = Updates.isEmbeddedLaunch ? "built-in code" : `update ${Updates.updateId?.slice(0, 8) ?? "?"}`;
  const created = Updates.createdAt
    ? `, ${Updates.createdAt.toLocaleDateString("en-IN", { day: "numeric", month: "short" })} ${Updates.createdAt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`
    : "";
  return `${Updates.channel ?? "no channel"} · ${source}${created} · runtime ${Updates.runtimeVersion?.slice(0, 8) ?? "?"}`;
}
