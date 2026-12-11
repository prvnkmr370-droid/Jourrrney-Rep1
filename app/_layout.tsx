import "../global.css";
import { useEffect, useCallback } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  useFonts,
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
} from "@expo-google-fonts/poppins";
import { useResolvedScheme, useThemeColors } from "@/theme/useThemeColors";
import { bootstrapProfileSession } from "@/store/useProfileStore";
import { useAiAccessStore } from "@/store/useAiAccessStore";
import { useRatingsStore } from "@/store/useRatingsStore";
import AiLimitSheet from "@/components/AiLimitSheet";
import { useAutoUpdate } from "@/hooks/useAutoUpdate";
import UpdateNotice from "@/components/UpdateNotice";

// Keep the native splash screen up until fonts are ready — our own
// animated <SplashScreen /> route (app/index.tsx) takes over from there.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // Test builds apply a freshly published update as soon as the app opens or
  // returns to the foreground (see useAutoUpdate.ts).
  useAutoUpdate();
  const scheme = useResolvedScheme();
  const c = useThemeColors();
  const [fontsLoaded, fontError] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_800ExtraBold,
  });

  const onLayoutRootView = useCallback(async () => {
    if (fontsLoaded || fontError) {
      await SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    onLayoutRootView();
  }, [onLayoutRootView]);

  // Check once, on launch, whether a session token is already saved from
  // a previous sign-in — separate from the fonts/splash-screen gate above
  // so a slow/unreachable backend never blocks the app from opening.
  // Once that is known, ask the server whether a guest may use AI at all (a signed-in person always may).
  // Read the star ratings once at start-up, so cards can show them.
  useEffect(() => {
    void useRatingsStore.getState().refresh();
  }, []);

  useEffect(() => {
    Promise.resolve(bootstrapProfileSession())
      .catch(() => {})
      .finally(() => { useAiAccessStore.getState().hydrate(); });
  }, []);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {/* "light" style = light icons, for a dark status bar area (used
            here when the app itself is in dark mode) — expo-status-bar's
            naming is the inverse of what it sounds like. */}
        <StatusBar style={scheme === "dark" ? "light" : "dark"} />
        {/* contentStyle sets react-native-screens' own native container
            background — its default is plain white, which showed through
            as a white patch anywhere the app's own themed View didn't
            fully cover the screen (e.g. behind the floating bottom tab
            bar's transparent inset-padding area, in edge-to-edge mode on
            Android). Without this, that gap is always white regardless of
            theme; with it, it now matches the app's own background. */}
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="auth" />
          <Stack.Screen name="location-permission" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="search/results" options={{ presentation: "card" }} />
          <Stack.Screen name="profile/index" options={{ presentation: "modal" }} />
          <Stack.Screen name="profile/sign-in" options={{ presentation: "modal" }} />
          <Stack.Screen name="profile/safety-guard" options={{ presentation: "card" }} />
          <Stack.Screen name="profile/travel-preferences" options={{ presentation: "card" }} />
          <Stack.Screen name="profile/offline-maps" options={{ presentation: "card" }} />
          <Stack.Screen name="profile/settings" options={{ presentation: "card" }} />
          <Stack.Screen name="profile/legal/[doc]" options={{ presentation: "card" }} />
          <Stack.Screen name="profile/trip/[id]" options={{ presentation: "card" }} />
          <Stack.Screen name="profile/photo-credits" options={{ presentation: "card" }} />
          <Stack.Screen name="destination/[id]" options={{ presentation: "card" }} />
          <Stack.Screen name="destination/[id]/gallery" options={{ presentation: "card" }} />
          <Stack.Screen name="destination/[id]/[page]" options={{ presentation: "card" }} />
          <Stack.Screen name="recently-viewed" options={{ presentation: "card" }} />
          <Stack.Screen name="safety/[id]" options={{ presentation: "card" }} />
          <Stack.Screen name="review/[id]" options={{ presentation: "card" }} />
          <Stack.Screen name="safety/travel-safe-steps" options={{ presentation: "card" }} />
          <Stack.Screen name="safety/trip-prep" options={{ presentation: "card" }} />
          <Stack.Screen name="safety/sos-help" options={{ presentation: "card" }} />
        </Stack>
        {/* "An update is ready": offered over the app, never blocking it. */}
        <UpdateNotice />
        <AiLimitSheet />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
