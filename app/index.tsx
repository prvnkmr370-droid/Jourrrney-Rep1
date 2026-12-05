import { useEffect, useState } from "react";
import { router } from "expo-router";
import SplashScreen from "@/screens/SplashScreen/SplashScreen";
import { useProfileStore } from "@/store/useProfileStore";

/** If reading the saved sign-in ever stalls, move on to the sign-in screen rather than stay on the splash. */
const LONGEST_WAIT_MS = 4000;

/**
 * The opening screen. Someone with a saved sign-in goes straight into the app; the sign-in screen is only for those
 * who are not signed in. (It used to open every time, which looked exactly like having been signed out.)
 */
export default function SplashRoute() {
  const [splashDone, setSplashDone] = useState(false);
  const [waitedEnough, setWaitedEnough] = useState(false);
  const restoring = useProfileStore((s) => s.restoring);

  useEffect(() => {
    if (!splashDone) return;
    // The saved sign-in is read from the phone as the app starts (app/_layout.tsx).
    if (restoring && !waitedEnough) {
      const t = setTimeout(() => setWaitedEnough(true), LONGEST_WAIT_MS);
      return () => clearTimeout(t);
    }
    router.replace(useProfileStore.getState().isSignedIn ? "/(tabs)" : "/onboarding");
  }, [splashDone, restoring, waitedEnough]);

  return <SplashScreen onComplete={() => setSplashDone(true)} />;
}
