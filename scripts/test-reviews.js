/**
 * Checks what the app sends and remembers when a place is reviewed (store/useRatingsStore.ts), and the wording of
 * the Comfort Index (data/comfort.ts). The server is a stand-in; the real rules are tested in
 * journey-backend/scripts/test-comfort.js.
 *
 * Run: node scripts/test-reviews.js
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const SRC = path.join(__dirname, "..", "src");
function load(file, stubs = {}) {
  const source = fs.readFileSync(path.join(SRC, file), "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const module = { exports: {} };
  new Function("module", "exports", "require", js)(module, module.exports, (name) => {
    if (name in stubs) return stubs[name];
    if (name === "zustand") return require("zustand");
    throw new Error(`no stand-in for ${name}`);
  });
  return module.exports;
}

const comfort = load("data/comfort.ts");
const sent = [];
const place = { count: 1, average: null, comfort: { count: 1, index: null, questions: {}, womenSolo: null } };
global.fetch = async (url, init = {}) => {
  sent.push({ url: String(url), method: init.method || "GET", body: init.body ? JSON.parse(init.body) : null });
  const body = String(url).endsWith("/ratings/mine")
    ? { ratings: { goa: 3 }, comfort: { goa: { answers: { day: 2 }, companion: null, woman: false } } }
    : { stars: 4, place };
  return { status: 200, json: async () => body };
};
const profile = { token: "signed-in" };
const { useRatingsStore: store } = load("store/useRatingsStore.ts", {
  "@/config/api": { API_BASE_URL: "http://server.test" },
  "./useProfileStore": { useProfileStore: { getState: () => profile, subscribe: () => {} } },
  "./deviceStorage": { readJson: async () => null, writeJson: async () => true },
});

const checks = [];
const check = (name, run) => checks.push({ name, run });
const mine = { answers: { reach: 1, day: 2 }, companion: "solo", woman: true };

check("seven questions, each with three answers and a way to skip, matching the server's keys", () => {
  const keys = fs.readFileSync(path.join(__dirname, "..", "..", "journey-backend", "src", "lib", "comfort.js"), "utf8");
  const list = (name) => JSON.parse(keys.match(new RegExp(`const ${name} = (\\[[^\\]]*\\]);`))[1]);
  assert.deepEqual(comfort.COMFORT_QUESTIONS.map((q) => q.key), list("QUESTIONS"));
  assert.deepEqual(comfort.COMPANIONS.map((x) => x.id), list("COMPANIONS"));
  assert.equal(comfort.MIN_REVIEWS, Number(keys.match(/const MIN_REVIEWS = (\d+);/)[1]));
  for (const q of comfort.COMFORT_QUESTIONS) assert.ok(q.options.length === 3 && q.skip && q.ask("Hampi").endsWith("?"), q.key);
});

check("grades: Excellent from 8, Good from 6, Moderate from 4, otherwise Exercise Caution", () => {
  assert.deepEqual([9.9, 8, 7.9, 6, 5.9, 4, 3.9, 0].map(comfort.comfortGrade), ["Excellent", "Excellent", "Good", "Good", "Moderate", "Moderate", "Exercise Caution", "Exercise Caution"]);
  assert.equal(comfort.comfortLabel(7), "7.0/10 · Good");
});

check("saving a review sends the stars, the confirmation and the answers, and remembers them", async () => {
  sent.length = 0;
  assert.deepEqual(await store.getState().save("hampi", 4, mine), { ok: true });
  assert.deepEqual(sent[0], { url: "http://server.test/ratings/hampi", method: "PUT", body: { stars: 4, visited: true, comfort: mine } });
  assert.deepEqual(store.getState().mineComfort.hampi, mine);
  assert.equal(store.getState().places.hampi.comfort.count, 1);
});

check("changing only the stars sends no answers, so the saved ones are kept", async () => {
  sent.length = 0;
  await store.getState().save("hampi", 5);
  assert.ok(!("comfort" in sent[0].body));
  assert.deepEqual(store.getState().mineComfort.hampi, mine);
});

check("a review with every question skipped forgets the earlier answers", async () => {
  await store.getState().save("hampi", 5, { answers: {}, companion: null, woman: false });
  assert.equal(store.getState().mineComfort.hampi, undefined);
});

check("a person's earlier answers are read back", async () => {
  // The app ignores a reading asked for in the same instant as a save, so a moment passes here, as it would on a phone.
  await new Promise((resolve) => setTimeout(resolve, 5));
  await store.getState().refreshMine();
  assert.deepEqual(store.getState().mineComfort.goa.answers, { day: 2 });
});

check("after signing in: back to the place if stars were tapped, otherwise to the review", () => {
  store.getState().keepForSignIn("hampi", 4);
  assert.equal(store.getState().pendingRoute(), "/destination/hampi");
  store.getState().keepForSignIn("hampi", 0);
  assert.equal(store.getState().pendingRoute(), "/review/hampi");
  assert.equal(store.getState().takePending("goa"), null);
  assert.equal(store.getState().takePending("hampi"), 0);
  assert.equal(store.getState().pendingRoute(), null);
});

(async () => {
  let failed = 0;
  for (const { name, run } of checks) {
    try {
      await run();
      console.log(`  ok    ${name}`);
    } catch (err) {
      failed++;
      console.log(`  FAIL  ${name}: ${err.message.split("\n").slice(0, 3).join(" ")}`);
    }
  }
  console.log(`${checks.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
