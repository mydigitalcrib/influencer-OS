// What still has to be typed into the company's Orvane OS, worked out from what changed here. Suggestions aren't saved: each
// has a permanent id made of the rule, the record and the step, so it can't appear twice, and it's only written down when
// Isabelle does something with it. Nothing is ever marked as updated by itself.
import { addDays, isDate } from '../calendar.js';
import { campaignTitle } from '../crm/campaigns.js';
import { dealTitle, isLost } from '../crm/model.js';
import { isWaiting, aboutThis } from '../daily/model.js';
import { shortDay, stageOf, today } from '../data.js';
import { CHECKLIST_KINDS, FORMER, fullName } from '../talent/model.js';
import { prepare } from './forms.js';
import { MINE, OTHER, UNCLEAR, corporateOf, corporateSettings, needsReview } from './model.js';

export const UPDATE_STATUS = ['Pending update', 'Ready to enter', 'Missing information', 'Waiting for approval', 'Updated manually', 'Needs verification', 'Not applicable'];
export const DONE = 'Updated manually';
export const SKIPPED = 'Not applicable';
export const UPDATE_KINDS = { creator: 'Creator', deal: 'Deal', campaign: 'Campaign' };
export const EMPTY_UPDATE = { id: '', rule: 'manual', kind: 'creator', recordId: '', name: '', action: '', reason: '', destination: '', source: '', status: '', createdOn: '', deadline: '', priority: '', lastReminder: '', doneOn: '', notes: '', history: [] };

const L = (text) => `Orvane Academy · ${text}`;
/** [id, when, confirmed by the handbook, source]. Only verified ones are on until she decides otherwise. */
export const TRIGGERS = [
  ['talks', 'A creator replies: add them as In conversation', true, L('Handbook, “Keeping records up to date”')],
  ['agreement', 'The agreement was sent', true, L('Handbook, “Keeping records up to date”')],
  ['signed', 'A creator signs', true, L('Handbook, “Keeping records up to date”')],
  ['onboarding', 'Onboarding starts or ends', true, L('Handbook, “Keeping records up to date”')],
  ['partnered', 'A creator becomes a partner', true, L('Handbook, “Keeping records up to date”')],
  ['left', 'A creator leaves: move them to Partnered', true, L('Handbook, “Keeping records up to date”')],
  ['roster', 'Add them to the roster sheet too', true, L('Handbook, “Keeping records up to date”')],
  ['deal', 'A deal starts or moves to another stage', true, L('Handbook, “Keeping records up to date”')],
  ['campaign', 'A campaign is finished, so finance can invoice', true, L('Handbook, “Keeping records up to date”')],
  ['qualified', 'A new creator is qualified', false, ''],
  ['contacted', 'The first message was sent', false, ''],
  ['booked', 'A signing call is booked', false, ''],
  ['called', 'A signing call is done', false, ''],
  ['approved', 'A manager’s approval arrives', false, ''],
  ['paid', 'A brand pays', false, ''],
];
export const triggerOn = (id, settings) => corporateSettings(settings).triggers[id] ?? TRIGGERS.find(([t]) => t === id)[2];
const sourceOf = (id) => TRIGGERS.find(([t]) => t === id)[3] || 'Your own reminder. Requires management confirmation';

const CREATORS = 'Talent → Profiles';
const CREATOR_PIPELINE = 'Talent → Pipeline';
/** Deal stages here → the ones in the company's Deal Pipeline. Those without a clear match aren't suggested. */
const DEAL_STEP = { 'Pitch sent': 'Pitched', Interested: 'First contact', Negotiating: 'Negotiating', 'Pending creator approval': 'Negotiating', 'Pending management approval': 'Negotiating', 'Contract pending': 'Contract out', 'Contract signed': 'Contract back', Confirmed: 'Won', 'In production': 'Won', Lost: 'Not going ahead', Cancelled: 'Not going ahead' };

/** The day something reached its current value, from its history ("… outreach: A → B"), or the day it was saved. */
const sinceOf = (record, value) => (record.history || []).find((line) => line.includes(`→ ${value}`))?.slice(0, 10) || String(record.updatedAt || record.createdAt || '').slice(0, 10);

function forCreator(c, data, on) {
  const stage = stageOf(c);
  const list = [];
  const add = (rule, step, action, reason, destination, since) => on(rule) && list.push({ rule, step, kind: 'creator', recordId: c.id, name: fullName(c), action, reason, destination, since: since || sinceOf(c, c.outreach) });
  const checklist = data.checklists.filter((x) => x.creatorId === c.id && x.kind === 'onboarding').sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  const known = corporateOf(c);
  // One step at a time: the latest one already covers the ones before it.
  if (c.relationship === FORMER) add('left', 'left', 'Change them to Partnered, and tidy the roster sheet', 'They’re a former creator here', CREATORS, c.relationshipStart);
  else if (stage === 'Partnered' || c.relationship === 'Partnered Creator') add('partnered', 'partnered', 'Set them as Partnered', 'They’re a partnered creator here', CREATORS);
  else if (checklist && ['Signed Creator', 'Pending Onboarding', 'Trial Period'].includes(c.relationship)) add('onboarding', checklist.completedAt ? 'onboarded' : 'onboarding', checklist.completedAt ? 'Move them to Fully set up' : 'Move them to Getting started', `${CHECKLIST_KINDS.onboarding} ${checklist.completedAt ? 'finished' : 'started'} here`, CREATOR_PIPELINE, String(checklist.completedAt || checklist.startedAt).slice(0, 10));
  else if (['Signed', 'Agreement signed'].includes(stage) || c.relationship === 'Signed Creator') add('signed', 'signed', 'Move them to Agreement back', 'They signed', CREATOR_PIPELINE);
  else if (stage === 'Agreement sent') add('agreement', 'agreement', 'Move them to Agreement out', 'You sent the agreement', CREATOR_PIPELINE);
  else if (['Replied', 'Call booked', 'Call completed', 'Pending final approval'].includes(stage) && known.state !== MINE) add('talks', 'talks', 'Add them, with the status In conversation', 'They replied, and everyone you’re talking to goes in Orvane OS', `${CREATORS} → New profile`);
  if (['Signed', 'Agreement signed', 'Partnered'].includes(stage) || ['Signed Creator', 'Partnered Creator'].includes(c.relationship)) add('roster', 'roster', 'Add them to the roster sheet', 'Signed and partnered creators go there too', 'The shared roster sheet');
  if (stage === 'Qualified') add('qualified', 'qualified', 'Check whether they have to be added', 'You qualified them', CREATORS);
  if (stage === 'Contacted') add('contacted', 'contacted', 'Check whether it has to be noted', 'You wrote to them', CREATORS);
  if (stage === 'Call booked') add('booked', 'booked', 'Check whether the call has to be noted', 'You booked a call', CREATOR_PIPELINE);
  if (stage === 'Call completed') add('called', 'called', 'Check whether the call has to be noted', 'You had the call', CREATOR_PIPELINE);
  return list;
}

/** Everything that may need updating there now, with what Isabelle saved about it. */
export function suggestions(data) {
  const on = (id) => triggerOn(id, data.settings);
  const list = data.creators.flatMap((c) => forCreator(c, data, on));
  if (on('deal'))
    for (const d of data.deals) {
      const step = DEAL_STEP[d.stage];
      if (!step || (isLost(d) && !data.companyUpdates.some((u) => u.rule === 'deal' && u.recordId === d.id))) continue;
      list.push({ rule: 'deal', step: step.toLowerCase().replaceAll(' ', '-'), kind: 'deal', recordId: d.id, name: [dealTitle(d), d.creatorName].filter(Boolean).join(' · '), action: step === 'First contact' ? 'Add the deal, in First contact' : `Add the deal, or move it to ${step}`, reason: `It’s in “${d.stage}” here`, destination: 'Business → Deals', since: sinceOf(d, d.stage) });
    }
  if (on('campaign'))
    for (const c of data.campaigns.filter((x) => x.status === 'Completed')) list.push({ rule: 'campaign', step: 'completed', kind: 'campaign', recordId: c.id, name: [campaignTitle(c), c.creatorName].filter(Boolean).join(' · '), action: 'Mark the campaign as Completed', reason: 'It’s finished here. That tells finance to invoice', destination: 'Business → Campaigns', since: sinceOf(c, 'Completed') });
  if (on('paid'))
    for (const p of data.payments)
      for (const r of p.receipts || []) {
        const d = data.deals.find((x) => x.id === p.dealId);
        if (d && Number(r.amount) > 0) list.push({ rule: 'paid', step: `paid-${r.id}`, kind: 'deal', recordId: d.id, name: dealTitle(d), action: 'Check whether the payment has to be noted', reason: 'A payment arrived', destination: 'Business → Campaigns', since: r.date });
      }
  if (on('approved'))
    for (const a of data.approvals.filter((x) => x.status === 'Approved' && x.creatorId)) {
      const c = data.creators.find((x) => x.id === a.creatorId);
      if (c) list.push({ rule: 'approved', step: `approved-${a.id}`, kind: 'creator', recordId: c.id, name: fullName(c), action: 'Check whether the approval has to be noted', reason: a.title, destination: CREATORS, since: String(a.decidedOn || a.updatedAt || '').slice(0, 10) });
    }
  return list.map((x) => ({ ...x, id: ['update', x.kind, x.recordId, x.step].join(':'), source: sourceOf(x.rule) }));
}

const RECORDS = { creator: 'creators', deal: 'deals', campaign: 'campaigns' };
export const recordOf = (u, data) => (data[RECORDS[u.kind]] || []).find((r) => r.id === u.recordId);

/** Where it stands when she hasn't said: worked out, never "updated". */
function statusOf(u, data) {
  const record = recordOf(u, data);
  if (!record) return 'Pending update';
  if (u.kind === 'creator' && ([OTHER, UNCLEAR].includes(corporateOf(record).state) || needsReview(record))) return 'Needs verification';
  if (aboutThis(data.approvals, u.kind, u.recordId).some(isWaiting)) return 'Waiting for approval';
  if (u.kind === 'campaign' || !['talks', 'deal', 'partnered'].includes(u.rule)) return 'Ready to enter';
  return prepare(u.kind, record, data).some((f) => f.missing) ? 'Missing information' : 'Ready to enter';
}

/** Every update, saved ones first choice: [{ …update, record, late, isSuggestion }], the most pressing first. */
export function updatesList(data, day = today()) {
  const { remindAfter } = corporateSettings(data.settings);
  const saved = new Map((data.companyUpdates || []).map((u) => [u.id, u]));
  const found = suggestions(data);
  const ids = new Set(found.map((x) => x.id));
  const all = [
    ...found.map((x) => ({ ...EMPTY_UPDATE, ...x, createdOn: x.since, ...saved.get(x.id), isSuggestion: !saved.has(x.id) })),
    // Ones she added, and earlier steps she already dealt with. An untouched step that no longer applies is gone.
    ...[...saved.values()].filter((u) => !ids.has(u.id) && (u.rule === 'manual' || [DONE, SKIPPED].includes(u.status))).map((u) => ({ ...EMPTY_UPDATE, ...u })),
  ];
  const rank = { High: 0, Medium: 1, '': 2, Low: 3 };
  return all
    .filter((u) => recordOf(u, data) || [DONE, SKIPPED].includes(u.status))
    .map((u) => {
      const status = u.status || statusOf(u, data);
      const open = ![DONE, SKIPPED].includes(status);
      const due = u.deadline || (remindAfter && isDate(u.createdOn) ? addDays(u.createdOn, remindAfter) : '');
      return { ...u, said: u.status, status, open, due, late: open && isDate(due) && due < day };
    })
    .sort((a, b) => Number(b.open) - Number(a.open) || rank[a.priority] - rank[b.priority] || Number(b.late) - Number(a.late) || String(a.due || '9').localeCompare(String(b.due || '9')) || a.name.localeCompare(b.name));
}
export const updatesFor = (kind, recordId, data) => updatesList(data).filter((u) => u.kind === kind && u.recordId === recordId);
/** "Dec 3, 2026" of the last one she confirmed, or ''. */
export const lastUpdate = (kind, recordId, data) => {
  const done = (data.companyUpdates || []).filter((u) => u.kind === kind && u.recordId === recordId && u.status === DONE && u.doneOn).map((u) => u.doneOn).sort();
  return done.length ? shortDay(done.at(-1)) : '';
};
