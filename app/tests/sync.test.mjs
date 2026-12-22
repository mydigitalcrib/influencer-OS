// Saving to the file: the real server code on a throwaway folder, with two stand-in browsers talking to it.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { check, finish, makeStorage } from './helpers.mjs';

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'crib-sync-test-'));
process.env.CRIB_DATA_DIR = DIR;
const { workspaceFileStorage } = await import('../server/workspaceFile.js');
let handler;
workspaceFileStorage().configureServer({ middlewares: { use: (fn) => (handler = fn) } });
const server = http.createServer((req, res) => handler(req, res, () => res.writeHead(404).end()));
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/`;
const HEADERS = { 'X-Crib-Workspace': '1' };

const { createFileSync } = await import('../src/fileSync.js');
const { mergeWorkspaces } = await import('../src/merge.js');
const WS = 'my-digital-crib-os:v1';
const LOOK = 'my-digital-crib-os:appearance:v1';
const onDisk = () => JSON.parse(fs.readFileSync(path.join(DIR, 'workspace.json'), 'utf8')).data;
const diskWorkspace = () => JSON.parse(onDisk()[WS]);
const historyFiles = () => (fs.existsSync(path.join(DIR, 'history')) ? fs.readdirSync(path.join(DIR, 'history')) : []);

function browser(existing = makeStorage()) {
  const { storage, store } = existing;
  const events = {};
  const net = { down: false };
  const sync = createFileSync({
    storage,
    target: { addEventListener: (name, fn) => (events[name] = fn) },
    fetchFn: (to, options) => (net.down ? Promise.reject(new Error('offline')) : fetch(url + to, { ...options, cache: undefined, keepalive: false })),
    retryMs: 50,
    delayMs: 5,
  });
  const read = () => JSON.parse(storage.getItem(WS) || '{"creators":[]}');
  const resolveConflict = async ({ base, remote }) => {
    const mine = storage.getItem(WS);
    const { merged, conflicts } = mergeWorkspaces(base && JSON.parse(base), JSON.parse(mine), JSON.parse(remote));
    storage.setItem(WS, JSON.stringify(merged));
    return { conflicts, mine };
  };
  return {
    storage, store, sync, net, events, existing, read,
    start: (handlers = { resolveConflict }) => sync.start(handlers),
    add: (id, extra) => storage.setItem(WS, JSON.stringify({ ...read(), creators: [{ id, ...extra }, ...read().creators] })),
    edit: (id, patch) => storage.setItem(WS, JSON.stringify({ ...read(), creators: read().creators.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
  };
}
const settle = async (...browsers) => {
  for (let i = 0; i < 4; i++) {
    await new Promise((r) => setTimeout(r, 15));
    for (const one of browsers) await one.sync.flush();
  }
};

try {
  // Only this app on this computer
  check('other websites are refused', (await fetch(`${url}__workspace/storage`)).status, 403);

  // First run, then normal saving
  const a = browser();
  a.store.set(WS, JSON.stringify({ creators: [{ id: 'first' }] }));
  await a.start();
  check('first run copies the browser’s data to the file', diskWorkspace().creators.map((c) => c.id), ['first']);
  a.add('two');
  await settle(a);
  check('a change reaches the file', diskWorkspace().creators.map((c) => c.id), ['two', 'first']);
  check('nothing is left marked as unsaved', a.store.has('my-digital-crib-os:unsaved:v1'), false);
  const savedAt = a.sync.getStatus().lastSavedAt;
  a.storage.setItem(WS, a.storage.getItem(WS));
  await settle(a);
  check('saving the same thing again doesn’t rewrite the file', a.sync.getStatus().lastSavedAt, savedAt);

  // Two browsers open at once
  const b = browser();
  await b.start();
  check('a second browser loads from the file', b.read().creators.length, 2);
  a.add('from-a');
  await settle(a);
  b.add('from-b');
  b.edit('first', { notes: 'b' });
  await settle(b);
  check('a window with older data doesn’t overwrite newer records', diskWorkspace().creators.map((c) => c.id).sort(), ['first', 'from-a', 'from-b', 'two']);
  check('…and now has both itself', [b.read().creators.length, b.read().creators.find((c) => c.id === 'first').notes], [4, 'b']);
  let heard = 0;
  a.sync.onExternalChange(() => heard++);
  await a.sync.pickUpNewer();
  check('coming back to the first window picks up the rest', [a.read().creators.length, heard], [4, 1]);

  // The same field changed in both
  a.edit('two', { notes: 'A says' });
  await settle(a);
  b.edit('two', { notes: 'B says' });
  let reported = [];
  b.sync.onExternalChange(({ conflicts }) => (reported = conflicts));
  await settle(b);
  check('same field changed in both: the saved one stays and it’s reported', [diskWorkspace().creators.find((c) => c.id === 'two').notes, reported.map((c) => c.field)], ['A says', ['notes']]);
  const kept = historyFiles().filter((name) => name.startsWith('browser-copy'));
  check('…and the other version is kept in history', kept.length === 1 && fs.readFileSync(path.join(DIR, 'history', kept[0]), 'utf8').includes('B says'), true);

  // Closed before the save went through: not lost next time
  await a.sync.pickUpNewer();
  a.net.down = true;
  a.add('last-second');
  await new Promise((r) => setTimeout(r, 30));
  check('a failed save is reported', a.sync.getStatus().error.length > 0, true);
  const reopened = browser(a.existing);
  await reopened.start();
  check('a change made just before closing reaches the file on reopening', diskWorkspace().creators[0].id, 'last-second');
  a.net.down = false;

  // Can't be combined (e.g. the password changed elsewhere): stop instead of overwriting
  const c = browser();
  await c.start({ resolveConflict: async () => null });
  reopened.add('newer');
  await settle(reopened);
  c.add('stale');
  await settle(c);
  check('when changes can’t be combined, saving pauses and asks for a reload', [c.sync.getStatus().reloadNeeded, diskWorkspace().creators[0].id], [true, 'newer']);

  // Looks: the latest choice wins
  reopened.storage.setItem(LOOK, '"rose"');
  await settle(reopened);
  await b.sync.pickUpNewer();
  b.storage.setItem(LOOK, '"ocean"');
  reopened.storage.setItem(LOOK, '"sage"');
  await settle(b, reopened);
  check('looks don’t block each other', ['"ocean"', '"sage"'].includes(onDisk()[LOOK]), true);

  // Many windows saving at the same moment: the file is always whole
  const put = (id) =>
    fetch(`${url}__workspace/storage`, { method: 'PUT', headers: HEADERS, body: JSON.stringify({ changes: { [`my-digital-crib-os:t${id}`]: 'x'.repeat(50_000) }, base: {} }) });
  const results = await Promise.all(Array.from({ length: 12 }, (_, i) => put(i)));
  check('12 saves at once all land', [results.every((r) => r.ok), Object.keys(onDisk()).filter((k) => /:t\d+$/.test(k)).length], [true, 12]);
  check('no half-written files left behind', fs.readdirSync(DIR).filter((name) => name.endsWith('.tmp')), []);

  // Safety copies and history
  await reopened.sync.snapshot('before-schema-9');
  const snapshots = historyFiles().filter((name) => name.startsWith('workspace-before-schema-9'));
  check('a copy is kept before an update', snapshots.length === 1 && fs.readFileSync(path.join(DIR, 'history', snapshots[0]), 'utf8') === fs.readFileSync(path.join(DIR, 'workspace.json'), 'utf8'), true);
  const listed = await reopened.sync.listHistory();
  check('earlier copies are listed and readable', [listed.length >= 2, JSON.parse(await reopened.sync.readHistory(snapshots[0])).format], [true, 'browser-storage']);
  const outside = await fetch(`${url}__workspace/history-file?name=${encodeURIComponent('../workspace.json')}`, { headers: HEADERS });
  check('only copies in the history folder can be read', outside.status, 404);

  // A damaged file is kept aside
  fs.writeFileSync(path.join(DIR, 'workspace.json'), '{ half a file');
  const damaged = await (await fetch(`${url}__workspace/storage`, { headers: HEADERS })).json();
  check('a damaged file is kept aside, not lost', [damaged.warning.length > 0, fs.readdirSync(DIR).some((name) => name.includes('.damaged-'))], [true, true]);
} finally {
  server.closeAllConnections?.();
  server.close();
  fs.rmSync(DIR, { recursive: true, force: true });
}
finish();
