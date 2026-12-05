/**
 * Where the phone is, for an SOS text: a new position if one arrives quickly, else the last one the phone remembers,
 * else nothing. An emergency must not be held up, so this never asks for permission (that is done when contacts are
 * set up), never shows a settings pop-up, and gives up after a few seconds.
 */
import * as Location from "expo-location";
import type { SosFix } from "./sos";

/** How long to wait for a new position. On the SOS button it is counted from the moment the finger goes down. */
export const LOCATION_WAIT_MS = 6000;
const LAST_KNOWN_WAIT_MS = 1000;

/** The promise's value, or null if it fails or takes longer than `ms`. */
function within<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      },
    );
  });
}

const toFix = (position: Location.LocationObject | null, fresh: boolean): SosFix | null =>
  position
    ? { latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy, timestamp: position.timestamp, fresh }
    : null;

export async function getSosFix(waitMs = LOCATION_WAIT_MS): Promise<SosFix | null> {
  const started = Date.now();
  try {
    const permission = await within(Location.getForegroundPermissionsAsync(), waitMs);
    if (permission?.status !== "granted") return null;
    const left = Math.max(0, waitMs - (Date.now() - started));
    const current = await within(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false }), left);
    if (current) return toFix(current, true);
    return toFix(await within(Location.getLastKnownPositionAsync(), LAST_KNOWN_WAIT_MS), false);
  } catch {
    return null;
  }
}
