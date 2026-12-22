// Saving for tasks, inbox, approvals and company updates: each function makes one complete change to the latest saved data.
import { isDate } from '../calendar.js';
import { today } from '../data.js';
import { EMPTY_BRAND, EMPTY_DEAL, dealTitle, findBrand } from '../crm/model.js';
import { campaignTitle } from '../crm/campaigns.js';
import { checkFresh, dates, find, links, note, put } from '../crm/saving.js';
import { fullName } from '../talent/model.js';
import { APPROVAL_TYPES, APPROVERS, COMPANY_STATUS, DECISIONS, DRAFTS, EMPTY_TASK, REPEATS, THREAD_STAGES, WAIT_FOR, companyFor, companyName, companyRecord, dealAnswer, dealField, nextDue, nextTask, threadKey } from './model.js';

export const DAILY = ['tasks', 'threads', 'approvals', 'company'];
const stamp = () => new Date().toISOString();

/**
 * Keeps the links of a record true: a campaign or deal brings its own creator and brand, and the names are remembered.
 * Links to something that was deleted stay blank, with its name.
 */
function linked(data, record) {
  const next = { ...record };
  const campaign = data.campaigns.find((c) => c.id === next.campaignId);
  if (next.campaignId && !campaign) next.campaignId = '';
  if (campaign) next.dealId = campaign.dealId;
  const deal = data.deals.find((d) => d.id === next.dealId);
  if (next.dealId && !deal) next.dealId = '';
  const parent = campaign || deal;
  if (parent) for (const key of ['creatorId', 'creatorName', 'brandId', 'brandName']) next[key] = parent[key] || '';
  const creator = data.creators.find((c) => c.id === next.creatorId);
  if (creator) next.creatorName = fullName(creator);
  else next.creatorId = '';
  const brand = data.brands.find((b) => b.id === next.brandId) || findBrand(next.brandName, data.brands);
  if (brand) Object.assign(next, { brandId: brand.id, brandName: brand.name });
  else next.brandId = '';
  if (parent) next.aboutName = campaign ? campaignTitle(campaign) : dealTitle(deal);
  else if (!record.dealId && !record.campaignId) next.aboutName = '';
  return next;
}

function checkTask(task) {
  if (!task.title.trim()) throw new Error('Write what needs to be done.');
  dates(task, [['due', 'date'], ['snoozedUntil', 'snooze date'], ['waitingSince', 'waiting date']]);
  if (!REPEATS.some(([id]) => id === task.repeat)) throw new Error('Choose how often it repeats.');
  if (task.repeat && !task.due) throw new Error('A task that repeats needs its first date.');
  if (task.waitingFor && !WAIT_FOR.includes(task.waitingFor)) throw new Error('Choose what you’re waiting for.');
}

export const dailyChanges = {
  // ---- tasks ----
  saveTask(data, record, opened) {
    checkFresh(data, 'tasks', record, opened);
    const next = linked(data, { ...record, title: record.title.trim(), steps: record.steps.filter((s) => s.text.trim()) });
    checkTask(next);
    if (next.waitingFor) next.waitingSince ||= today();
    else Object.assign(next, { waitingWho: '', waitingSince: '' });
    if (next.repeat !== opened?.repeat || next.due !== opened?.due) next.repeatDay = next.repeat === 'monthly' ? Number(next.due.slice(8)) : 0;
    if (opened && opened.due !== next.due) {
      next.snoozedUntil = next.snoozedUntil === opened.snoozedUntil ? '' : next.snoozedUntil; // a new date replaces the snooze
      return put(data, 'tasks', note(next, `Date: ${opened.due || 'none'} → ${next.due || 'none'}`));
    }
    return put(data, 'tasks', next);
  },
  /** A title and maybe a date, typed in one line. */
  quickTask(data, { title, due = '', priority = '' }) {
    return dailyChanges.saveTask(data, { ...EMPTY_TASK, id: crypto.randomUUID(), title, due, priority }, null);
  },
  /** Ticks or unticks. A repeating task leaves the next one ready; unticking takes that one back if it wasn't touched. */
  tickTask(data, id, done) {
    const task = find(data, 'tasks', id);
    if (task.done === done) return { task, next: null };
    if (done) {
      const next = nextDue(task) ? put(data, 'tasks', nextTask(task)) : null;
      return { task: put(data, 'tasks', note({ ...task, done: true, doneAt: stamp(), snoozedUntil: '', nextId: next?.id || '' }, 'Done')), next };
    }
    const next = data.tasks.find((t) => t.id === task.nextId);
    if (next && next.createdAt === next.updatedAt) data.tasks = data.tasks.filter((t) => t.id !== next.id);
    return { task: put(data, 'tasks', note({ ...task, done: false, doneAt: '', nextId: '', ...(next && next.createdAt !== next.updatedAt ? { repeat: '' } : {}) }, 'Not done yet')), next: null };
  },
  tickStep(data, id, stepId, done) {
    const task = find(data, 'tasks', id);
    return put(data, 'tasks', { ...task, steps: task.steps.map((s) => (s.id === stepId ? { ...s, done } : s)) });
  },
  /** { due } moves it; { snoozedUntil } hides it until that day and keeps its date. */
  moveTask(data, id, patch) {
    const task = find(data, 'tasks', id);
    const [key, date] = Object.entries(patch)[0];
    if (!['due', 'snoozedUntil'].includes(key) || !isDate(date)) throw new Error('Choose a date.');
    if (key === 'snoozedUntil') {
      if (date <= today()) throw new Error('Choose a day after today.');
      return put(data, 'tasks', note({ ...task, snoozedUntil: date }, `Snoozed until ${date}`));
    }
    return put(data, 'tasks', note({ ...task, due: date, snoozedUntil: '' }, `Date: ${task.due || 'none'} → ${date}`));
  },
  /** Yesterday's unfinished tasks become today's. Returns how many. */
  carryForward(data) {
    const day = today();
    const late = data.tasks.filter((t) => !t.done && t.due && t.due < day && !(t.snoozedUntil > day));
    for (const t of late) put(data, 'tasks', note({ ...t, due: day, snoozedUntil: '' }, `Carried forward from ${t.due}`));
    return late.length;
  },
  deleteTask(data, id) {
    data.tasks = data.tasks.filter((t) => t.id !== id);
    return true;
  },

  // ---- inbox ----
  saveThread(data, record, opened) {
    checkFresh(data, 'threads', record, opened);
    let next = links(linked(data, { ...record, subject: record.subject.trim() }), [['gmailUrl', 'Gmail link']]);
    if (!next.subject) throw new Error('Add the subject.');
    if (!THREAD_STAGES.includes(next.stage)) throw new Error('Choose where the conversation is.');
    if (!DRAFTS.includes(next.draft)) throw new Error('Choose what’s in Gmail.');
    if (next.gmailUrl && !/^https:\/\/mail\.google\.com\//i.test(next.gmailUrl)) throw new Error('The Gmail link should start with https://mail.google.com');
    dates(next, [['lastEmail', 'date of the last email'], ['followUp', 'follow-up date'], ['draftOn', 'draft date']]);
    if (next.lastEmail > today()) throw new Error('The date of the last email is in the future.');
    next.gmailThreadId = next.gmailThreadId.trim();
    const key = threadKey(next.gmailUrl);
    const twin = data.threads.find((t) => t.id !== next.id && ((next.gmailThreadId && t.gmailThreadId === next.gmailThreadId) || (key && threadKey(t.gmailUrl) === key)));
    if (twin) throw new Error(`This conversation is already in your inbox: “${twin.subject}”${twin.archived ? ' (archived)' : ''}.`);
    next.draftOn = next.draft === 'No draft' ? '' : next.draft === opened?.draft ? next.draftOn : today();
    const agency = findBrand(next.agencyName, data.brands);
    next.agencyId = agency?.id || '';
    const said = [
      opened && opened.stage !== next.stage && `${opened.stage} → ${next.stage}`,
      next.draft !== (opened?.draft || 'No draft') && (next.draft === 'No draft' ? 'No draft in Gmail' : next.draft === 'Sent' ? 'Marked as sent' : 'Marked as a draft in Gmail'),
    ].filter(Boolean);
    if (!opened) said.unshift('Added');
    if (said.length) next = note(next, said.join(' · '));
    return put(data, 'threads', next);
  },
  patchThread(data, id, patch) {
    dates(patch, [['followUp', 'follow-up date']]);
    const t = find(data, 'threads', id);
    const said = 'archived' in patch ? (patch.archived ? 'Archived here' : 'Back in the inbox') : patch.stage && patch.stage !== t.stage ? `${t.stage} → ${patch.stage}` : '';
    const next = { ...t, ...patch };
    return put(data, 'threads', said ? note(next, said) : next);
  },
  deleteThread(data, id) {
    data.threads = data.threads.filter((t) => t.id !== id);
    return true;
  },
  /** Starts a deal from an email, with the brand and creator it has, or returns the one it's already linked to. */
  dealFromThread(data, id) {
    const t = find(data, 'threads', id);
    const existing = data.deals.find((d) => d.id === t.dealId);
    if (existing) return existing;
    if (!t.brandName.trim()) throw new Error('Add the brand to the email first.');
    const brand = (name, type) => findBrand(name, data.brands) || put(data, 'brands', { ...EMPTY_BRAND, id: crypto.randomUUID(), type, name: name.trim() });
    const b = brand(t.brandName, 'Brand');
    const a = t.agencyName.trim() ? brand(t.agencyName, 'Agency') : { id: '', name: '' };
    const deal = put(data, 'deals', note({ ...EMPTY_DEAL, id: crypto.randomUUID(), creatorId: t.creatorId, creatorName: t.creatorName, brandId: b.id, brandName: b.name, agencyId: a.id, agencyName: a.name, direction: 'Inbound', source: a.id ? 'Agency' : 'Brand wrote to us', stage: 'Interested', gmailUrl: t.gmailUrl, nextAction: t.nextAction, nextFollowUp: t.followUp, notes: t.summary }, 'Started from the inbox'));
    put(data, 'threads', note({ ...linked(data, { ...t, dealId: deal.id }), agencyId: a.id, followUp: '' }, 'Deal started')); // the follow-up goes on with the deal
    return deal;
  },

  // ---- approvals ----
  /** With updateDeal, the deal's own approval box follows this answer. */
  saveApproval(data, record, opened, { updateDeal = false } = {}) {
    checkFresh(data, 'approvals', record, opened);
    let next = links(linked(data, { ...record, title: record.title.trim() }), [['link', 'link']]);
    if (!next.title) throw new Error('Write what needs approving.');
    if (!APPROVERS.includes(next.from)) throw new Error('Choose who has to approve it.');
    if (next.from === 'Someone else' && !next.fromName.trim()) throw new Error('Add the person’s name.');
    if (!APPROVAL_TYPES.includes(next.type)) throw new Error('Choose what kind of approval it is.');
    if (!DECISIONS.includes(next.status)) throw new Error('Choose a status.');
    dates(next, [['requestedOn', 'date you asked'], ['deadline', 'deadline'], ['lastFollowUp', 'last follow-up'], ['nextFollowUp', 'next follow-up'], ['decidedOn', 'decision date']]);
    if (next.requestedOn > today()) throw new Error('The date you asked is in the future.');
    if (next.status === 'Approved' || next.status === 'Declined') {
      next.decidedOn ||= today();
      if (next.decidedOn > today()) throw new Error('The decision date is in the future.');
      next.nextFollowUp = '';
    } else next.decidedOn = '';
    if (next.status === 'Withdrawn') next.nextFollowUp = '';
    if (!opened) next = note(next, `Asked: ${next.from}`);
    if (next.status !== (opened?.status || 'Waiting')) next = note(next, `${opened?.status || 'Waiting'} → ${next.status}`);
    const field = updateDeal && dealField(next);
    if (field) {
      const deal = find(data, 'deals', next.dealId);
      const value = dealAnswer(next.status);
      if (deal[field] !== value) put(data, 'deals', note({ ...deal, [field]: value }, `${field === 'creatorApproval' ? 'Creator' : 'Management'} approval: ${deal[field]} → ${value}`));
    }
    return put(data, 'approvals', next);
  },
  patchApproval(data, id, patch) {
    dates(patch, [['nextFollowUp', 'next follow-up'], ['lastFollowUp', 'last follow-up']]);
    return put(data, 'approvals', { ...find(data, 'approvals', id), ...patch });
  },
  deleteApproval(data, id) {
    data.approvals = data.approvals.filter((a) => a.id !== id);
    return true;
  },

  // ---- the company's Orvane OS ----
  /** One per record. "Updated" needs the day Isabelle did it; nothing sets it by itself. */
  saveCompany(data, record, opened) {
    checkFresh(data, 'company', record, opened);
    if (!COMPANY_STATUS.includes(record.status)) throw new Error('Choose a status.');
    if (!opened && companyFor(data.company, record.kind, record.recordId)) throw new Error('This was added in another window. Close it and open it again.');
    const about = companyRecord(record, data);
    let next = links({ ...record, name: about ? companyName(record.kind, about) : record.name }, [['url', 'link']]);
    dates(next, [['confirmedOn', 'date']]);
    if (next.confirmedOn > today()) throw new Error('That date is in the future.');
    if (next.status === 'Updated in Orvane OS') {
      if (!next.confirmedOn) throw new Error('Add the day you updated it there.');
      if (next.pending.trim()) throw new Error('There are still changes written as pending. Clear them, or leave it as pending.');
    }
    if (next.status !== opened?.status) next = note(next, opened ? `${opened.status} → ${next.status}` : next.status);
    return put(data, 'company', next);
  },
  deleteCompany(data, id) {
    data.company = data.company.filter((x) => x.id !== id);
    return true;
  },
};
