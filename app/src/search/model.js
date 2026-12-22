// Searching everything at once, and the quick commands. Built in memory from the open workspace: nothing is stored, so a
// locked workspace has nothing to find. Private notes, contract details, commissions and rate figures are left out, because
// results can be seen by anyone looking at the screen.
import { eventLabel, formatTime } from '../calendar.js';
import { EARLY_STAGES, formatFollowers, shortDay, stageOf, today } from '../data.js';
import { campaignTitle, pieceTitle } from '../crm/campaigns.js';
import { contactName, creatorLabel, dealTitle, domainOf, plain } from '../crm/model.js';
import { aboutText, approver, facts, linksOf } from '../daily/model.js';
import { paymentStatus, paymentTitle } from '../finance/model.js';
import { documentText, entryText } from '../knowledge/model.js';
import { reportText, reportTitle, researchText } from '../reports/model.js';
import { templateText } from '../templates/model.js';
import { fullName, onRoster } from '../talent/model.js';

const PRIVATE = new Set(['id', 'history', 'avatar', 'corporate', 'privateNotes', 'contractInfo', 'score', 'calendarTimezone', 'deckLanguage', 'deckOverride', 'createdAt', 'updatedAt']);
/** Every text of a creator that can be shown around other people. */
export function creatorText(c) {
  const words = [];
  const add = (value, key) => {
    if (PRIVATE.has(key) || value == null || value === '') return;
    if (typeof value === 'object') Object.entries(value).forEach(([k, v]) => add(v, Array.isArray(value) ? '' : k));
    else words.push(value);
  };
  add(c);
  return plain(words.join(' '));
}

/** What a result is, in the order groups are shown when they match equally well. */
export const KINDS = { command: 'Do something', page: 'Pages', creator: 'Creators', prospect: 'Prospects', brand: 'Brands', contact: 'Contacts', deal: 'Deals', campaign: 'Campaigns', piece: 'Deliverables', outreach: 'Brand outreach', task: 'Tasks', event: 'Calendar', approval: 'Approvals', thread: 'Emails', payment: 'Payments', report: 'Trend reports', research: 'Research', template: 'Email templates', prompt: 'AI prompts', workflow: 'Workflows', entry: 'Knowledge', document: 'Documents', log: 'Notes and calls' };

/**
 * One entry per record: { key, kind, title, sub, text, open }. open is [kind, record, tab] for a window, or ['event' |
 * 'prompt' | 'template' | 'workflow', record].
 */
export function searchIndex(data) {
  const { creators = [], brands = [], contacts = [], deals = [], campaigns = [], deliverables = [], outreach = [], tasks = [], events = [], approvals = [], threads = [], payments = [], reports = [], research = [], templates = [], prompts = [], workflows = [], knowledge = [], documents = [], communications = [] } = data;
  const list = [];
  const add = (kind, r, title, sub, text, open = [kind, r]) => list.push({ key: `${kind}:${r.id}`, kind, title: title || 'No title', sub: sub || '', name: plain(title), text: plain([title, sub, text].join(' ')), open });
  const brandOf = (id) => brands.find((b) => b.id === id)?.name || '';
  for (const c of creators)
    add(!onRoster(c) && EARLY_STAGES.includes(stageOf(c)) ? 'prospect' : 'creator', c, fullName(c), facts(c.niche, formatFollowers(c.followers) !== '—' && `${formatFollowers(c.followers)} followers`, onRoster(c) ? c.relationship : stageOf(c)), creatorText(c), ['creator', c]);
  for (const b of brands) add('brand', b, b.name, facts(b.industry, domainOf(b.website), b.doNotContact ? 'Do not contact' : b.status), [b.parentCompany, b.categories, b.markets, b.description, b.notes].join(' '));
  for (const c of contacts) add('contact', c, contactName(c), facts(c.jobTitle, brandOf(c.brandId) || c.company, c.email), [c.department, c.country, c.notes].join(' '));
  for (const d of deals) add('deal', d, dealTitle(d), facts(creatorLabel(d, creators), d.stage), [d.agencyName, d.brief, d.platforms, d.nextAction, d.notes, (d.items || []).map((i) => i.item).join(' ')].join(' '));
  for (const c of campaigns) add('campaign', c, campaignTitle(c), facts(creatorLabel(c, creators), c.status), [c.brief, c.objectives, c.keyMessages, c.hashtags, c.notes].join(' '));
  for (const p of deliverables) {
    const c = campaigns.find((x) => x.id === p.campaignId);
    add('piece', p, pieceTitle(p), facts(c && campaignTitle(c), c && creatorLabel(c, creators), p.stage), [p.caption, p.notes, p.platform].join(' '));
  }
  for (const o of outreach) add('outreach', o, o.brandName || 'No brand', facts(creatorLabel(o, creators), o.stage), [o.concept, o.subject, o.agencyName, o.notes].join(' '));
  for (const t of tasks) add('task', t, t.title, facts(aboutText(t, data), t.done ? 'Done' : t.due && `Due ${shortDay(t.due)}`), [t.notes, (t.steps || []).map((s) => s.text).join(' ')].join(' '));
  for (const e of events) add('event', e, eventLabel(e), facts(shortDay(e.date), e.time && formatTime(e.time), e.done && 'Done'), [e.creatorName, e.brand, e.notes].join(' '));
  for (const a of approvals) add('approval', a, a.title, facts(approver(a, creators), a.status), [aboutText(a, data), a.info, a.decision, a.notes].join(' '));
  for (const t of threads) add('thread', t, t.subject, facts(t.sender, t.archived ? 'Archived' : t.stage), [t.recipient, aboutText(t, data), t.summary, t.nextAction].join(' '));
  for (const p of payments) {
    const d = deals.find((x) => x.id === p.dealId);
    add('payment', p, paymentTitle(p), facts(d && dealTitle(d), d && creatorLabel(d, creators), paymentStatus(p)), p.notes);
  }
  for (const r of reports) add('report', r, reportTitle(r), facts(r.stage, r.niche), reportText(r));
  for (const x of research) add('research', x, x.title, facts(x.kind, x.niche, x.platform), researchText(x));
  for (const t of templates) add('template', t, t.title, facts(t.category, t.language), templateText(t));
  for (const p of prompts.filter((x) => !x.archived)) add('prompt', p, p.title, p.description, [p.body, (p.tags || []).join(' ')].join(' '));
  for (const w of workflows.filter((x) => !x.archived)) add('workflow', w, w.name || w.title, w.description, '');
  for (const e of knowledge) add('entry', e, e.title, facts(e.category, e.kind), entryText(e, data));
  for (const d of documents) add('document', d, d.title || d.type, facts(d.type, aboutText(d, data)), documentText(d, data));
  for (const x of communications) {
    const c = creators.find((y) => y.id === x.creatorId);
    const b = brands.find((y) => y.id === x.brandId);
    if (c || b) add('log', x, x.title || x.type, facts(c ? fullName(c) : b.name, x.type, shortDay(x.date)), [x.summary, x.decision].join(' '), c ? ['creator', c, 'contact'] : ['brand', b, 'log']);
  }
  return list;
}

/** Commands and pages, in the same shape. say: more words that should find it. */
export const actionEntry = (kind, id, title, sub, say, run) => ({ key: `${kind}:${id}`, kind, title, sub, name: plain(title), text: plain([title, sub, say].join(' ')), run });

/** 0 = no match. The name counts more than the details, and the start of a word more than the middle. */
function score(entry, words, whole) {
  if (!words.every((w) => entry.text.includes(w))) return 0;
  if (entry.name === whole) return 100;
  if (entry.name.startsWith(whole)) return 80;
  const starts = (w) => ` ${entry.name}`.includes(` ${w}`);
  if (words.every(starts)) return 60;
  if (words.every((w) => entry.name.includes(w))) return 40;
  return words.some(starts) ? 20 : 10;
}

/**
 * The best matches in groups: [{ kind, label, items, total }]. Whole groups are ordered by their best result, so typing a
 * brand's name shows the brand before the emails that mention it. Short words only match names, to keep it quick to read.
 */
export function search(entries, query, perGroup = 5) {
  const whole = plain(query);
  if (!whole) return [];
  const words = whole.split(' ');
  const least = whole.length < 2 ? 40 : 1;
  const groups = new Map();
  for (const entry of entries) {
    const points = score(entry, words, whole);
    if (points < least) continue;
    if (!groups.has(entry.kind)) groups.set(entry.kind, []);
    groups.get(entry.kind).push([points, entry]);
  }
  const order = Object.keys(KINDS);
  return [...groups]
    .map(([kind, found]) => {
      found.sort((a, b) => b[0] - a[0] || a[1].title.localeCompare(b[1].title));
      return { kind, label: KINDS[kind], best: found[0][0], total: found.length, items: found.slice(0, perGroup).map(([, entry]) => entry) };
    })
    .sort((a, b) => b.best - a.best || order.indexOf(a.kind) - order.indexOf(b.kind));
}

/** What can be started from a result: [[label, kind, start]]. The new record is already linked. */
export function nextSteps(entry) {
  if (!entry.open) return [];
  const [kind, r] = entry.open;
  const about = ['creator', 'brand', 'deal', 'campaign'].includes(kind) && entry.kind !== 'log' ? linksOf(kind, r) : null;
  if (!about) return [];
  const named = { creatorId: about.creatorId, creatorName: about.creatorName, brandId: about.brandId, brandName: about.brandName };
  return [
    ['Add task', 'task', about],
    ...(kind === 'creator' || kind === 'brand' ? [['Start brand outreach', 'outreach', named], ['Add deal', 'deal', named]] : []),
    ...(kind === 'brand' ? [['Add contact', 'contact', { brandId: r.id, company: r.name }]] : []),
    ...(kind === 'deal' ? [['Add payment', 'payment', { dealId: r.id, currency: r.currency }]] : []),
    ...(kind !== 'brand' ? [['Ask for an approval', 'approval', { ...about, requestedOn: today() }]] : []),
    ['Add email', 'thread', about],
  ];
}

/** Recently opened, newest first. Only the kind and id are remembered, never a name. */
export const withRecent = (recent, kind, id) => [`${kind}:${id}`, ...recent.filter((key) => key !== `${kind}:${id}`)].slice(0, 12);
