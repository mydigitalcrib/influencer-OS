// Back up & restore: one file with everything this browser has saved for the workspace.
import { APPEARANCE_KEY } from './appearance.js';
import { CALENDAR_PREFS_KEY } from './calendar.js';
import { snapshotFile } from './fileSync.js';
import { isEncrypted } from './lock.js';
import { COLLECTIONS, COLLECTION_NAMES, SCHEMA_VERSION, emptyWorkspace, openWorkspace, versionOf } from './schema.js';
import { SAFETY_COPY_KEY, WORKSPACE_KEY, decryptStored, exclusive, readPrivate, writePrivate } from './storage.js';
import { UI_PREFS_KEY } from './uiPrefs.js';

export const BACKUP_APP = 'influencer-os';
/** 2 added prompts, workflows and menu settings. Version 1 files still restore. */
export const BACKUP_VERSION = 2;
const LAST_BACKUP_KEY = 'my-digital-crib-os:last-backup:v1';
/** Suggest a backup when there's data and the last one is older than this. */
export const BACKUP_EVERY_DAYS = 7;

const readJson = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
};
const objectOrNull = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : null);

/**
 * Everything saved for the workspace in this browser (real data, never the sample preview).
 * Backup files are not password-protected, so they can rescue a forgotten password.
 */
export function collectBackup(now = new Date()) {
  let workspace;
  let unreadable = '';
  try {
    workspace = openWorkspace(readPrivate(WORKSPACE_KEY), now).data;
  } catch (err) {
    if (err.message === 'The workspace is locked.') throw err;
    workspace = emptyWorkspace(); // damaged or newer data: say so, and still let a backup be restored
    unreadable = err.message;
  }
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    workspace,
    appearance: objectOrNull(readJson(APPEARANCE_KEY)),
    calendarPrefs: objectOrNull(readJson(CALENDAR_PREFS_KEY)),
    uiPrefs: objectOrNull(readJson(UI_PREFS_KEY)),
    ...(unreadable ? { unreadable } : {}),
  };
}

export const countsOf = (backup) => ({
  ...Object.fromEntries(COLLECTION_NAMES.map((name) => [name, backup.workspace[name]?.length || 0])),
  look: !!backup.appearance,
});

/** "3 creators · 12 calendar items · 1 saved template · your look" */
export function describeCounts(counts) {
  const n = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
  const parts = [n(counts.creators, 'creator'), n(counts.events, 'calendar item')];
  for (const name of COLLECTION_NAMES) {
    if (['creators', 'events'].includes(name) || !counts[name]) continue;
    const [one, many] = COLLECTIONS[name].label;
    parts.push(`${counts[name]} ${counts[name] === 1 ? one : many}`);
  }
  if (counts.look) parts.push('your look');
  return parts.join(' · ');
}

const NOT_A_BACKUP = 'This file isn’t a My Digital Crib workspace backup. Choose a file named like “crib-workspace-backup-….json”.';

/** Reads a backup file's text and checks it. Returns { backup } or { error }. */
export function parseBackup(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    return { error: NOT_A_BACKUP };
  }
  if (!raw || raw.app !== BACKUP_APP || !raw.workspace || typeof raw.workspace !== 'object') return { error: NOT_A_BACKUP };
  if (Number(raw.version) > BACKUP_VERSION) return { error: 'This backup was made by a newer version of the workspace. Update this copy first.' };

  if (versionOf(raw.workspace) > SCHEMA_VERSION) return { error: 'This backup was made by a newer version of the workspace. Update this copy first.' };
  for (const key of COLLECTION_NAMES) {
    if (raw.workspace[key] != null && !Array.isArray(raw.workspace[key]))
      return { error: `The backup’s ${COLLECTIONS[key].label[1]} are damaged, so nothing was restored.` };
  }
  // Older backups don't have the newer parts (prompts…): those are left as they are when restoring.
  const missing = COLLECTION_NAMES.filter((key) => COLLECTIONS[key].since > versionOf(raw.workspace) && raw.workspace[key] == null);
  const { data: ws } = openWorkspace(raw.workspace);
  const { creators, templates, events } = ws;
  if (creators.some((c) => !c || typeof c.id !== 'string' || typeof c.firstName !== 'string'))
    return { error: 'Some creators in the backup are damaged, so nothing was restored.' };
  if (templates.some((t) => !t || typeof t.id !== 'string' || typeof t.title !== 'string' || typeof t.body !== 'string'))
    return { error: 'Some templates in the backup are damaged, so nothing was restored.' };
  if (events.some((e) => !e || typeof e.id !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(String(e.date))))
    return { error: 'Some calendar items in the backup are damaged, so nothing was restored.' };
  for (const key of COLLECTION_NAMES) {
    if (ws[key].some((item) => !item || typeof item.id !== 'string'))
      return { error: `Some ${COLLECTIONS[key].label[1]} in the backup are damaged, so nothing was restored.` };
  }
  if (ws.prompts.some((p) => typeof p.title !== 'string' || typeof p.body !== 'string'))
    return { error: 'Some prompts in the backup are damaged, so nothing was restored.' };
  if ([...ws.workflows, ...ws.workflowRuns].some((w) => typeof w.title !== 'string' || !Array.isArray(w.steps)))
    return { error: 'Some workflows in the backup are damaged, so nothing was restored.' };

  return {
    backup: {
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '',
      workspace: ws,
      appearance: objectOrNull(raw.appearance),
      calendarPrefs: objectOrNull(raw.calendarPrefs),
      uiPrefs: objectOrNull(raw.uiPrefs),
      missing,
    },
  };
}

/**
 * Reads any file the workspace can be restored from: a downloaded backup, or one of the copies kept in
 * workspace-data/history (those hold the browser's saved items, encrypted when a password was set).
 * Returns { backup } or { error }.
 */
export async function openBackupFile(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    return { error: NOT_A_BACKUP };
  }
  if (raw?.app !== BACKUP_APP || raw.format !== 'browser-storage' || !raw.data) return parseBackup(text);
  const item = (key) => {
    try {
      return JSON.parse(raw.data[key] || 'null');
    } catch {
      return null;
    }
  };
  let workspace = item(WORKSPACE_KEY);
  if (isEncrypted(workspace)) {
    workspace = await decryptStored(workspace);
    if (!workspace) return { error: 'This copy is protected with a password that isn’t the one in use now, so it can’t be opened here. Nothing was changed.' };
  }
  if (!workspace) return { error: 'This copy has no workspace data in it. Nothing was changed.' };
  return parseBackup(
    JSON.stringify({
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      exportedAt: raw.savedAt,
      workspace,
      appearance: item(APPEARANCE_KEY),
      calendarPrefs: item(CALENDAR_PREFS_KEY),
      uiPrefs: item(UI_PREFS_KEY),
    }),
  );
}

async function write(backup) {
  const put = (key, value) => (value == null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)));
  put(APPEARANCE_KEY, backup.appearance);
  put(CALENDAR_PREFS_KEY, backup.calendarPrefs);
  if (backup.uiPrefs) put(UI_PREFS_KEY, backup.uiPrefs);
  await writePrivate(WORKSPACE_KEY, backup.workspace); // encrypted when a password is set
}

/**
 * Replaces everything in this browser with the backup.
 * First keeps a safety copy of what's here now so the restore can be undone. If there's no
 * room for that copy, it stops with error code NO_SAFETY_COPY unless `requireSafetyCopy` is false.
 */
export const restoreBackup = (backup, options) => exclusive(() => replaceWith(backup, options));
async function replaceWith(chosen, { requireSafetyCopy = true, now = new Date() } = {}) {
  const current = collectBackup(now);
  const backup = { ...chosen, workspace: { ...chosen.workspace } };
  if (chosen.missing?.length) {
    chosen.missing.forEach((name) => (backup.workspace[name] = current.workspace[name]));
    backup.workspace.settings = { ...current.workspace.settings, ...chosen.workspace.settings };
  }
  if (current.unreadable) {
    // What's here can't be read, so the safety copy is the file itself.
    if (!(await snapshotFile('before-restore').catch(() => false))) throw new Error('Couldn’t keep a copy of the current file, so nothing was changed. Try again.');
    await write(backup);
    return;
  }
  try {
    await writePrivate(SAFETY_COPY_KEY, current);
  } catch {
    if (requireSafetyCopy) {
      const err = new Error('There isn’t room in this browser to keep a safety copy of your current data.');
      err.code = 'NO_SAFETY_COPY';
      throw err;
    }
  }
  try {
    await write(backup);
  } catch {
    try {
      await write(current); // put things back the way they were
    } catch {
      /* nothing more we can do */
    }
    throw new Error('There isn’t enough room in this browser to restore this backup. Nothing was changed.');
  }
}

/** When the safety copy from the last restore was taken, or null if there isn't one. */
export function safetyCopyTakenAt() {
  return readPrivate(SAFETY_COPY_KEY)?.exportedAt || null;
}

/** Puts back the data from before the last restore. */
export const undoRestore = () => exclusive(putBackSafetyCopy);
async function putBackSafetyCopy() {
  const copy = readPrivate(SAFETY_COPY_KEY);
  if (!copy?.workspace) return false;
  await write(copy);
  await writePrivate(SAFETY_COPY_KEY, null);
  return true;
}

export const lastBackupAt = () => {
  try {
    return localStorage.getItem(LAST_BACKUP_KEY);
  } catch {
    return null;
  }
};
export const markBackedUp = (now = new Date()) => {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, now.toISOString());
  } catch {
    /* not critical */
  }
};

/** True when there's something worth saving and no backup in the last week. */
export function needsBackup({ hasData, lastBackup, now = new Date() }) {
  if (!hasData) return false;
  if (!lastBackup) return true;
  return now.getTime() - new Date(lastBackup).getTime() > BACKUP_EVERY_DAYS * 86_400_000;
}

/** "Never", "Today at 3:52 PM", "Yesterday" or "Nov 2 (9 days ago)" */
export function describeWhen(iso, now = new Date()) {
  if (!iso) return 'Never';
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return 'Never';
  const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((dayStart(now) - dayStart(at)) / 86_400_000);
  if (days <= 0) return `Today at ${at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  if (days === 1) return 'Yesterday';
  return `${at.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} (${days} days ago)`;
}
