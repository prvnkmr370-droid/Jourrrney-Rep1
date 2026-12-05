/**
 * Tells components/UpdateNotice.tsx when to offer a restart, and carries out the answer. Two kinds of update:
 *
 *   "app"    a small update (new screens and wording) that expo-updates has downloaded. Only the Play Store build
 *            asks; test builds apply theirs by themselves (useAutoUpdate.ts). After "Later" it takes effect the next
 *            time the app is opened afresh.
 *   "store"  a new version from Google Play (utils/storeUpdate.ts has the rules).
 *
 * Does nothing in development, and every step is best-effort: offline, or not installed from Google Play, there is
 * simply nothing to offer.
 */
import { useEffect, useRef, useState } from "react";
import { AppState, Linking, Platform } from "react-native";
import * as Updates from "expo-updates";
import { PlayUpdates } from "../../modules/play-updates";
import { readJson, writeJson } from "@/store/deviceStorage";
import { checkStore, postponeStoreUpdate, type StoreDeps } from "@/utils/storeUpdate";

export type UpdateKind = "app" | "store";

/** A long-open app asks for small updates again at most this often (it also asks each time it starts). */
const CHECK_EVERY_MS = 60 * 60 * 1000;

const storeDeps = (): StoreDeps | null => (PlayUpdates ? { play: PlayUpdates, read: readJson, write: writeJson, now: Date.now } : null);

export function useUpdateNotice(): { notice: UpdateKind | null; restart: () => void; later: () => void } {
  const isStoreBuild = !__DEV__ && Updates.isEnabled && Updates.channel === "production";
  const { isUpdatePending } = Updates.useUpdates();
  const [storeReady, setStoreReady] = useState(false);
  const [putOff, setPutOff] = useState<Record<UpdateKind, boolean>>({ app: false, store: false });
  const lastCheck = useRef(Date.now());

  // Small updates: download one that appears while the app has been open a while. Never restarts by itself.
  useEffect(() => {
    if (!isStoreBuild) return;
    const subscription = AppState.addEventListener("change", async (state) => {
      if (state !== "active" || Date.now() - lastCheck.current < CHECK_EVERY_MS) return;
      lastCheck.current = Date.now();
      try {
        if ((await Updates.checkForUpdateAsync()).isAvailable) await Updates.fetchUpdateAsync();
      } catch {
        // offline: try again another time
      }
    });
    return () => subscription.remove();
  }, [isStoreBuild]);

  // New versions on Google Play.
  useEffect(() => {
    const deps = storeDeps();
    if (__DEV__ || Platform.OS !== "android" || !deps || !PlayUpdates) return;
    let busy = false; // Google's sheet returning to the app must not make it ask twice
    const look = async (atLaunch: boolean) => {
      if (busy) return;
      busy = true;
      try {
        const openedByLink = atLaunch && String((await Linking.getInitialURL()) ?? "").includes("auth");
        if ((await checkStore(deps, { atLaunch, openedByLink })) === "ready") setStoreReady(true);
      } catch {
        // not installed from Google Play, or offline
      } finally {
        busy = false;
      }
    };
    const downloaded = PlayUpdates.addListener("onDownloaded", () => setStoreReady(true));
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") void look(false);
    });
    void look(true);
    return () => {
      downloaded.remove();
      app.remove();
    };
  }, []);

  const notice: UpdateKind | null = storeReady && !putOff.store ? "store" : isStoreBuild && isUpdatePending && !putOff.app ? "app" : null;

  const restart = () => {
    const run = notice === "store" ? PlayUpdates?.complete() : Updates.reloadAsync();
    // If it cannot restart now, the update still goes in the next time the app is opened.
    void run?.catch(() => later());
  };

  const later = () => {
    if (!notice) return;
    setPutOff((p) => ({ ...p, [notice]: true }));
    const deps = storeDeps();
    if (notice === "store" && deps) void postponeStoreUpdate(deps).catch(() => {});
  };

  return { notice, restart, later };
}
