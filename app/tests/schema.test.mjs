// The versioned workspace: updating old data, keeping what isn't recognised, and combining two windows' changes.
import { check, finish, fakeStorage } from './helpers.mjs';

const { store } = fakeStorage();
const schema = await import('../src/schema.js');
const { mergeWorkspaces } = await import('../src/merge.js');
const s = await import('../src/storage.js');
const b = await import('../src/backup.js');
const WS = s.WORKSPACE_KEY;

// ---- updating data saved by the previous version ----
const old = {
  creators: [{ id: 'c1', firstName: 'Ana', custom: 'kept' }],
  templates: [{ id: 'tpl-intro', title: 'Intro', body: 'My own words' }],
  events: [{ id: 'e1', date: '2026-11-13', title: 'Call' }],
  somethingElse: { from: 'another version' },
};
const frozen = JSON.stringify(old);
const opened = schema.openWorkspace(old);
check('old data is version 1', [opened.from, opened.migrated, opened.data.schemaVersion], [1, true, schema.SCHEMA_VERSION]);
check('records are untouched by the update', [opened.data.creators, opened.data.templates, opened.data.events], [old.creators, old.templates, old.events]);
check('unknown parts are kept', opened.data.somethingElse, old.somethingElse);
check('new lists start empty', [opened.data.prompts, opened.data.workflows, opened.data.workflowRuns], [[], [], []]);
check('the original object is not changed', JSON.stringify(old), frozen);
check('updating twice changes nothing more', schema.openWorkspace(opened.data).migrated, false);
const refuses = (name, raw) => {
  let message = '';
  try {
    schema.openWorkspace(raw);
  } catch (err) {
    message = err.message;
  }
  check(`refuses ${name}`, message.length > 0, true);
};
refuses('data from a newer version', { schemaVersion: 99, creators: [] });
refuses('a damaged list', { creators: { oops: true } });
refuses('something that is not a workspace', [1, 2]);

// ---- saving keeps everything ----
store.set(WS, JSON.stringify(old));
await s.saveRecord('creator', { id: 'c2', firstName: 'Ben' });
let saved = JSON.parse(store.get(WS));
check('first save updates the schema', saved.schemaVersion, schema.SCHEMA_VERSION);
check('…and keeps existing records and unknown parts', [saved.creators.map((c) => c.id), saved.templates[0].body, saved.somethingElse.from], [['c2', 'c1'], 'My own words', 'another version']);
await s.updateWorkspace((data) => s.putRecords(data, 'prompts', [{ id: 'p1', title: 'P', body: 'x' }]));
await s.saveRecord('event', { id: 'e2', date: '2026-11-14' });
saved = JSON.parse(store.get(WS));
check('saving a calendar item keeps the prompts', saved.prompts.map((p) => p.id), ['p1']);
let stopped = '';
await s.updateWorkspace((data) => {
  data.creators = [];
  throw new Error('halfway');
}).catch((err) => (stopped = err.message));
check('a failed change saves nothing', [stopped, JSON.parse(store.get(WS)).creators.length], ['halfway', 2]);
await Promise.all(['a', 'b', 'c', 'd'].map((id) => s.saveRecord('prompt', { id, title: id, body: '' })));
check('saves at the same time all land', JSON.parse(store.get(WS)).prompts.length, 5);

// ---- editing something that changed meanwhile ----
const base = { id: 'c1', firstName: 'Ana', custom: 'kept' };
await s.saveRecord('creator', { ...base, firstName: 'Anna' }, { base });
let refused = '';
await s.saveRecord('creator', { ...base, firstName: 'Anabel' }, { base }).catch((err) => (refused = err.message));
check('an out-of-date edit is refused', [refused.includes('another window'), JSON.parse(store.get(WS)).creators.find((c) => c.id === 'c1').firstName], [true, 'Anna']);

// ---- damaged text is never written over ----
store.set(WS, '{"creators": [');
let damaged = '';
await s.saveRecord('creator', { id: 'z', firstName: 'Z' }).catch((err) => (damaged = err.message));
check('damaged data is not overwritten', [damaged.includes('damaged'), store.get(WS)], [true, '{"creators": [']);

// ---- combining two windows ----
const start = {
  creators: [{ id: 'a', firstName: 'Ana', notes: '', history: ['2026-01-01 | added'] }, { id: 'b', firstName: 'Ben' }, { id: 'gone', firstName: 'Old' }],
  prompts: [{ id: 'p', title: 'T', useCount: 2, usageByDay: { d1: 2 }, lastUsedAt: '2026-01-01' }],
  settings: { one: 1 },
};
const copy = (value) => structuredClone(value);
const mine = copy(start);
mine.creators[0].notes = 'mine';
mine.creators[0].history.unshift('2026-01-03 | mine');
mine.creators.unshift({ id: 'new-here', firstName: 'N1' });
mine.creators = mine.creators.filter((c) => c.id !== 'gone');
Object.assign(mine.prompts[0], { useCount: 3, usageByDay: { d1: 3 }, lastUsedAt: '2026-01-05' });
const theirs = copy(start);
theirs.creators[0].firstName = 'Anna';
theirs.creators[0].history.unshift('2026-01-02 | theirs');
theirs.creators[1].firstName = 'Benny';
theirs.creators.unshift({ id: 'new-there', firstName: 'N2' });
Object.assign(theirs.prompts[0], { useCount: 4, usageByDay: { d1: 3, d2: 1 }, lastUsedAt: '2026-01-04' });
theirs.settings.two = 2;
const { merged, conflicts } = mergeWorkspaces(start, mine, theirs);
check('both windows’ new creators are kept, deleted ones stay deleted', merged.creators.map((c) => c.id), ['new-here', 'new-there', 'a', 'b']);
check('changes to different fields of one creator are combined', [merged.creators[2].firstName, merged.creators[2].notes], ['Anna', 'mine']);
check('activity history has both, newest first', merged.creators[2].history.map((h) => h.slice(13)), ['mine', 'theirs', 'added']);
check('use counts never go down', [merged.prompts[0].useCount, merged.prompts[0].usageByDay, merged.prompts[0].lastUsedAt], [4, { d1: 3, d2: 1 }, '2026-01-05']);
check('settings are combined', merged.settings, { one: 1, two: 2 });
check('nothing clashed', conflicts, []);
const clash = mergeWorkspaces(start, { ...start, creators: [{ ...start.creators[1], firstName: 'B1' }] }, { ...start, creators: [{ ...start.creators[1], firstName: 'B2' }] });
check('a real clash keeps the saved version and reports it', [clash.merged.creators[0].firstName, clash.conflicts], ['B2', [{ collection: 'creators', id: 'b', field: 'firstName' }]]);
const edited = mergeWorkspaces(start, { ...start, creators: start.creators.slice(1) }, { ...start, creators: [{ ...start.creators[0], firstName: 'Edited' }, ...start.creators.slice(1)] });
check('deleted here but edited there: kept', edited.merged.creators[0].firstName, 'Edited');

// ---- backups carry the new parts; old backups still restore ----
store.clear();
await s.updateWorkspace((data) => {
  s.putRecords(data, 'creators', [{ id: 'c1', firstName: 'Ana' }]);
  s.putRecords(data, 'prompts', [{ id: 'p1', title: 'Pitch', body: 'Hi {{firstName}}' }]);
  s.putRecords(data, 'promptVersions', [{ id: 'v1', promptId: 'p1' }]);
  s.putRecords(data, 'workflowRuns', [{ id: 'r1', title: 'Run', steps: [] }]);
  data.settings.starters = { prompts: ['p1'] };
});
store.set('my-digital-crib-os:ui-prefs:v1', JSON.stringify({ favorites: ['prompt-library'] }));
const full = JSON.stringify(b.collectBackup());
store.clear();
await b.restoreBackup(b.parseBackup(full).backup);
saved = JSON.parse(store.get(WS));
check('prompts, versions, runs and settings survive a backup', [saved.prompts[0].body, saved.promptVersions.length, saved.workflowRuns.length, saved.settings.starters.prompts], ['Hi {{firstName}}', 1, 1, ['p1']]);
check('favorites survive a backup', JSON.parse(store.get('my-digital-crib-os:ui-prefs:v1')).favorites, ['prompt-library']);
const before = b.parseBackup(JSON.stringify({ app: b.BACKUP_APP, version: 1, workspace: { creators: [{ id: 'o', firstName: 'Olga' }] } })).backup;
check('an old backup says what it doesn’t have', before.missing.includes('prompts'), true);
await b.restoreBackup(before);
saved = JSON.parse(store.get(WS));
check('restoring an old backup keeps the prompts', [saved.creators.map((c) => c.id), saved.prompts.length, saved.settings.starters.prompts], [['o'], 1, ['p1']]);
await b.undoRestore();
check('…and can be undone', JSON.parse(store.get(WS)).creators.map((c) => c.id), ['c1']);
check('rejects damaged prompts', typeof b.parseBackup(JSON.stringify({ app: b.BACKUP_APP, version: 2, workspace: { schemaVersion: 2, prompts: [{ id: 'p' }] } })).error, 'string');

// ---- recovery: the copies kept in workspace-data/history can be restored ----
const historyFile = (workspace) => JSON.stringify({ app: b.BACKUP_APP, format: 'browser-storage', version: 1, savedAt: '2026-11-20T00:00:00Z', data: { [WS]: JSON.stringify(workspace) } });
const recovered = await b.openBackupFile(historyFile(old));
check('a copy from before the update opens', [recovered.backup.workspace.creators[0].custom, recovered.backup.exportedAt], ['kept', '2026-11-20T00:00:00Z']);
await s.enablePassword('correct horse');
const locked = historyFile(JSON.parse(store.get(WS)));
check('an encrypted copy opens with the password in use', (await b.openBackupFile(locked)).backup.workspace.creators[0].id, 'c1');
check('prompts are encrypted too', store.get(WS).includes('firstName'), false);
await s.disablePassword('correct horse');
check('…and not without it', typeof (await b.openBackupFile(locked)).error, 'string');
store.set(WS, 'not json');
check('damaged data: says so instead of crashing', b.collectBackup().unreadable?.length > 0 || b.collectBackup().workspace.creators.length === 0, true);

finish();
