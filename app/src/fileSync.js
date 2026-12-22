// Keeps the browser's copy of the workspace and the file on this computer in step.
//
// On start: loads everything from the file (the file is the source of truth). If the file is
// still empty, the browser's data is copied into it. After that, every change the app saves
// in the browser is also sent to the file a moment later.
// If another window or browser saved in between, the two versions are combined (see merge.js)
// instead of one overwriting the other; coming back to a window also picks up newer data.
// If the file can't be reached (e.g. the page was opened some other way), the workspace still
// works, saving in the browser only, and the Backup window says so.

const PREFIX = 'my-digital-crib-os:';
const WORKSPACE_KEY = 'my-digital-crib-os:v1';
const LOCK_KEY = 'my-digital-crib-os:lock:v1';
/** Changes not in the file yet, with the version they were based on: { key: etag }. Stays in this browser. */
const UNSAVED_KEY = 'my-digital-crib-os:unsaved:v1';
const SKIP = new Set(['my-digital-crib-os:reminders-shown:v1', UNSAVED_KEY]); // short-lived, not worth saving
const ENDPOINT = '__workspace/';
const HEADERS = { 'Content-Type': 'application/json', 'X-Crib-Workspace': '1' };
const tracked = (key) => typeof key === 'string' && key.startsWith(PREFIX) && !SKIP.has(key);

/** One per window. The app uses the shared one below; tests make their own with a stand-in browser. */
export function createFileSync({ storage, fetchFn, target, retryMs = 5000, delayMs = 250 }) {
  let status = { mode: 'starting', path: '', lastSavedAt: null, error: '', reloadNeeded: false };
  const statusListeners = new Set();
  const changeListeners = new Set();
  const setStatus = (patch) => {
    status = { ...status, ...patch };
    statusListeners.forEach((fn) => fn(status));
  };
  const subscribe = (set) => (fn) => {
    set.add(fn);
    return () => set.delete(fn);
  };

  const proto = Object.getPrototypeOf(storage);
  const rawSet = proto.setItem;
  const rawRemove = proto.removeItem;
  const putRaw = (key, text) => (text == null ? rawRemove.call(storage, key) : rawSet.call(storage, key, text));
  const trackedKeys = () => Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter(tracked);
  const everything = () => Object.fromEntries(trackedKeys().map((key) => [key, storage.getItem(key)]));

  const pending = new Map();
  let etags = {}; // fingerprints of what this window last saw in the file
  const synced = new Map(); // and the text itself, to work out what changed
  let timer = null;
  let running = null;
  // resolveConflict({ base, remote }) combines and saves; exclusive(work) keeps other saves out meanwhile (storage.js)
  let handlers = { resolveConflict: async () => null, exclusive: async (work) => work() };

  const readUnsaved = () => {
    try {
      return JSON.parse(storage.getItem(UNSAVED_KEY) || '{}') || {};
    } catch {
      return {};
    }
  };
  const writeUnsaved = (marks) => {
    try {
      putRaw(UNSAVED_KEY, Object.keys(marks).length ? JSON.stringify(marks) : null);
    } catch {
      /* not critical */
    }
  };

  const request = (path, options = {}) => fetchFn(ENDPOINT + path, { headers: HEADERS, cache: 'no-store', ...options });
  const post = (path, body) => request(path, { method: 'POST', body: JSON.stringify(body) });
  const remember = (key, text, allEtags) => {
    if (text == null) synced.delete(key);
    else synced.set(key, text);
    if (allEtags[key]) etags[key] = allEtags[key];
    else delete etags[key];
  };

  /** The file moved on while this window was saving. Returns false when the two can't be combined. */
  async function settleConflicts(body, changes) {
    for (const key of body.conflicts) {
      const remote = body.data[key];
      if (key === LOCK_KEY) return false;
      if (key === WORKSPACE_KEY) {
        const result = await handlers.resolveConflict({ base: synced.get(key) ?? null, remote });
        if (!result) return false;
        remember(key, remote, body.etags);
        if (result.conflicts.length) await post('browser-copy', { data: { ...everything(), [key]: result.mine } });
        changeListeners.forEach((fn) => fn({ keys: [key], conflicts: result.conflicts }));
      } else {
        remember(key, remote, body.etags); // looks and settings: the latest change wins
        if (!pending.has(key)) pending.set(key, changes[key]);
      }
      writeUnsaved({ ...readUnsaved(), [key]: etags[key] ?? null });
    }
    // Whatever wasn't in conflict still has to go.
    Object.entries(changes).forEach(([key, value]) => !body.conflicts.includes(key) && !pending.has(key) && pending.set(key, value));
    return true;
  }

  async function send(keepalive) {
    const changes = Object.fromEntries(pending);
    pending.clear();
    const putBack = () => Object.entries(changes).forEach(([key, value]) => !pending.has(key) && pending.set(key, value));
    try {
      const base = Object.fromEntries(Object.keys(changes).map((key) => [key, etags[key] ?? null]));
      const res = await request('storage', { method: 'PUT', body: JSON.stringify({ changes, base }), keepalive });
      if (res.status === 409) {
        if (await settleConflicts(await res.json(), changes)) return true;
        putBack();
        setStatus({
          reloadNeeded: true,
          error: 'This workspace was changed in another window (for example, its password), so saving here is paused. Reload this page to continue.',
        });
        return false;
      }
      if (!res.ok) throw new Error(`Save failed (${res.status})`);
      const body = await res.json();
      const marks = readUnsaved();
      Object.entries(changes).forEach(([key, value]) => {
        remember(key, value, body.etags);
        if (!pending.has(key)) delete marks[key];
      });
      writeUnsaved(marks);
      setStatus({ lastSavedAt: body.savedAt, error: '' });
      return true;
    } catch {
      // keep the changes (unless something newer replaced them) and try again shortly
      putBack();
      setStatus({ error: 'Your latest changes couldn’t be saved to the file. Keep the workspace open; it will keep trying.' });
      timer = setTimeout(flush, retryMs);
      return false;
    }
  }

  /** Sends what's waiting. One save at a time; whatever arrives meanwhile goes right after. */
  function flush({ keepalive = false } = {}) {
    clearTimeout(timer);
    if (running) return running;
    if (status.reloadNeeded) return Promise.resolve();
    running = (async () => {
      while (pending.size && (await send(keepalive)));
    })().finally(() => {
      running = null;
    });
    return running;
  }

  function queue(key, value) {
    if (!running && !pending.has(key) && (synced.get(key) ?? null) === value) return; // already in the file
    const marks = readUnsaved();
    if (!(key in marks)) writeUnsaved({ ...marks, [key]: etags[key] ?? null });
    pending.set(key, value);
    clearTimeout(timer);
    timer = setTimeout(flush, delayMs);
  }

  /** Every time the app saves something in the browser, send it to the file too. */
  function watchBrowserStorage() {
    proto.setItem = function patchedSetItem(key, value) {
      rawSet.call(this, key, value);
      if (this === storage && tracked(key)) queue(key, String(value));
    };
    proto.removeItem = function patchedRemoveItem(key) {
      rawRemove.call(this, key);
      if (this === storage && tracked(key)) queue(key, null);
    };
    target.addEventListener('pagehide', () => flush({ keepalive: true }));
    target.addEventListener('focus', () => pickUpNewer());
  }

  const changedKeys = (now) => [...new Set([...Object.keys(now), ...Object.keys(etags)])].filter((key) => tracked(key) && now[key] !== etags[key]);

  /** Coming back to this window: load anything another window or browser saved meanwhile. */
  async function pickUpNewer() {
    if (status.mode !== 'file' || pending.size || running || status.reloadNeeded) return;
    try {
      if (!changedKeys((await (await request('etags')).json()).etags).length) return;
      const remote = await (await request('storage')).json();
      let changed = [];
      await handlers.exclusive(async () => {
        if (pending.size || running) return; // something was saved here in the meantime: that save combines them
        changed = changedKeys(remote.etags);
        changed.forEach((key) => {
          putRaw(key, remote.data[key] ?? null);
          remember(key, remote.data[key] ?? null, remote.etags);
        });
      });
      if (changed.length) changeListeners.forEach((fn) => fn({ keys: changed, conflicts: [] }));
    } catch {
      /* the next save or visit tries again */
    }
  }

  /** Call once before the app starts. Never throws. */
  async function start(given = {}) {
    handlers = { ...handlers, ...given };
    let remote;
    try {
      const res = await request('storage');
      if (!res.ok) throw new Error(String(res.status));
      remote = await res.json();
    } catch {
      setStatus({ mode: 'browser-only' });
      return;
    }

    const fileData = remote.data && typeof remote.data === 'object' ? remote.data : {};
    etags = { ...(remote.etags || {}) };
    Object.entries(fileData).forEach(([key, value]) => synced.set(key, value));
    try {
      if (Object.keys(fileData).length) {
        // Changes made just before this browser was closed, based on exactly what's in the file, are newer: keep them.
        const marks = readUnsaved();
        const newer = new Set(Object.keys(marks).filter((key) => tracked(key) && marks[key] === (etags[key] ?? null)));
        // Otherwise the file wins. If this browser has different workspace data, keep a copy of it first.
        const local = storage.getItem(WORKSPACE_KEY);
        if (local && local !== fileData[WORKSPACE_KEY] && !newer.has(WORKSPACE_KEY)) await post('browser-copy', { data: everything() });
        trackedKeys().forEach((key) => !(key in fileData) && !newer.has(key) && putRaw(key, null));
        Object.entries(fileData).forEach(([key, value]) => tracked(key) && typeof value === 'string' && !newer.has(key) && putRaw(key, value));
        newer.forEach((key) => (synced.get(key) ?? null) !== storage.getItem(key) && pending.set(key, storage.getItem(key)));
        writeUnsaved(Object.fromEntries([...pending.keys()].map((key) => [key, marks[key]])));
      } else {
        // First run: copy what this browser already has into the file.
        trackedKeys().forEach((key) => pending.set(key, storage.getItem(key)));
      }
      setStatus({ mode: 'file', path: remote.path, lastSavedAt: remote.savedAt });
      await flush();
    } catch {
      // If anything went wrong, carry on with the browser's copy rather than block the app.
    }
    watchBrowserStorage();
    setStatus({ mode: 'file', path: remote.path, error: remote.warning || status.error });
  }

  return {
    getStatus: () => status,
    onStatus: subscribe(statusListeners),
    /** fn({ keys, conflicts }) when newer data from another window was loaded or combined. */
    onExternalChange: subscribe(changeListeners),
    start,
    flush,
    pickUpNewer,
    /** Keeps an extra copy of the file as it is now. True when it was made, or there's no file to copy. */
    async snapshot(reason) {
      if (status.mode !== 'file') return true;
      return (await post('snapshot', { reason })).ok;
    },
    async listHistory() {
      if (status.mode !== 'file') return [];
      const res = await request('history');
      return res.ok ? (await res.json()).files : [];
    },
    async readHistory(name) {
      const res = await request(`history-file?name=${encodeURIComponent(name)}`);
      if (!res.ok) throw new Error('That copy couldn’t be read.');
      return (await res.json()).text;
    },
  };
}

// The one this page uses. (Tests load this file without a browser, so it's only made when there is one.)
const shared =
  typeof window === 'undefined' || !window.localStorage
    ? null
    : createFileSync({ storage: window.localStorage, fetchFn: (...args) => fetch(...args), target: window });
const OFFLINE = { mode: 'browser-only', path: '', lastSavedAt: null, error: '', reloadNeeded: false };

export const getFileStatus = () => shared?.getStatus() ?? OFFLINE;
export const onFileStatus = (fn) => shared?.onStatus(fn) ?? (() => {});
export const onExternalChange = (fn) => shared?.onExternalChange(fn) ?? (() => {});
export const startFileSync = async (handlers) => shared?.start(handlers);
export const snapshotFile = async (reason) => (shared ? shared.snapshot(reason) : true);
export const listHistory = async () => shared?.listHistory() ?? [];
export const readHistory = async (name) => shared.readHistory(name);
