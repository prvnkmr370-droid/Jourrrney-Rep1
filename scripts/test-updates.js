/**
 * Checks the rules for offering a new Google Play version (utils/storeUpdate.ts): never forced, not asked again for
 * three days after a "no", and installed at the next fresh start after "Later". Google Play is a stand-in here; the
 * real prompt can only be tried on an app installed from Google Play.
 *
 * Run: node scripts/test-updates.js
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const source = fs.readFileSync(path.join(__dirname, "..", "src", "utils", "storeUpdate.ts"), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const exported = { exports: {} };
new Function("module", "exports", "require", js)(exported, exported.exports, (name) => {
  throw new Error(`unexpected import ${name}`);
});
const { checkStore, postponeStoreUpdate, ASK_AGAIN_MS } = exported.exports;

const DAY = 24 * 60 * 60 * 1000;
/** A phone with its own memory, and a Google Play that answers `state`. */
function phone(state = {}) {
  const saved = new Map();
  const asked = { sheet: 0, installs: 0 };
  const p = {
    state: { available: false, downloaded: false, busy: false, versionCode: 5, accepts: false, ...state },
    asked,
    clock: 1_000 * DAY,
    deps: {
      play: {
        check: async () => ({ ...p.state }),
        start: async () => (asked.sheet++, p.state.accepts),
        complete: async () => void asked.installs++,
      },
      read: async (key) => (saved.has(key) ? JSON.parse(saved.get(key)) : null),
      write: async (key, value) => void saved.set(key, JSON.stringify(value)),
      now: () => p.clock,
    },
    look: (atLaunch = false, openedByLink = false) => checkStore(p.deps, { atLaunch, openedByLink }),
  };
  return p;
}

const checks = [];
const check = (name, run) => checks.push({ name, run });

check("nothing newer: nothing is shown", async () => {
  const p = phone();
  assert.equal(await p.look(true), "nothing");
  assert.deepEqual(p.asked, { sheet: 0, installs: 0 });
});

check("a new version: Google's sheet asks once; nothing is installed by that alone", async () => {
  const p = phone({ available: true, accepts: true });
  await p.look(true);
  assert.deepEqual(p.asked, { sheet: 1, installs: 0 });
});

check("while it is downloading, the person is not asked again", async () => {
  const p = phone({ available: true, busy: true });
  await p.look();
  assert.equal(p.asked.sheet, 0);
});

check("after 'no': quiet for three days, then asked again", async () => {
  const p = phone({ available: true });
  await p.look(true);
  for (const later of [0, DAY, ASK_AGAIN_MS - 1]) {
    p.clock = 1_000 * DAY + later;
    await p.look(true);
  }
  assert.equal(p.asked.sheet, 1);
  p.clock = 1_000 * DAY + ASK_AGAIN_MS;
  await p.look(true);
  assert.equal(p.asked.sheet, 2);
});

check("a changed phone clock cannot silence the question for ever", async () => {
  const p = phone({ available: true });
  await p.look();
  p.clock -= 30 * DAY;
  await p.look();
  assert.equal(p.asked.sheet, 2);
});

check("downloaded: the restart is offered, never done without asking", async () => {
  const p = phone({ downloaded: true });
  assert.equal(await p.look(false), "ready");
  assert.equal(await p.look(true), "ready");
  assert.equal(p.asked.installs, 0);
});

check("'Later': not installed while the app is in use, installed at the next fresh start", async () => {
  const p = phone({ downloaded: true });
  await postponeStoreUpdate(p.deps);
  assert.equal(await p.look(false), "ready");
  assert.equal(p.asked.installs, 0);
  assert.equal(await p.look(true), "nothing");
  assert.equal(p.asked.installs, 1);
});

check("a sign-in coming back to the app is never interrupted by an install", async () => {
  const p = phone({ downloaded: true });
  await postponeStoreUpdate(p.deps);
  assert.equal(await p.look(true, true), "ready");
  assert.equal(p.asked.installs, 0);
});

check("if the install fails, it is tried once and then offered again", async () => {
  const p = phone({ downloaded: true });
  await postponeStoreUpdate(p.deps);
  p.deps.play.complete = async () => {
    p.asked.installs++;
    throw new Error("no");
  };
  await assert.rejects(p.look(true));
  assert.equal(await p.look(true), "ready");
  assert.equal(p.asked.installs, 1);
});

check("a 'Later' for one version does not install a different one by itself", async () => {
  const p = phone({ downloaded: true });
  await postponeStoreUpdate(p.deps);
  p.state.versionCode = 6;
  assert.equal(await p.look(true), "ready");
  assert.equal(p.asked.installs, 0);
});

(async () => {
  let failed = 0;
  for (const { name, run } of checks) {
    try {
      await run();
      console.log(`  ok    ${name}`);
    } catch (err) {
      failed++;
      console.log(`  FAIL  ${name}: ${err.message.split("\n").slice(0, 2).join(" ")}`);
    }
  }
  console.log(`${checks.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
