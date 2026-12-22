// Saves the workspace to a file on this computer, so data survives a cleared or different browser.
//
// The app (in the browser) sends every change here; this writes it to
//   workspace-data/workspace.json (next to this app's folder)
// and keeps one dated copy per day in workspace-data/history (the last 30 days).
// Only this app on this computer can use it: requests must come from localhost and carry
// a custom header that other websites can't send.
//
// Every saved value has a fingerprint ("etag"). A window sends the fingerprint of the version it started
// from; if the file has moved on since, nothing is overwritten and the window gets the newer version (409).

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { importFolder } from './importFolder.js';

const APP_ROOT = fileURLToPath(new URL('..', import.meta.url));
export const DATA_DIR = process.env.ORVANE_DATA_DIR || path.resolve(APP_ROOT, '..', 'workspace-data');
/** The import folders sit next to workspace-data (inside the data folder when testing). */
const imports = importFolder(process.env.ORVANE_DATA_DIR || path.resolve(APP_ROOT, '..'));
const FILE = path.join(DATA_DIR, 'workspace.json');
const HISTORY_DIR = path.join(DATA_DIR, 'history');
const KEEP_DAYS = 30;
const PREFIX = 'influencer-os:';
const MAX_BODY = 25 * 1024 * 1024;

const HISTORY_NAME = /^(workspace|browser-copy)-[\w-]+\.json$/;

const etagOf = (text) => (typeof text === 'string' ? crypto.createHash('sha256').update(text).digest('hex').slice(0, 20) : null);
const etagsOf = (data) => Object.fromEntries(Object.entries(data).map(([key, value]) => [key, etagOf(value)]));
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-');

function readFile() {
  let text;
  try {
    text = fs.readFileSync(FILE, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return { data: {} };
    throw err; // busy right now: the app keeps the change and tries again
  }
  try {
    const parsed = JSON.parse(text);
    if (parsed?.data && typeof parsed.data === 'object') return parsed;
  } catch {
    /* handled below */
  }
  // A damaged file is kept aside rather than overwritten.
  const aside = `${FILE}.damaged-${etagOf(text)}`;
  if (!fs.existsSync(aside)) fs.copyFileSync(FILE, aside);
  return { data: {}, warning: `The data file couldn’t be read and was kept as ${path.basename(aside)}.` };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Writes a temporary file, makes sure it's on disk, then renames it, so a crash never leaves half a file. */
async function writeFileSafely(target, text) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const temp = `${target}.${process.pid}.tmp`;
  for (let attempt = 0; ; attempt++) {
    try {
      const handle = fs.openSync(temp, 'w');
      try {
        fs.writeFileSync(handle, text, 'utf8');
        fs.fsyncSync(handle);
      } finally {
        fs.closeSync(handle);
      }
      fs.renameSync(temp, target);
      return;
    } catch (err) {
      if (attempt >= 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(err.code)) throw err;
      await sleep(150 * (attempt + 1));
    }
  }
}

// One write at a time, so two windows saving together can't mix.
let queue = Promise.resolve();
const oneAtATime = (work) => {
  const run = queue.then(work);
  queue = run.catch(() => {});
  return run;
};

function keepDailyCopy() {
  if (!fs.existsSync(FILE)) return;
  const day = new Date().toISOString().slice(0, 10);
  const copy = path.join(HISTORY_DIR, `workspace-${day}.json`);
  if (fs.existsSync(copy)) return;
  fs.mkdirSync(HISTORY_DIR, { recursive: true });
  fs.copyFileSync(FILE, copy);
  const old = fs
    .readdirSync(HISTORY_DIR)
    .filter((name) => /^workspace-\d{4}-\d{2}-\d{2}\.json$/.test(name))
    .sort()
    .slice(0, -KEEP_DAYS);
  old.forEach((name) => fs.rmSync(path.join(HISTORY_DIR, name), { force: true }));
}

/** An extra copy of the file as it is now (before a schema update). Never tidied away. */
function keepNamedCopy(reason) {
  if (!fs.existsSync(FILE)) return null;
  const name = `workspace-${String(reason).replace(/[^\w-]/g, '').slice(0, 40) || 'copy'}-${stamp()}.json`;
  fs.mkdirSync(HISTORY_DIR, { recursive: true });
  const target = path.join(HISTORY_DIR, name);
  fs.copyFileSync(FILE, target);
  if (etagOf(fs.readFileSync(FILE, 'utf8')) !== etagOf(fs.readFileSync(target, 'utf8'))) throw new Error('The safety copy doesn’t match.');
  return name;
}

const json = (res, status, body) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error('Too large'));
        req.destroy();
      } else chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

/** Only this app, on this computer. */
function allowed(req) {
  if (req.headers['x-orvane-workspace'] !== '1') return false; // other websites can't add this header
  const host = String(req.headers.host || '');
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host)) return false;
  const origin = req.headers.origin;
  if (origin) {
    try {
      if (new URL(origin).host !== host) return false;
    } catch {
      return false;
    }
  }
  return true;
}

async function save({ changes, base }) {
  const data = { ...(readFile().data || {}) };
  const entries = Object.entries(changes).filter(([key, value]) => key.startsWith(PREFIX) && (value === null || typeof value === 'string'));
  const stale = entries.filter(([key, value]) => {
    const now = etagOf(data[key]);
    return now !== (base?.[key] ?? null) && now !== etagOf(value);
  });
  if (stale.length) {
    const body = { conflicts: stale.map(([key]) => key), data: Object.fromEntries(stale.map(([key]) => [key, data[key] ?? null])), etags: etagsOf(data) };
    return { status: 409, body };
  }
  for (const [key, value] of entries) {
    if (value === null) delete data[key];
    else data[key] = value;
  }
  keepDailyCopy();
  const savedAt = new Date().toISOString();
  await writeFileSafely(FILE, JSON.stringify({ app: 'influencer-os', format: 'browser-storage', version: 1, savedAt, data }, null, 1));
  return { status: 200, body: { savedAt, path: FILE, etags: etagsOf(data) } };
}

async function handle(req, res, next) {
  const [url, query = ''] = (req.url || '').split('?');
  const at = url.indexOf('/__workspace/');
  if (at < 0) return next();
  if (!allowed(req)) return json(res, 403, { error: 'Not allowed' });
  const route = `${req.method} ${url.slice(at + '/__workspace/'.length)}`;
  try {
    if (route === 'GET storage') {
      const file = readFile();
      const data = file.data || {};
      return json(res, 200, { path: FILE, savedAt: file.savedAt || null, data, etags: etagsOf(data), warning: file.warning || '' });
    }
    if (route === 'GET etags') return json(res, 200, { etags: etagsOf(readFile().data || {}) });
    if (route === 'PUT storage') {
      const body = JSON.parse(await readBody(req));
      if (!body.changes || typeof body.changes !== 'object') return json(res, 400, { error: 'Nothing to save' });
      const result = await oneAtATime(() => save(body));
      return json(res, result.status, result.body);
    }
    if (route === 'POST browser-copy') {
      // Before a browser's own (different) data is replaced by the file, keep a copy of it.
      const { data } = JSON.parse(await readBody(req));
      const target = path.join(HISTORY_DIR, `browser-copy-${stamp()}.json`);
      await writeFileSafely(target, JSON.stringify({ app: 'influencer-os', format: 'browser-storage', version: 1, savedAt: new Date().toISOString(), data }, null, 1));
      return json(res, 200, { path: target });
    }
    if (route === 'POST snapshot') {
      const { reason } = JSON.parse(await readBody(req));
      return json(res, 200, { name: await oneAtATime(() => keepNamedCopy(reason)) });
    }
    if (route === 'GET history') {
      const names = fs.existsSync(HISTORY_DIR) ? fs.readdirSync(HISTORY_DIR).filter((name) => HISTORY_NAME.test(name)) : [];
      return json(res, 200, { files: names.map((name) => ({ name, size: fs.statSync(path.join(HISTORY_DIR, name)).size })) });
    }
    if (route === 'GET history-file') {
      const name = new URLSearchParams(query).get('name') || '';
      if (!HISTORY_NAME.test(name) || !fs.existsSync(path.join(HISTORY_DIR, name))) return json(res, 404, { error: 'Not found' });
      return json(res, 200, { name, text: fs.readFileSync(path.join(HISTORY_DIR, name), 'utf8') });
    }
    if (route === 'GET imports') return json(res, 200, imports.list());
    if (route === 'POST imports-folders') return json(res, 200, imports.create());
    if (route === 'GET import-file') {
      const ask = new URLSearchParams(query);
      return json(res, 200, imports.read(ask.get('folder'), ask.get('name')));
    }
    if (route === 'POST import-done') return json(res, 200, imports.finish(JSON.parse(await readBody(req))));
    return json(res, 404, { error: 'Unknown' });
  } catch (err) {
    return json(res, err.status || 500, { error: String(err.message || err) });
  }
}

/** Vite plugin: adds the save-to-file endpoints to `npm run dev` and `npm run preview`. */
export function workspaceFileStorage() {
  return {
    name: 'orvane-workspace-file',
    configureServer(server) {
      server.middlewares.use(handle);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handle);
    },
  };
}
