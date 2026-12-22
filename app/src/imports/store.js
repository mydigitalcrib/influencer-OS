// Saving an import, and undoing it. Used inside updateWorkspace (see ../records.js), always on the latest saved data.
import { changes as crmChanges } from '../crm/store.js';
import { note, put } from '../crm/saving.js';
import { plural } from '../data.js';
import { COLLECTIONS, COLLECTION_NAMES } from '../schema.js';
import { buildRecord, homeOf, sandboxOf } from './plan.js';
import { hashOf } from './read.js';
import { getAt, typeById } from './types.js';

/** How many imports keep what's needed to undo them. Older ones stay in the history, without undo. */
export const KEEP_UNDO = 10;
const KEEP_HISTORY = 300;
const LOGS = ['imports', 'automations', 'automationRuns'];
const QUIET = ['updatedAt', 'createdAt', 'history']; // change by themselves
const text = (value) => JSON.stringify(value ?? null);
const printOf = (record) => hashOf(text(Object.fromEntries(Object.entries(record).filter(([key]) => !QUIET.includes(key)).sort(([a], [b]) => a.localeCompare(b)))));
const nameOf = (record) => record.name || record.subject || record.title || record.publicName || [record.firstName, record.lastName].filter(Boolean).join(' ') || record.campaign || record.brandName || record.item || '';

/** What changed between two versions of the workspace: everything, also what a save brought along (like a new campaign). */
function changesBetween(before, after) {
  const added = [];
  const changed = [];
  for (const name of COLLECTION_NAMES) {
    if (LOGS.includes(name)) continue;
    const old = new Map(before[name].map((record) => [record.id, record]));
    for (const record of after[name]) {
      const was = old.get(record.id);
      if (!was) added.push({ in: name, id: record.id, print: printOf(record) });
      else if (was !== record) {
        const keys = [...new Set([...Object.keys(was), ...Object.keys(record)])].filter((key) => !QUIET.includes(key) && text(was[key]) !== text(record[key]));
        if (keys.length) changed.push({ in: name, id: record.id, fields: keys.map((key) => ({ key, from: was[key] ?? null, had: key in was, to: record[key] ?? null })) });
      }
    }
  }
  return { added, changed };
}

/** Writes down an import, with how to undo it. */
function logImport(data, before, { file, type, automationId = '', left = [], failed = [], counts }) {
  const record = put(data, 'imports', {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    file: file.name,
    hash: file.hash,
    type,
    automationId,
    ...counts,
    missed: left.length + failed.length,
    reasons: [...failed, ...left].slice(0, 50), // why those rows weren't imported
    undo: changesBetween(before, data),
    undoneAt: '',
  });
  data.imports = data.imports.slice(0, KEEP_HISTORY).map((entry, i) => (i >= KEEP_UNDO && entry.undo ? { ...entry, undo: null } : entry));
  return record;
}

/** The ids every record points to, apart from its own. */
function pointedTo(data, gone) {
  const ids = new Set();
  for (const name of COLLECTION_NAMES) {
    if (LOGS.includes(name)) continue;
    for (const record of data[name]) if (!gone.has(record.id)) for (const id of text({ ...record, id: '' }).match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f-]{22}/g) || []) ids.add(id);
  }
  return ids;
}

export const importChanges = {
  /** left: the rows that weren't imported, as { title, why }. picks come from picksFrom (plan.js). One row that can't be saved never stops the others, and leaves nothing half done. */
  importFile(data, { type: typeId, file, picks, left = [], automationId = '' }) {
    const type = typeById(typeId);
    if (!picks.length) throw new Error('Nothing is ticked, so there’s nothing to import.');
    const before = sandboxOf(data);
    const failed = [];
    let added = 0;
    let updated = 0;
    for (const pick of picks) {
      const step = sandboxOf(data);
      try {
        if (type.add && !pick.id) {
          type.add(data, pick);
          added++;
          continue;
        }
        const current = pick.id ? data[homeOf(type)].find((r) => r.id === pick.id) : undefined;
        if (pick.id && !current) throw new Error('It was deleted since you opened the file');
        const fields = current ? pick.fields.filter((f) => text(getAt(type.view ? type.view(current) : current, f.key)) === text(f.before)) : pick.fields;
        const moved = pick.fields.filter((f) => !fields.includes(f));
        if (moved.length) failed.push({ title: pick.title, why: `${moved.map((f) => f.label).join(', ')} changed since you opened the file, so what you have was kept` });
        if (current && !fields.length) continue;
        if (type.change && current) type.change(data, current, Object.fromEntries(fields.map((f) => [f.key, f.value])));
        else {
          const record = buildRecord(type, pick, fields, current);
          type.save(data, Array.isArray(record.history) ? note(record, `From the file “${file.name}”`) : record, current);
        }
        if (current) updated++;
        else added++;
      } catch (err) {
        Object.assign(data, step);
        failed.push({ title: pick.title, why: err.message });
      }
    }
    if (!added && !updated) throw new Error(`Nothing was saved. ${failed[0] ? `${failed[0].title}: ${failed[0].why}` : ''}`);
    return { ...logImport(data, before, { file, type: typeId, automationId, left, failed, counts: { added, updated } }), failed };
  },

  /** The contacts window has its own way of choosing (see crm/contactImport.js); this adds the history and undo. */
  importContactsFile(data, result, { file, automationId = '' }) {
    const before = sandboxOf(data);
    const done = crmChanges.importContacts(data, result);
    if (done.added || done.updated || done.brands) logImport(data, before, { file, type: 'apollo-contacts', automationId, counts: { added: done.added, updated: done.updated, brands: done.brands } });
    return done;
  },

  /** Puts back what an import changed. Anything touched since, or used by something else, stays as it is. */
  undoImport(data, id) {
    const entry = data.imports.find((i) => i.id === id);
    if (!entry?.undo || entry.undoneAt) throw new Error('This import can’t be undone any more.');
    const kept = [];
    let restored = 0;
    for (const { in: name, id: recordId, fields } of entry.undo.changed) {
      const record = data[name].find((r) => r.id === recordId);
      if (!record) continue;
      const back = fields.filter((f) => text(record[f.key]) === text(f.to));
      if (back.length < fields.length) kept.push(`${nameOf(record) || COLLECTIONS[name].label[0]}: changed since`);
      if (!back.length) continue;
      const next = { ...record };
      for (const f of back) {
        if (f.had) next[f.key] = f.from;
        else delete next[f.key];
      }
      put(data, name, Array.isArray(next.history) ? note(next, `Import of “${entry.file}” undone`) : next);
      restored++;
    }
    const gone = new Map();
    for (const { in: name, id: recordId, print } of entry.undo.added) {
      const record = data[name].find((r) => r.id === recordId);
      if (!record) continue;
      if (printOf(record) === print) gone.set(recordId, { name, record });
      else kept.push(`${nameOf(record) || COLLECTIONS[name].label[0]}: changed since`);
    }
    for (let again = true; again; ) {
      again = false;
      const used = pointedTo(data, gone);
      for (const [recordId, { name, record }] of gone)
        if (used.has(recordId)) {
          gone.delete(recordId);
          kept.push(`${nameOf(record) || COLLECTIONS[name].label[0]}: something else uses it`);
          again = true;
        }
    }
    for (const name of COLLECTION_NAMES) if (data[name].some((r) => gone.has(r.id))) data[name] = data[name].filter((r) => !gone.has(r.id));
    const at = new Date().toISOString();
    data.imports = data.imports.map((i) => (i.id === id ? { ...i, undo: null, undoneAt: at, updatedAt: at, kept: kept.slice(0, 50) } : i));
    return { removed: gone.size, restored, kept };
  },
};

/** "3 added, 2 updated" */
export const countsText = (i) => [i.added && `${i.added} added`, i.updated && `${i.updated} updated`, i.brands && `${plural(i.brands, 'brand')} added`].filter(Boolean).join(', ') || 'Nothing saved';
/** An earlier import of the very same file, if it wasn't undone. */
export const importedBefore = (hash, imports) => imports.find((i) => i.hash === hash && !i.undoneAt);
