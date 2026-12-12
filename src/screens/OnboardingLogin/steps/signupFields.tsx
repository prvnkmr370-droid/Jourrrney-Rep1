/**
 * Form pieces shared by "Create your account" and "One more step": the labelled boxes, the age and gender row and
 * the red message box. Age is only used to check that the person is 18 or over.
 */
import { useState, type ReactNode } from "react";
import { View, Text, TextInput, type TextInputProps } from "react-native";
import GenderSelect, { type Gender } from "./GenderSelect";

const MAX_FONT = 1.3;
export const MIN_AGE = 18;

export type SignupField = "email" | "firstName" | "lastName" | "age" | "gender" | "ageConfirmed" | null;

/** What is wrong with a typed age, or null when it is fine (or still empty). */
export function ageProblem(age: string): string | null {
  if (!age) return null;
  const years = Number(age);
  if (years > 120) return "Enter your age in years, for example 29.";
  if (years < MIN_AGE) return "You must be 18 or older to create an account.";
  return null;
}

export const isAgeOk = (age: string) => age.length > 0 && ageProblem(age) === null;

export function FieldLabel({ text }: { text: string }) {
  return (
    <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_600SemiBold", fontSize: 12.5, color: "rgba(255,255,255,0.78)", marginBottom: 6, marginLeft: 4 }}>
      {text}
    </Text>
  );
}

export const inputStyle = (bad: boolean, busy?: boolean) => ({
  height: 52, borderWidth: bad ? 1.5 : 1, borderColor: bad ? "#F87171" : "rgba(255,255,255,0.28)", borderRadius: 999, paddingHorizontal: 18,
  fontFamily: "Poppins_400Regular", fontSize: 14.5, color: "#FFFFFF", opacity: busy ? 0.6 : 1,
});

/** Two boxes side by side. */
export function Pair({ left, right, marginBottom = 14 }: { left: ReactNode; right: ReactNode; marginBottom?: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 10, marginBottom }}>
      <View style={{ flex: 1, minWidth: 0 }}>{left}</View>
      <View style={{ flex: 1, minWidth: 0 }}>{right}</View>
    </View>
  );
}

export function NameInput({ label, inputRef, bad, busy, ...props }: TextInputProps & { label: string; inputRef?: React.Ref<TextInput>; bad: boolean; busy?: boolean }) {
  return (
    <>
      <FieldLabel text={label} />
      <TextInput
        ref={inputRef}
        placeholder={label}
        placeholderTextColor="rgba(255,255,255,0.4)"
        accessibilityLabel={label}
        autoCapitalize="words"
        autoCorrect={false}
        editable={!busy}
        style={inputStyle(bad, busy)}
        {...props}
      />
    </>
  );
}

interface AgeGenderProps {
  age: string;
  onAgeChange: (v: string) => void;
  gender: Gender | null;
  onGenderChange: (v: Gender) => void;
  busy?: boolean;
  errorField?: SignupField;
}

export function AgeGender({ age, onAgeChange, gender, onGenderChange, busy, errorField }: AgeGenderProps) {
  const [left, setLeft] = useState(false);
  // One digit may be the start of "29", so wait until there are two, or the person has moved on.
  const problem = age.length >= 2 || left ? ageProblem(age) : null;
  return (
    <>
      <Pair
        marginBottom={problem ? 8 : 16}
        left={
          <>
            <FieldLabel text="Age" />
            <TextInput
              value={age}
              onChangeText={(t) => onAgeChange(t.replace(/\D/g, "").slice(0, 3))}
              onBlur={() => setLeft(true)}
              placeholder="Your age"
              placeholderTextColor="rgba(255,255,255,0.4)"
              accessibilityLabel="Age"
              keyboardType="number-pad"
              maxLength={3}
              editable={!busy}
              style={inputStyle(!!problem || errorField === "age", busy)}
            />
          </>
        }
        right={
          <>
            <FieldLabel text="Gender" />
            <GenderSelect value={gender} onChange={onGenderChange} disabled={busy} invalid={errorField === "gender"} />
          </>
        }
      />
      {problem && (
        <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 12.5, lineHeight: 18, color: "#F87171", marginBottom: 14, marginLeft: 4 }}>
          {problem}
        </Text>
      )}
    </>
  );
}

export function ErrorBox({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={{ borderWidth: 1, borderColor: "rgba(248,113,113,0.6)", backgroundColor: "rgba(248,113,113,0.12)", borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 14 }}
    >
      <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_600SemiBold", fontSize: 13.5, lineHeight: 20, color: "#FFFFFF" }}>{message}</Text>
    </View>
  );
}
