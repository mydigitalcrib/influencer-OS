// Talent management rules: relationships, analytics history, rate cards, brand preferences and checklists.
// Plain data in, plain data out; saving is in store.js. Nothing here guesses: '' always means "not known", never zero.
import { today } from '../data.js';

export const fullName = (c) => [c?.firstName, c?.lastName].filter(Boolean).join(' ') || c?.publicName || 'Unnamed creator';

// ---- relationship ----

export const RELATIONSHIPS = [
  'Signed Creator',
  'Partnered Creator',
  'Non-exclusive Creator',
  'Trial Period',
  'Pending Onboarding',
  'Temporarily Inactive',
  'Pending Offboarding',
  'Former Creator',
];
export const FORMER = 'Former Creator';
/** Everyone Isabelle has given a relationship. A pipeline stage alone never puts someone here. */
export const onRoster = (c) => RELATIONSHIPS.includes(c.relationship);
export const isActive = (c) => onRoster(c) && c.relationship !== FORMER;

// ---- social analytics ----

export const PLATFORMS = ['Instagram', 'TikTok', 'YouTube', 'Facebook', 'Pinterest', 'Snapchat', 'Other'];
export const known = (value) => value !== '' && value != null && Number.isFinite(Number(value));
export const numberOr = (value, fallback = 'Unknown') => (known(value) ? Number(value).toLocaleString('en-US') : fallback);

const byDate = (a, b) => String(a.date).localeCompare(String(b.date)) || String(a.createdAt).localeCompare(String(b.createdAt));
export const snapshotsOf = (list, creatorId, platform) => list.filter((s) => s.creatorId === creatorId && (!platform || s.platform === platform)).sort(byDate);

/** The newest snapshot for each platform, in platform order. */
export const latestByPlatform = (list, creatorId) => PLATFORMS.map((platform) => snapshotsOf(list, creatorId, platform).at(-1)).filter(Boolean);

/** Change between two numbers: { amount, percent }, or null when either isn't known. */
export function growth(before, after) {
  if (!known(before) || !known(after)) return null;
  const amount = Math.round((Number(after) - Number(before)) * 100) / 100;
  return { amount, percent: Number(before) ? Math.round((amount / Number(before)) * 1000) / 10 : null };
}

export const METRICS = [
  ['followers', 'Followers'],
  ['avgViews', 'Average views'],
  ['avgLikes', 'Average likes'],
  ['avgComments', 'Average comments'],
  ['avgReach', 'Average reach'],
  ['engagementRate', 'Engagement rate'],
];

/** The last snapshot of each month, with the change since the previous month that has one. Newest first. */
export function monthly(list, creatorId, platform) {
  const months = new Map();
  for (const snapshot of snapshotsOf(list, creatorId, platform)) months.set(String(snapshot.date).slice(0, 7), snapshot);
  const rows = [...months.entries()].map(([month, snapshot]) => ({ month, snapshot }));
  return rows
    .map((row, i) => ({ ...row, change: Object.fromEntries(METRICS.map(([key]) => [key, i ? growth(rows[i - 1].snapshot[key], row.snapshot[key]) : null])) }))
    .reverse();
}

// ---- rate card ----

export const DELIVERABLES = [
  'Instagram Reel',
  'Instagram Story',
  'Instagram Story package',
  'Instagram static post',
  'Instagram carousel',
  'TikTok video',
  'YouTube integration',
  'Dedicated YouTube video',
  'YouTube Shorts',
  'UGC',
  'Cross-posting',
  'Event attendance',
  'Custom package',
];
export const CHARGES = [
  'Paid usage rights',
  'Organic usage rights',
  'Whitelisting',
  'Spark Ads',
  'Advertising authorization codes',
  'Exclusivity',
  'Content licensing',
  'Raw footage',
  'Additional revisions',
  'Rush delivery',
  'Extended usage periods',
];
export const CURRENCIES = ['USD', 'GBP', 'EUR', 'CAD', 'ARS'];
export const APPROVED = 'Approved by creator';
export const RATE_STATUS = ['Draft', 'Waiting for approval', APPROVED];
export const amountText = (n) => Number(n).toLocaleString('en-US', Number.isInteger(Number(n)) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money = (amount, currency) => (known(amount) ? `${currency} ${amountText(amount)}` : '');

const RATE_ITEMS = [...DELIVERABLES, ...CHARGES];
const sameRate = (a, b) => a.item === b.item && (a.detail || '').trim().toLowerCase() === (b.detail || '').trim().toLowerCase() && a.currency === b.currency;

/** Splits a creator's rates into the ones in use on a day, the ones that start later, and earlier ones. */
export function rateCard(rates, creatorId, day = today()) {
  const mine = rates.filter((r) => r.creatorId === creatorId);
  const newest = (a, b) => String(b.effectiveDate || '').localeCompare(String(a.effectiveDate || '')) || String(b.createdAt).localeCompare(String(a.createdAt));
  const current = [];
  const earlier = [];
  for (const rate of mine.filter((r) => !r.effectiveDate || r.effectiveDate <= day).sort(newest)) (current.some((r) => sameRate(r, rate)) ? earlier : current).push(rate);
  current.sort((a, b) => RATE_ITEMS.indexOf(a.item) - RATE_ITEMS.indexOf(b.item));
  return { current, upcoming: mine.filter((r) => r.effectiveDate > day).sort(newest).reverse(), earlier };
}

// ---- brand preferences ----

export const PREFERENCES = [
  ['dreamBrands', 'Dream brands'],
  ['industries', 'Preferred industries'],
  ['collaborations', 'Preferred collaborations'],
  ['previous', 'Previous collaborations'],
  ['existing', 'Existing partnerships'],
  ['negotiating', 'Brands under negotiation'],
  ['declined', 'Brands declined before'],
  ['avoid', 'Brands to avoid'],
  ['personal', 'Personal restrictions'],
  ['ethical', 'Ethical restrictions'],
  ['content', 'Content boundaries'],
  ['competitors', 'Competitor restrictions'],
];
export const toList = (text) => [
  ...new Set(
    String(text || '')
      .split(/[\n,;]+/)
      .map((item) => item.trim())
      .filter(Boolean),
  ),
];
const plain = (text) =>
  String(text || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
export const activeExclusivities = (c, day = today()) => (c?.exclusivities || []).filter((e) => !e.until || e.until >= day);

/**
 * Reasons to stop and check before pitching `brand` for a creator. Only brand names can be matched, so general
 * restrictions come back in `remember`: things to read, not a verdict.
 */
export function brandConflicts(c, brand, day = today()) {
  const name = plain(brand);
  if (!c || !name) return { warnings: [], remember: [] };
  const p = c.preferences || {};
  const matches = (item) => item && (` ${item} `.includes(` ${name} `) || (item.length > 2 && ` ${name} `.includes(` ${item} `)));
  const named = (text) => toList(text).some((item) => matches(plain(item)));
  const warnings = [];
  const remember = [];
  if (named(p.avoid)) warnings.push(`${brand} is on ${fullName(c)}’s list of brands to avoid.`);
  if (named(p.competitors)) warnings.push(`${brand} is listed under competitor restrictions.`);
  if (named(p.declined)) warnings.push(`${fullName(c)} declined ${brand} before.`);
  if (named(p.negotiating)) warnings.push(`${brand} is already under negotiation.`);
  if (named(p.existing)) warnings.push(`${fullName(c)} already works with ${brand}.`);
  for (const e of activeExclusivities(c, day)) {
    const until = e.until ? ` until ${e.until}` : '';
    if (matches(plain(e.brand))) warnings.push(`There’s an active exclusivity with ${e.brand}${until}.`);
    else if (named(e.competitors)) warnings.push(`The exclusivity with ${e.brand}${until} rules out ${brand}.`);
    else remember.push(`Exclusive with ${e.brand}${e.category ? ` (${e.category})` : ''}${until}`);
  }
  for (const [key, label] of [
    ['personal', 'Personal'],
    ['ethical', 'Ethical'],
    ['content', 'Content'],
  ])
    if (p[key]?.trim()) remember.push(`${label}: ${toList(p[key]).join(', ')}`);
  return { warnings, remember };
}

// ---- contact log, documents and private notes ----

export const CONTACT_TYPES = ['Email', 'Meeting', 'Call', 'Message', 'Creator request', 'Brand request', 'Other'];
export const REPORT_TYPES = ['Weekly trend report', 'Performance report', 'Analytics report', 'Creator update'];
export const DOCUMENT_TYPES = ['Agreement', 'Contract', 'Media kit', 'Portfolio', 'Campaign brief', 'Analytics screenshot', 'Invoice', 'Creator website', 'Brand guidelines', 'Company link', 'Other'];
export const NOTE_TOPICS = [
  ['goals', 'Professional goals'],
  ['communication', 'Communication preferences'],
  ['career', 'Career objectives'],
  ['ideas', 'Content ideas'],
  ['availability', 'Availability'],
  ['relationship', 'Relationship history'],
  ['conversations', 'Important conversations'],
  ['observations', 'Manager observations'],
];
export const lastContact = (communications, creatorId) =>
  communications
    .filter((x) => x.creatorId === creatorId)
    .map((x) => x.date)
    .sort()
    .at(-1) || '';

// ---- checklists ----

export const CHECKLISTS = {
  onboarding: [
    'Agreement signed',
    'Corporate approval confirmed',
    'My Digital Crib welcome form completed',
    'Creator added to official Crib HQ',
    'Contact information confirmed',
    'Social profiles collected',
    'Analytics collected',
    'Rate card confirmed',
    'Brand preferences collected',
    'Restrictions confirmed',
    'Media kit received or created',
    'Creator website recorded',
    'Communication preferences confirmed',
    'First strategy meeting completed',
    'Initial brand shortlist prepared',
    'First weekly report delivered',
  ],
  offboarding: [
    'Creator request received',
    'Reason recorded',
    'Internal management notified',
    'Approval received',
    'Contractual obligations reviewed',
    'Active campaigns reviewed',
    'Pending payments reviewed',
    'Corporate OS updated',
    'Final communication prepared',
    'Final communication sent',
    'Partnership alternative offered, if applicable',
    'Creator archived or relationship updated',
  ],
};
export const CHECKLIST_KINDS = { onboarding: 'Onboarding', offboarding: 'Offboarding' };
export const checklistItems = (kind, settings) => (settings?.checklists?.[kind]?.length ? settings.checklists[kind] : CHECKLISTS[kind]);

export const newItem = (text) => ({ id: crypto.randomUUID(), text: text.trim(), done: false, doneAt: '', note: '' });
export const newChecklist = (creatorId, kind, items, now = new Date()) => ({
  id: crypto.randomUUID(),
  creatorId,
  kind,
  items: items.map(newItem),
  startedAt: now.toISOString(),
  updatedAt: now.toISOString(),
  completedAt: '',
});
/** Replaces the steps. A list finishes with its last step, and reopens if one is unticked or added. */
export function withItems(checklist, items, now = new Date()) {
  const complete = items.length > 0 && items.every((item) => item.done);
  return { ...checklist, items, updatedAt: now.toISOString(), completedAt: complete ? checklist.completedAt || now.toISOString() : '' };
}
/** Changes one step: { done } or { note }. */
export const updateItem = (checklist, itemId, patch, now = new Date()) =>
  withItems(
    checklist,
    checklist.items.map((item) => (item.id === itemId ? { ...item, ...patch, ...('done' in patch ? { doneAt: patch.done ? now.toISOString() : '' } : {}) } : item)),
    now,
  );
export const checklistProgress = (checklist) => ({ done: checklist.items.filter((item) => item.done).length, total: checklist.items.length });
/** The one under way for a creator, or null. */
export const openChecklist = (checklists, creatorId, kind) =>
  checklists.filter((c) => c.creatorId === creatorId && !c.completedAt && (!kind || c.kind === kind)).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0] || null;

// ---- what needs attention ----

const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
/** Short facts to act on for a roster creator, only from what's saved. */
export function attention(c, { checklists = [], communications = [] } = {}, day = today()) {
  if (!isActive(c)) return [];
  const list = [];
  if (c.contractRenewal) {
    const days = daysBetween(day, c.contractRenewal);
    if (days < 0) list.push(`Contract renewal date passed (${c.contractRenewal})`);
    else if (days <= 60) list.push(days === 0 ? 'Contract renews today' : `Contract renews in ${days} day${days === 1 ? '' : 's'}`);
  }
  for (const e of activeExclusivities(c, day)) if (e.until && daysBetween(day, e.until) <= 30) list.push(`Exclusivity with ${e.brand} ends ${e.until}`);
  const due = communications.filter((x) => x.creatorId === c.id && x.followUp && !x.resolved && x.followUp <= day).length;
  if (due) list.push(`${due} follow-up${due === 1 ? '' : 's'} due`);
  const open = openChecklist(checklists, c.id);
  if (open) {
    const { done, total } = checklistProgress(open);
    list.push(`${CHECKLIST_KINDS[open.kind]}: ${done} of ${total} done`);
  }
  return list;
}

// ---- for prompts ----

/**
 * Extra details for prompts, from a creator with `related: { analytics, rates }`. Rates are only ones the creator
 * approved. Private notes and contract details are never included.
 */
export function talentValues(c, day = today()) {
  const latest = latestByPlatform(c.related?.analytics || [], c.id);
  const on = (platform) => latest.find((s) => s.platform === platform);
  const first = (key) => latest.find((s) => String(s[key] || '').trim())?.[key] || '';
  const count = (platform, field) => numberOr(known(on(platform)?.followers) ? on(platform).followers : c[field], '');
  const approved = rateCard(c.related?.rates || [], c.id, day).current.filter((r) => r.status === APPROVED);
  const rates = (key) => approved.filter((r) => known(r[key])).map((r) => `${r.item}${r.detail ? ` (${r.detail})` : ''}: ${money(r[key], r.currency)}`).join('\n');
  const currencies = [...new Set(approved.map((r) => r.currency))];
  const p = c.preferences || {};
  const listed = (text) => toList(text).join(', ');
  const values = {
    youtubeURL: c.youtube,
    primaryPlatform: c.primaryPlatform,
    subNiche: c.subNiche,
    country: c.country,
    language: c.languages,
    instagramFollowers: count('Instagram', 'followersInstagram'),
    tiktokFollowers: count('TikTok', 'followersTiktok'),
    youtubeSubscribers: count('YouTube', 'followersYoutube'),
    averageViews: latest.filter((s) => known(s.avgViews)).map((s) => `${s.platform} ${numberOr(s.avgViews)}`).join(' · '),
    audienceDemographics: ['audience', 'ages', 'genders'].map(first).filter(Boolean).join('\n'),
    topCountries: first('topCountries'),
    mediaKit: c.mediaKitUrl,
    creatorWebsite: c.website,
    preferredBrands: [listed(p.dreamBrands), p.industries?.trim() && `Industries: ${listed(p.industries)}`].filter(Boolean).join('\n'),
    excludedBrands: [listed(p.avoid), p.competitors?.trim() && `Competitor restrictions: ${listed(p.competitors)}`].filter(Boolean).join('\n'),
    previousCollaborations: listed(p.previous),
    exclusivity: activeExclusivities(c, day)
      .map((e) => `${e.brand}${e.category ? ` (${e.category})` : ''}${e.until ? ` until ${e.until}` : ''}`)
      .join('\n'),
    askingRate: rates('asking'),
    approvedRate: rates('preferred'),
    minimumRate: rates('minimum'),
    currency: currencies.length === 1 ? currencies[0] : '',
  };
  return Object.fromEntries(Object.entries(values).filter(([, value]) => String(value ?? '').trim()));
}
