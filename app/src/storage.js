// Where the workspace keeps its data.
//
// This copy stores everything in the browser (localStorage), so it runs anywhere
// as a static site with no server. Data stays in the browser it was entered in.
// To share data across devices or teammates, replace these functions with
// calls to a backend; the rest of the app only talks to this file.
//
// When a password is set (see lock.js), the workspace data and the restore safety copy are
// encrypted before they're saved. The key only lives in memory while the workspace is unlocked.

//
// The data is one versioned workspace (see schema.js). Every save re-reads what's stored, changes only
// its own records and writes the whole thing back, so collections this file doesn't know are never dropped.

import { snapshotFile } from './fileSync.js';
import { LOCK_KEY, createLock, decryptText, encryptText, isEncrypted, keyFor, lockConfig } from './lock.js';
import { mergeWorkspaces } from './merge.js';
import { COLLECTIONS, SCHEMA_VERSION, collectionFor, openWorkspace } from './schema.js';

export const WORKSPACE_KEY = 'my-digital-crib-os:v1';
/** What was here before the last restore, so the restore can be undone. */
export const SAFETY_COPY_KEY = 'my-digital-crib-os:before-restore:v1';
/** Keys that hold creator and calendar data, and get encrypted when a password is set. */
const PRIVATE_KEYS = [WORKSPACE_KEY, SAFETY_COPY_KEY];

let sessionKey = null; // the encryption key, while unlocked
let sessionSalt = null; // which password setup that key belongs to
const unlocked = new Map(); // decrypted copies of PRIVATE_KEYS, while unlocked
const decryptedFrom = new Map(); // the stored text each of those came from

// One change at a time, also across tabs of this browser.
let lastChange = Promise.resolve();
export function exclusive(work) {
  if (globalThis.navigator?.locks) return navigator.locks.request('influencer-os', work);
  const run = lastChange.then(work);
  lastChange = run.catch(() => {});
  return run;
}

const DAMAGED = 'The saved workspace is damaged, so nothing was loaded or changed. Restore a backup or an earlier copy.';

const parse = (text) => {
  try {
    return JSON.parse(text || 'null');
  } catch {
    return null;
  }
};

const keyFits = (config) => !!sessionKey && config.salt === sessionSalt;
/** Also true when the password was changed in another window: this window's key no longer fits. */
export const isLocked = () => {
  const config = lockConfig();
  return !!config && !keyFits(config);
};

/** Picks up what another tab saved since this one last decrypted it. */
async function refresh(key) {
  if (!lockConfig()) return;
  if (isLocked()) throw new Error('The workspace is locked.');
  const text = localStorage.getItem(key);
  if (decryptedFrom.get(key) === text) return;
  const stored = parse(text);
  if (stored == null) unlocked.delete(key);
  else unlocked.set(key, isEncrypted(stored) ? JSON.parse(await decryptText(sessionKey, stored)) : stored);
  decryptedFrom.set(key, text);
}

/** Opens a separately kept encrypted copy with the password in use now; null when it doesn't fit. */
export async function decryptStored(box) {
  try {
    return JSON.parse(await decryptText(sessionKey, box));
  } catch {
    return null;
  }
}

/** Reads private data (creators, calendar…). Only works while unlocked. */
export function readPrivate(key) {
  if (!lockConfig()) return parse(localStorage.getItem(key));
  if (isLocked()) throw new Error('The workspace is locked.');
  return unlocked.has(key) ? structuredClone(unlocked.get(key)) : null;
}

/** Saves private data, encrypting it when a password is set. `null` removes it. */
export async function writePrivate(key, value) {
  if (value == null) {
    localStorage.removeItem(key);
    unlocked.delete(key);
    decryptedFrom.delete(key);
    return;
  }
  if (lockConfig()) {
    if (isLocked()) throw new Error('The workspace is locked.');
    const text = JSON.stringify(await encryptText(sessionKey, JSON.stringify(value)));
    localStorage.setItem(key, text);
    unlocked.set(key, structuredClone(value));
    decryptedFrom.set(key, text);
  } else {
    localStorage.setItem(key, JSON.stringify(value));
  }
}

/** Writes several keys at once; if any write fails, puts every key back the way it was. */
function commit(entries) {
  const before = entries.map(([key]) => [key, localStorage.getItem(key)]);
  try {
    entries.forEach(([key, text]) => (text == null ? localStorage.removeItem(key) : localStorage.setItem(key, text)));
  } catch {
    before.forEach(([key, text]) => {
      try {
        if (text == null) localStorage.removeItem(key);
        else localStorage.setItem(key, text);
      } catch {
        /* best effort */
      }
    });
    throw new Error('There isn’t enough room in this browser to do that. Nothing was changed.');
  }
}

async function encryptAll(key, values) {
  const entries = [];
  for (const [name, value] of values) entries.push([name, value == null ? null : JSON.stringify(await encryptText(key, JSON.stringify(value)))]);
  return entries;
}

/** Tries a password. On success, decrypts the private data into memory and returns true. */
export async function unlock(password) {
  const config = lockConfig();
  const key = await keyFor(password, config);
  if (!key) return false;
  const values = new Map();
  for (const name of PRIVATE_KEYS) {
    const stored = parse(localStorage.getItem(name));
    if (stored == null) continue;
    values.set(name, isEncrypted(stored) ? JSON.parse(await decryptText(key, stored)) : stored);
  }
  sessionKey = key;
  sessionSalt = config.salt;
  unlocked.clear();
  values.forEach((value, name) => {
    unlocked.set(name, value);
    decryptedFrom.set(name, localStorage.getItem(name));
  });
  // anything that was somehow still unencrypted gets encrypted now
  for (const name of PRIVATE_KEYS) {
    if (values.has(name) && !isEncrypted(parse(localStorage.getItem(name)))) await writePrivate(name, values.get(name));
  }
  return true;
}

/** Forgets the key and the decrypted data (used when locking). */
export function forgetKey() {
  sessionKey = null;
  sessionSalt = null;
  unlocked.clear();
  decryptedFrom.clear();
}

/** Turns on the password: encrypts everything that's saved now. */
export const enablePassword = (password, options) => exclusive(() => turnOnPassword(password, options));
async function turnOnPassword(password, options) {
  if (lockConfig()) throw new Error('A password is already set.');
  const current = PRIVATE_KEYS.map((name) => [name, parse(localStorage.getItem(name))]);
  const { config, key } = await createLock(password, options);
  const entries = await encryptAll(key, current);
  commit([[LOCK_KEY, JSON.stringify(config)], ...entries]);
  sessionKey = key;
  sessionSalt = config.salt;
  unlocked.clear();
  current.forEach(([name, value]) => value != null && unlocked.set(name, value));
  entries.forEach(([name, text]) => decryptedFrom.set(name, text));
}

/** Changes the password. Everything is re-encrypted with the new one. */
export const changePassword = (currentPassword, newPassword, options) => exclusive(() => replacePassword(currentPassword, newPassword, options));
async function replacePassword(currentPassword, newPassword, options) {
  const config = lockConfig();
  if (!config || !(await keyFor(currentPassword, config))) return false;
  for (const name of PRIVATE_KEYS) await refresh(name);
  const values = PRIVATE_KEYS.map((name) => [name, unlocked.has(name) ? unlocked.get(name) : null]);
  const next = await createLock(newPassword, { hint: config.hint, autoLockMinutes: config.autoLockMinutes, ...options });
  const entries = await encryptAll(next.key, values);
  commit([[LOCK_KEY, JSON.stringify(next.config)], ...entries]);
  sessionKey = next.key;
  sessionSalt = next.config.salt;
  entries.forEach(([name, text]) => decryptedFrom.set(name, text));
  return true;
}

/** Turns the password off: saves everything unencrypted again. */
export const disablePassword = (currentPassword) => exclusive(() => turnOffPassword(currentPassword));
async function turnOffPassword(currentPassword) {
  const config = lockConfig();
  if (!config || !(await keyFor(currentPassword, config))) return false;
  for (const name of PRIVATE_KEYS) await refresh(name);
  commit([[LOCK_KEY, null], ...PRIVATE_KEYS.map((name) => [name, unlocked.has(name) ? JSON.stringify(unlocked.get(name)) : null])]);
  forgetKey();
  return true;
}

/** Updates the hint or auto-lock time (doesn't need the password). */
export function updateLockSettings(changes) {
  const config = lockConfig();
  if (!config) return;
  localStorage.setItem(LOCK_KEY, JSON.stringify({ ...config, ...changes }));
}

/** For a forgotten password: deletes the encrypted data and the password, so you can start over. */
export function eraseLockedWorkspace() {
  [...PRIVATE_KEYS, LOCK_KEY].forEach((name) => localStorage.removeItem(name));
  forgetKey();
}

// ---- the workspace: creators, templates, calendar items, prompts, workflows… ----

/** What's stored now, brought up to date. Throws (and so never overwrites) when it's locked, damaged or newer. */
async function read() {
  await refresh(WORKSPACE_KEY);
  const raw = readPrivate(WORKSPACE_KEY);
  if (raw == null && !lockConfig() && ![null, 'null', ''].includes(localStorage.getItem(WORKSPACE_KEY))) throw new Error(DAMAGED);
  return { ...openWorkspace(raw), isNew: raw == null };
}

async function write(data) {
  try {
    await writePrivate(WORKSPACE_KEY, data);
  } catch (err) {
    if (err.message === 'The workspace is locked.') throw err;
    throw new Error('Couldn’t save. This browser is blocking storage (private window?) or is out of space.');
  }
}

/** Everything in the workspace, brought up to date. Nothing is written. */
export async function loadWorkspace() {
  return (await read()).data;
}

/**
 * Makes one change to the workspace: `change(data)` edits the latest data in place. Either all of it is saved or
 * none. Return `false` from it to save nothing. The first save after a schema update keeps a copy of the file first.
 */
export function updateWorkspace(change) {
  return exclusive(async () => {
    const { data, from, migrated, isNew } = await read();
    const result = change(data);
    if (result === false) return false;
    if (migrated && !isNew && !(await snapshotFile(`before-schema-${SCHEMA_VERSION}-from-${from}`).catch(() => false)))
      throw new Error('Couldn’t make a safety copy before updating your workspace, so nothing was saved. Try again in a moment.');
    await write(data);
    return result;
  });
}

/** Adds or replaces records in one collection of `data` (inside updateWorkspace). */
export function putRecords(data, name, records) {
  const list = data[name];
  const added = [];
  for (const record of records) {
    const index = list.findIndex((item) => item.id === record.id);
    if (index >= 0) list[index] = record;
    else added.push(record);
  }
  data[name] = COLLECTIONS[name].newestFirst ? [...added, ...list] : [...list, ...added];
}

const CHANGED_ELSEWHERE = 'This was changed in another window since you opened it, so it wasn’t saved. Close it and open it again to see the latest version.';

/**
 * Adds or replaces one record. kind is 'creator', 'template', 'event'… (see schema.js).
 * Pass `base`, the record as it was when editing began, to refuse overwriting a newer version.
 */
export async function saveRecord(kind, record, { base } = {}) {
  const name = collectionFor(kind);
  await updateWorkspace((data) => {
    const stored = base && data[name].find((item) => item.id === record.id);
    if (stored && Object.keys(stored).some((key) => JSON.stringify(stored[key]) !== JSON.stringify(base[key]))) throw new Error(CHANGED_ELSEWHERE);
    putRecords(data, name, [record]);
  });
}

/** Adds new creators and replaces updated ones (matched by id) in one write. */
export async function saveImport(added, updated) {
  await updateWorkspace((data) => {
    const byId = new Map(updated.map((record) => [record.id, record]));
    data.creators = [...added, ...data.creators.map((c) => byId.get(c.id) || c)];
  });
}

export async function deleteRecord(kind, id) {
  const name = collectionFor(kind);
  await updateWorkspace((data) => {
    data[name] = data[name].filter((item) => item.id !== id);
  });
}
export const deleteCreator = (id) => deleteRecord('creator', id);
export const deleteEvent = (id) => deleteRecord('event', id);

/**
 * For fileSync: the file has a newer version than the one this window started from. Combines both and saves the
 * result. Returns { conflicts, mine } or null when they can't be combined (locked, or the password differs).
 */
export function resolveConflict({ base, remote }) {
  const open = async (text) => {
    const stored = parse(text);
    if (!isEncrypted(stored)) return lockConfig() && stored ? Promise.reject(new Error('Not encrypted')) : stored;
    return JSON.parse(await decryptText(sessionKey, stored));
  };
  return exclusive(async () => {
    try {
      const mine = localStorage.getItem(WORKSPACE_KEY);
      const local = (await read()).data;
      const theirs = openWorkspace(await open(remote)).data;
      const before = base ? openWorkspace(await open(base)).data : null;
      const { merged, conflicts } = mergeWorkspaces(before, local, theirs);
      await writePrivate(WORKSPACE_KEY, merged);
      return { conflicts, mine };
    } catch {
      return null;
    }
  });
}
