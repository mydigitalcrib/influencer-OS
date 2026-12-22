// What a file would change, worked out without changing anything. Every row ends up as one item:
//   new     - nothing like it is saved
//   update  - it matches a saved record, and these details are missing or different
//   review  - it looks like something saved, but that isn't certain: Isabelle decides
//   same / skip / error - nothing to do, left out on purpose, or can't be imported (with the reason)
import { extrasOf, getAt, headersOf, usesHeader, readItems, readValue, findCreator, setAt } from './types.js';
import { fullName } from '../talent/model.js';
import { squash } from './read.js';

const itemsText = (items) => (items || []).map((i) => `${i.qty || 1} × ${i.item}${i.detail ? ` (${i.detail})` : ''}`).join(', ');
const isBlank = (value) => value === '' || value == null || (Array.isArray(value) && !value.length);
/** How a value reads on the screen. */
function shown(column, value, data) {
  if (isBlank(value)) return '';
  if (column.kind === 'items') return itemsText(value);
  if (column.kind === 'creator') return fullName(data.creators.find((c) => c.id === value) || {}) || value;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return column.kind === 'count' ? Number(value).toLocaleString('en-US') : String(value);
}
const alike = (column, a, b) => {
  if (column.kind === 'items') return itemsText(a) === itemsText(b);
  if (['count', 'amount', 'percent'].includes(column.kind)) return !isBlank(a) && Number(a) === Number(b);
  return String(a ?? '').trim() === String(b ?? '').trim();
};

/** One detail that would change, and whether it starts ticked. */
export function fieldOf(column, record, value, data, { isNew = false, stale = false } = {}) {
  const before = getAt(record, column.key);
  const careful = !!column.careful?.(value);
  const blank = isBlank(before);
  return { key: column.key, label: column.label, before, value, from: isNew ? '' : shown(column, before, data), to: shown(column, value, data), blank, careful, on: !careful && !stale && (isNew || blank || !!column.fresh) };
}

function fieldsFor(type, record, values, data, { isNew, stale, notes }) {
  const fields = [];
  for (const column of type.columns) {
    const value = values[column.key];
    if (value === undefined || column.lookup || (column.onlyBlank && !isNew && !isBlank(getAt(record, column.key))) || (!isNew && alike(column, getAt(record, column.key), value))) continue;
    if (column.newOnly && !isNew) {
      if (notes && !isBlank(getAt(record, column.key))) notes.push(`Your own ${column.label.toLowerCase()} stay as they are`);
      continue;
    }
    const field = fieldOf(column, record, value, data, { isNew, stale });
    if (column.kind === 'amount') Object.assign(field, { from: field.from && `${field.from} ${record.currency}`, to: `${field.to} ${values.currency}` });
    fields.push(field);
  }
  return fields;
}

const ignoredIn = (type, table) => table.headers.filter((h) => !usesHeader(type, h) && squash(h) !== 'type');

/** Reads one row into { values, notes }. What can't be understood is left out and said, never guessed. */
function readRow(type, table, row, data) {
  const known = headersOf(type);
  const values = {};
  const notes = [];
  const usedFrom = new Map(); // which column of the file gave each detail
  for (const header of table.headers) {
    const column = known.get(squash(header));
    const raw = row.values.get(header) || '';
    if (!column || !raw.trim() || values[column.key] !== undefined) continue;
    if (column.kind === 'creator' && data) {
      const { creator, why } = findCreator(raw, data.creators);
      if (creator) values[column.key] = creator.id;
      else {
        notes.push(why);
        values.unknownCreator = why; // so a row about someone else never lands on the wrong deal
      }
      continue;
    }
    if (column.kind === 'items') {
      values[column.key] = readItems(raw);
      continue;
    }
    const { value, problem } = readValue(column, raw);
    if (problem) notes.push(`${column.label}: “${raw.slice(0, 60)}” ${problem}, so it’s left out`);
    else {
      values[column.key] = value;
      usedFrom.set(column.key, header);
    }
  }
  for (const { column, label, header } of extrasOf(type, table.headers)) {
    const raw = (row.values.get(header) || '').trim();
    if (!raw || usedFrom.get(column.key) === header) continue;
    values[column.key] = [values[column.key], `${label}: ${raw}`].filter(Boolean).join('\n');
  }
  return { values, notes };
}

/**
 * Checks the shape of a file on its own, without the workspace (scripts/check-import.mjs). Says where the problems are,
 * never what the cells say.
 */
export function checkTable(type, table) {
  const known = headersOf(type);
  const ignored = ignoredIn(type, table);
  const columns = table.headers.map((h) => known.get(squash(h))).filter(Boolean);
  if (!columns.length) return { problems: [`None of the columns are the ones for ${type.id}.`], ignored };
  const problems = [];
  for (const row of table.rows) {
    const { values, notes } = readRow(type, table, row, null);
    const missing = type.columns.filter((c) => c.required && values[c.key] === undefined && !notes.some((n) => n.startsWith(`${c.label}:`)));
    for (const text of [...missing.map((c) => `${c.label} is missing`), ...notes.map((n) => n.replace(/“[^”]*” /, '').replace(', so it’s left out', ''))]) problems.push(`Line ${row.line}: ${text}`);
  }
  return { problems, ignored };
}

/** A copy whose lists can be changed without touching the saved ones (records themselves are never edited in place). */
export const sandboxOf = (data) => Object.fromEntries(Object.entries(data).map(([key, value]) => [key, Array.isArray(value) ? [...value] : value]));

export const chosen = (item, ticks = {}) => item.fields.filter((f) => f.fixed || (ticks[f.key] ?? f.on));

/** The record as it would be saved. */
export function buildRecord(type, item, fields, current) {
  let record = current ? { ...current } : { ...structuredClone(type.empty()), ...item.start, id: crypto.randomUUID() };
  for (const f of fields) record = setAt(record, f.key, f.value);
  if (item.tied && (!current || fields.some((f) => item.tied.by.includes(f.key)))) Object.assign(record, item.tied.set);
  return record;
}

/** { items, ignored (columns nobody knows), problem } */
export function planFile(type, table, data) {
  const known = headersOf(type);
  const ignored = ignoredIn(type, table);
  if (type.plan) {
    const items = type.plan(table, data, { fields: (column, record, value) => fieldOf(column, record, value, data) });
    const whole = items.length === 1 && items[0].kind === 'error' && items[0].title === items[0].why;
    return { items: whole ? [] : items.map((item, i) => ({ notes: [], detail: '', ...item, key: String(i) })), ignored, problem: whole ? items[0].why : '' };
  }
  if (!table.headers.some((h) => known.has(squash(h)))) return { items: [], ignored, problem: `None of the columns are the ones for ${type.label.toLowerCase()}. Choose another kind of file, or compare it with the template.` };

  const trial = sandboxOf(data); // where every row is tried out, so a problem shows up now and not while saving
  const seen = new Map();
  const items = table.rows.map((row, i) => {
    const { values, notes } = readRow(type, table, row, data);
    const base = { key: String(i), line: row.line, notes, fields: [], values };
    const describe = (record) => ({ title: type.title(values, record, data) || `Line ${row.line}`, detail: type.detail(values, record, data) || '' });
    const missing = type.columns.find((c) => c.required && c.lookup && values[c.key] === undefined);
    const stop = (kind, why, record) => ({ ...base, kind, why, ...describe(record) });
    if (missing) return stop('error', notes.length ? notes.splice(0).join('. ') : `${missing.label} is missing`);
    const found = type.find(values, data);
    if (found.error) return stop('error', found.error);
    if (found.skip) return stop('skip', found.skip);
    const twin = found.record?.id || type.sameRow(values);
    if (twin && seen.has(twin)) return stop('skip', `Repeated: it’s also on line ${seen.get(twin)}`, found.record);
    if (twin) seen.set(twin, row.line);
    if (found.note) notes.push(found.note);

    const record = found.record || null;
    const set = type.prepare?.(values, record, notes) || {};
    const tied = Object.keys(set).length ? { by: ['initialOffer', 'asking', 'counter', 'agreed'], set } : null;
    const item = { ...base, ...describe(record), kind: record ? 'update' : found.review ? 'review' : 'new', why: found.why || '', existing: record, start: found.start || {}, tied };
    const blankRecord = { ...type.empty(), ...item.start };
    item.fields = fieldsFor(type, record || blankRecord, values, data, { isNew: !record, stale: found.stale, notes });
    if (!record && set.currency) item.fields.push({ key: 'currency', label: 'Currency', before: '', value: set.currency, from: '', to: set.currency, on: true, fixed: true });
    if (found.review) {
      if (found.why?.includes(values.unknownCreator)) notes.splice(notes.indexOf(values.unknownCreator), 1);
      item.like = found.review;
      item.likeTitle = type.title({}, found.review, data);
      item.sameFields = fieldsFor(type, found.review, values, data, { isNew: false });
    }
    if (record && !item.fields.length) return { ...item, kind: 'same' };
    if (!record) {
      const needed = type.columns.find((c) => c.required && values[c.key] === undefined);
      if (needed) return { ...item, kind: 'error', why: `${needed.label} is missing` };
    }
    if (item.kind !== 'review') {
      try {
        type.save(trial, buildRecord(type, item, chosen(item), record && trial[homeOf(type)].find((r) => r.id === record.id)), record ? trial[homeOf(type)].find((r) => r.id === record.id) : undefined);
      } catch (err) {
        return { ...item, kind: 'error', why: err.message };
      }
    }
    return item;
  });
  return { items, ignored, problem: '' };
}

const HOMES = { 'creator-discovery': 'creators', 'brand-research': 'brands', 'apollo-contacts': 'contacts', 'gmail-updates': 'threads', 'deal-updates': 'deals', 'campaign-updates': 'deliverables', analytics: 'analytics', 'trend-reports': 'research' };
/** The list a kind of file saves into. */
export const homeOf = (type) => HOMES[type.id];

/**
 * What to save, from what Isabelle chose. answers: { [key]: { off, as ('new' | 'same', for "review"), ticks } }.
 * `alone` is what each detail said when she looked at it, so a newer change is never overwritten.
 */
export function picksFrom(items, answers = {}) {
  const picks = [];
  for (const item of items) {
    const answer = answers[item.key] || {};
    if (!['new', 'update', 'review'].includes(item.kind) || answer.off || (item.kind === 'review' && !answer.as)) continue;
    const same = item.kind === 'review' && answer.as === 'same';
    const record = same ? item.like : item.existing;
    const source = same ? { ...item, fields: item.sameFields } : item;
    const fields = chosen(source, answer.ticks);
    if (record && !fields.length) continue;
    picks.push({ title: item.title, id: record?.id || '', fields: fields.map(({ key, label, before, value }) => ({ key, label, before, value })), start: item.start || {}, tied: item.tied || null, ready: item.ready || null });
  }
  return picks;
}
