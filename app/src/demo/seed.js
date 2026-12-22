// The demonstration's data: a made-up agency, written with dates around today so the workspace always looks in use.
// It's only added when there's no workspace yet. Nothing here comes from, or goes to, any real system.
import { APPEARANCE_KEY, DEFAULT_APPEARANCE } from '../appearance.js';
import { addDays } from '../calendar.js';
import { DONE, EMPTY_UPDATE, suggestions } from '../corporate/updates.js';
import { today } from '../data.js';
import { emptyWorkspace } from '../schema.js';
import { demoBrands, demoContacts, demoCreators } from './people.js';
import { demoWork } from './work.js';

/** Everything, for a given day (tests use a fixed one). */
export function demoWorkspace(day = today(), now = new Date()) {
  const d = (n) => addDays(day, n);
  /** A moment that day, never later than now. */
  const at = (n, hour = 10) => {
    const when = `${d(n)}T${String(hour + 3).padStart(2, '0')}:00:00.000Z`; // the team is three hours behind UTC
    return when < now.toISOString() ? when : now.toISOString();
  };
  const when = { d, at };
  const creators = demoCreators(when);
  const brands = demoBrands(when);
  const contacts = demoContacts(when);
  const data = { ...emptyWorkspace(), creators, brands, contacts, ...demoWork(creators, brands, contacts, when) };
  // What was already typed into the company's system. The most recent changes are left to do.
  data.companyUpdates = suggestions(data)
    .filter((x) => x.since < d(-7) || x.rule === 'roster')
    .map(({ since, ...x }) => ({ ...EMPTY_UPDATE, ...x, status: DONE, createdOn: since, doneOn: since < day ? addDays(since, 1) : day, createdAt: `${since}T13:00:00.000Z`, updatedAt: `${since}T14:00:00.000Z` }));
  return data;
}

/** First visit only: saves the made-up workspace and its look in this browser (and in the demo's own file, if it's running with one). */
export function startWithDemo(key, storage = window.localStorage) {
  if (storage.getItem(key) !== null) return false;
  storage.setItem(key, JSON.stringify(demoWorkspace()));
  if (storage.getItem(APPEARANCE_KEY) === null) storage.setItem(APPEARANCE_KEY, JSON.stringify({ ...DEFAULT_APPEARANCE, theme: 'cozy' }));
  return true;
}
