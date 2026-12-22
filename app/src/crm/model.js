// Business rules: brands, contacts, outreach and deals. Plain data in, plain data out; saving is in store.js.
// Nothing here guesses or decides: unknown stays '', and warnings never change a record.
import { addDays, isDate, weekday } from '../calendar.js';
import { today } from '../data.js';
import { APPROVED, brandConflicts, fullName, known, money, rateCard, toList } from '../talent/model.js';

export const plain = (text) =>
  String(text || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
export const PRIORITIES = ['', 'High', 'Medium', 'Low'];
export const DIRECTIONS = ['Outbound', 'Inbound'];
export const SOURCES = ['', 'My research', 'Creator request', 'Brand wrote to us', 'Agency', 'Referral', 'Event', 'Existing relationship', 'Other'];

// ---- websites ----

const SHARED_SITES = ['instagram.com', 'tiktok.com', 'facebook.com', 'youtube.com', 'linkedin.com', 'linktr.ee', 'amazon.com', 'amazon.co.uk', 'etsy.com', 'myshopify.com', 'google.com', 'x.com', 'twitter.com', 'wixsite.com', 'wordpress.com'];
const FREE_MAIL = ['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'hotmail.co.uk', 'live.com', 'yahoo.com', 'yahoo.co.uk', 'icloud.com', 'me.com', 'aol.com', 'proton.me', 'protonmail.com', 'gmx.com', 'mail.com'];
/** "https://uk.brand.co.uk/shop" → "brand.co.uk". '' when there isn't one, or when the site is shared by everybody. */
export function domainOf(website) {
  const host = String(website || '').trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/^.*@/, '').split(/[/?#:\s]/)[0].replace(/\.$/, '');
  if (!/^[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+$/u.test(host)) return '';
  const parts = host.split('.');
  const size = parts.length > 2 && parts.at(-1).length === 2 && /^(co|com|net|org|gov|ac|edu)$/.test(parts.at(-2)) ? 3 : 2;
  const domain = parts.slice(-size).join('.');
  return SHARED_SITES.includes(domain) ? '' : domain;
}
export const emailDomain = (email) => {
  const domain = domainOf(String(email || '').split('@')[1]);
  return FREE_MAIL.includes(domain) ? '' : domain;
};
/** Adds https:// to "brand.com". Returns null when it isn't a web address. */
export function cleanUrl(text) {
  const value = String(text || '').trim();
  if (!value) return '';
  const url = /^https?:\/\//i.test(value) ? value.replace(/^http:/i, 'https:') : `https://${value}`;
  try {
    const { hostname } = new URL(url);
    return /\.[^.]{2,}$/.test(hostname) && !/\s/.test(value) ? url : null;
  } catch {
    return null;
  }
}

// ---- brands ----

export const BRAND_STATUS = ['New', 'Researching', 'In contact', 'Existing relationship', 'Previously declined', 'Not a fit'];
export const BRAND_TYPES = ['Brand', 'Agency'];
export const EMPTY_BRAND = {
  id: '',
  type: 'Brand',
  name: '',
  website: '',
  parentCompany: '',
  industry: '',
  categories: '',
  headquarters: '',
  markets: '',
  instagram: '',
  tiktok: '',
  linkedin: '',
  description: '',
  influencerActivity: '',
  campaigns: '',
  sources: '',
  previousCreators: '',
  partnerships: '',
  creatorIds: [],
  status: 'New',
  priority: '',
  doNotContact: false,
  doNotContactReason: '',
  notes: '',
};

/**
 * Brands already saved that look like this one: [{ brand, why, certain }]. `certain` means the same brand twice, so a
 * second one can't be saved. Sister brands on one company website are only pointed out, never merged.
 */
export function brandDuplicates(brand, brands) {
  const name = plain(brand.name);
  const domain = domainOf(brand.website);
  return brands.flatMap((other) => {
    if (other.id === brand.id) return [];
    const sameName = !!name && plain(other.name) === name;
    const theirs = domainOf(other.website);
    const sameSite = !!domain && theirs === domain;
    if (sameName && (sameSite || !domain || !theirs)) return [{ brand: other, why: sameSite ? 'same name and website' : 'same name', certain: true }];
    if (sameSite) return [{ brand: other, why: `same website (${domain}). Keep both if they’re different brands of one company`, certain: false }];
    if (sameName) return [{ brand: other, why: 'same name, with another website', certain: false }];
    return [];
  });
}
/** The saved brand with this name, or undefined. */
export const findBrand = (name, brands) => (plain(name) ? brands.find((b) => plain(b.name) === plain(name)) : undefined);
export const dreamOf = (brand, creators) => creators.filter((c) => toList(c.preferences?.dreamBrands).some((item) => plain(item) === plain(brand.name)));

/** Creators this brand could suit, from their own preferences, without the ones it conflicts with: [{ creator, why }]. */
export function creatorMatches(brand, creators, day = today()) {
  const fans = new Set(dreamOf(brand, creators));
  const areas = [brand.industry, ...toList(brand.categories)].map(plain).filter((x) => x.length > 2);
  const fits = (item) => areas.some((area) => ` ${area} `.includes(` ${plain(item)} `) || ` ${plain(item)} `.includes(` ${area} `));
  return creators.flatMap((creator) => {
    const shared = toList(creator.preferences?.industries).find((item) => plain(item) && fits(item));
    if ((!fans.has(creator) && !shared) || brandConflicts(creator, brand.name, day).warnings.length) return [];
    return [{ creator, why: fans.has(creator) ? 'dream brand' : `likes ${shared.toLowerCase()}` }];
  });
}

// ---- contacts ----

export const EMAIL_STATUS = ['Unknown', 'Verified', 'Guessed', 'Invalid'];
export const EMPTY_CONTACT = {
  id: '',
  firstName: '',
  lastName: '',
  jobTitle: '',
  company: '',
  brandId: '',
  website: '',
  email: '',
  emailStatus: 'Unknown',
  linkedin: '',
  country: '',
  department: '',
  seniority: '',
  source: '',
  apolloId: '',
  doNotContact: false,
  doNotContactReason: '',
  notes: '',
};
export const contactName = (c) => [c?.firstName, c?.lastName].filter(Boolean).join(' ') || c?.email || 'Unnamed contact';
export const isEmail = (text) => /^[^\s@,;<>]+@[^\s@,;<>.]+(\.[^\s@,;<>.]+)+$/.test(String(text || '').trim());
/** linkedin.com/in/ana-lopez, however it was written. */
export const linkedinKey = (url) => String(url || '').toLowerCase().match(/linkedin\.com\/((?:in|pub|sales\/lead|company)\/[^/?#\s]+)/)?.[1] || '';

const ROLES = [
  [/influencer|creator (partner|market|relation)|talent partner/, 3],
  [/brand partner|partnerships?\b|(^|\s)pr\b|public relations|communications/, 2],
  [/social media|social (manager|lead)|brand market|marketing/, 1],
];
/** 3 = works with creators, 2 = partnerships or PR, 1 = social or marketing, 0 = something else. */
export const roleFit = (title) => ROLES.find(([pattern]) => pattern.test(String(title || '').toLowerCase()))?.[1] || 0;
export const ROLE_LABELS = ['', 'Marketing', 'Partnerships or PR', 'Works with creators'];

// ---- outreach ----

export const OUTREACH_STAGES = [
  'Researching',
  'Contact identified',
  'Ready to pitch',
  'Draft prepared',
  'Sent',
  'First follow-up',
  'Second follow-up',
  'Replied',
  'Interested',
  'Negotiating',
  'Converted to deal',
  'Declined',
  'No response',
  'Do not contact',
];
const PREPARING = OUTREACH_STAGES.slice(0, 4);
export const WAITING = ['Sent', 'First follow-up', 'Second follow-up'];
const TALKING = ['Replied', 'Interested', 'Negotiating'];
export const OUTREACH_OVER = ['Converted to deal', 'Declined', 'No response', 'Do not contact'];
export const isPreparing = (o) => PREPARING.includes(o.stage);
export const isTalking = (o) => TALKING.includes(o.stage);
export const CONFIRM_OUTREACH = {
  Sent: 'Was the email really sent?',
  'First follow-up': 'Was the first follow-up sent?',
  'Second follow-up': 'Was the second follow-up sent?',
};
export const EMPTY_OUTREACH = {
  id: '',
  creatorId: '',
  creatorName: '',
  brandId: '',
  brandName: '',
  agencyId: '',
  agencyName: '',
  contactId: '',
  direction: 'Outbound',
  source: '',
  stage: 'Researching',
  priority: '',
  concept: '',
  compatibility: '',
  subject: '',
  pitch: '',
  gmailUrl: '',
  preparedOn: '',
  sentOn: '',
  firstFollowUpOn: '',
  secondFollowUpOn: '',
  lastResponse: '',
  nextFollowUp: '',
  followUpsPaused: false,
  notes: '',
  eventId: '', // the brand request in My calendar it came from
  dealId: '',
  history: [],
};

export const DEFAULT_OUTREACH_SETTINGS = { firstAfter: 5, secondAfter: 5, day: 0, week: 0, month: 0, outreachDay: 4 };
export const outreachSettings = (settings) => ({ ...DEFAULT_OUTREACH_SETTINGS, ...settings?.outreach });

/** Moves forward Monday to Friday only. */
export function addBusinessDays(date, count) {
  let day = date;
  for (let left = count; left > 0; ) {
    day = addDays(day, 1);
    if (weekday(day) < 5) left--;
  }
  return day;
}

/**
 * The same record at another stage, with the dates that follow from it. Sending sets the next follow-up; a reply or an
 * ending clears it. Only call this for "Sent" and the follow-ups once Isabelle has said the email went out.
 */
export function atStage(outreach, stage, settings, day = today()) {
  const { firstAfter, secondAfter } = outreachSettings(settings);
  const next = { ...outreach, stage };
  if (stage === outreach.stage) return next;
  const suggest = (from, days) => (outreach.followUpsPaused ? '' : addBusinessDays(from, days));
  if (stage === 'Draft prepared') next.preparedOn ||= day;
  else if (stage === 'Sent') {
    next.sentOn ||= day;
    next.nextFollowUp = suggest(next.sentOn, firstAfter);
  } else if (stage === 'First follow-up') {
    next.firstFollowUpOn ||= day;
    next.nextFollowUp = suggest(next.firstFollowUpOn, secondAfter);
  } else if (stage === 'Second follow-up') {
    next.secondFollowUpOn ||= day;
    next.nextFollowUp = '';
  } else {
    next.nextFollowUp = '';
    if (stage === 'Replied') next.lastResponse ||= day;
  }
  return next;
}

/** Why no follow-up should be suggested, or ''. `data`: { brands, contacts, deals }. */
export function followUpStop(o, { brands = [], contacts = [], deals = [] } = {}) {
  if (OUTREACH_OVER.includes(o.stage)) return o.stage === 'Converted to deal' ? 'It’s a deal now' : o.stage;
  if (o.followUpsPaused) return 'Paused by you';
  if (brands.find((b) => b.id === o.brandId)?.doNotContact) return 'The brand is marked do not contact';
  if (contacts.find((c) => c.id === o.contactId)?.doNotContact) return 'The contact is marked do not contact';
  if (WAITING.includes(o.stage) && deals.some((d) => d.brandId === o.brandId && d.creatorId === o.creatorId && isNegotiating(d))) return 'You’re already negotiating with them';
  return '';
}
export const outreachDue = (o, data, day = today()) => !!o.nextFollowUp && o.nextFollowUp <= day && !followUpStop(o, data);

/**
 * Open conversations as a letter rack, one hole per follow-up day: { id, label, date, letters }. The next five working days are always
 * there, so a letter can be moved to them. `date` is empty where a letter can't be dropped. Changes nothing.
 */
export function letterRack(outreach, data, day = today()) {
  const holes = new Map();
  const hole = (id, date = '') => holes.get(id) || holes.set(id, { id, date, letters: [] }).get(id);
  for (let i = 0, date = weekday(day) < 5 ? day : addBusinessDays(day, 1); i < 5; i++, date = addBusinessDays(date, 1)) hole(date, date);
  const last = addDays(day, 27);
  for (const o of outreach) {
    if (isTalking(o)) hole('answered').letters.push(o);
    else if (!WAITING.includes(o.stage)) continue;
    else if (!o.nextFollowUp || followUpStop(o, data)) hole('none').letters.push(o);
    else if (o.nextFollowUp < day) hole('late').letters.push(o);
    else if (o.nextFollowUp > last) hole('later').letters.push(o);
    else hole(o.nextFollowUp, o.nextFollowUp).letters.push(o);
  }
  const ends = { answered: '0', late: '1', later: '8', none: '9' };
  const at = (h) => ends[h.id] || h.id;
  return [...holes.values()].filter((h) => h.date || h.letters.length).sort((a, b) => at(a).localeCompare(at(b)));
}

/** The order to go through them one at a time: whoever answered, then by follow-up date, then the ones without a date. */
export const outreachTurns = (outreach) => {
  const at = (o) => (isTalking(o) ? '0' : o.nextFollowUp || '9');
  return outreach.filter((o) => isTalking(o) || WAITING.includes(o.stage)).sort((a, b) => at(a).localeCompare(at(b)) || a.brandName.localeCompare(b.brandName));
};

/** The email that comes after this one, or ''. */
export const nextEmail = (o) => (WAITING.includes(o.stage) && WAITING[WAITING.indexOf(o.stage) + 1]) || '';

/** Emails really sent (outbound only) today, this week and this month. */
export function sentCounts(outreach, day = today()) {
  const monday = addDays(day, -weekday(day));
  const sent = outreach.filter((o) => o.direction !== 'Inbound' && o.sentOn && o.sentOn <= day).map((o) => o.sentOn);
  return { day: sent.filter((d) => d === day).length, week: sent.filter((d) => d >= monday).length, month: sent.filter((d) => d.slice(0, 7) === day.slice(0, 7)).length };
}

/** My calendar's brand requests use shorter statuses. */
export const STAGE_FROM_STATUS = { Requested: 'Researching', Contacted: 'Sent', 'Follow-up sent': 'First follow-up', Replied: 'Replied', 'Deal agreed': 'Converted to deal', Declined: 'Declined' };
const statusFromStage = (stage) =>
  PREPARING.includes(stage) ? 'Requested' : stage === 'Sent' ? 'Contacted' : WAITING.includes(stage) || stage === 'No response' ? 'Follow-up sent' : [...TALKING, 'Converted to deal'].includes(stage) ? 'Replied' : 'Declined';
/** The status My calendar shows for a followed request. "Deal agreed" needs a signed or confirmed deal, not just one that started. */
export function calendarStatus(o, deals) {
  const deal = deals.find((d) => d.id === o.dealId);
  if (!deal) return statusFromStage(o.stage);
  return isLost(deal) ? 'Declined' : reached(deal, 'Contract signed') ? 'Deal agreed' : 'Replied';
}

// ---- deals ----

export const DEAL_STAGES = [
  'Lead identified',
  'Pitch prepared',
  'Pitch sent',
  'Interested',
  'Negotiating',
  'Pending creator approval',
  'Pending management approval',
  'Contract pending',
  'Contract signed',
  'Confirmed',
  'In production',
  'Content submitted',
  'Revision requested',
  'Approved',
  'Scheduled',
  'Published',
  'Invoiced',
  'Partially paid',
  'Paid',
  'Lost',
  'Cancelled',
];
export const CONFIRM_DEAL = {
  'Pitch sent': 'Was the pitch really sent?',
  'Contract signed': 'Has the contract been signed?',
  Confirmed: 'Is this deal confirmed?',
  Approved: 'Has the brand approved the content?',
  Published: 'Is the content live?',
  'Partially paid': 'Has part of the payment arrived?',
  Paid: 'Has the full payment arrived?',
};
const ENDED = ['Paid', 'Lost', 'Cancelled'];
export const isOpen = (deal) => !ENDED.includes(deal.stage);
export const isLost = (deal) => ['Lost', 'Cancelled'].includes(deal.stage);
export const reached = (deal, stage) => !isLost(deal) && DEAL_STAGES.indexOf(deal.stage) >= DEAL_STAGES.indexOf(stage);
export const isNegotiating = (deal) => isOpen(deal) && reached(deal, 'Interested') && !reached(deal, 'Contract signed');
export const APPROVALS = ['Not asked', 'Waiting', 'Approved', 'Declined'];
export const CONTRACT_REVIEW = ['No contract yet', 'Waiting for review', 'Reviewed'];
export const EXCLUSIVITY = ['Not discussed', 'None', 'Yes'];

export const EMPTY_DEAL = {
  id: '',
  creatorId: '',
  creatorName: '',
  brandId: '',
  brandName: '',
  agencyId: '',
  agencyName: '',
  contactId: '',
  campaign: '',
  direction: 'Inbound',
  source: '',
  stage: 'Lead identified',
  gmailUrl: '',
  currency: 'USD',
  initialOffer: '',
  asking: '',
  counter: '',
  agreed: '',
  signedOn: '', // set when the stage reaches "Contract signed"
  minimum: '',
  items: [], // deliverables: [{ id, item, qty, detail }]
  itemsConfirmed: false,
  platforms: '',
  brief: '',
  usageRights: '',
  usageDuration: '',
  licensing: '',
  adPermissions: '',
  exclusivity: 'Not discussed',
  exclusivityCategory: '',
  exclusivityFrom: '',
  exclusivityUntil: '',
  revisions: '',
  postingFrom: '',
  postingTo: '',
  contentDue: '',
  paymentTerms: '',
  contractRef: '',
  contractReview: 'No contract yet',
  responsible: 'Isabelle',
  creatorApproval: 'Not asked',
  managementApproval: 'Not asked',
  nextAction: '',
  nextFollowUp: '',
  lostReason: '',
  notes: '',
  outreachId: '',
  negotiations: [], // see EMPTY_OFFER
  history: [],
};
/** Short, permanent and easy to say: from the record's own id. */
export const dealRef = (deal) => `D-${String(deal.id).replace(/[^a-z0-9]/gi, '').slice(0, 6).toUpperCase()}`;
export const dealTitle = (deal) => [deal.brandName || 'No brand', deal.campaign].filter(Boolean).join(' · ');

export const FROM_BRAND = 'From the brand';
export const FROM_US = 'From us';
export const OUTCOMES = ['Waiting', 'Countered', 'Accepted', 'Declined'];
export const EMPTY_OFFER = { id: '', at: '', direction: FROM_BRAND, amount: '', currency: 'USD', deliverables: '', rights: '', notes: '', link: '', outcome: 'Waiting' };
export const offersInOrder = (deal) => [...(deal.negotiations || [])].sort((a, b) => String(a.at).localeCompare(String(b.at)));

export const describeItems = (items = []) => items.filter((i) => i.item).map((i) => `${Number(i.qty) > 1 ? `${i.qty} × ` : ''}${i.item}${i.detail?.trim() ? ` (${i.detail.trim()})` : ''}`).join('\n');

/** Keeps the deal's own amounts in step with a new entry: blanks are filled in, and our newest figure is the counteroffer. */
export function withOffer(deal, offer) {
  const negotiations = [...(deal.negotiations || []).filter((o) => o.id !== offer.id), offer];
  const next = { ...deal, negotiations };
  if (!known(offer.amount) || offer.currency !== deal.currency) return next;
  if (offer.direction === FROM_BRAND && !known(deal.initialOffer)) next.initialOffer = offer.amount;
  if (offer.direction === FROM_US) {
    if (!known(deal.asking)) next.asking = offer.amount;
    else if (offersInOrder(next).filter((o) => o.direction === FROM_US).at(-1).id === offer.id && Number(offer.amount) !== Number(deal.asking)) next.counter = offer.amount;
  }
  if (offer.outcome === 'Accepted' && !known(deal.agreed)) next.agreed = offer.amount;
  return next;
}

/** What the brand has put on the table: the agreed amount, its newest offer, or its first one. { amount, currency, what } or null. */
export function onTheTable(deal) {
  if (known(deal.agreed)) return { amount: Number(deal.agreed), currency: deal.currency, what: 'The agreed amount' };
  const latest = offersInOrder(deal).filter((o) => o.direction === FROM_BRAND && known(o.amount)).at(-1);
  if (latest) return { amount: Number(latest.amount), currency: latest.currency, what: 'The brand’s latest offer' };
  return known(deal.initialOffer) ? { amount: Number(deal.initialOffer), currency: deal.currency, what: 'The brand’s offer' } : null;
}

/**
 * How far the offer has moved since the first one: { from, to, currency, amount, percent, caution } or { caution } when
 * the two can't be compared, or null when there aren't two figures yet.
 */
export function improvement(deal) {
  const fromBrand = offersInOrder(deal).filter((o) => o.direction === FROM_BRAND && known(o.amount));
  const first = fromBrand[0] || (known(deal.initialOffer) ? { amount: deal.initialOffer, currency: deal.currency, deliverables: '' } : null);
  const last = known(deal.agreed) ? { amount: deal.agreed, currency: deal.currency, deliverables: describeItems(deal.items) } : fromBrand.length > 1 ? fromBrand.at(-1) : null;
  if (!first || !last) return null;
  if (first.currency !== last.currency) return { caution: `The first offer is in ${first.currency} and the latest in ${last.currency}, so they can’t be compared.` };
  const [a, b] = [plain(first.deliverables), plain(last.deliverables)];
  const caution = a && b ? (a === b ? '' : 'The deliverables changed along the way, so this isn’t like for like.') : 'The deliverables weren’t noted on both, so check they match.';
  const amount = Number(last.amount) - Number(first.amount);
  return { from: Number(first.amount), to: Number(last.amount), currency: first.currency, amount, percent: Number(first.amount) ? Math.round((amount / Number(first.amount)) * 1000) / 10 : null, caution };
}

/**
 * The creator's approved rates for these deliverables, added up: { total, currency, missing: [items without one] }.
 * which: 'asking' | 'minimum'. total is null unless every deliverable has a rate in this currency.
 */
export function fromRateCard(deal, rates, which, day = today()) {
  const approved = rateCard(rates, deal.creatorId, day).current.filter((r) => r.status === APPROVED && r.currency === deal.currency && known(r[which]));
  const items = (deal.items || []).filter((i) => i.item);
  const missing = [];
  let total = 0;
  for (const { item, qty, detail } of items) {
    const options = approved.filter((r) => r.item === item);
    const rate = options.find((r) => plain(r.detail) === plain(detail)) || (options.length === 1 ? options[0] : null);
    if (rate) total += Number(rate[which]) * (Number(qty) || 1);
    else missing.push(item);
  }
  return { total: items.length && !missing.length ? total : null, currency: deal.currency, missing };
}

const PERPETUAL = /perpetu|forever|indefinite|lifetime|unlimited (time|term|usage|use)|no (end date|time limit)/i;
const UNLIMITED = /unlimited|no limit|as many as/i;
/** Whether a text says it, ignoring "no perpetual usage". */
const says = (text, pattern) =>
  String(text || '')
    .split(/[.;\n]/)
    .some((part) => pattern.test(part) && !/\b(no|not|non|without|never|excludes?|excluding)\b[^,]*$/i.test(part.slice(0, part.search(pattern))));
const overlaps = (a1, a2, b1, b2) => (!a1 || !b2 || a1 <= b2) && (!b1 || !a2 || b1 <= a2);
const daysUntil = (date, day) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`)) / 86_400_000);

/** Things to check on an open deal. They inform; they never accept, reject or change anything. */
export function dealWarnings(deal, { creators = [], brands = [], contacts = [], deals = [], rates = [], campaigns = [], deliverables = [] } = {}, day = today()) {
  if (!isOpen(deal)) return [];
  const list = [];
  const creator = creators.find((c) => c.id === deal.creatorId);
  const brand = brands.find((b) => b.id === deal.brandId);
  if (brand?.doNotContact) list.push(`${brand.name} is marked do not contact.`);
  if (contacts.find((c) => c.id === deal.contactId)?.doNotContact) list.push('The contact is marked do not contact.');
  if (creator && deal.brandName) list.push(...brandConflicts(creator, deal.brandName, day).warnings.filter((text) => !/under negotiation|already works with/.test(text)));

  const offer = onTheTable(deal);
  const card = fromRateCard(deal, rates, 'minimum', day);
  const minimum = known(deal.minimum) ? Number(deal.minimum) : card.total;
  if (offer && minimum != null) {
    if (offer.currency !== deal.currency) list.push(`${offer.what} is in ${offer.currency} and the minimum is in ${deal.currency}, so compare them yourself.`);
    else if (offer.amount < minimum) list.push(`${offer.what} (${money(offer.amount, offer.currency)}) is ${money(minimum - offer.amount, deal.currency)} below the approved minimum.`);
  }

  const rights = [deal.usageRights, deal.usageDuration, deal.licensing, deal.adPermissions];
  if (rights.some((text) => says(text, PERPETUAL))) list.push('The rights look perpetual. Ask for an end date.');
  if (says(deal.revisions, UNLIMITED)) list.push('Revisions are unlimited. Agree on a number.');
  if (reached(deal, 'Negotiating') && !reached(deal, 'Published')) {
    if (!deal.paymentTerms.trim()) list.push('Payment terms are missing.');
    if (!deal.usageDuration.trim() && !/\b(no|none)\b/i.test(deal.usageRights)) list.push('How long the brand can use the content is missing.');
    if (deal.exclusivity === 'Not discussed') list.push('Exclusivity hasn’t been made clear.');
  }
  if (deal.exclusivity === 'Yes' && (!deal.exclusivityCategory.trim() || !deal.exclusivityUntil)) list.push('The exclusivity is unclear: add what it covers and when it ends.');

  // Other signed deals of this creator with an exclusivity in the same category at the same time.
  const from = deal.exclusivity === 'Yes' ? deal.exclusivityFrom || deal.postingFrom : deal.postingFrom || deal.contentDue;
  const until = deal.exclusivity === 'Yes' ? deal.exclusivityUntil : deal.postingTo || from;
  const category = plain(deal.exclusivityCategory || brand?.industry);
  for (const other of deals) {
    if (other.id === deal.id || !deal.creatorId || other.creatorId !== deal.creatorId || other.brandId === deal.brandId || isLost(other) || other.exclusivity !== 'Yes' || !reached(other, 'Contract signed')) continue;
    if (other.exclusivityUntil && other.exclusivityUntil < day) continue;
    if (!overlaps(from, until, other.exclusivityFrom, other.exclusivityUntil)) continue;
    const theirs = plain(other.exclusivityCategory);
    const dates = other.exclusivityUntil ? ` until ${other.exclusivityUntil}` : '';
    if (category && theirs && (category === theirs || ` ${category} `.includes(` ${theirs} `) || ` ${theirs} `.includes(` ${category} `))) list.push(`It overlaps with the ${other.exclusivityCategory} exclusivity for ${other.brandName}${dates}.`);
    else if (!category || !theirs) list.push(`${other.brandName} has an exclusivity${dates}. Check that this deal doesn’t break it.`);
  }

  if (deal.creatorApproval === 'Declined') list.push('The creator said no.');
  else if (reached(deal, 'Pending creator approval') && deal.creatorApproval !== 'Approved') list.push('The creator hasn’t approved it yet.');
  if (deal.managementApproval === 'Declined') list.push('Management said no.');
  else if (reached(deal, 'Pending management approval') && deal.managementApproval !== 'Approved') list.push('Management hasn’t approved it yet.');
  if (reached(deal, 'Contract pending') && !deal.items.some((i) => i.item)) list.push('No deliverables have been added.');
  else if (reached(deal, 'Contract pending') && !deal.itemsConfirmed) list.push('The deliverables aren’t confirmed.');
  if (deal.contractReview === 'Waiting for review') list.push('The contract is waiting for review.');

  if (!hasContent(deal, campaigns, deliverables))
    for (const [date, label, doneAt] of [
      [deal.contentDue, 'Content is due', 'Content submitted'],
      [deal.postingTo, 'The posting window closes', 'Published'],
    ]) {
      if (!isDate(date) || reached(deal, doneAt)) continue;
      const left = daysUntil(date, day);
      if (left <= 7) list.push(left < 0 ? `${label === 'Content is due' ? 'The content deadline' : 'The posting window'} passed on ${date}.` : `${label} ${left === 0 ? 'today' : left === 1 ? 'tomorrow' : `in ${left} days`} (${date}).`);
    }
  return [...new Set(list)];
}
/** Once the content is planned in a campaign, the campaign's dates count instead of the deal's. */
const hasContent = (deal, campaigns, deliverables) => campaigns.some((c) => c.dealId === deal.id && deliverables.some((p) => p.campaignId === c.id));
/** Open deals in the order to go through them: by follow-up date, then the ones without a date, the oldest change first. */
export const dealTurns = (deals) =>
  deals.filter(isOpen).sort((a, b) => (a.nextFollowUp || '9').localeCompare(b.nextFollowUp || '9') || String(a.updatedAt || '').localeCompare(String(b.updatedAt || '')));

export const dealDue = (deal, day = today()) => isOpen(deal) && !!deal.nextFollowUp && deal.nextFollowUp <= day;

/** Money in open deals, one total per currency. Never converted or added together. */
export function openTotals(deals) {
  const totals = new Map();
  for (const deal of deals.filter(isOpen)) {
    const offer = onTheTable(deal);
    if (offer) totals.set(offer.currency, (totals.get(offer.currency) || 0) + offer.amount);
  }
  return [...totals].sort((a, b) => b[1] - a[1]).map(([currency, amount]) => money(amount, currency));
}

export const NO_DEAL_FILTERS = { query: '', creatorId: '', brandId: '', stage: '', direction: '', show: 'open' };
/** show: 'open' | 'attention' | 'due' | 'closed' | 'all'. warnings(deal) and the query text are passed in. */
export function dealMatches(deal, f, { warnings = () => [], text = '' } = {}, day = today()) {
  if (f.show === 'open' && !isOpen(deal)) return false;
  if (f.show === 'closed' && isOpen(deal)) return false;
  if (f.show === 'due' && !dealDue(deal, day)) return false;
  if (f.show === 'attention' && !warnings(deal).length) return false;
  if (f.creatorId && deal.creatorId !== f.creatorId) return false;
  if (f.brandId && deal.brandId !== f.brandId) return false;
  if (f.stage && deal.stage !== f.stage) return false;
  if (f.direction && deal.direction !== f.direction) return false;
  return !f.query.trim() || plain(text).includes(plain(f.query));
}

// ---- a brand's whole story ----

/** Everything linked to a brand, with the newest contact and the next follow-up. */
export function brandStory(brand, { contacts = [], outreach = [], deals = [], communications = [] }, day = today()) {
  const mine = (list) => list.filter((x) => x.brandId === brand.id || x.agencyId === brand.id);
  const story = { contacts: contacts.filter((c) => c.brandId === brand.id), outreach: mine(outreach), deals: mine(deals), log: communications.filter((x) => x.brandId === brand.id) };
  const past = [
    ...story.log.map((x) => x.date),
    ...story.outreach.flatMap((o) => [o.sentOn, o.firstFollowUpOn, o.secondFollowUpOn, o.lastResponse]),
    ...story.deals.flatMap((d) => (d.negotiations || []).map((n) => String(n.at).slice(0, 10))),
  ].filter((d) => d && d <= day);
  const next = [
    ...story.log.filter((x) => !x.resolved).map((x) => x.followUp),
    ...story.outreach.filter((o) => !followUpStop(o, { brands: [brand], contacts, deals })).map((o) => o.nextFollowUp),
    ...story.deals.filter(isOpen).map((d) => d.nextFollowUp),
  ].filter(Boolean);
  return { ...story, lastInteraction: past.sort().at(-1) || '', nextFollowUp: next.sort()[0] || '' };
}

export const BRAND_VIEWS = [
  ['all', 'All'],
  ['new', 'New'],
  ['high', 'High potential'],
  ['contacted', 'Contacted before'],
  ['waiting', 'Waiting for a reply'],
  ['negotiating', 'Negotiating'],
  ['existing', 'Existing relationships'],
  ['declined', 'Declined before'],
  ['dream', 'Dream brands'],
  ['never', 'Do not contact'],
];
export function inBrandView(brand, view, story, creators) {
  if (view === 'never') return brand.doNotContact;
  if (view === 'all') return true;
  if (brand.doNotContact) return false; // never suggested anywhere else
  const sent = story.outreach.some((o) => o.sentOn) || !!story.lastInteraction;
  if (view === 'new') return brand.status === 'New' && !sent && !story.deals.length;
  if (view === 'high') return brand.priority === 'High' && !['Previously declined', 'Not a fit'].includes(brand.status);
  if (view === 'contacted') return sent || brand.status === 'In contact';
  if (view === 'waiting') return story.outreach.some((o) => WAITING.includes(o.stage));
  if (view === 'negotiating') return story.deals.some(isNegotiating) || story.outreach.some((o) => o.stage === 'Negotiating');
  if (view === 'existing') return brand.status === 'Existing relationship' || story.deals.some((d) => reached(d, 'Contract signed'));
  if (view === 'declined') return brand.status === 'Previously declined' || story.outreach.some((o) => o.stage === 'Declined') || story.deals.some((d) => d.stage === 'Lost');
  if (view === 'dream') return dreamOf(brand, creators).length > 0;
  return false;
}

// ---- dates for My calendar ----

/** Follow-ups (which can be dragged) and deadlines (which can't), shown on the calendar by themselves. */
export function businessItems({ outreach = [], deals = [], brands = [], contacts = [], campaigns = [], deliverables = [] }) {
  const base = { time: '', duration: 30, notes: '', done: false, reminder: '', niche: '', status: '' };
  const items = [];
  for (const o of outreach)
    if (isDate(o.nextFollowUp) && !followUpStop(o, { brands, contacts, deals }))
      items.push({ ...base, id: `outreach:${o.id}`, source: 'outreach', recordId: o.id, type: 'follow-up', title: `Follow up with ${o.brandName || 'the brand'}`, brand: o.brandName, date: o.nextFollowUp, creatorId: o.creatorId, creatorName: o.creatorName });
  for (const d of deals.filter(isOpen)) {
    const add = (key, date, title, extra) => isDate(date) && items.push({ ...base, id: `deal:${d.id}:${key}`, source: 'deal', recordId: d.id, brand: d.brandName, date, title, creatorId: d.creatorId, creatorName: d.creatorName, ...extra });
    add('follow-up', d.nextFollowUp, d.nextAction.trim() ? `${d.nextAction.trim()} (${d.brandName})` : `Follow up on the ${d.brandName} deal`, { type: 'follow-up' });
    if (hasContent(d, campaigns, deliverables)) continue;
    if (!reached(d, 'Content submitted')) add('content', d.contentDue, `Content due: ${d.brandName}`, { type: 'task', locked: true });
    if (!reached(d, 'Published')) add('posting', d.postingTo, `Last day to post: ${d.brandName}`, { type: 'task', locked: true });
  }
  return items;
}

// ---- for prompts ----

const filled = (values) => Object.fromEntries(Object.entries(values).filter(([, value]) => String(value ?? '').trim()));
export const brandValues = (b) => (b ? filled({ brandName: b.name, brandWebsite: b.website, brandIndustry: [b.industry, b.categories].filter(Boolean).join(' · '), targetMarket: b.markets }) : {});
export const contactValues = (c) => (c ? filled({ contactName: [c.firstName, c.lastName].filter(Boolean).join(' '), contactEmail: c.email, contactJobTitle: c.jobTitle }) : {});
export function dealValues(d) {
  if (!d) return {};
  return filled({
    campaignName: d.campaign,
    campaignBrief: d.brief,
    deliverables: describeItems(d.items),
    initialOffer: money(d.initialOffer, d.currency),
    askingRate: money(known(d.counter) ? d.counter : d.asking, d.currency),
    approvedRate: money(d.agreed, d.currency),
    minimumRate: money(d.minimum, d.currency),
    contractDetails: d.contractRef,
    usageRights: [d.usageRights, d.usageDuration && `Duration: ${d.usageDuration}`, d.licensing && `Licensing: ${d.licensing}`, d.adPermissions && `Advertising: ${d.adPermissions}`].filter(Boolean).join('\n'),
    exclusivity: d.exclusivity === 'Yes' ? [d.exclusivityCategory, d.exclusivityFrom && `from ${d.exclusivityFrom}`, d.exclusivityUntil && `until ${d.exclusivityUntil}`].filter(Boolean).join(' ') || 'Yes, details missing' : d.exclusivity === 'None' ? 'None' : '',
    postingWindow: [d.postingFrom, d.postingTo].filter(Boolean).join(' to '),
    paymentTerms: d.paymentTerms,
    currency: d.currency,
    gmailThread: d.gmailUrl,
  });
}

/** The name to show for a linked creator, even after they were deleted. */
export const creatorLabel = (record, creators) => {
  const creator = creators.find((c) => c.id === record.creatorId);
  return creator ? fullName(creator) : record.creatorName || '';
};
