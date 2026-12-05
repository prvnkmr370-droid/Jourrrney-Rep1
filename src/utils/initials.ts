/**
 * The two letters shown in a signed-in person's round badge: first and last name ("Asha Rao" → "AR"), else the first
 * two letters of a single name or of the email address. Empty when there is nothing to take them from, and the badge
 * then shows a person icon instead.
 */
export function initialsOf(name: string | null | undefined, email: string | null | undefined): string {
  const words = (name || email?.split("@")[0] || "").split(/[\s._-]+/).filter(Boolean);
  if (words.length === 0) return "";
  // Array.from keeps a letter outside the basic range in one piece.
  const letters = words.length > 1 ? [Array.from(words[0])[0], Array.from(words[words.length - 1])[0]] : Array.from(words[0]).slice(0, 2);
  return letters.join("").toUpperCase();
}
