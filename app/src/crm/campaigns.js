// Business rules: campaigns and their deliverables. Plain data in, plain data out; saving is in campaignStore.js.
// A campaign always comes from a signed deal. Money, rights and exclusivity stay on the deal and are only shown here.
// In the code a deliverable is a "piece": one Reel, one set of Stories, one video.
import { addDays, isDate } from '../calendar.js';
import { today } from '../data.js';
import { fullName, known } from '../talent/model.js';
import { isLost, isOpen, plain, reached } from './model.js';

// ---- campaigns ----

export const CAMPAIGN_STATUS = ['Planning', 'Active', 'Waiting for results', 'On hold', 'Completed', 'Cancelled'];
export const EMPTY_CAMPAIGN = {
  id: '',
  dealId: '',
  name: '',
  creatorId: '', // these names and links follow the deal
  creatorName: '',
  brandId: '',
  brandName: '',
  agencyId: '',
  agencyName: '',
  contactId: '', // who approves the content
  approvers: '',
  manager: 'Isabelle',
  status: 'Planning',
  startDate: '',
  endDate: '',
  brief: '',
  objectives: '',
  keyMessages: '',
  requirements: '',
  prohibited: '',
  hashtags: '',
  guidelines: '',
  disclosure: '',
  briefUrl: '',
  gmailUrl: '',
  notes: '',
  history: [],
};
export const isRunning = (c) => !['Completed', 'Cancelled'].includes(c.status);
export const campaignTitle = (c) => [c.brandName || 'No brand', c.name].filter(Boolean).join(' · ');
/** Deals that can start a campaign and don't have one. */
export const readyDeals = (deals, campaigns) => deals.filter((d) => isOpen(d) && reached(d, 'Contract signed') && !campaigns.some((c) => c.dealId === d.id));

// ---- deliverables ----

export const PIECE_STAGES = ['Not started', 'In production', 'To review', 'Sent to brand', 'Changes requested', 'Approved', 'Scheduled', 'Published', 'Results sent', 'Cancelled'];
export const CONFIRM_PIECE = {
  'Sent to brand': 'Was it really sent to the brand?',
  Approved: 'Has the brand approved it? No answer isn’t an approval.',
  Published: 'Is it live?',
  'Results sent': 'Were the results really sent?',
};
export const PLATFORMS = ['', 'Instagram', 'TikTok', 'YouTube', 'Facebook', 'Pinterest', 'Snapchat', 'Brand’s own channels', 'In person', 'Other'];
export const MUSIC = ['Not checked', 'No music', 'Commercial licence confirmed', 'Original sound', 'Needs a licence'];
export const METRICS = [
  ['views', 'Views'],
  ['reach', 'Reach'],
  ['likes', 'Likes'],
  ['comments', 'Comments'],
  ['shares', 'Shares'],
  ['saves', 'Saves'],
  ['clicks', 'Link clicks'],
];
export const EMPTY_PIECE = {
  id: '',
  campaignId: '',
  item: '',
  platform: '',
  quantity: '1',
  description: '',
  stage: 'Not started',
  draftDue: '',
  submitDue: '',
  revisionDue: '',
  publishOn: '',
  approvedOn: '',
  publishedOn: '',
  url: '',
  disclosure: '',
  music: 'Not checked',
  usageUntil: '',
  adCode: '',
  adCodeUntil: '',
  analyticsDue: '',
  resultsSentOn: '',
  metrics: {},
  rounds: [], // versions sent to the brand: see EMPTY_ROUND
  notes: '',
  history: [],
};
export const EMPTY_ROUND = { id: '', sentOn: '', link: '', feedback: '', answeredOn: '', outcome: '' };
export const ROUND_OUTCOMES = ['', 'Changes requested', 'Approved'];

const order = (stage) => PIECE_STAGES.indexOf(stage);
export const isCancelled = (p) => p.stage === 'Cancelled';
export const pieceAt = (p, stage) => !isCancelled(p) && order(p.stage) >= order(stage);
export const pieceTitle = (p) => [`${Number(p.quantity) > 1 ? `${p.quantity} × ` : ''}${p.item || 'Deliverable'}`, p.description?.trim()].filter(Boolean).join(' · ');
export const piecesOf = (campaign, deliverables) => deliverables.filter((p) => p.campaignId === campaign.id);

export const platformOf = (item) => ['Instagram', 'TikTok', 'YouTube'].find((name) => item.includes(name)) || (item === 'UGC' ? 'Brand’s own channels' : item === 'Event attendance' ? 'In person' : '');
const MAX_SPLIT = 20;
/** Stories go out as one set. Anything else becomes one piece each, so every video has its own dates and approval. */
const staysTogether = (item) => /story|package/i.test(item);

/** A new campaign with the deal's details already in it. The deal isn't changed. */
export function campaignFromDeal(deal, newId = () => crypto.randomUUID()) {
  const campaign = {
    ...EMPTY_CAMPAIGN,
    id: newId(),
    dealId: deal.id,
    name: deal.campaign,
    ...followsDeal(deal),
    contactId: deal.contactId,
    manager: deal.responsible || 'Isabelle',
    endDate: deal.postingTo,
    brief: deal.brief,
    gmailUrl: deal.gmailUrl,
  };
  const pieces = (deal.items || [])
    .filter((i) => i.item)
    .flatMap(({ item, qty, detail }) => {
      const count = Math.max(1, Math.round(Number(qty) || 1));
      const split = count > 1 && count <= MAX_SPLIT && !staysTogether(item);
      return Array.from({ length: split ? count : 1 }, (_, i) => ({
        ...EMPTY_PIECE,
        id: newId(),
        campaignId: campaign.id,
        item,
        platform: platformOf(item),
        quantity: split ? '1' : String(count),
        description: [detail?.trim(), split && `${i + 1} of ${count}`].filter(Boolean).join(', '),
        submitDue: deal.contentDue,
        publishOn: deal.postingTo,
      }));
    });
  return { campaign, pieces };
}
export const followsDeal = (deal) => Object.fromEntries(['creatorId', 'creatorName', 'brandId', 'brandName', 'agencyId', 'agencyName'].map((key) => [key, deal[key]]));

/**
 * The piece at another stage, with what that means written down: a new version when it's sent, the answer when there is
 * one, and the approval and publication dates. Going back clears the dates that no longer hold.
 */
export function atPieceStage(piece, stage, day = today(), newId = () => crypto.randomUUID()) {
  const next = { ...piece, stage, rounds: [...(piece.rounds || [])] };
  if (stage === 'Cancelled') return next;
  const last = next.rounds.at(-1);
  const answer = (outcome) => (next.rounds[next.rounds.length - 1] = { ...last, outcome, answeredOn: last.outcome === outcome && last.answeredOn ? last.answeredOn : day });
  if (stage === 'Sent to brand') {
    if (last?.outcome === 'Approved') next.rounds[next.rounds.length - 1] = { ...last, outcome: '', answeredOn: '' };
    else if (!last || last.outcome) next.rounds.push({ ...EMPTY_ROUND, id: newId(), sentOn: day });
  }
  if (stage === 'Changes requested') {
    if (last) answer('Changes requested');
    else next.rounds.push({ ...EMPTY_ROUND, id: newId(), outcome: 'Changes requested', answeredOn: day });
  }
  if (stage === 'Approved') {
    if (last) answer('Approved');
    next.approvedOn ||= day;
  }
  if (order(stage) < order('Approved')) next.approvedOn = '';
  if (stage === 'Published') next.publishedOn ||= day;
  if (order(stage) < order('Published')) next.publishedOn = '';
  if (stage === 'Results sent') next.resultsSentOn ||= day;
  else next.resultsSentOn = '';
  return next;
}

// ---- dates ----

/** The working dates of a piece, in order: [{ key, label, date, done }]. Only ones with a date. */
export function deadlines(p) {
  if (isCancelled(p)) return [];
  const sent = (p.rounds || []).length > 0 || pieceAt(p, 'Sent to brand');
  return [
    { key: 'draftDue', label: 'Draft due', date: p.draftDue, done: sent || pieceAt(p, 'To review') },
    { key: 'submitDue', label: 'Send to brand', date: p.submitDue, done: sent },
    { key: 'revisionDue', label: 'Changes due', date: p.revisionDue, done: p.stage !== 'Changes requested' },
    { key: 'publishOn', label: 'Publish by', date: p.publishOn, done: pieceAt(p, 'Published') },
    { key: 'analyticsDue', label: 'Send results', date: p.analyticsDue, done: pieceAt(p, 'Results sent') },
  ].filter((d) => isDate(d.date));
}
export const nextDeadline = (pieces) => pieces.flatMap((p) => deadlines(p).filter((d) => !d.done).map((d) => ({ ...d, piece: p }))).sort((a, b) => a.date.localeCompare(b.date))[0] || null;
export const pieceDue = (p, day = today()) => deadlines(p).some((d) => !d.done && d.date <= day);

const daysUntil = (date, day) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`)) / 86_400_000);
export const inDays = (n) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n < 0 ? `${-n} days ago` : `in ${n} days`);

/** The last day of usage rights, from words like "90 days from posting", or '' when the words don't give a length. */
export function usageEnd(text, from) {
  const found = String(text || '').match(/(\d+)\s*-?\s*(day|week|month|year)s?\b/i);
  if (!found || !isDate(from)) return '';
  const n = Number(found[1]);
  const unit = found[2].toLowerCase();
  if (n < 1 || n > 1000) return '';
  if (unit === 'day' || unit === 'week') return addDays(from, n * (unit === 'week' ? 7 : 1));
  const [y, m, d] = from.split('-').map(Number);
  const months = m - 1 + n * (unit === 'year' ? 12 : 1);
  const year = y + Math.floor(months / 12);
  const lastDay = new Date(Date.UTC(year, (months % 12) + 1, 0)).getUTCDate();
  return `${year}-${String((months % 12) + 1).padStart(2, '0')}-${String(Math.min(d, lastDay)).padStart(2, '0')}`;
}

// ---- things to check (advice only) ----

const SOON = 3;
const RIGHTS_SOON = 14;

export function pieceWarnings(p, { campaign, deal } = {}, day = today()) {
  if (isCancelled(p) || (campaign && !isRunning(campaign))) return [];
  const list = [];
  for (const d of deadlines(p)) {
    const left = daysUntil(d.date, day);
    if (!d.done && left <= SOON) list.push(`${d.label}: ${inDays(left)} (${d.date}).`);
  }
  const included = String(deal?.revisions || '').match(/\d+/);
  const asked = (p.rounds || []).filter((r) => r.outcome === 'Changes requested').length;
  if (included && asked > Number(included[0])) list.push(`The brand has asked for changes ${asked} times, and the deal includes ${included[0]}.`);
  if (p.stage !== 'Results sent' && !pieceAt(p, 'Published') && p.publishOn && deal) {
    if (deal.postingTo && p.publishOn > deal.postingTo) list.push(`It’s planned after the posting window, which ends ${deal.postingTo}.`);
    if (deal.postingFrom && p.publishOn < deal.postingFrom) list.push(`It’s planned before the posting window, which starts ${deal.postingFrom}.`);
  }
  if (p.music === 'Needs a licence' && !pieceAt(p, 'Published')) list.push('The music still needs a licence.');
  if (pieceAt(p, 'Approved') && !p.disclosure.trim() && !campaign?.disclosure?.trim() && p.item !== 'UGC') list.push('The advertising disclosure isn’t noted.');
  if (pieceAt(p, 'Scheduled') && !p.approvedOn) list.push('There’s no approval from the brand on record.');
  if (pieceAt(p, 'Published')) {
    if (!p.url.trim() && !['UGC', 'Event attendance'].includes(p.item)) list.push('Add the link to the published content.');
    if (!p.usageUntil && usageEnd(deal?.usageDuration, day)) list.push(`The usage rights are “${deal.usageDuration.trim()}”, but their end date isn’t set.`);
  }
  for (const [date, label] of [
    [p.usageUntil, 'The usage rights'],
    [p.adCodeUntil, 'The ad code'],
  ]) {
    if (!isDate(date)) continue;
    const left = daysUntil(date, day);
    if (left >= 0 && left <= RIGHTS_SOON) list.push(`${label} end${label.endsWith('code') ? 's' : ''} ${inDays(left)} (${date}).`);
  }
  return list;
}

export function campaignWarnings(c, { deals = [], deliverables = [] } = {}, day = today()) {
  if (!isRunning(c)) return [];
  const deal = deals.find((d) => d.id === c.dealId);
  const pieces = piecesOf(c, deliverables);
  const live = pieces.filter((p) => !isCancelled(p));
  const list = [];
  if (deal && isLost(deal)) list.push(`The deal is marked ${deal.stage.toLowerCase()}.`);
  if (deal && !deal.contractRef.trim()) list.push('The deal has no contract link or reference.');
  if (!live.length) list.push('No deliverables have been added.');
  const same = new Map(); // the same point about several deliverables is said once
  for (const p of live) for (const text of pieceWarnings(p, { campaign: c, deal }, day)) same.set(text, [...(same.get(text) || []), p]);
  for (const [text, about] of same) list.push(about.length > 1 ? `${about.length === live.length ? 'All' : about.length} deliverables. ${text}` : `${pieceTitle(about[0])}. ${text}`);
  const started = live.some((p) => pieceAt(p, 'In production'));
  if (c.status === 'Planning' && started) list.push('The content has started, and the campaign still says Planning.');
  if (live.length && live.every((p) => pieceAt(p, 'Results sent'))) list.push('Everything is published and reported. You can mark the campaign as completed.');
  return list;
}

export function progress(pieces) {
  const live = pieces.filter((p) => !isCancelled(p));
  return { total: live.length, published: live.filter((p) => pieceAt(p, 'Published')).length };
}

/** The deal stage that matches the content, or '' when the deal already says so. Only ever a suggestion. */
export function dealStageFor(deal, pieces) {
  const live = pieces.filter((p) => !isCancelled(p));
  if (!deal || !live.length || isLost(deal) || !reached(deal, 'Contract signed') || reached(deal, 'Invoiced')) return '';
  const all = (stage) => live.every((p) => pieceAt(p, stage));
  const some = (stage) => live.some((p) => pieceAt(p, stage));
  const stage = all('Published')
    ? 'Published'
    : all('Scheduled')
      ? 'Scheduled'
      : all('Approved')
        ? 'Approved'
        : live.some((p) => p.stage === 'Changes requested')
          ? 'Revision requested'
          : all('Sent to brand')
            ? 'Content submitted'
            : some('In production')
              ? 'In production'
              : '';
  return stage === deal.stage ? '' : stage;
}

// ---- rights and exclusivity ----

/**
 * Everything with an end date to watch: usage rights and ad codes of published content, and exclusivities from signed
 * deals and creator profiles. [{ id, kind, what, brandName, creatorId, creatorName, ends, open: [kind, record] | null }]
 */
export function rightsList({ campaigns = [], deliverables = [], deals = [], creators = [] }) {
  const list = [];
  const byId = new Map(campaigns.map((c) => [c.id, c]));
  for (const p of deliverables.filter((x) => !isCancelled(x))) {
    const c = byId.get(p.campaignId);
    if (!c || (c.status === 'Cancelled' && !pieceAt(p, 'Published'))) continue;
    const deal = deals.find((d) => d.id === c.dealId);
    const base = { what: pieceTitle(p), brandName: c.brandName, creatorId: c.creatorId, creatorName: c.creatorName, open: ['piece', p] };
    const usage = [deal?.usageRights, deal?.usageDuration].filter(Boolean).join(' · ');
    if (p.usageUntil || (pieceAt(p, 'Published') && deal?.usageDuration.trim())) list.push({ ...base, id: `usage:${p.id}`, kind: 'Usage rights', terms: usage, ends: p.usageUntil });
    if (p.adCodeUntil || p.adCode.trim()) list.push({ ...base, id: `adcode:${p.id}`, kind: 'Ad code', terms: p.adCode, ends: p.adCodeUntil });
  }
  const signed = deals.filter((d) => d.exclusivity === 'Yes' && reached(d, 'Contract signed'));
  for (const d of signed)
    list.push({ id: `deal:${d.id}`, kind: 'Exclusivity', what: d.exclusivityCategory || 'Category not noted', terms: '', brandName: d.brandName, creatorId: d.creatorId, creatorName: d.creatorName, starts: d.exclusivityFrom, ends: d.exclusivityUntil, open: ['deal', d] });
  for (const creator of creators)
    for (const e of creator.exclusivities || []) {
      if (!e.brand?.trim() || signed.some((d) => d.creatorId === creator.id && plain(d.brandName) === plain(e.brand))) continue; // the deal already says it
      list.push({ id: `creator:${creator.id}:${e.id}`, kind: 'Exclusivity', what: e.category || 'Category not noted', terms: 'From their profile', brandName: e.brand, creatorId: creator.id, creatorName: fullName(creator), ends: e.until || '', open: null });
    }
  return list.sort((a, b) => (a.ends || '9').localeCompare(b.ends || '9') || a.brandName.localeCompare(b.brandName));
}
/** 'ended' | 'soon' (30 days) | 'active' | 'open' (no end date noted) */
export const rightState = (right, day = today()) => (!right.ends ? 'open' : right.ends < day ? 'ended' : daysUntil(right.ends, day) <= 30 ? 'soon' : 'active');
export const daysLeft = (date, day = today()) => daysUntil(date, day);

// ---- dates for My calendar ----

const DAY_BEFORE = '1440'; // in minutes, like the reminders of My calendar
const TWO_WEEKS = '20160';
/** Deadlines (which can be dragged) and rights that end (which can't). Same day, same campaign, same step: one item. */
export function campaignItems({ campaigns = [], deliverables = [], deals = [], creators = [] }) {
  const base = { time: '', duration: 30, notes: '', done: false, reminder: DAY_BEFORE, niche: '', status: '', type: 'task' };
  const items = [];
  for (const c of campaigns) {
    const groups = new Map();
    const add = (key, label, date, piece, locked = false) => {
      const id = `${key}:${date}`;
      if (!groups.has(id)) groups.set(id, { key, label, date, locked, pieces: [] });
      groups.get(id).pieces.push(piece);
    };
    for (const p of piecesOf(c, deliverables).filter((x) => !isCancelled(x))) {
      if (isRunning(c)) for (const d of deadlines(p)) if (!d.done) add(d.key, d.label, d.date, p);
      if (c.status === 'Cancelled' && !pieceAt(p, 'Published')) continue;
      if (isDate(p.usageUntil)) add('usageUntil', 'Usage rights end', p.usageUntil, p, true);
      if (isDate(p.adCodeUntil)) add('adCodeUntil', 'Ad code expires', p.adCodeUntil, p, true);
    }
    for (const { key, label, date, locked, pieces } of groups.values())
      items.push({
        ...base,
        id: `campaign:${c.id}:${key}:${date}`,
        source: 'campaign',
        recordId: c.id,
        pieceIds: pieces.map((p) => p.id),
        field: key,
        brand: c.brandName,
        creatorId: c.creatorId,
        creatorName: c.creatorName,
        title: `${label}: ${pieces.length === 1 ? pieceTitle(pieces[0]) : `${pieces.length} deliverables`} (${c.brandName})`,
        date,
        locked,
        reminder: locked ? TWO_WEEKS : DAY_BEFORE,
      });
  }
  for (const r of rightsList({ deals, creators }))
    if (isDate(r.ends)) items.push({ ...base, id: `exclusivity:${r.id}`, source: r.open ? 'deal' : 'exclusivity', recordId: r.open ? r.open[1].id : r.creatorId, brand: r.brandName, creatorId: r.creatorId, creatorName: r.creatorName, title: `Exclusivity ends: ${r.brandName}`, date: r.ends, locked: true, reminder: TWO_WEEKS });
  return items;
}

/** Short facts to act on for one creator: content that's due, and rights that end soon. */
export function contentNeeds(creatorId, { campaigns = [], deliverables = [] }, day = today()) {
  const own = new Map(campaigns.filter((c) => c.creatorId === creatorId).map((c) => [c.id, c]));
  const pieces = deliverables.filter((p) => own.has(p.campaignId) && !isCancelled(p));
  const due = pieces.filter((p) => isRunning(own.get(p.campaignId)) && pieceDue(p, day)).length;
  return [
    due && `${due} deliverable${due === 1 ? '' : 's'} due`,
    ...new Set(pieces.filter((p) => isDate(p.usageUntil) && p.usageUntil >= day && daysUntil(p.usageUntil, day) <= RIGHTS_SOON).map((p) => `Usage rights with ${own.get(p.campaignId).brandName} end ${p.usageUntil}`)),
  ].filter(Boolean);
}

// ---- results and prompts ----

/** Totals of what was typed in: { views: { total, from } }, where `from` is how many deliverables have that number. */
export function totals(pieces) {
  const live = pieces.filter((p) => !isCancelled(p));
  return Object.fromEntries(
    METRICS.map(([key]) => {
      const numbers = live.map((p) => p.metrics?.[key]).filter(known);
      return [key, { total: numbers.reduce((sum, n) => sum + Number(n), 0), from: numbers.length }];
    }).filter(([, t]) => t.from),
  );
}

const count = (n) => Number(n).toLocaleString('en-US');
export function campaignValues(c, pieces) {
  const live = pieces.filter((p) => !isCancelled(p));
  const block = (pairs) => pairs.filter(([, text]) => text?.trim()).map(([label, text]) => `${label}: ${text.trim()}`).join('\n');
  const dates = (p) => [p.draftDue && `draft ${p.draftDue}`, p.submitDue && `to the brand ${p.submitDue}`, p.publishOn && `publish by ${p.publishOn}`].filter(Boolean).join(', ');
  const values = {
    campaignName: c.name,
    campaignBrief: c.brief,
    deliverables: live.map((p) => `- ${pieceTitle(p)}${dates(p) ? ` (${dates(p)})` : ''}`).join('\n'),
    campaignGoals: c.objectives,
    keyMessages: c.keyMessages,
    contentRules: block([
      ['Must include', c.requirements],
      ['Not allowed', c.prohibited],
      ['Hashtags and tags', c.hashtags],
      ['Guidelines', c.guidelines],
    ]),
    disclosure: c.disclosure,
    campaignResults: live
      .filter((p) => METRICS.some(([key]) => known(p.metrics?.[key])))
      .map((p) => `- ${pieceTitle(p)}${p.publishedOn ? `, published ${p.publishedOn}` : ''}: ${METRICS.filter(([key]) => known(p.metrics[key])).map(([key, label]) => `${label.toLowerCase()} ${count(p.metrics[key])}`).join(', ')}${p.url ? ` ${p.url}` : ''}`)
      .join('\n'),
    contentLinks: live.map((p) => [p, (p.rounds || []).at(-1)?.link || p.url]).filter(([, link]) => link).map(([p, link]) => `- ${pieceTitle(p)}: ${link}`).join('\n'),
    gmailThread: c.gmailUrl,
  };
  return Object.fromEntries(Object.entries(values).filter(([, value]) => String(value || '').trim()));
}
