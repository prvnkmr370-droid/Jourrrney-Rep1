/**
 * "One more step": asked once, after the emailed code, of an email account that has no gender yet (made before it
 * was asked). The person is not signed in until this is saved, so someone under 18 cannot get in.
 */
import { useRef } from "react";
import { View, Text, Pressable, TextInput, ActivityIndicator, ScrollView } from "react-native";
import { ArrowLeft } from "lucide-react-native";
import { GenderMenuHost, type Gender } from "./GenderSelect";
import { AgeGender, ErrorBox, NameInput, Pair, isAgeOk, type SignupField } from "./signupFields";

const MAX_FONT = 1.3;

interface Props {
  /** Ask for the names too: only when the account has none. */
  askNames: boolean;
  firstName: string;
  onFirstNameChange: (v: string) => void;
  lastName: string;
  onLastNameChange: (v: string) => void;
  age: string;
  onAgeChange: (v: string) => void;
  gender: Gender | null;
  onGenderChange: (v: Gender) => void;
  onSubmit: () => void;
  /** The back arrow: back to the email screen, still signed out. */
  onBack: () => void;
  loading?: boolean;
  error?: string | null;
  errorField?: SignupField;
  topInset: number;
  bottomInset: number;
}

export default function DetailsStep({
  askNames, firstName, onFirstNameChange, lastName, onLastNameChange, age, onAgeChange, gender, onGenderChange,
  onSubmit, onBack, loading, error, errorField, topInset, bottomInset,
}: Props) {
  const lastRef = useRef<TextInput>(null);
  const namesOk = !askNames || (firstName.trim().length > 0 && lastName.trim().length > 0);
  const canSubmit = namesOk && isAgeOk(age) && !!gender && !loading;

  return (
    <ScrollView style={{ flex: 1 }} automaticallyAdjustKeyboardInsets contentContainerStyle={{ flexGrow: 1, paddingBottom: Math.max(bottomInset, 20) + 12 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <GenderMenuHost>
        <View style={{ paddingHorizontal: 20, paddingTop: topInset + 8 }}>
          <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back to the email screen" style={{ width: 48, height: 48, marginLeft: -10, alignItems: "center", justifyContent: "center" }}>
            <ArrowLeft color="#A9B1F5" size={24} />
          </Pressable>
        </View>

        <View style={{ paddingHorizontal: 24, paddingTop: 8 }}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 26, lineHeight: 33, color: "#FFFFFF", marginBottom: 8 }}>
            One more step
          </Text>
          <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 13.5, lineHeight: 20, color: "rgba(255,255,255,0.68)", marginBottom: 22 }}>
            Jourrrney is for people aged 18 and over. We only ask this once.
          </Text>

          {askNames && (
            <Pair
              left={<NameInput label="First name" value={firstName} onChangeText={onFirstNameChange} autoComplete="given-name" textContentType="givenName" returnKeyType="next" onSubmitEditing={() => lastRef.current?.focus()} bad={errorField === "firstName"} busy={loading} />}
              right={<NameInput label="Last name" inputRef={lastRef} value={lastName} onChangeText={onLastNameChange} autoComplete="family-name" textContentType="familyName" bad={errorField === "lastName"} busy={loading} />}
            />
          )}

          <AgeGender age={age} onAgeChange={onAgeChange} gender={gender} onGenderChange={onGenderChange} busy={loading} errorField={errorField} />

          <ErrorBox message={error} />

          <Pressable
            onPress={onSubmit}
            disabled={!canSubmit}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSubmit }}
            style={{
              flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 52,
              backgroundColor: canSubmit || loading ? "#FBF7F2" : "rgba(255,255,255,0.15)", borderRadius: 999, marginTop: 6,
            }}
          >
            {loading && <ActivityIndicator color="#333C81" size="small" />}
            <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 15, color: canSubmit || loading ? "#333C81" : "rgba(255,255,255,0.5)" }}>
              {loading ? "Saving…" : "Finish"}
            </Text>
          </Pressable>
        </View>
      </GenderMenuHost>
    </ScrollView>
  );
}
