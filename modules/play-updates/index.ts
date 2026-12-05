/**
 * Google Play's in-app update, from android/src/main/java/expo/modules/playupdates. `PlayUpdates` is null wherever
 * the native part is missing (iPhone, web, Expo Go, builds made before it was added), so callers must cope with that.
 */
import { requireOptionalNativeModule } from "expo";

export interface PlayUpdateInfo {
  /** Google Play has a newer version that can be downloaded while the app is in use. */
  available: boolean;
  /** A new version has been downloaded and is waiting to be installed. */
  downloaded: boolean;
  /** A download or install is already under way. */
  busy: boolean;
  versionCode: number;
}

export interface PlayUpdatesModule {
  check(): Promise<PlayUpdateInfo>;
  /** Shows Google's own sheet; true if the person accepted. */
  start(): Promise<boolean>;
  /** Installs a downloaded update. */
  complete(): Promise<void>;
  addListener(event: "onDownloaded", listener: () => void): { remove(): void };
}

export const PlayUpdates = requireOptionalNativeModule<PlayUpdatesModule>("PlayUpdates");
