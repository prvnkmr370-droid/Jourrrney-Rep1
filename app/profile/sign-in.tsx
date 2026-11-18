import { useEffect } from "react";
import { router } from "expo-router";
import OnboardingLogin from "@/screens/OnboardingLogin/OnboardingLogin";
import { useTripDraftStore } from "@/store/useTripDraftStore";

/**
 * Reuses the same login flow shown during onboarding, but reached later
 * from My Account's "Sign in" row (see MyAccount.tsx) — this one just pops
 * back to wherever it was opened from (My Account), since the user is
 * already deep in the app rather than in first-run setup.
 */
export default function ProfileSignInRoute() {
  // If the Plan Trip screen was just turned away from AI, its saved trip is carried on once they are signed in,
  // whichever way they got here (the sheet, the line above the chat, or the profile menu).
  useEffect(() => {
    useTripDraftStore.getState().armResume(true);
  }, []);
  return <OnboardingLogin onDone={() => router.back()} />;
}
