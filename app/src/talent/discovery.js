// Creator Discovery rules: what Isabelle is looking for, scoring, filters and spotting people already saved.
import { gmailUrl } from '../daily/gmail.js';
import { handlesOf } from '../csv.js';
import { EARLY_STAGES, stageOf, today } from '../data.js';
import { addDays, isDate } from '../calendar.js';
import { known, onRoster } from './model.js';

/** Her current search. Separate from My Digital Crib's general minimum, which it never changes. */
export const DEFAULT_CRITERIA = {
  dailyTarget: 10,
  minFollowers: 250000,
  countries: ['United States', 'United Kingdom', 'Canada'],
  niches: ['Lifestyle', 'Technology', 'Travel', 'Food'],
  activeDays: 30, // posted this recently when they were checked. 0 = not required
  needSources: true, // at least one public link where the details can be checked
};
export const REPRESENTATION = ['Unknown', 'No agency listed publicly', 'Represented', 'Confirmed unrepresented'];
export const PRIORITIES = ['High', 'Medium', 'Low'];

export const SCORING = [
  ['engagement', 'Engagement quality', 20],
  ['views', 'Average views consistency', 20],
  ['commercial', 'Commercial potential', 20],
  ['audience', 'Audience alignment', 15],
  ['content', 'Content quality', 15],
  ['representation', 'Representation opportunity', 10],
];
export const DEFAULT_WEIGHTS = Object.fromEntries(SCORING.map(([key, , weight]) => [key, weight]));
export const criteriaFrom = (settings) => ({ ...DEFAULT_CRITERIA, ...settings?.discovery?.criteria });
export const weightsFrom = (settings) => ({ ...DEFAULT_WEIGHTS, ...settings?.discovery?.weights });

const PLATFORM_FOLLOWERS = [
  ['Instagram', 'followersInstagram'],
  ['TikTok', 'followersTiktok'],
  ['YouTube', 'followersYoutube'],
];

const LINK = { Instagram: 'instagram', TikTok: 'tiktok', YouTube: 'youtube' };
/** Where a general follower count belongs: the main platform, or the only profile that's saved. '' when nobody said. */
const platformOfCount = (c) => {
  const main = Object.keys(LINK).find((name) => String(c.primaryPlatform || '').toLowerCase().includes(name.toLowerCase()));
  const linked = Object.keys(LINK).filter((name) => c[LINK[name]]);
  return main || (linked.length === 1 ? linked[0] : '');
};
/** The biggest single platform: { platform, followers }, or null. Platforms are never added up. The general count is used when there's no split. */
export function biggestPlatform(c) {
  const found = PLATFORM_FOLLOWERS.filter(([, key]) => known(c[key])).map(([platform, key]) => ({ platform, followers: Number(c[key]) }));
  if (found.length) return found.sort((a, b) => b.followers - a.followers)[0];
  return known(c.followers) ? { platform: platformOfCount(c), followers: Number(c.followers) } : null;
}

const ALIASES = {
  us: 'united states',
  usa: 'united states',
  'united states of america': 'united states',
  uk: 'united kingdom',
  england: 'united kingdom',
  scotland: 'united kingdom',
  wales: 'united kingdom',
  'northern ireland': 'united kingdom',
  'great britain': 'united kingdom',
};
const place = (text) => {
  const name = String(text || '').trim().toLowerCase().replace(/\./g, '');
  return ALIASES[name] || name;
};
const words = (text) => String(text || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const NICHE_STEMS = { technology: 'tech', motherhood: 'mother' };
const nicheFits = (c, niche) => words(niche).some((want) => words(`${c.niche} ${c.subNiche || ''}`).some((word) => word.startsWith(NICHE_STEMS[want] || want)));

/** A web address someone else can open: with https, or written like instagram.com/name. */
const PUBLIC_LINK = /(https?:\/\/|www\.)[\w-]+(\.[\w-]+)+|\b[\w-]+(\.[\w-]+)*\.[a-z]{2,}\/\S+/i;
/** Posted within the limit, counted back from the day they were checked: someone found in March isn't "inactive" in June. */
function recentPost(c, days, day) {
  if (!days) return 'yes';
  const on = [c.verifiedDate, c.discoveryDate].find((x) => isDate(x) && x <= day) || day;
  if (!isDate(c.lastPost) || c.lastPost > day) return 'unknown';
  if (c.lastPost < addDays(on, -days)) return 'no';
  return PUBLIC_LINK.test([c.researchSources, c.instagram, c.tiktok, c.youtube].join(' ')) ? 'yes' : 'unknown'; // a date nobody can check isn't evidence
}

/**
 * Compares a creator with the criteria: 'yes', 'no' or 'unknown' for each, and overall. Only an overall 'yes' counts
 * towards the daily target. 'unknown' means a detail is missing: they stay in the list to be completed.
 */
export function checkCriteria(c, criteria, day = today()) {
  const biggest = biggestPlatform(c);
  const enough = biggest && biggest.followers >= Number(criteria.minFollowers);
  const checks = {
    followers: !biggest || (enough && !biggest.platform) ? 'unknown' : enough ? 'yes' : 'no',
    country: !criteria.countries.length ? 'yes' : !c.country ? 'unknown' : criteria.countries.some((x) => place(x) === place(c.country)) ? 'yes' : 'no',
    niche: !criteria.niches.length ? 'yes' : !c.niche ? 'unknown' : criteria.niches.some((n) => nicheFits(c, n)) ? 'yes' : 'no',
    sources: criteria.needSources === false || PUBLIC_LINK.test(c.researchSources || '') ? 'yes' : 'unknown',
    activity: recentPost(c, Number(criteria.activeDays) || 0, day),
  };
  const values = Object.values(checks);
  return { checks, result: values.includes('no') ? 'no' : values.includes('unknown') ? 'unknown' : 'yes' };
}

const CHECK_NAMES = { followers: 'followers on one platform', country: 'country', niche: 'niche', sources: 'public sources', activity: 'a recent post' };
/** Why someone doesn't count yet, in a few words, or ''. */
export function whyNot({ checks, result }) {
  if (result === 'yes') return '';
  const list = Object.keys(checks).filter((key) => checks[key] === result).map((key) => CHECK_NAMES[key]);
  return `${result === 'no' ? 'Doesn’t fit' : 'Missing'}: ${list.join(', ')}`;
}

/**
 * Adds up the points given by hand: `c.score` is { engagement: { points, evidence }, … }. Nothing is scored by itself.
 * `of` is the weight of what has been scored, so a half-finished score never looks like a low one.
 */
export function scoreOf(c, weights) {
  const rows = SCORING.map(([key, label]) => {
    const entry = c.score?.[key];
    const max = Number(weights[key]) || 0;
    return { key, label, max, evidence: entry?.evidence?.trim() || '', points: known(entry?.points) ? Math.min(Math.max(Number(entry.points), 0), max) : null };
  });
  const scored = rows.filter((row) => row.points !== null);
  const total = (list, key) => list.reduce((sum, row) => sum + row[key], 0);
  const max = total(rows, 'max');
  const backed = total(scored.filter((row) => row.evidence), 'max');
  return {
    rows,
    points: total(scored, 'points'),
    of: total(scored, 'max'),
    max,
    scored: scored.length,
    missing: rows.filter((row) => row.points === null).map((row) => row.label),
    /** How much of the full score has written evidence behind it. */
    confidence: !scored.length ? '' : backed >= max * 0.8 ? 'High' : backed >= max * 0.5 ? 'Medium' : 'Low',
  };
}

/**
 * Found through research, or still before first contact. Roster creators aren't prospects any more. Someone with a saved Gmail
 * conversation was already written to, even if their stage waits for the check in corporate Crib HQ, so they aren't a new find.
 */
export const isProspect = (c) => !onRoster(c) && (!!c.discoveryDate || (EARLY_STAGES.includes(stageOf(c)) && !gmailUrl(c.gmailUrl)));

export const NO_FILTERS = { country: '', niche: '', platform: '', min: '', max: '', engagement: '', representation: '', found: '', stage: '', priority: '', contact: '', criteria: '' };
const daysBefore = (day, n) => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - n);
  return date.toISOString().slice(0, 10);
};

export function matchesFilters(c, f, criteria, day = today()) {
  const size = biggestPlatform(c)?.followers;
  return (
    (!f.country || place(c.country) === place(f.country)) &&
    (!f.niche || c.niche === f.niche) &&
    (!f.platform || !!c[LINK[f.platform]]) &&
    (!known(f.min) || (size !== undefined && size >= Number(f.min))) &&
    (!known(f.max) || (size !== undefined && size <= Number(f.max))) &&
    (!known(f.engagement) || (known(c.engagementRate) && Number(c.engagementRate) >= Number(f.engagement))) &&
    (!f.representation || (c.representation || 'Unknown') === f.representation) &&
    (!f.found || (!!c.discoveryDate && c.discoveryDate >= daysBefore(day, Number(f.found)))) &&
    (!f.stage || stageOf(c) === f.stage) &&
    (!f.priority || c.priority === f.priority) &&
    (!f.contact || (f.contact === 'yes') === !!c.email) &&
    (!f.criteria || checkCriteria(c, criteria, day).result === f.criteria)
  );
}

const nameOf = (x) => `${x.firstName || ''} ${x.lastName || ''}`.trim().toLowerCase();

/**
 * People already saved who look like this one: [{ creator, why, certain }]. The same account on the same platform is the same
 * person (certain). A shared email, name or username on another platform only looks like it: Isabelle decides.
 * Anyone she already said is someone else is left out.
 */
export function findDuplicates(c, creators) {
  const mine = handlesOf(c);
  const email = String(c.email || '').trim().toLowerCase();
  return creators.flatMap((other) => {
    if (other.id === c.id) return [];
    const theirs = handlesOf(other);
    const same = mine.find((h) => theirs.some((t) => t.platform === h.platform && t.handle === h.handle));
    if (same) return [{ creator: other, why: `same ${same.platform} account`, certain: true }];
    if (c.differentFrom?.includes(other.id) || other.differentFrom?.includes(c.id)) return [];
    const alike = mine.find((h) => theirs.some((t) => t.handle === h.handle));
    const why = [
      email && email === String(other.email || '').trim().toLowerCase() && 'same email',
      alike && `same username, @${alike.handle}, on another platform`,
      nameOf(c).includes(' ') && nameOf(c) === nameOf(other) && 'same name',
    ].filter(Boolean);
    return why.length ? [{ creator: other, why: why.join(', '), certain: false }] : [];
  });
}

/**
 * New people in an import who may be someone saved, or someone else in the same file: [{ record, matches: [{ creator, why, inFile }] }].
 * Nothing is joined or added for them until Isabelle decides. A shared email alone isn't enough: agencies use one for many creators.
 */
export function doubtful(newRecords, creators) {
  const saved = new Set(creators);
  return newRecords
    .map((record, i) => ({
      record,
      matches: findDuplicates(record, [...creators, ...newRecords.slice(0, i)])
        .filter((m) => !m.certain && m.why !== 'same email')
        .map((m) => ({ ...m, inFile: !saved.has(m.creator) })),
    }))
    .filter((x) => x.matches.length);
}
/** Remembers that she looked and they're different people, so it isn't asked again. */
export const asDifferent = (record, matches) => ({ ...record, differentFrom: [...new Set([...(record.differentFrom || []), ...matches.map((m) => m.creator.id)])] });

/** Saved people who may be the same person as another one: the list to look at by hand. */
export const toCompare = (creators) => creators.filter((c) => findDuplicates(c, creators).some((m) => m.certain || m.why !== 'same email'));
