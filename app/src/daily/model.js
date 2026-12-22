// The rules of the day: tasks, inbox, approvals, who you're waiting for and company updates. Plain data in, plain data
// out; saving is in store.js. Dates that other records already have (follow-ups, deadlines, payments) are shown from
// there, never copied into tasks, so nothing can disagree.
import { addDays, creatorItems, eventLabel, formatDate, formatTime, isDate, weekday } from '../calendar.js';
import { FINISHED_STAGES, TEAM_TIMEZONE, plural, stageOf, today } from '../data.js';
import { WAITING, businessItems, contactName, creatorLabel, dealTitle, followUpStop, isNegotiating, isOpen, outreachSettings, reached, sentCounts } from '../crm/model.js';
import { campaignItems, campaignTitle, isCancelled, isRunning, pieceAt, pieceTitle } from '../crm/campaigns.js';
import { financeItems, invoicedOn, isUnpaid, paymentStatus } from '../finance/model.js';
import { checkCriteria, criteriaFrom } from '../talent/discovery.js';
import { reportDates } from '../reports/model.js';
import { fullName, isActive } from '../talent/model.js';
import { checkedToday, corporateSettings, queue } from '../corporate/model.js';
import { updatesList } from '../corporate/updates.js';
import { creatorGmail, gmailAccount, gmailUrl } from './gmail.js';

/** "Tobblo · Holiday · Ana Ruiz" from several texts, each name only once. */
export const facts = (...texts) => [...new Set(texts.filter(Boolean).flatMap((text) => String(text).split(' · ')))].join(' · ');

export const PRIORITIES = ['', 'High', 'Medium', 'Low'];
const rank = (p) => ({ High: 0, Medium: 1, Low: 3 })[p] ?? 2;
export const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
export const dayOf = (iso) => (iso ? new Date(iso).toLocaleDateString('en-CA', { timeZone: TEAM_TIMEZONE }) : '');

// ---- what a task, email or approval is about ----

/** The record it belongs to, by id, with the names kept so it still reads well if that record is deleted. */
export const NO_LINKS = { creatorId: '', creatorName: '', brandId: '', brandName: '', dealId: '', campaignId: '', aboutName: '' };
/** "Brixo · Summer · Ana Ruiz". data: { creators, brands, deals, campaigns } */
export function aboutText(x, { creators = [], brands = [], deals = [], campaigns = [] } = {}) {
  const campaign = x.campaignId && campaigns.find((c) => c.id === x.campaignId);
  const deal = x.dealId && deals.find((d) => d.id === x.dealId);
  const what = campaign ? campaignTitle(campaign) : deal ? dealTitle(deal) : x.aboutName || brands.find((b) => b.id === x.brandId)?.name || x.brandName;
  return [what, creatorLabel(campaign || deal || x, creators)].filter(Boolean).join(' · ');
}
/** The links a new task, email or approval starts with, from the record it's added on. */
export function linksOf(kind, r) {
  const base = { creatorId: r.creatorId || '', creatorName: r.creatorName || '', brandId: r.brandId || '', brandName: r.brandName || '' };
  if (kind === 'deal') return { ...NO_LINKS, ...base, dealId: r.id };
  if (kind === 'campaign') return { ...NO_LINKS, ...base, dealId: r.dealId || '', campaignId: r.id };
  if (kind === 'brand') return { ...NO_LINKS, brandId: r.id, brandName: r.name };
  if (kind === 'creator') return { ...NO_LINKS, creatorId: r.id, creatorName: fullName(r) };
  return Object.fromEntries(Object.keys(NO_LINKS).map((key) => [key, r[key] || '']));
}
const LINK_KEY = { creator: 'creatorId', brand: 'brandId', deal: 'dealId', campaign: 'campaignId' };
export const aboutThis = (list, kind, id) => list.filter((x) => x[LINK_KEY[kind]] === id);

// ---- tasks ----

export const REPEATS = [
  ['', 'Doesn’t repeat'],
  ['daily', 'Every day'],
  ['weekdays', 'Monday to Friday'],
  ['weekly', 'Every week'],
  ['biweekly', 'Every two weeks'],
  ['monthly', 'Every month'],
];
export const WAIT_FOR = ['Creator', 'Brand', 'Agency', 'Manager', 'Contract', 'Payment', 'Analytics', 'Content', 'Feedback'];
export const EMPTY_TASK = {
  id: '',
  title: '',
  notes: '',
  priority: '',
  due: '',
  repeat: '',
  repeatDay: 0, // the day of the month it started on, so "the 31st" doesn't drift
  snoozedUntil: '',
  waitingFor: '', // one of WAIT_FOR: it depends on someone else
  waitingWho: '',
  waitingSince: '',
  steps: [], // [{ id, text, done }]
  ...NO_LINKS,
  threadId: '',
  done: false,
  doneAt: '',
  nextId: '', // the next time of a repeating task, added when this one was finished
  history: [],
};

const monthDay = (year, month, day) => {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(Math.min(day, last)).padStart(2, '0')}`;
};
/** The next date of a repeating task after today, however late or early it was finished. */
export function nextDue(task, day = today()) {
  if (!task.repeat || !isDate(task.due)) return '';
  const step = {
    daily: (d) => addDays(d, 1),
    weekdays: (d) => addDays(d, weekday(d) === 4 ? 3 : weekday(d) === 5 ? 2 : 1),
    weekly: (d) => addDays(d, 7),
    biweekly: (d) => addDays(d, 14),
    monthly: (d) => {
      const [y, m, dd] = d.split('-').map(Number);
      return m === 12 ? monthDay(y + 1, 1, task.repeatDay || dd) : monthDay(y, m + 1, task.repeatDay || dd);
    },
  }[task.repeat];
  let next = step(task.due);
  while (next <= day) next = step(next);
  return next;
}
/** The next one: same task, nothing ticked. */
export function nextTask(task, day = today(), newId = () => crypto.randomUUID()) {
  const { createdAt, updatedAt, ...rest } = task;
  return { ...rest, id: newId(), due: nextDue(task, day), snoozedUntil: '', done: false, doneAt: '', nextId: '', waitingSince: '', steps: task.steps.map((s) => ({ ...s, done: false })), history: [] };
}

/** 'done' | 'snoozed' | 'overdue' | 'today' | 'waiting' | 'upcoming' | 'undated'. A date that has come wins over waiting. */
export function taskBucket(task, day = today()) {
  if (task.done) return 'done';
  if (task.snoozedUntil && task.snoozedUntil > day) return 'snoozed';
  if (task.due && task.due < day) return 'overdue';
  if (task.due === day || task.snoozedUntil) return 'today'; // back from a snooze: still there until it's done or moved
  if (task.waitingFor) return 'waiting';
  return task.due ? 'upcoming' : 'undated';
}
export const sortTasks = (list) => [...list].sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || rank(a.priority) - rank(b.priority) || a.title.localeCompare(b.title));
export const stepsText = (task) => (task.steps.length ? `${task.steps.filter((s) => s.done).length} of ${plural(task.steps.length, 'step')}` : '');

/** Dates to choose from when something moves: [label, date]. */
export const laterDates = (day = today()) =>
  [
    ['Tomorrow', addDays(day, 1)],
    ['Next Monday', addDays(day, 7 - weekday(day))],
    ['In a week', addDays(day, 7)],
    ['In two weeks', addDays(day, 14)],
  ].filter(([, date], i, all) => all.findIndex(([, d]) => d === date) === i);

/**
 * The open tasks as notes on a board. Each column: { id, label, date, from, tasks }; date is where a note lands when it's dropped there
 * (none: it takes no notes), from is the first day that belongs to it. hidden: how many are snoozed.
 */
export function noteBoard(tasks, day = today()) {
  const tomorrow = addDays(day, 1);
  const monday = addDays(day, 7 - weekday(day));
  const open = sortTasks(tasks.filter((t) => !t.done));
  const shown = open.filter((t) => taskBucket(t, day) !== 'snoozed');
  const place = (t) => (['overdue', 'today'].includes(taskBucket(t, day)) ? 'today' : !t.due ? 'none' : t.due === tomorrow ? 'tomorrow' : 'later');
  const column = (id, label, date) => ({ id, label, date, from: date && (id === 'later' ? addDays(day, 2) : date), tasks: shown.filter((t) => place(t) === id) });
  const none = column('none', 'No date', '');
  return {
    columns: [column('today', 'Today', day), column('tomorrow', 'Tomorrow', tomorrow), column('later', 'Later', monday === tomorrow ? addDays(monday, 7) : monday), ...(none.tasks.length ? [none] : [])],
    hidden: open.length - shown.length,
  };
}

// ---- inbox ----

export const THREAD_STAGES = ['Needs reply', 'Waiting for response', 'Negotiating', 'Awaiting creator approval', 'Awaiting management approval', 'Contract', 'Payment', 'No action needed'];
export const DRAFTS = ['No draft', 'Saved in Gmail', 'Sent'];
export const LAST_FROM = ['Them', 'Us'];
export const EMPTY_THREAD = {
  id: '',
  subject: '',
  sender: '',
  recipient: '',
  gmailUrl: '',
  gmailThreadId: '',
  gmailMessageId: '',
  lastEmail: '',
  lastFrom: 'Them',
  stage: 'Needs reply',
  urgent: false,
  summary: '',
  suggestion: '', // only text kept here: it isn't in Gmail
  draft: 'No draft', // what Isabelle says is in Gmail
  draftOn: '',
  nextAction: '',
  followUp: '',
  ...NO_LINKS,
  agencyId: '',
  agencyName: '',
  archived: false,
  source: 'Typed in', // or 'Read from Gmail'
  history: [],
};
export const THREAD_VIEWS = [
  ['open', 'Open'],
  ['reply', 'Needs reply'],
  ['draft', 'Draft in Gmail'],
  ['waiting', 'Waiting for response'],
  ['negotiating', 'Negotiating'],
  ['creator', 'Creator approval'],
  ['management', 'Management approval'],
  ['contracts', 'Contracts'],
  ['payments', 'Payments'],
  ['urgent', 'Urgent'],
  ['archived', 'Archived'],
];
const STAGE_OF_VIEW = { reply: 'Needs reply', waiting: 'Waiting for response', negotiating: 'Negotiating', creator: 'Awaiting creator approval', management: 'Awaiting management approval', contracts: 'Contract', payments: 'Payment' };
export function inThreadView(t, view) {
  if (view === 'archived') return t.archived;
  if (t.archived) return false;
  if (view === 'open') return true;
  if (view === 'urgent') return t.urgent;
  if (view === 'draft') return t.draft === 'Saved in Gmail';
  return t.stage === STAGE_OF_VIEW[view];
}
export const threadDue = (t, day = today()) => !t.archived && !!t.followUp && t.followUp <= day;
export const sortThreads = (list) =>
  [...list].sort((a, b) => Number(b.urgent) - Number(a.urgent) || Number(b.stage === 'Needs reply') - Number(a.stage === 'Needs reply') || (b.lastEmail || '').localeCompare(a.lastEmail || ''));
/** The conversation's own code at the end of a Gmail link, so the same one isn't saved twice. '' for a link to a label or search. */
export const threadKey = (url) => {
  if (!/mail\.google\.com/i.test(url || '')) return '';
  const last = String(url).split('#')[1]?.split('?')[0].split('/').filter(Boolean).at(-1) || '';
  return /^[A-Za-z0-9_-]{12,}$/.test(last) ? last : '';
};

/** A task for what an email needs. */
export const taskFrom = (t) => ({ ...linksOf('thread', t), threadId: t.id, title: t.nextAction || `Reply: ${t.subject}`, due: t.followUp });

// ---- approvals ----

export const APPROVERS = ['Me', 'Creator', 'Nadia', 'Tom', 'Other manager', 'Brand', 'Agency', 'Someone else'];
export const APPROVAL_TYPES = ['Creator recruitment', 'Agreement authorization', 'Rate approval', 'Campaign acceptance', 'Content approval', 'Usage rights', 'Exclusivity', 'Contract approval', 'Offboarding', 'Other decision'];
export const DECISIONS = ['Waiting', 'Approved', 'Changes requested', 'Declined', 'Withdrawn'];
export const EMPTY_APPROVAL = {
  id: '',
  title: '',
  type: 'Other decision',
  from: 'Creator',
  fromName: '',
  requestedBy: 'Isabelle',
  requestedOn: '',
  deadline: '',
  status: 'Waiting',
  priority: '',
  info: '',
  ...NO_LINKS,
  link: '',
  lastFollowUp: '',
  nextFollowUp: '',
  decision: '',
  decidedOn: '',
  notes: '',
  history: [],
};
/** Only a written answer closes one. Changes requested still needs a yes. */
export const isWaiting = (a) => a.status === 'Waiting' || a.status === 'Changes requested';
export const approvalLate = (a, day = today()) => isWaiting(a) && ((!!a.deadline && a.deadline < day) || (!!a.nextFollowUp && a.nextFollowUp <= day));
/** Who has to answer, by name when it's known. */
export function approver(a, creators = []) {
  if (a.fromName?.trim()) return a.fromName.trim();
  if (a.from === 'Me') return 'You';
  if (a.from === 'Creator') return creatorLabel(a, creators) || 'Creator';
  return (a.from === 'Brand' && a.brandName) || a.from;
}
const MANAGERS = ['Me', 'Nadia', 'Tom', 'Other manager'];
/** The deal's own approval box this one answers, or ''. */
export const dealField = (a) => (!a.dealId || !['Campaign acceptance', 'Rate approval', 'Other decision'].includes(a.type) ? '' : a.from === 'Creator' ? 'creatorApproval' : MANAGERS.includes(a.from) ? 'managementApproval' : '');
export const dealAnswer = (status) => ({ Waiting: 'Waiting', 'Changes requested': 'Waiting', Approved: 'Approved', Declined: 'Declined', Withdrawn: 'Not asked' })[status];

// ---- waiting for ----

/**
 * Everything that depends on someone else, worked out from what's saved. One row per pending thing: a deal's approval
 * isn't listed again when there's an approval for it, nor an email when its deal is already in the list.
 * [{ id, what, kind, who, about, since, days, remind, isDue, late, priority, next, open: [kind, record, tab] }]
 * remind is the follow-up date, or with isDue the date it was due.
 */
export function waitingList(data, day = today()) {
  const { tasks = [], threads = [], approvals = [], deals = [], outreach = [], campaigns = [], deliverables = [], payments = [], rates = [], creators = [], contacts = [] } = data;
  const list = [];
  const add = (row) => list.push({ priority: '', remind: '', since: '', next: '', ...row });
  const about = (x) => aboutText(x, data);

  for (const t of tasks.filter((x) => !x.done && x.waitingFor)) add({ id: `task:${t.id}`, what: t.title, kind: t.waitingFor, who: t.waitingWho, about: about(t), since: t.waitingSince, remind: t.due, priority: t.priority, open: ['task', t] });

  for (const a of approvals.filter((x) => isWaiting(x) && x.from !== 'Me'))
    add({ id: `approval:${a.id}`, what: a.title, kind: ['Creator', 'Brand', 'Agency'].includes(a.from) ? a.from : 'Manager', who: approver(a, creators), about: about(a), since: a.requestedOn, remind: a.nextFollowUp || a.deadline, isDue: !a.nextFollowUp, priority: a.priority, open: ['approval', a] });

  const covered = (deal, field) => approvals.some((a) => isWaiting(a) && a.dealId === deal.id && dealField(a) === field);
  for (const d of deals.filter(isOpen)) {
    const row = (key, what, kind, who) => add({ id: `deal:${d.id}:${key}`, what, kind, who, about: about({ dealId: d.id }), remind: d.nextFollowUp, next: d.nextAction, open: ['deal', d] });
    if (d.creatorApproval === 'Waiting' && !covered(d, 'creatorApproval')) row('creator', 'Approval of the deal', 'Creator', creatorLabel(d, creators));
    if (d.managementApproval === 'Waiting' && !covered(d, 'managementApproval')) row('management', 'Approval of the deal', 'Manager', 'Management');
    if (d.contractReview === 'Waiting for review') row('review', 'Contract review', 'Contract', '');
    else if (d.stage === 'Contract pending') row('contract', 'The contract', 'Contract', d.agencyName || d.brandName);
  }

  for (const o of outreach.filter((x) => WAITING.includes(x.stage) && !followUpStop(x, data))) {
    const contact = contacts.find((c) => c.id === o.contactId);
    add({ id: `outreach:${o.id}`, what: 'An answer to the pitch', kind: 'Brand', who: contact ? contactName(contact) : o.brandName, about: [o.brandName, creatorLabel(o, creators)].filter(Boolean).join(' · '), since: o.secondFollowUpOn || o.firstFollowUpOn || o.sentOn, remind: o.nextFollowUp, priority: o.priority, open: ['outreach', o] });
  }

  const told = new Set(list.map(({ open: [kind, r] }) => (kind === 'deal' ? r.id : r.dealId)).filter(Boolean));
  for (const t of threads.filter((x) => !x.archived && ['Waiting for response', 'Awaiting creator approval', 'Awaiting management approval'].includes(x.stage) && !told.has(x.dealId))) {
    const kind = t.stage === 'Awaiting creator approval' ? 'Creator' : t.stage === 'Awaiting management approval' ? 'Manager' : t.brandName || t.brandId || t.dealId ? 'Brand' : t.creatorId ? 'Creator' : 'Feedback';
    add({ id: `thread:${t.id}`, what: `A reply: ${t.subject}`, kind, who: t.lastFrom === 'Us' ? t.recipient : t.sender, about: about(t), since: t.lastEmail, remind: t.followUp, priority: t.urgent ? 'High' : '', next: t.nextAction, open: ['thread', t] });
  }

  const running = new Map(campaigns.filter(isRunning).map((c) => [c.id, c]));
  for (const p of deliverables.filter((x) => running.has(x.campaignId) && !isCancelled(x))) {
    const c = running.get(p.campaignId);
    const row = (key, what, kind, who, since, remind) => add({ id: `piece:${p.id}:${key}`, what: `${what}: ${pieceTitle(p)}`, kind, who, about: about({ campaignId: c.id }), since, remind, isDue: true, open: ['piece', p] });
    if (p.stage === 'Sent to brand') row('feedback', 'Feedback', 'Feedback', c.brandName, (p.rounds || []).at(-1)?.sentOn || '', p.publishOn);
    else if (p.stage === 'In production' || p.stage === 'Changes requested') row('content', p.stage === 'In production' ? 'The draft' : 'The new version', 'Content', creatorLabel(c, creators), '', p.draftDue || p.submitDue);
    else if (c.status === 'Waiting for results' && pieceAt(p, 'Published') && !pieceAt(p, 'Results sent')) row('results', 'The results', 'Analytics', creatorLabel(c, creators), p.publishedOn, '');
  }

  const byDeal = new Map(deals.map((d) => [d.id, d]));
  for (const p of payments.filter((x) => isUnpaid(x) && byDeal.has(x.dealId))) {
    const d = byDeal.get(p.dealId);
    const overdue = paymentStatus(p, day) === 'Overdue';
    add({ id: `payment:${p.id}`, what: overdue ? 'A late payment' : 'A payment', kind: 'Payment', who: d.agencyName || d.brandName, about: about({ dealId: d.id }), since: invoicedOn(p), remind: p.nextFollowUp || p.dueDate, isDue: !p.nextFollowUp, priority: overdue ? 'High' : '', open: ['payment', p] });
  }

  for (const r of rates.filter((x) => x.status === 'Waiting for approval')) {
    const c = creators.find((x) => x.id === r.creatorId);
    if (c) add({ id: `rate:${r.id}`, what: `Approval of the rate for ${r.item}`, kind: 'Creator', who: fullName(c), about: '', open: ['creator', c, 'rates'] });
  }
  for (const c of creators) {
    const stage = stageOf(c);
    if (stage === 'Agreement sent') add({ id: `creator:${c.id}`, what: 'The signed agreement', kind: 'Contract', who: fullName(c), about: '', remind: c.followUp, open: ['creator', c, 'recruitment'] });
    if ((stage === 'Pending manager approval' || stage === 'Pending final approval') && !approvals.some((a) => isWaiting(a) && a.creatorId === c.id && !a.dealId))
      add({ id: `creator:${c.id}:approval`, what: stage === 'Pending final approval' ? 'Final approval to sign them' : 'Approval to write to them', kind: 'Manager', who: 'Management', about: fullName(c), remind: c.followUp, open: ['creator', c, 'recruitment'] });
  }

  return list
    .map((x) => ({ ...x, days: x.since && x.since <= day ? daysBetween(x.since, day) : null, late: !!x.remind && x.remind <= day }))
    .sort((a, b) => Number(b.late) - Number(a.late) || rank(a.priority) - rank(b.priority) || (b.days ?? -1) - (a.days ?? -1) || a.what.localeCompare(b.what));
}

/** Answers pending in deals, content and creators that aren't in Approvals: the same rows, with `start` to follow one there. */
export const untracked = (data, day = today()) =>
  waitingList(data, day).flatMap((x) => {
    const [kind, r] = x.open;
    const key = x.id.split(':').at(-1);
    const start = (title, type, from) => [{ ...x, start: { ...linksOf(kind, r), title, type, from } }];
    if (kind === 'deal' && key === 'creator') return start(`Accept the deal: ${dealTitle(r)}`, 'Campaign acceptance', 'Creator');
    if (kind === 'deal' && key === 'management') return start(`Accept the deal: ${dealTitle(r)}`, 'Campaign acceptance', 'Other manager');
    if (kind === 'creator' && key === 'approval') return start(`${x.what}: ${fullName(r)}`, 'Creator recruitment', 'Other manager');
    return key === 'review' || key === 'feedback' || x.id.startsWith('rate:') ? [x] : [];
  });

// ---- dates of tasks, emails and approvals, for My calendar ----

export function dailyItems(data) {
  const { tasks = [], threads = [], approvals = [], reports = [] } = data;
  const base = { time: '', duration: 30, notes: '', done: false, reminder: '0', niche: '', status: '', type: 'task' };
  const items = [];
  // Something put on today, today, needs no reminder.
  const add = (source, x, extra) => isDate(extra.date) && items.push({ ...base, id: `${source}:${x.id}`, source, recordId: x.id, creatorId: x.creatorId, creatorName: x.creatorName, brand: x.brandName, aboutText: aboutText(x, data), ...extra, ...(dayOf(x.updatedAt) === extra.date && { reminder: '' }) });
  for (const t of tasks.filter((x) => !x.done)) add('task', t, { title: t.title, date: t.snoozedUntil > t.due ? t.snoozedUntil : t.due });
  for (const t of threads.filter((x) => !x.archived)) add('thread', t, { title: t.nextAction.trim() || `Follow up: ${t.subject}`, date: t.followUp, type: 'follow-up' });
  for (const a of approvals.filter(isWaiting)) {
    add('approval', a, { id: `approval:${a.id}:follow-up`, title: `Ask again: ${a.title}`, date: a.nextFollowUp, type: 'follow-up' });
    add('approval', a, { id: `approval:${a.id}:deadline`, title: `Answer needed: ${a.title}`, date: a.deadline, locked: true, reminder: '1440' });
  }
  for (const { report, ...item } of reportDates(reports)) add('report', report, item);
  return items;
}

// ---- My Day ----

export const DAY_KINDS = [
  ['', 'Everything'],
  ['task', 'Tasks'],
  ['meeting', 'Meetings'],
  ['creator', 'Creators'],
  ['brand', 'Brands & deals'],
  ['content', 'Content'],
  ['money', 'Payments'],
  ['email', 'Email & approvals'],
];
export const KIND_LABEL = { task: 'Task', meeting: 'Meeting', creator: 'Creator', brand: 'Brand', content: 'Content', money: 'Payment', email: 'Email' };
const KIND_OF = { report: 'content', thread: 'email', approval: 'email', payment: 'money', campaign: 'content', outreach: 'brand', deal: 'brand', exclusivity: 'brand', 'follow-up': 'creator', call: 'meeting' };
const ENDS = /^(exclusivity:|campaign:.*:(usageUntil|adCodeUntil):)/; // good to know that day; nothing to do once it's past

/**
 * Everything with a date, once each: { overdue, today, upcoming, waiting, completed, undated, snoozed }.
 * data: every list of the workspace (creators, events, tasks, deals…). A meeting that's over doesn't become overdue, and
 * neither does anything copied from Google Calendar, which is never ticked here.
 */
export function dayPlan(data, day = today(), span = 7) {
  const { creators = [], events = [], tasks = [], communications = [], deals = [], brands = [] } = data;
  const items = [];
  const account = gmailAccount(data);
  // Following up with a creator goes to the conversation in Gmail; a deal with a saved conversation has it one click away.
  const mailOf = ({ item, event, open }) => {
    const creatorId = item?.source === 'follow-up' ? item.creatorId : event?.type === 'follow-up' ? event.creatorId : open?.[0] === 'creator' ? open[1].id : '';
    if (creatorId) return { mail: creatorGmail(creators.find((c) => c.id === creatorId), account), mailFirst: true };
    const list = { deal: deals, outreach: data.outreach, thread: data.threads }[item?.source];
    return { mail: gmailUrl(list?.find((r) => r.id === item.recordId)?.gmailUrl) };
  };
  const add = (item) => items.push({ priority: '', time: '', about: '', ...item, ...mailOf(item) });

  for (const t of tasks) add({ id: `task:${t.id}`, kind: 'task', title: t.title, date: t.due, priority: t.priority, about: aboutText(t, data), bucket: taskBucket(t, day), doneOn: dayOf(t.doneAt), task: t });
  for (const e of events) {
    if (e.date < day && !e.done && (String(e.id).startsWith('gcal-') || e.type === 'meeting' || e.date < addDays(day, -30))) continue; // a month later it's history
    const kind = { meeting: 'meeting', task: 'task', 'creator-outreach': 'creator', 'follow-up': 'creator' }[e.type] || 'brand';
    add({ id: `event:${e.id}`, kind, title: eventLabel(e), date: e.date, time: e.time, about: e.type === 'brand-outreach' ? '' : e.creatorName, bucket: e.done ? 'done' : '', doneOn: e.date, event: e });
  }
  const nextSteps = new Map(creators.map((c) => [c.id, (c.nextAction || '').trim()]));
  const others = [...creatorItems(creators), ...businessItems(data), ...campaignItems(data), ...financeItems(data), ...dailyItems(data).filter((i) => i.source !== 'task')];
  for (const i of others) {
    if (i.date < day && (ENDS.test(i.id) || i.source === 'call')) continue;
    add({ id: i.id, kind: KIND_OF[i.source], title: i.title, date: i.date, time: i.time, about: i.aboutText ?? (i.source === 'follow-up' ? nextSteps.get(i.creatorId) : i.source === 'call' ? '' : i.creatorName), item: i });
  }
  for (const x of communications.filter((c) => isDate(c.followUp) && !c.resolved)) {
    const who = creators.find((c) => c.id === x.creatorId);
    const brand = brands.find((b) => b.id === x.brandId);
    if (who || brand) add({ id: `log:${x.id}`, kind: who ? 'creator' : 'brand', title: `Follow up: ${x.title || x.type}`, date: x.followUp, about: who ? fullName(who) : brand.name, open: who ? ['creator', who, 'contact'] : ['brand', brand, 'log'] });
  }

  const until = addDays(day, span);
  const groups = { overdue: [], today: [], upcoming: [], waiting: [], completed: [], undated: [], snoozed: [] };
  for (const x of items) {
    const bucket = x.bucket || (x.date < day ? 'overdue' : x.date === day ? 'today' : 'upcoming');
    if (bucket === 'done') {
      if (x.doneOn === day) groups.completed.push(x);
    } else if (bucket !== 'upcoming' || x.date <= until) groups[bucket].push(x);
  }
  // A negotiation nobody has put a date on is easy to forget.
  for (const d of deals.filter((x) => isNegotiating(x) && !isDate(x.nextFollowUp)))
    groups.undated.push({ id: `undated:${d.id}`, kind: 'brand', title: d.nextAction.trim() || `Decide the next step with ${d.brandName}`, date: '', time: '', priority: '', about: aboutText({ dealId: d.id }, data), item: { source: 'deal', recordId: d.id }, mail: gmailUrl(d.gmailUrl) });
  // The same with a creator who has a next step written down but no day for it.
  for (const c of creators.filter((x) => nextSteps.get(x.id) && !isDate(x.followUp) && !FINISHED_STAGES.includes(stageOf(x)))) {
    const item = { source: 'follow-up', creatorId: c.id };
    groups.undated.push({ id: `undated:${c.id}`, kind: 'creator', title: nextSteps.get(c.id), date: '', time: '', priority: '', about: fullName(c), item, ...mailOf({ item }) });
  }
  const order = (a, b) => a.date.localeCompare(b.date) || (a.time || '99').localeCompare(b.time || '99') || rank(a.priority) - rank(b.priority) || a.title.localeCompare(b.title);
  for (const name of Object.keys(groups)) groups[name].sort(order);
  return groups;
}

/** What's on her plate: { late, today, undated, company, total }. company: overdue updates in the company's Orvane OS. */
export function onPlate(data, plan, day = today()) {
  const company = updatesList(data, day).filter((u) => u.late).length;
  const [late, now, undated] = [plan.overdue.length, plan.today.length, plan.undated.length];
  return { late, today: now, undated, company, total: late + now + undated + company };
}

const WEIGHT = { money: 25, content: 22, email: 15, brand: 12, creator: 8, task: 5 };
/** Where to start: up to `most` things with the reason, chosen the same way every time (priority, then how late, then kind). */
export function startHere(plan, day = today(), most = 3) {
  const late = (x) => (x.date && x.date < day ? daysBetween(x.date, day) : 0);
  const score = (x) => ({ High: 60, Low: -20 }[x.priority] || 0) + (late(x) ? 30 + Math.min(late(x), 10) : 10) + (WEIGHT[x.kind] || 0);
  const why = (x) => [x.priority === 'High' && 'high priority', late(x) ? `${plural(late(x), 'day')} late` : 'for today'].filter(Boolean).join(', ');
  return [...plan.overdue, ...plan.today]
    .filter((x) => x.kind !== 'meeting' && !x.time) // a time of its own already says when
    .sort((a, b) => score(b) - score(a) || a.date.localeCompare(b.date) || a.title.localeCompare(b.title))
    .slice(0, most)
    .map((x) => ({ ...x, why: why(x) }));
}
/** Everything that can be done now, the best one to start with first; what has no day yet goes last. */
export const nextThings = (plan, day = today()) => [...startHere(plan, day, Infinity), ...plan.undated.map((x) => ({ ...x, why: 'no date yet' }))];
const minutesOf = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
/** The next thing today with a time of its own, and in how many minutes. now: 'HH:MM' in the team's time zone. */
export function nextTimed(plan, now) {
  const next = plan.today.filter((x) => x.time && !x.event?.done && x.time >= now).sort((a, b) => a.time.localeCompare(b.time))[0];
  return next ? { ...next, minutes: minutesOf(next.time) - minutesOf(now) } : null;
}
export const inWords = (minutes) => [minutes >= 60 && `${Math.floor(minutes / 60)} h`, (minutes % 60 || minutes < 60) && `${minutes % 60} min`].filter(Boolean).join(' ');

/** Today as lights: { lights: lines of the plan with `lit` and `late`, done, left }. The done ones first; meetings only count once ticked. */
export function dayLights(plan, day = today()) {
  const open = [...plan.overdue, ...plan.today].filter((x) => x.kind !== 'meeting');
  const lights = [...plan.completed.map((x) => ({ ...x, lit: true, late: false })), ...open.map((x) => ({ ...x, lit: false, late: !!x.date && x.date < day }))];
  return { lights, done: plan.completed.length, left: open.length };
}

/** How much of a candle is left after some days of waiting, in %: whole on the first day, a stub from a month on. */
export const candleLeft = (days) => (days === null ? 100 : Math.round(100 - (Math.min(days, 30) / 30) * 80));

/** Today against her own targets: [{ id, label, done, goal }]. Only the ones that are set. */
export function dailyTargets(data, day = today()) {
  const { outreach = [], creators = [], settings } = data;
  const criteria = criteriaFrom(settings);
  return [
    { id: 'outreach', label: 'Pitches sent', done: sentCounts(outreach, day).day, goal: Number(outreachSettings(settings).day) || 0 },
    { id: 'checked', label: 'Checked in Orvane OS', done: checkedToday(creators, day), goal: weekday(day) < 5 && queue(creators, settings, day).pending.length ? corporateSettings(settings).dailyGoal : 0 },
    { id: 'discovery', label: 'Creators found', done: creators.filter((c) => c.discoveryDate === day && checkCriteria(c, criteria, day).result === 'yes').length, goal: weekday(day) < 5 ? Number(criteria.dailyTarget) || 0 : 0 },
  ].filter((t) => t.goal > 0);
}

const and = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);
/** The day in a few sentences, only from what's saved. No amounts, so it's safe to copy. */
export function briefing(data, plan, day = today()) {
  const { threads = [], approvals = [], settings } = data;
  const lines = [];
  const meetings = plan.today.filter((x) => x.kind === 'meeting');
  const first = meetings.find((x) => x.time);
  lines.push(meetings.length ? `${plural(meetings.length, 'meeting')} today${first ? `, the first at ${formatTime(first.time)}` : ''}.` : 'No meetings today.');
  const rest = plan.today.length - meetings.length;
  const count = [rest > 0 && `${plural(rest, 'thing')} to do today`, plan.overdue.length > 0 && `${plan.overdue.length} overdue`].filter(Boolean);
  lines.push(count.length ? `${and(count)}.` : onPlate(data, plan, day).total ? 'Nothing with a date is due or overdue.' : 'Nothing is due and nothing is overdue.');
  const now = [...plan.overdue, ...plan.today];
  const parts = [
    ['creator', 'creator follow-up', 'creator follow-ups'],
    ['brand', 'brand or deal follow-up', 'brand or deal follow-ups'],
    ['content', 'content deadline', 'content deadlines'],
    ['money', 'payment to ask about', 'payments to ask about'],
  ].flatMap(([kind, one, many]) => {
    const n = now.filter((x) => x.kind === kind).length;
    return n ? [plural(n, one, many)] : [];
  });
  if (parts.length) lines.push(`That includes ${and(parts)}.`);
  const reply = threads.filter((t) => inThreadView(t, 'reply')).length;
  if (reply) lines.push(`${plural(reply, 'email')} ${reply === 1 ? 'needs' : 'need'} a reply.`);
  const late = approvals.filter((a) => approvalLate(a, day)).length;
  if (late) lines.push(`${plural(late, 'approval')} ${late === 1 ? 'is' : 'are'} late. No answer isn’t a yes.`);
  const waiting = waitingList(data, day);
  const oldest = waiting.filter((x) => x.days > 0).sort((a, b) => b.days - a.days)[0];
  if (waiting.length) lines.push(`You’re waiting for ${plural(waiting.length, 'thing')}${oldest ? `. The oldest: ${oldest.who || oldest.what}, ${plural(oldest.days, 'day')}` : ''}.`);
  for (const [source, one, many] of [['deal', 'open deal', 'open deals'], ['follow-up', 'creator with a next step', 'creators with a next step']]) {
    const undated = plan.undated.filter((x) => x.item?.source === source).length;
    if (undated) lines.push(`${plural(undated, one, many)} ${undated === 1 ? 'has' : 'have'} no follow-up date.`);
  }
  const company = companyPending(data).length + updatesList(data, day).filter((u) => u.open).length;
  if (company) lines.push(`${plural(company, 'thing')} to update in the company’s Orvane OS.`);
  if (outreachSettings(settings).outreachDay === weekday(day)) lines.push('It’s your Brand Outreach day.');
  return lines;
}
export const briefingText = (lines, day = today()) => `${formatDate(day, { weekday: 'long', month: 'long', day: 'numeric' })}\n${lines.map((line) => `- ${line}`).join('\n')}`;

// ---- the company's own Orvane OS ----

/** Kept by hand: this app never connects to the company's system, so "Updated" is only what Isabelle confirms. */
export const COMPANY_STATUS = ['Not applicable', 'Pending corporate update', 'Updated in Orvane OS', 'Needs verification'];
export const COMPANY_KINDS = { creator: 'Creator', brand: 'Brand', deal: 'Deal', campaign: 'Campaign' };
export const EMPTY_COMPANY = { id: '', kind: '', recordId: '', name: '', status: 'Pending corporate update', url: '', companyId: '', confirmedOn: '', pending: '', notes: '', history: [] };
export const companyFor = (list, kind, recordId) => list.find((x) => x.kind === kind && x.recordId === recordId);
export const companyPending = ({ company = [] }) => company.filter((x) => ['Pending corporate update', 'Needs verification'].includes(x.status));
const LISTS = { creator: 'creators', brand: 'brands', deal: 'deals', campaign: 'campaigns' };
export const companyRecord = (x, data) => (data[LISTS[x.kind]] || []).find((r) => r.id === x.recordId);
export const companyName = (kind, r) => (kind === 'creator' ? fullName(r) : kind === 'brand' ? r.name : [kind === 'deal' ? dealTitle(r) : campaignTitle(r), r.creatorName].filter(Boolean).join(' · '));
/** Roster creators and signed deals not checked against the company's system yet: [[kind, record]]. */
export const companyMissing = ({ company = [], creators = [], deals = [] }) =>
  [...creators.filter(isActive).map((c) => ['creator', c]), ...deals.filter((d) => isOpen(d) && reached(d, 'Contract signed')).map((d) => ['deal', d])].filter(([kind, r]) => !companyFor(company, kind, r.id));
