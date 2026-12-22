// The day each creator was added, read from the first line of their history. Nothing new is saved for it.
import { TEAM_TIMEZONE, stageOf } from '../data.js';

const ADDED = /^(\d{4}-\d{2}-\d{2}T\S+) \| (?:Creator added|Imported from CSV)/;

/** '2026-11-13', in Isabelle's time zone, or '' when it isn't known. */
export function addedOn(c) {
  const [, at] = String(c.history?.at(-1) || '').match(ADDED) || [];
  const date = new Date(at);
  return at && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('en-CA', { timeZone: TEAM_TIMEZONE }) : '';
}

/** order: 'newest', 'oldest' or '' (as saved). People without a date go last; the same day keeps its order. */
export function sortByAdded(creators, order) {
  if (!order) return creators;
  const way = order === 'oldest' ? 1 : -1;
  return creators
    .map((c) => ({ c, day: addedOn(c) }))
    .sort((a, b) => (!a.day || !b.day ? Number(!a.day) - Number(!b.day) : way * a.day.localeCompare(b.day)))
    .map((x) => x.c);
}

/** '2026-11', or 'none' when the day isn't known. */
export const monthAdded = (c) => addedOn(c).slice(0, 7) || 'none';

/** The months people were added in, the newest first: [['2026-12', 56], ['2026-11', 195]]. Unknown goes last. */
export function monthsOf(creators) {
  const count = new Map();
  for (const c of creators) count.set(monthAdded(c), (count.get(monthAdded(c)) || 0) + 1);
  return [...count].sort(([a], [b]) => (a === 'none') - (b === 'none') || b.localeCompare(a));
}

/** Everyone except the months she hid. Only what a list shows: nobody is changed or deleted. */
export const withoutMonths = (creators, hidden) => (hidden.length ? creators.filter((c) => !hidden.includes(monthAdded(c))) : creators);

/** Archived: closed, and out of the lists unless she asks for them. */
export const isArchived = (c) => stageOf(c) === 'Closed';
