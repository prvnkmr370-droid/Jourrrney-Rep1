/**
 * What to do about a newer version on Google Play. Nothing here ever forces anyone:
 *
 *   - a new version: Google's own sheet asks; if the person says no, they are not asked again for three days;
 *   - they said yes: it downloads while they carry on, then the app offers "Restart now" or "Later";
 *   - "Later": it is installed the next time the app is opened afresh.
 *
 * The phone's parts are passed in, so the rules can be checked without a phone (scripts/test-updates.js).
 */
import type { PlayUpdateInfo } from "../../modules/play-updates";

export const ASK_AGAIN_MS = 3 * 24 * 60 * 60 * 1000;
const DECLINED_KEY = "journey-update-declined";
const POSTPONED_KEY = "journey-update-postponed";

export interface StoreDeps {
  play: { check(): Promise<PlayUpdateInfo>; start(): Promise<boolean>; complete(): Promise<void> };
  read<T>(key: string): Promise<T | null>;
  write(key: string, value: unknown): Promise<unknown>;
  now(): number;
}

/**
 * One look at Google Play. Returns "ready" when a downloaded update is waiting for the person to restart.
 * `atLaunch` is the look taken as the app starts; `openedByLink` is set when a link opened it (a Google or
 * Facebook sign-in coming back), which must not be interrupted.
 */
export async function checkStore(deps: StoreDeps, { atLaunch, openedByLink }: { atLaunch: boolean; openedByLink: boolean }): Promise<"ready" | "nothing"> {
  const info = await deps.play.check();
  if (info.downloaded) {
    const postponed = await deps.read<{ versionCode: number }>(POSTPONED_KEY);
    if (atLaunch && !openedByLink && postponed?.versionCode === info.versionCode) {
      // One try only: if it fails, the person is offered the restart again later.
      await deps.write(POSTPONED_KEY, null);
      await deps.play.complete();
      return "nothing";
    }
    return "ready";
  }
  // Already downloading, or nothing newer.
  if (info.busy || !info.available) return "nothing";
  const declined = await deps.read<{ at: number }>(DECLINED_KEY);
  const since = declined ? deps.now() - declined.at : null;
  // A time in the future means the phone's clock was changed: ask rather than stay quiet for ever.
  if (since !== null && since >= 0 && since < ASK_AGAIN_MS) return "nothing";
  if (!(await deps.play.start())) await deps.write(DECLINED_KEY, { at: deps.now() });
  return "nothing";
}

/** The person chose "Later" for a downloaded update. */
export async function postponeStoreUpdate(deps: StoreDeps): Promise<void> {
  const info = await deps.play.check();
  if (info.downloaded) await deps.write(POSTPONED_KEY, { versionCode: info.versionCode });
}
