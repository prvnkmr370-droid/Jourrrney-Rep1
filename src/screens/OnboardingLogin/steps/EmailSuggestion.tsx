/**
 * "Did you mean name@gmail.com?" under an email box. The first press of the send button on an address that
 * looks mistyped stops to ask; pressing it again sends to the address exactly as typed.
 */
import { useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { suggestEmail } from "@/utils/emailTypo";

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
  suggestion: string;
  onUse: (v: string) => void;
  /** Shown after the send button has stopped once, e.g. "Continue". */
  keepWith?: string | null;
}

export function EmailSuggestion({ suggestion, onUse, keepWith }: Props) {
  return (
    <View accessibilityLiveRegion="polite" style={{ marginBottom: 14 }}>
      <Pressable
        onPress={() => onUse(suggestion)}
        accessibilityRole="button"
        accessibilityLabel={`Did you mean ${suggestion}? Tap to use it`}
        android_ripple={{ color: "rgba(255,255,255,0.12)" }}
        style={{ minHeight: 52, justifyContent: "center", borderWidth: 1, borderColor: "rgba(217,182,106,0.8)", backgroundColor: "rgba(217,182,106,0.14)", borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10 }}
      >
        <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 13.5, lineHeight: 20, color: "#FFFFFF" }}>
          Did you mean <Text style={{ fontFamily: "Poppins_700Bold", color: "#E9CB86", textDecorationLine: "underline" }}>{suggestion}</Text>?
        </Text>
        <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 12, lineHeight: 18, color: "rgba(255,255,255,0.72)" }}>
          Tap to use it.{keepWith ? ` Or press ${keepWith} again to keep what you typed.` : ""}
        </Text>
      </Pressable>
    </View>
  );
}
