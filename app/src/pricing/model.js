// Finding someone for an estimate: a saved creator by name, handle or link, or an account that isn't saved yet.
import { handlesOf, parseFollowers } from '../csv.js';
import { plain } from '../crm/model.js';
import { fullName } from '../talent/model.js';

/** Where each platform's details are kept on a creator. */
export const ACCOUNTS = [
  { field: 'instagram', name: 'Instagram', views: 'viewsInstagram', posts: 'postsInstagram', followers: 'followersInstagram', profile: 'https://www.instagram.com/', site: /instagram\.com\/([^?#\s]+)/i },
  { field: 'tiktok', name: 'TikTok', views: 'viewsTiktok', posts: 'postsTiktok', followers: 'followersTiktok', profile: 'https://www.tiktok.com/@', site: /tiktok\.com\/([^?#\s]+)/i, search: 'https://www.tiktok.com/search/user?q=' },
  { field: 'youtube', name: 'YouTube', views: 'viewsYoutube', posts: 'postsYoutube', followers: 'followersYoutube', profile: 'https://www.youtube.com/@', site: /youtube\.com\/([^?#\s]+)/i, search: 'https://www.youtube.com/results?search_query=' },
];
const NUMBERS = ACCOUNTS.flatMap((a) => [a.views, a.followers]);
export const EMPTY_ESTIMATE = { creatorId: '', ...Object.fromEntries(ACCOUNTS.flatMap((a) => [[a.field, ''], [a.views, ''], [a.posts, ''], [a.followers, '']])) };

const NOT_PEOPLE = new Set(['p', 'reel', 'reels', 'tv', 'stories', 'explore', 'watch', 'shorts', 'results', 'playlist', 'feed', 'search', 'tag', 'video', 'embed', 't']);
/**
 * Reads "@name", "name" or a profile link: { field, handle, link }, or null when it isn't an account (a post's link, or words).
 * Without a link it belongs to `field`, the box it was typed in ('' = not known yet, and then there's no link).
 */
export function readAccount(text, field = '') {
  const value = String(text || '').trim();
  for (const a of ACCOUNTS) {
    const path = value.match(a.site)?.[1].split('/').filter(Boolean);
    if (!path) continue;
    if (field && field !== a.field) return null;
    const named = ['channel', 'c', 'user'].includes(path[0]) && a.field === 'youtube';
    const handle = (named ? path[1] : path[0])?.replace(/^@/, '');
    if (!handle || (!named && NOT_PEOPLE.has(handle.toLowerCase()))) return null;
    return { field: a.field, handle, link: named ? `https://www.youtube.com/${path[0]}/${handle}` : a.profile + handle };
  }
  if (!/^@?[\p{L}\p{N}._-]{2,}$/u.test(value)) return null;
  const handle = value.replace(/^@/, '');
  const account = ACCOUNTS.find((a) => a.field === field);
  return { field, handle, link: account ? account.profile + handle : '' };
}

/** Whose account this is among the saved creators, or undefined. */
export const ownerOf = (creators, account) =>
  account && creators.find((c) => handlesOf(c).some((h) => h.handle === account.handle.toLowerCase() && (!account.field || h.platform.toLowerCase() === account.field)));

/** Saved creators that fit what's typed, the closest first: the exact handle, then how a name or handle starts, then any part of it. */
export function findCreators(creators, text, limit = 6) {
  const account = readAccount(text);
  const word = plain(account ? account.handle : text.replace(/^@/, '')).trim();
  if (word.length < 2) return [];
  const score = (c) => {
    const handles = handlesOf(c).filter((h) => !account?.field || h.platform.toLowerCase() === account.field).map((h) => h.handle);
    if (account && handles.includes(account.handle.toLowerCase())) return 4;
    if (account?.field) return 0; // a link is one account, not something to search for
    const name = plain(`${fullName(c)} ${c.publicName || ''}`);
    if (name.startsWith(word) || handles.some((h) => h.startsWith(word))) return 3;
    if (name.includes(` ${word}`)) return 2;
    return name.includes(word) || handles.some((h) => h.includes(word)) ? 1 : 0;
  };
  return creators
    .map((creator) => ({ creator, score: score(creator) }))
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score || fullName(a.creator).localeCompare(fullName(b.creator)))
    .slice(0, limit)
    .map((x) => x.creator);
}

/** Her main platform's followers may only be saved as the general count. */
const isMain = (c, a) => a.name === (c.primaryPlatform || 'Instagram') && !!c[a.field];
/** What's saved about a creator, ready for an estimate. */
export function estimateFor(c) {
  const next = { ...EMPTY_ESTIMATE, creatorId: c.id };
  for (const a of ACCOUNTS) {
    next[a.field] = c[a.field] || '';
    next[a.views] = String(c[a.views] ?? '');
    next[a.followers] = String(c[a.followers] || (isMain(c, a) ? c.followers : '') || '');
  }
  return next;
}

/** Only what changed, as it's saved on the creator. A box that was emptied, or an account that can't be read, changes nothing. */
export function estimateChanges(c, estimate) {
  const before = estimateFor(c);
  const next = {};
  for (const a of ACCOUNTS) {
    const account = readAccount(estimate[a.field], a.field);
    if (estimate[a.field] !== before[a.field] && account && account.link !== before[a.field]) next[a.field] = account.link;
    for (const key of [a.views, a.followers]) if (String(estimate[key]) !== before[key] && isCount(estimate[key])) next[key] = String(Number(estimate[key]));
    if (next[a.followers] && a.name === (c.primaryPlatform || 'Instagram')) next.followers = next[a.followers];
  }
  return next;
}

/** A new creator's form, filled in with the estimate. */
export function estimateStart(estimate) {
  const next = {};
  for (const a of ACCOUNTS) {
    const account = readAccount(estimate[a.field], a.field);
    if (account) next[a.field] = account.link;
  }
  for (const key of NUMBERS) if (isCount(estimate[key])) next[key] = String(Number(estimate[key]));
  const main = ACCOUNTS.find((a) => next[a.field]);
  if (main) Object.assign(next, { primaryPlatform: main.name }, next[main.followers] && { followers: next[main.followers] });
  return next;
}

/**
 * The average of the views typed for several posts: "12.4K 8,900 15 mil" → { count, average, unread }. They can be apart by
 * spaces, lines or commas. `unread` lists what isn't a number; average is null until there's one.
 */
export function averageViews(text) {
  const parts = String(text || '')
    .replace(/(\d)\s*mil\b/gi, '$1K')
    .replace(/(\d)\s+([km])\b/gi, '$1$2')
    .split(/[\s;]+|,(?!\d{3}(?!\d)|\d{1,2}[km])/i)
    .filter(Boolean);
  const read = parts.map((part) => ({ part, n: parseFollowers(part) }));
  const numbers = read.filter((x) => x.n).map((x) => Number(x.n));
  return {
    count: numbers.length,
    average: numbers.length ? Math.round(numbers.reduce((a, b) => a + b, 0) / numbers.length) : null,
    unread: read.filter((x) => !x.n).map((x) => x.part),
  };
}

const isCount = (value) => /^\d+$/.test(String(value ?? '').trim());
/** Average views as a share of followers ("4.2%"), or ''. */
export const viewShare = (views, followers) => (isCount(views) && Number(followers) > 0 ? `${Math.round((Number(views) / Number(followers)) * 1000) / 10}%` : '');
