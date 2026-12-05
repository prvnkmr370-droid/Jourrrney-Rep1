/**
 * Checks that a saved sign-in survives opening the app while the server is asleep, busy or out of reach, and ends
 * only when the server says it is no longer valid. The server and the phone's secure storage are stand-ins.
 *
 * Run: node scripts/test-session.js
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const SRC = path.join(__dirname, "..", "src");
const TOKEN_KEY = "journey_auth_token";
const USER = { id: "u1", name: "Asha Rao", email: "asha@example.test" };

const realSetTimeout = setTimeout;
let waiting = []; // retries the app has asked to run later
global.setTimeout = (run) => (waiting.push(run), 0);
/** Lets everything already started finish. */
const settle = () => new Promise((resolve) => realSetTimeout(resolve, 10));
async function runNextRetry() {
  const run = waiting.shift();
  if (run) run();
  await settle();
}

/** A fresh app: its own store, on a phone that keeps `kept`, talking to `server`. */
function openApp(kept, server) {
  waiting = [];
  const calls = [];
  global.fetch = async (url, init) => {
    calls.push(String(url));
    return server(String(url), init);
  };
  const stubs = {
    zustand: require("zustand"),
    "react-native": { Linking: { openURL: async () => {} } },
    "expo-secure-store": {
      getItemAsync: async (key) => (kept.has(key) ? kept.get(key) : null),
      setItemAsync: async (key, value) => void kept.set(key, value),
      deleteItemAsync: async (key) => void kept.delete(key),
    },
    "@/config/api": { API_BASE_URL: "http://server.test" },
    "./useThemeStore": { useThemeStore: { getState: () => ({ setMode() {} }) } },
    "./useTripDraftStore": { useTripDraftStore: { getState: () => ({ clear() {} }) } },
  };
  const source = fs.readFileSync(path.join(SRC, "store/useProfileStore.ts"), "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const module = { exports: {} };
  new Function("module", "exports", "require", js)(module, module.exports, (name) => {
    if (name in stubs) return stubs[name];
    throw new Error(`no stand-in for ${name}`);
  });
  return { store: module.exports.useProfileStore, open: module.exports.bootstrapProfileSession, calls };
}

const answer = (status, body = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const healthy = async (url) => (url.endsWith("/auth/me") ? answer(200, { user: USER }) : answer(200, { profile: {} }));
const signedInPhone = () => new Map([[TOKEN_KEY, "saved-login"], ["journey_auth_provider", "google"]]);

const checks = [];
const check = (name, run) => checks.push({ name, run });

check("server answers normally: signed in with name and email", async () => {
  const app = openApp(signedInPhone(), healthy);
  await app.open();
  await settle();
  const s = app.store.getState();
  assert.deepEqual([s.isSignedIn, s.authProvider, s.name, s.email, s.restoring], [true, "google", USER.name, USER.email, false]);
});

for (const status of [502, 503, 500, 429]) {
  check(`server answers ${status} (waking or busy): still signed in, login kept`, async () => {
    const kept = signedInPhone();
    const app = openApp(kept, async () => answer(status));
    await app.open();
    await settle();
    assert.equal(kept.get(TOKEN_KEY), "saved-login", "the saved login was deleted");
    assert.equal(app.store.getState().isSignedIn, true, "shown as signed out");
  });
}

check("no internet when the app opens: still signed in, login kept", async () => {
  const kept = signedInPhone();
  const app = openApp(kept, async () => {
    throw new TypeError("Network request failed");
  });
  await app.open();
  await settle();
  assert.equal(kept.get(TOKEN_KEY), "saved-login");
  assert.equal(app.store.getState().isSignedIn, true, "shown as signed out");
});

check("server wakes up a moment later: asked again, details filled in", async () => {
  let asleep = true;
  const app = openApp(signedInPhone(), async (url) => (asleep ? answer(503) : healthy(url)));
  await app.open();
  await settle();
  asleep = false;
  await runNextRetry();
  assert.equal(app.store.getState().email, USER.email);
});

check("name and email show at once next time, even if the server is asleep", async () => {
  const kept = signedInPhone();
  await openApp(kept, healthy).open();
  await settle();
  const again = openApp(kept, async () => answer(503));
  await again.open();
  assert.equal(again.store.getState().name, USER.name);
});

check("server says the login is no longer valid (401): signed out, login removed", async () => {
  const kept = signedInPhone();
  const app = openApp(kept, async () => answer(401, { code: "session_expired" }));
  await app.open();
  await settle();
  assert.equal(app.store.getState().isSignedIn, false);
  assert.equal(kept.size, 0, `still on the phone: ${[...kept.keys()]}`);
});

check("signing out while the app is still checking: stays signed out", async () => {
  let asleep = true;
  const kept = signedInPhone();
  const app = openApp(kept, async (url) => (asleep ? answer(503) : healthy(url)));
  await app.open();
  await settle();
  await app.store.getState().signOut();
  asleep = false;
  await runNextRetry();
  assert.equal(app.store.getState().isSignedIn, false);
  assert.equal(kept.size, 0, `still on the phone: ${[...kept.keys()]}`);
});

check("nobody signed in: guest, and the server is not asked", async () => {
  const app = openApp(new Map(), healthy);
  await app.open();
  await settle();
  assert.deepEqual([app.store.getState().isSignedIn, app.store.getState().restoring, app.calls.length], [false, false, 0]);
});

(async () => {
  let failed = 0;
  for (const { name, run } of checks) {
    try {
      await run();
      console.log(`  ok    ${name}`);
    } catch (err) {
      failed++;
      console.log(`  FAIL  ${name}: ${err.message.split("\n")[0]}`);
    }
  }
  console.log(`${checks.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
