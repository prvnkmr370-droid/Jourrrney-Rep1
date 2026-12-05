/**
 * Checks for SOS: accepted phone numbers, the words of the text, how the location is found, opening the messaging
 * app, and saving contacts on the phone. The phone's own parts (location, messages, files) are stand-ins, so this
 * says nothing about a real handset: send a test message on one before release.
 *
 * Run: node scripts/test-sos.js
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const SRC = path.join(__dirname, "..", "src");

/** Loads a TypeScript file from src/, taking any module named in `stubs` from there instead. */
function load(file, stubs = {}) {
  const source = fs.readFileSync(path.join(SRC, file), "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const module = { exports: {} };
  const need = (name) => {
    if (name in stubs) {
      if (stubs[name] instanceof Error) throw stubs[name];
      return stubs[name];
    }
    if (name === "zustand") return require("zustand");
    if (name === "./sos" || name === "@/utils/sos") return load("utils/sos.ts");
    throw new Error(`no stand-in for ${name}`);
  };
  new Function("module", "exports", "require", js)(module, module.exports, need);
  return module.exports;
}

const sos = load("utils/sos.ts");
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const never = () => new Promise(() => {});
const NOW = new Date(2026, 10, 28, 18, 42).getTime();
const fix = { latitude: 12.4237, longitude: 75.7382, accuracy: 18.2, timestamp: NOW, fresh: true };

const checks = [];
const check = (name, run) => checks.push({ name, run });

check("phone numbers: usable ones are cleaned, others refused", () => {
  assert.equal(sos.cleanPhone(" +91 98765-43210 "), "+919876543210");
  assert.equal(sos.cleanPhone("(098765) 43210"), "09876543210");
  for (const bad of ["", "112", "98765", "98765 4321x", "98765+43210", "1234567890123456", "+91 98••• •••21"]) assert.equal(sos.cleanPhone(bad), null, bad);
  assert.equal(sos.showPhone("+919876543210"), "+91 98765 43210");
  assert.equal(sos.showPhone("9876543210"), "98765 43210");
  assert.equal(sos.showPhone("+14155550100"), "+14155550100");
});

check("contacts: name and number needed, no twins, five at most", () => {
  const one = [{ id: "a", name: "Asha", phone: "+919000000001" }];
  assert.equal(sos.checkContact([], { name: "Asha", phone: "9000000001" }), null);
  assert.equal(sos.checkContact([], { name: "  ", phone: "9000000001" }).field, "name");
  assert.equal(sos.checkContact([], { name: "Asha", phone: "12" }).field, "phone");
  assert.match(sos.checkContact(one, { name: "Again", phone: "090000 00001" }).message, /Asha already has/);
  assert.equal(sos.checkContact(one, { id: "a", name: "Asha R", phone: "9000000001" }), null, "changing a contact keeps its own number");
  const five = [1, 2, 3, 4, 5].map((n) => ({ id: `${n}`, name: `P${n}`, phone: `900000000${n}` }));
  assert.equal(sos.checkContact(five, { name: "Six", phone: "9000000006" }).field, "list");
  assert.equal(sos.checkContact(five, { id: "2", name: "P2", phone: "9000000009" }), null);
});

check("message: words, time, accuracy and map link", () => {
  assert.equal(
    sos.buildSosMessage({ message: "", fix, now: NOW }),
    "I need help. Please call me.\nMy location at 6:42 PM (within 20 m):\nhttps://maps.google.com/?q=12.42370,75.73820\nSent from Jourrrney",
  );
});

check("message: an old position is called that, with its date", () => {
  const old = { ...fix, fresh: false, accuracy: 2400, timestamp: new Date(2026, 10, 27, 0, 5).getTime() };
  const text = sos.buildSosMessage({ message: "Help me", fix: old, now: NOW });
  assert.match(text, /^Help me\nMy last known location, on 27 Nov at 12:05 AM \(within 3 km\):\n/);
});

check("message: without a position it says so; a test is marked", () => {
  const text = sos.buildSosMessage({ message: "", fix: null, now: NOW, test: true });
  assert.match(text, /^TEST, no emergency/);
  assert.match(text, /I couldn't add my location\./);
  assert.doesNotMatch(text, /maps\.google/);
  assert.doesNotMatch(sos.buildSosMessage({ message: "", fix: { ...fix, accuracy: null }, now: NOW }), /within/);
});

const position = (latitude, timestamp = NOW) => ({ coords: { latitude, longitude: 75, accuracy: 10 }, timestamp });
function locationStub(over = {}) {
  const calls = [];
  const stub = {
    Accuracy: { High: 4 },
    calls,
    getForegroundPermissionsAsync: async () => ({ status: "granted" }),
    getCurrentPositionAsync: async (options) => { calls.push(options); return position(12); },
    getLastKnownPositionAsync: async () => position(13, NOW - 60000),
    requestForegroundPermissionsAsync: async () => { throw new Error("must not ask during an emergency"); },
    ...over,
  };
  return stub;
}
const finder = (stub) => load("utils/sosLocation.ts", { "expo-location": stub }).getSosFix;

check("location: a new position, without any settings pop-up", async () => {
  const stub = locationStub();
  const found = await finder(stub)(200);
  assert.deepEqual([found.latitude, found.fresh], [12, true]);
  assert.equal(stub.calls[0].mayShowUserSettingsDialog, false);
});

check("location: too slow or failing falls back to the last known one, quickly", async () => {
  for (const getCurrentPositionAsync of [never, async () => { throw new Error("location off"); }]) {
    const started = Date.now();
    const found = await finder(locationStub({ getCurrentPositionAsync }))(150);
    assert.deepEqual([found.latitude, found.fresh], [13, false]);
    assert.ok(Date.now() - started < 1000);
  }
});

check("location: nothing without permission, with nothing remembered, or if the phone hangs", async () => {
  let looked = false;
  const denied = locationStub({ getForegroundPermissionsAsync: async () => ({ status: "denied" }), getCurrentPositionAsync: async () => { looked = true; return position(1); } });
  assert.equal(await finder(denied)(100), null);
  assert.equal(looked, false);
  assert.equal(await finder(locationStub({ getCurrentPositionAsync: never, getLastKnownPositionAsync: async () => null }))(50), null);
  assert.equal(await finder(locationStub({ getForegroundPermissionsAsync: never }))(50), null);
  const started = Date.now();
  assert.equal(await finder(locationStub({ getCurrentPositionAsync: never, getLastKnownPositionAsync: never }))(50), null);
  assert.ok(Date.now() - started < 1500);
});

const sender = (sms) => load("utils/sendSos.ts", { "expo-sms": sms }).openSosText;

check("messaging app: opened with every number and the words", async () => {
  let got;
  const opened = await sender({ isAvailableAsync: async () => true, sendSMSAsync: async (numbers, text) => { got = { numbers, text }; return { result: "unknown" }; } })(["1", "2"], "hello");
  assert.equal(opened, true);
  assert.deepEqual(got, { numbers: ["1", "2"], text: "hello" });
});

check("messaging app: still counted as open while the person is in it", async () => {
  assert.equal(await sender({ isAvailableAsync: async () => true, sendSMSAsync: never })(["1"], "x"), true);
});

check("messaging app: false when the device can't, it fails, or the part is missing", async () => {
  assert.equal(await sender({ isAvailableAsync: async () => false, sendSMSAsync: never })(["1"], "x"), false);
  assert.equal(await sender({ isAvailableAsync: async () => true, sendSMSAsync: async () => { throw new Error("no messaging app"); } })(["1"], "x"), false);
  assert.equal(await sender(new Error("Cannot find native module 'ExpoSMS'"))(["1"], "x"), false);
});

/** A fresh start of the app's contact store over the given "phone storage". */
async function startStore(disk, { failWrites = false } = {}) {
  const storage = {
    readJson: async (key) => (disk.has(key) ? JSON.parse(disk.get(key)) : null),
    writeJson: async (key, value) => { if (failWrites) return false; disk.set(key, JSON.stringify(value)); return true; },
  };
  const mod = load("store/useSafetyGuardStore.ts", { "./deviceStorage": storage });
  await mod.safetyContactsReady;
  return mod.useSafetyGuardStore;
}

check("saving: starts empty (no made-up contact) and survives closing the app", async () => {
  const disk = new Map();
  let store = await startStore(disk);
  assert.deepEqual(store.getState().contacts, []);
  assert.equal(disk.size, 0, "starting writes nothing");
  assert.equal(store.getState().saveContact({ name: " Asha ", phone: "+91 90000 00001" }), null);
  assert.equal(store.getState().saveContact({ name: "Ravi", phone: "9000000002" }), null);
  store.getState().setMessage("  Come and get me  ");
  await wait(10);
  store = await startStore(disk);
  assert.deepEqual(store.getState().contacts.map((c) => [c.name, c.phone]), [["Asha", "+919000000001"], ["Ravi", "9000000002"]]);
  assert.equal(store.getState().message, "Come and get me");
  const [asha, ravi] = store.getState().contacts;
  assert.equal(store.getState().saveContact({ id: asha.id, name: "Asha R", phone: "9000000003" }), null);
  store.getState().removeContact(ravi.id);
  store.getState().setMessage("I need help. Please call me.");
  await wait(10);
  store = await startStore(disk);
  assert.deepEqual(store.getState().contacts.map((c) => c.name), ["Asha R"]);
  assert.equal(store.getState().message, "", "the standard words are stored as none");
});

check("saving: damaged or odd saved data is ignored, and a failed save is reported", async () => {
  const disk = new Map([["journey-safety", JSON.stringify({ contacts: [{ id: "x", name: "Bad", phone: "12" }, null, { id: "y", name: "Good", phone: "9000000001" }], message: 5 })]]);
  const store = await startStore(disk);
  assert.deepEqual(store.getState().contacts.map((c) => c.name), ["Good"]);
  assert.equal(store.getState().message, "");
  assert.deepEqual((await startStore(new Map([["journey-safety", '"nonsense"']]))).getState().contacts, []);
  const failing = await startStore(new Map(), { failWrites: true });
  failing.getState().saveContact({ name: "Asha", phone: "9000000001" });
  await wait(10);
  assert.equal(failing.getState().saveFailed, true);
});

(async () => {
  let failed = 0;
  for (const { name, run } of checks) {
    try {
      await run();
      console.log(`ok    ${name}`);
    } catch (err) {
      failed++;
      console.log(`FAIL  ${name}\n      ${err.message}`);
    }
  }
  console.log(`\n${checks.length - failed} of ${checks.length} passed`);
  process.exit(failed ? 1 : 0);
})();
