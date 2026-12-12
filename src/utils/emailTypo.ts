/**
 * Spots the usual slips after the @ ("gmail.comn", "gmial.com") so the app can ask "Did you mean …?"
 * before a code is sent to an address that does not exist. It only suggests: what the person typed is
 * never changed unless they tap the suggestion.
 */

/** Common providers, with the ways each name gets mistyped. "ymail" and "mail" are real, so not listed. */
const NAME_SLIPS: Record<string, string[]> = {
  gmail: ["gmial", "gmai", "gamil", "gmal", "gnail", "gmaill", "gmil", "gmali", "gmaul", "gmsil", "gmeil"],
  yahoo: ["yaho", "yahooo", "yhoo", "yahho", "yhaoo", "yaoo"],
  hotmail: ["hotmial", "hotmai", "hotmil", "hotmali", "hotmal", "homail", "hotnail"],
  outlook: ["outlok", "outloo", "otlook", "outllok", "oulook"],
  icloud: ["iclod", "icoud", "icluod", "iclould"],
  rediffmail: ["redifmail", "rediffmai", "rediffmal", "redffmail", "rediffmial"],
};

/** No address can end like this, so it is a slip whoever the provider is. */
const NEVER_REAL = ["comn", "comm", "con", "cmo", "cpm", "cim", "clm", "ocm", "coom", "vom", "xom"];
/** Real country endings, so they only count as a slip after one of the names above. */
const SHORT = ["co", "cm", "om"];

const providerFor = (name: string) => Object.keys(NAME_SLIPS).find((p) => p === name || NAME_SLIPS[p].includes(name));

/**
 * True when no address can look like this ("gmail.comn", "gmail,com"), so there is nothing to keep.
 * Other slips ("gmial.com") are only very likely: somebody could own that domain.
 */
export function cannotBeRight(text: string): boolean {
  const typed = text.trim();
  const at = typed.lastIndexOf("@");
  if (at < 1) return false;
  const domain = typed.slice(at + 1).toLowerCase();
  return domain.includes(",") || domain.includes("..") || domain.endsWith(".") || NEVER_REAL.includes(domain.split(".").pop()!);
}

/** The address the person probably meant, or null when what they typed looks fine. */
export function suggestEmail(text: string): string | null {
  const typed = text.trim();
  const at = typed.indexOf("@");
  if (at < 1 || at !== typed.lastIndexOf("@")) return null;

  const domain = typed.slice(at + 1).toLowerCase().replace(/,/g, ".").replace(/\.{2,}/g, ".").replace(/\.$/, "");
  if (!domain || /\s/.test(typed)) return null;

  let [name, ...rest] = domain.split(".");
  // "gmailcom": the dot was left out.
  if (!rest.length && name.endsWith("com") && providerFor(name.slice(0, -3))) {
    name = name.slice(0, -3);
    rest = ["com"];
  }
  if (rest.length && NEVER_REAL.includes(rest[rest.length - 1])) rest[rest.length - 1] = "com";

  const provider = providerFor(name);
  if (provider) {
    const ending = rest.join(".");
    const usualEnding = ["", "com", "in", "co.in", ...SHORT].includes(ending);
    // A misspelt name on some other ending may well be a real company's address: leave it.
    if (name === provider || usualEnding) {
      name = provider;
      // Gmail addresses only ever end in .com.
      if (provider === "gmail" || !ending || SHORT.includes(ending)) rest = ["com"];
    }
  }

  const fixed = `${typed.slice(0, at)}@${[name, ...rest].join(".")}`;
  return fixed.toLowerCase() === typed.toLowerCase() ? null : fixed;
}
