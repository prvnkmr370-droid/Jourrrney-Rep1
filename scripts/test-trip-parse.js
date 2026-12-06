/**
 * Checks which place Tia's chat reads out of a typed sentence (screens/PlanTrip/parseTripMessage.ts) and which place
 * a typed search means (data/matchDestination.ts).
 *
 * Run: node scripts/test-trip-parse.js
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const SRC = path.join(__dirname, "..", "src");
const cache = new Map();
function load(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const m = { exports: {} };
  cache.set(file, m);
  const js = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React } }).outputText;
  new Function("module", "exports", "require", js)(m, m.exports, (name) => {
    const base = name.startsWith("@/") ? path.join(SRC, name.slice(2)) : name.startsWith(".") ? path.join(path.dirname(file), name) : null;
    const found = base && [`${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")].find((f) => fs.existsSync(f));
    if (found) return load(found);
    // Pictures, icons and the like play no part in reading a sentence.
    return new Proxy({}, { get: () => new Proxy(function () {}, { get: () => () => null }) });
  });
  return m.exports;
}
const { parseTripMessage: parse, parseMultiDestinationMessage: multi } = load(path.join(SRC, "screens/PlanTrip/parseTripMessage.ts"));
const { resolveUnambiguousMatch: resolve } = load(path.join(SRC, "data/matchDestination.ts"));
const { DESTINATIONS } = load(path.join(SRC, "data/destinations.ts"));

const checks = [];
const check = (name, run) => checks.push({ name, run });
const opens = (text) => parse(text).destination?.id ?? null;

check("every way of asking for Goa opens Goa", () => {
  for (const text of [
    "Goa", "GOA", "goa.", "plan a trip to GOA", "Plan a trip to Goa.", "plan trip to goa", "Plan a Goa trip", "Goa trip", "goa holiday please",
    "can you plan a trip to goa", "Can you plan a trip to Goa?", "I want to plan a trip to Goa", "I want to go to Goa", "i am planning to visit goa next month",
    "plan a 3 day trip to goa", "Plan trip to GOA for 5 days", "plan a trip to goa in december", "plan a trip to goa with my family",
    "hi tia, plan me a trip to goa please", "weekend trip to goa",
  ]) assert.equal(opens(text), "goa", text);
});

check("days, people and starting city are still read", () => {
  assert.equal(parse("plan trip to goa for 5 days").days, 5);
  assert.equal(parse("plan a trip to goa for 4 people").people, 4);
  assert.equal(parse("plan a trip to goa for 4 people").destination.id, "goa");
  for (const text of ["plan a trip from Pune to Goa", "from pune to goa", "plan a trip to Goa from Pune", "plan a 3 day trip from Pune to Goa"]) {
    assert.deepEqual([opens(text), parse(text).origin], ["goa", "Pune"], text);
  }
});

check("a state offers places in it and never picks one", () => {
  for (const text of ["Kerala", "plan a trip to Kerala", "plan trip to kerala for 5 days"]) {
    const r = parse(text);
    assert.equal(r.destination, null, text);
    assert.equal(r.stateName, "Kerala", text);
    assert.equal(r.candidates.length, 4, text);
    assert.ok(r.candidates.every((d) => d.state === "Kerala" && !d.hidden), text);
  }
  assert.equal(resolve("Kerala"), null);
  assert.equal(resolve("Goa").id, "goa");
});

check("vague ideas still go to the AI", () => {
  for (const text of ["somewhere warm and cheap in february", "I want a quiet place with snow", "suggest something for a honeymoon"]) {
    const r = parse(text);
    assert.equal(r.destination, null, text);
    assert.equal(r.candidates.length, 0, text);
  }
});

check("no place named, places abroad and small talk are unchanged", () => {
  for (const text of ["plan a trip", "help me plan a trip"]) {
    const r = parse(text);
    assert.deepEqual([r.destination, r.candidates.length, r.unmatchedPlaceAttempt], [null, 0, false], text);
  }
  for (const text of ["plan a trip to dubai", "plan a dubai trip", "can you plan a trip to bali"]) assert.ok(parse(text).nonIndiaPlace, text);
  assert.equal(parse("who are you").offTopic, true);
});

check("two stops are still read", () => {
  assert.equal(multi("plan a trip to Manali then Goa").map((s) => s.destination.id).join(), "manali,goa");
});

check("every place's own name opens a place of that name", () => {
  const wrong = [];
  for (const d of DESTINATIONS) {
    for (const text of [d.name, `plan a trip to ${d.name}`]) {
      const got = parse(text).destination;
      if (!got || got.name.toLowerCase() !== d.name.toLowerCase()) wrong.push(`${text} -> ${got ? got.name : "(no single place)"}`);
    }
  }
  assert.deepEqual(wrong, []);
});

let failed = 0;
for (const c of checks) {
  try {
    c.run();
    console.log(`ok   ${c.name}`);
  } catch (e) {
    failed++;
    console.log(`FAIL ${c.name}\n${String(e.message).slice(0, 1500)}`);
  }
}
process.exit(failed ? 1 : 0);
