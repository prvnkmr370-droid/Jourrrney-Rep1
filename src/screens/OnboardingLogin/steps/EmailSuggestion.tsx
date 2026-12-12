/**
 * The warning under an email box when the part after the @ is wrong, with the likely fix. An ending that cannot
 * exist (".comn") blocks the send button. A likely slip ("gmial.com") stops the first press; pressing again
 * sends to the address exactly as typed.
 */
import { useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { cannotBeRight, suggestEmail } from "@/utils/emailTypo";

const MAX_FONT = 1.3;

export function useEmailSuggestion(email: string) {
  const [focused, setFocused] = useState(false);
  const [askedAbout, setAskedAbout] = useState<string | null>(null);
  const typed = email.trim();
  const found = suggestEmail(typed);
  const stopped = !!found && askedAbout === typed;
  // "name@gmail.co" may be on its way to ".com": say nothing until they leave the box or press the button.
  const halfTyped = focused && !stopped && !!found && found.toLowerCase().startsWith(typed.toLowerCase());

  return {
    suggestion: halfTyped ? null : found,
    /** True when this address cannot receive anything, so the send button stays off. */
    impossible: !!found && cannotBeRight(typed),
    /** True once the send button has stopped on this address. */
    stopped,
    /** Call before sending. True means: do not send yet, the question is now showing. */
    holdBack: () => {
      if (!found || askedAbout === typed) return false;
      setAskedAbout(typed);
      Keyboard.dismiss();
      return true;
    },
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
  };
}

interface Props {
  /** The address as typed, to name the part that is wrong. */
  typed: string;
  impossible: boolean;
  suggestion: string;
  onUse: (v: string) => void;
  /** Shown after the send button has stopped once, e.g. "Continue". */
  keepWith?: string | null;
}

export function EmailSuggestion({ typed, impossible, suggestion, onUse, keepWith }: Props) {
  const wrongPart = typed.trim().slice(typed.trim().lastIndexOf("@"));
  const title = impossible ? "Incorrect email address" : "This email address looks incorrect";
  return (
    <View accessibilityLiveRegion="polite" style={{ marginBottom: 14 }}>
      <Pressable
        onPress={() => onUse(suggestion)}
        accessibilityRole="button"
        accessibilityLabel={`${title}. Did you mean ${suggestion}? Tap to use it`}
        android_ripple={{ color: "rgba(255,255,255,0.12)" }}
        style={{ minHeight: 52, justifyContent: "center", borderWidth: 1, borderColor: "rgba(248,113,113,0.8)", backgroundColor: "rgba(248,113,113,0.12)", borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10 }}
      >
        <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 13.5, lineHeight: 20, color: "#FCA5A5" }}>{title}</Text>
        <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 13.5, lineHeight: 20, color: "#FFFFFF" }}>
          "{wrongPart}" is misspelt. Did you mean <Text style={{ fontFamily: "Poppins_700Bold", textDecorationLine: "underline" }}>{suggestion}</Text>?
        </Text>
        <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 12, lineHeight: 18, color: "rgba(255,255,255,0.72)" }}>
          Tap to use it.{keepWith && !impossible ? ` Or press ${keepWith} again if yours is right.` : ""}
        </Text>
      </Pressable>
    </View>
  );
}
