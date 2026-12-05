/**
 * "Profile" tab on My Account: the bio (editable, saved to journey-backend's
 * /profile through useProfileStore) and the verified email address.
 * "Languages" and "Lives in" are listed only when the account has them; the app
 * has no way to enter them, so empty rows are not shown.
 *
 * The whole tab is gated on isSignedIn: a guest has no profile.
 */
import { useEffect, useState } from "react";
import { View, Text, Pressable, TextInput, ScrollView, ActivityIndicator } from "react-native";
import { router } from "expo-router";
import { Edit3, Languages, MapPin, Mail, Check, ChevronRight, UserRound, type LucideIcon } from "lucide-react-native";
import { useProfileStore } from "@/store/useProfileStore";
import { useThemeColors } from "@/theme/useThemeColors";
import { withOpacity } from "@/components/withOpacity";

export default function ProfileInfoTab() {
  const c = useThemeColors();
  const { isSignedIn, token, email, profile, updateProfile, fetchProfile } = useProfileStore();

  const [editBio, setEditBio] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (isSignedIn && token) fetchProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn, token]);

  const bio = profile.bio;

  const personalInfo: { icon: LucideIcon; label: string; value: string }[] = [
    { icon: Languages, label: "Languages", value: profile.languages ?? "" },
    { icon: MapPin, label: "Lives in", value: profile.location ?? "" },
  ].filter((row) => row.value);

  const handleSaveBio = async () => {
    setSaving(true);
    setSaveError(null);
    const result = await updateProfile({ bio: draft });
    setSaving(false);
    if (!result.ok) {
      setSaveError(result.error ?? "Couldn't save — try again.");
      return;
    }
    setEditBio(false);
  };

  if (!isSignedIn) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32 }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.surfaceAlt, alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
          <UserRound color={c.textSecondary} size={26} />
        </View>
        <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 15, color: c.textPrimary, textAlign: "center", marginBottom: 6 }}>
          No profile yet
        </Text>
        <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 12, color: c.textSecondary, textAlign: "center", lineHeight: 18, marginBottom: 20 }}>
          Sign in to add a bio and see your account details.
        </Text>
        <Pressable
          onPress={() => router.push("/profile/sign-in")}
          style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#333C81", borderRadius: 999, paddingHorizontal: 20, paddingVertical: 12 }}
        >
          <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 13, color: "#FFFFFF" }}>Sign in</Text>
          <ChevronRight color="#FFFFFF" size={14} />
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 16 }} showsVerticalScrollIndicator={false}>
      <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 16, padding: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
          <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 11, letterSpacing: 1, color: c.textSecondary }}>ABOUT</Text>
          {!editBio && (
            <Pressable onPress={() => { setDraft(bio ?? ""); setSaveError(null); setEditBio(true); }} style={{ backgroundColor: c.surfaceAlt, borderRadius: 8, padding: 6 }}>
              <Edit3 color={c.textSecondary} size={13} />
            </Pressable>
          )}
        </View>

        {editBio ? (
          <View>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              multiline
              numberOfLines={4}
              editable={!saving}
              placeholder="Write a few words about yourself"
              placeholderTextColor={c.textMuted}
              style={{ backgroundColor: c.surfaceAlt, borderRadius: 12, padding: 12, fontFamily: "Poppins_400Regular", fontSize: 13, color: c.textPrimary, lineHeight: 19, borderWidth: 1.5, borderColor: "#333C81", minHeight: 90, textAlignVertical: "top" }}
            />
            {saveError && (
              <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 11, color: c.danger, marginTop: 8 }}>{saveError}</Text>
            )}
            <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
              <Pressable onPress={handleSaveBio} disabled={saving} style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 12, backgroundColor: "#333C81" }}>
                {saving && <ActivityIndicator color="#FFFFFF" size="small" />}
                <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 13, color: "#FFFFFF" }}>{saving ? "Saving…" : "Save"}</Text>
              </Pressable>
              <Pressable onPress={() => setEditBio(false)} disabled={saving} style={{ flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 12, backgroundColor: c.surfaceAlt }}>
                <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 13, color: c.textSecondary }}>Cancel</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 13, lineHeight: 20, color: bio ? c.textPrimary : c.textMuted }}>
            {bio || "Add a short bio. Only you see it in the app."}
          </Text>
        )}
      </View>

      {personalInfo.length > 0 && (
        <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 16, overflow: "hidden" }}>
          <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 11, letterSpacing: 1, color: c.textSecondary, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 }}>
            PERSONAL INFO
          </Text>
          {personalInfo.map((row, i) => (
            <View key={row.label} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: c.borderSoft }}>
              <row.icon color={c.textSecondary} size={16} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 11, color: c.textSecondary }}>{row.label}</Text>
                <Text style={{ fontFamily: "Poppins_600SemiBold", fontSize: 13, color: c.textPrimary, marginTop: 1 }}>{row.value}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* The email is verified: signing in proved the person controls it. */}
      {email ? (
        <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 16, overflow: "hidden" }}>
          <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 11, letterSpacing: 1, color: c.textSecondary, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 }}>
            VERIFIED INFO
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 }}>
            <Mail color={c.textSecondary} size={16} />
            <Text style={{ fontFamily: "Poppins_500Medium", fontSize: 13, color: c.textPrimary, flex: 1 }}>{email}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: withOpacity(c.teal, 0.12), borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 }}>
              <Check color={c.primary} size={11} />
              <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 11, color: c.primary }}>Verified</Text>
            </View>
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}
