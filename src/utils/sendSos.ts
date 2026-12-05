/**
 * Opens the phone's own messaging app with the contacts and the SOS words filled in. The person taps Send there: the
 * app does not send texts itself (so it needs no SMS permission), and Android does not say whether one was sent.
 */

/** A phone that can't open a message says so at once; after this long it is taken to be open. */
const OPEN_CHECK_MS = 1500;

/** true when the messaging app was opened; false when this device can't (no phone service or no messaging app). */
export async function openSosText(numbers: string[], text: string): Promise<boolean> {
  try {
    // Loaded here, not at the top, so an app build without this part still opens the Safety tab.
    const SMS = await import("expo-sms");
    if (!(await SMS.isAvailableAsync())) return false;
    // This settles only when the person comes back from the messaging app, so don't wait for that.
    const opening = SMS.sendSMSAsync(numbers, text).then(() => true);
    opening.catch(() => {});
    return await Promise.race([opening, new Promise<boolean>((resolve) => setTimeout(() => resolve(true), OPEN_CHECK_MS))]);
  } catch {
    return false;
  }
}
