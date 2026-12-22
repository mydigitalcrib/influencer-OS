// Combines two versions of the workspace that were changed separately (two windows, two browsers).
// `base` is what both started from. Records are matched by id; each side's changes are kept, field by field.
// Only when both sides changed the same field differently is there a conflict: the version already in the
// file (`remote`) is kept, and the caller keeps a copy of the other one.

const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const isRecordList = (value) => Array.isArray(value) && value.every((item) => isObject(item) && typeof item.id === 'string');
const isTextList = (value) => Array.isArray(value) && value.every((item) => typeof item === 'string');

const LATEST = new Set(['updatedAt', 'lastUsedAt']); // keep the later date
const COUNTERS = new Set(['useCount', 'usageByDay']); // keep the larger (tabs of one browser share changes, so adding would count twice)

function mergeValue(key, base, local, remote, conflict) {
  if (same(local, remote) || same(local, base)) return remote;
  if (same(remote, base)) return local;
  if (LATEST.has(key)) return String(local || '') > String(remote || '') ? local : remote;
  if (typeof local === 'number' && typeof remote === 'number' && COUNTERS.has(key)) return Math.max(local, remote);
  if (isTextList(local) && isTextList(remote)) {
    const before = isTextList(base) ? base : [];
    const merged = [
      ...local.filter((item) => !before.includes(item) && !remote.includes(item)),
      ...remote.filter((item) => local.includes(item) || !before.includes(item)),
    ];
    return key === 'history' ? merged.sort().reverse().slice(0, 100) : merged; // history lines start with their date
  }
  if (isRecordList(local) && isRecordList(remote)) return mergeRecords(isRecordList(base) ? base : [], local, remote, conflict);
  if (isObject(local) && isObject(remote)) return mergeObject(isObject(base) ? base : {}, local, remote, conflict, COUNTERS.has(key) ? key : '');
  conflict(key);
  return remote;
}

function mergeObject(base, local, remote, conflict, counterKey = '') {
  const merged = {};
  for (const key of new Set([...Object.keys(remote), ...Object.keys(local)])) {
    const value = mergeValue(counterKey || key, base[key], local[key], remote[key], () => conflict(key));
    if (value !== undefined) merged[key] = value;
  }
  return merged;
}

function mergeRecords(base, local, remote, conflict) {
  const byId = (list) => new Map(list.map((item) => [item.id, item]));
  const [b, l, r] = [byId(base), byId(local), byId(remote)];
  const result = [];
  for (const theirs of remote) {
    const mine = l.get(theirs.id);
    const before = b.get(theirs.id);
    if (!mine) {
      // Deleted here: stays deleted, unless the other side changed it since (or added it).
      if (!before || !same(before, theirs)) result.push(theirs);
    } else result.push(same(mine, theirs) ? theirs : mergeObject(before || {}, mine, theirs, (field) => conflict(theirs.id, field)));
  }
  const first = [];
  let leading = true;
  for (const mine of local) {
    if (r.has(mine.id)) {
      leading = false;
      continue;
    }
    // Not in the file: new here, or deleted there. Keep it if it's new or was changed here.
    if (b.has(mine.id) && same(b.get(mine.id), mine)) continue;
    (leading ? first : result).push(mine);
  }
  return [...first, ...result];
}

/** Returns { merged, conflicts: [{ collection, id, field }] }. */
export function mergeWorkspaces(base, local, remote) {
  const conflicts = [];
  const merged = {};
  for (const name of new Set([...Object.keys(remote), ...Object.keys(local)])) {
    if (name === 'meta' && remote.meta) {
      merged.meta = remote.meta; // only notes about past updates
      continue;
    }
    const value = mergeValue(name, base?.[name], local[name], remote[name], (id, field) =>
      conflicts.push({ collection: name, id, field: field || '' }),
    );
    if (value !== undefined) merged[name] = value;
  }
  return { merged, conflicts };
}
