/**
 * Checks how travellers are worded and read from typed answers (screens/PlanTrip/travellers.ts), and that children's
 * ages are not sent to the AI.
 *
 * Run: node scripts/test-travellers.js
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const SRC = path.join(__dirname, "..", "src", "screens", "PlanTrip");
const js = ts.transpileModule(fs.readFileSync(path.join(SRC, "travellers.ts"), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const m = { exports: {} };
new Function("module", "exports", "require", js)(m, m.exports, (name) => {
  throw new Error(`unexpected import ${name}`);
});
const { partyShort, partyLong, parseParty, agesText } = m.exports;

const checks = [];
const check = (name, run) => checks.push({ name, run });

check("adults only reads as before", () => {
  assert.deepEqual([1, 2, 5].map((n) => partyShort(n)), ["Just me", "2 of us", "5 people"]);
  assert.deepEqual([partyLong(1), partyLong(5, [])], ["Just me", "5 travellers"]);
});

check("with children: adults, children and their ages", () => {
  assert.equal(partyShort(3, [6]), "2 adults, 1 child");
  assert.equal(partyLong(2, [0]), "1 adult, 1 child (under 1)");
  assert.equal(partyLong(4, [4, 9]), "2 adults, 2 children (ages 4 and 9)");
  assert.equal(agesText([0, 4, 17]), "ages under 1, 4 and 17");
  assert.equal(agesText([1]), "age 1");
});

check("typed answers with every age are read in full", () => {
  assert.deepEqual(parseParty("2 adults and 2 kids aged 4 and 9"), { adults: 2, children: 2, childAges: [4, 9] });
  assert.deepEqual(parseParty("two adults, one child, age 6"), { adults: 2, children: 1, childAges: [6] });
  assert.deepEqual(parseParty("1 adult 3 children ages 2, 5 and 11 years"), { adults: 1, children: 3, childAges: [2, 5, 11] });
});

check("missing or wrong ages are left for the app to ask", () => {
  assert.deepEqual(parseParty("2 adults and 2 kids"), { adults: 2, children: 2, childAges: [] });
  assert.deepEqual(parseParty("2 adults and 2 kids aged 4"), { adults: 2, children: 2, childAges: [] });
  assert.deepEqual(parseParty("family with a baby"), { adults: null, children: 1, childAges: [] });
  assert.deepEqual(parseParty("2 adults 1 child aged 25"), { adults: 2, children: 1, childAges: [] });
});

check("sentences that do not mention a number of children are left alone", () => {
  for (const text of ["4 people", "Goa for 3 days", "somewhere kids would love", "2 adults", "11 children are too many"]) {
    assert.equal(parseParty(text), null, text);
  }
});

check("children's ages are not sent to the AI or the server", () => {
  for (const file of ["aiPlan.ts", "aiIntent.ts", "aiRequest.ts"]) assert.ok(!/childAges/.test(fs.readFileSync(path.join(SRC, file), "utf8")), file);
});

let failed = 0;
for (const { name, run } of checks) {
  try {
    run();
    console.log(`  ok    ${name}`);
  } catch (err) {
    failed++;
    console.log(`  FAIL  ${name}: ${err.message.split("\n").slice(0, 6).join(" ")}`);
  }
}
console.log(`${checks.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
