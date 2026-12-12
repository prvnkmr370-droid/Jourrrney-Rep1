/**
 * Checks for the "Did you mean …?" suggestion under the email box: the slips it must catch, and the real
 * addresses it must leave alone.
 *
 * Run: node scripts/test-email-typo.js
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const source = fs.readFileSync(path.join(__dirname, "..", "src", "utils", "emailTypo.ts"), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const mod = { exports: {} };
new Function("module", "exports", js)(mod, mod.exports);
const { suggestEmail, cannotBeRight } = mod.exports;

const fixes = {
  "asha@gmail.comn": "asha@gmail.com",
  "asha@gmail.con": "asha@gmail.com",
  "asha@gmail.comm": "asha@gmail.com",
  "asha@gmail.cm": "asha@gmail.com",
  "asha@gmail.co": "asha@gmail.com",
  "asha@gmail.in": "asha@gmail.com",
  "asha@gmail.co.in": "asha@gmail.com",
  "asha@gmial.com": "asha@gmail.com",
  "asha@gamil.com": "asha@gmail.com",
  "asha@gmai.com": "asha@gmail.com",
  "asha@gmial.comn": "asha@gmail.com",
  "asha@gmail,com": "asha@gmail.com",
  "asha@gmailcom": "asha@gmail.com",
  "asha@gmail..com": "asha@gmail.com",
  "asha@gmail.com.": "asha@gmail.com",
  "asha@gmail": "asha@gmail.com",
  "asha@yaho.com": "asha@yahoo.com",
  "asha@yaho.co.in": "asha@yahoo.co.in",
  "asha@yahoo.con": "asha@yahoo.com",
  "asha@hotmial.com": "asha@hotmail.com",
  "asha@outlok.com": "asha@outlook.com",
  "asha@outlook.co": "asha@outlook.com",
  "asha@redifmail.com": "asha@rediffmail.com",
  "asha@company.con": "asha@company.com",
  "Asha.Rao@GMIAL.com": "Asha.Rao@gmail.com",
  "  asha@gmail.comn  ": "asha@gmail.com",
};

const fine = [
  "asha@gmail.com", "Asha@Gmail.COM", "asha@googlemail.com", "asha@yahoo.com", "asha@yahoo.in", "asha@yahoo.co.in",
  "asha@outlook.com", "asha@outlook.in", "asha@hotmail.co.uk", "asha@icloud.com", "asha@rediffmail.com", "asha@ymail.com",
  "asha@mail.com", "asha@email.com", "asha@gmx.com", "asha@company.co", "asha@iitb.ac.in", "asha@kar.nic.in",
  "asha@example.com", "asha@example.test", "delivered@resend.dev", "asha@gmal.org", "", "asha", "asha@", "@gmail.com",
  "a@b@gmail.com", "asha rao@gmail.comn", "asha@constructor.com",
];

let passed = 0;
for (const [typed, meant] of Object.entries(fixes)) {
  assert.equal(suggestEmail(typed), meant, `"${typed}" should suggest ${meant}`);
  passed++;
}
for (const typed of fine) {
  assert.equal(suggestEmail(typed), null, `"${typed}" should be left alone, got ${suggestEmail(typed)}`);
  passed++;
}
console.log(`ok  email typo suggestions: ${passed} addresses checked`);

// Which slips leave nothing to keep (the send button stays off), and which only might be wrong.
const impossible = ["asha@gmail.comn", "asha@gmail.con", "asha@company.comm", "asha@gmail,com", "asha@gmail..com", "asha@gmail.com."];
const possible = ["asha@gmial.com", "asha@gmail.co", "asha@gmail.in", "asha@outlook.co", "asha@gmail.com", "asha@company.co", "asha", ""];
for (const typed of impossible) assert.equal(cannotBeRight(typed), true, `"${typed}" cannot be right`);
for (const typed of possible) assert.equal(cannotBeRight(typed), false, `"${typed}" might be right`);
console.log(`ok  blocked outright: ${impossible.length}, left possible: ${possible.length}`);
