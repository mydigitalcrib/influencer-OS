// Shared by the newer tests: a check that prints PASS/FAIL, and a stand-in for the browser's storage.
let failures = 0;
export const check = (name, actual, expected) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : `\n   got ${JSON.stringify(actual)}\n   want ${JSON.stringify(expected)}`}`);
};
export const finish = () => {
  console.log(failures ? `\n${failures} FAILED` : '\nAll passed');
  process.exit(failures ? 1 : 0);
};

/** A separate browser storage, with its own prototype (fileSync watches setItem there). */
export function makeStorage() {
  const store = new Map();
  class FakeStorage {
    get length() {
      return store.size;
    }
    key(i) {
      return [...store.keys()][i] ?? null;
    }
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    }
    setItem(k, v) {
      store.set(k, String(v));
    }
    removeItem(k) {
      store.delete(k);
    }
  }
  return { store, storage: new FakeStorage() };
}

export function fakeStorage() {
  const made = makeStorage();
  globalThis.localStorage = made.storage;
  return made;
}
