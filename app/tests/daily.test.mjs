// My Day, tasks, inbox, approvals, waiting for and company notes. Every person and brand here is made up.
import { check, finish, fakeStorage } from './helpers.mjs';

fakeStorage();
const d = await import('../src/daily/model.js');
const { dailyChanges: c } = await import('../src/daily/store.js');
const { emptyWorkspace, openWorkspace, SCHEMA_VERSION } = await import('../src/schema.js');
const { EMPTY_DEAL, EMPTY_OUTREACH } = await import('../src/crm/model.js');
const { EMPTY_CAMPAIGN, EMPTY_PIECE } = await import('../src/crm/campaigns.js');
const { EMPTY_PAYMENT } = await import('../src/finance/model.js');
const { addDays } = await import('../src/calendar.js');
const { EMPTY_CREATOR, today } = await import('../src/data.js');
const fails = (fn) => {
  try {
    fn();
  } catch (err) {
    return err.message;
  }
  return '';
};
const D = '2026-12-16'; // a Wednesday
const T = today();
const task = (extra) => ({ ...d.EMPTY_TASK, id: 't1', title: 'Send the brief', ...extra });
const ana = { ...EMPTY_CREATOR, id: 'c1', firstName: 'Ana', lastName: 'Ruiz' };
const deal = (extra) => ({ ...EMPTY_DEAL, id: 'd1', brandId: 'b1', brandName: 'Brixo', creatorId: 'c1', creatorName: 'Ana Ruiz', stage: 'Negotiating', nextAction: '', ...extra });
const world = (extra) => ({ ...emptyWorkspace(), creators: [ana], brands: [{ id: 'b1', name: 'Brixo' }], ...extra });

// ---- saved data ----
const old = { schemaVersion: 6, creators: [{ id: 'c1', firstName: 'Ana' }], deals: [{ id: 'd1' }], payments: [{ id: 'p1' }] };
const opened = openWorkspace(structuredClone(old)).data;
check('version 6 gains four empty lists and keeps the rest', [opened.schemaVersion, opened.creators, opened.deals, opened.payments, ['tasks', 'threads', 'approvals', 'company'].map((n) => opened[n].length)], [SCHEMA_VERSION, old.creators, old.deals, old.payments, [0, 0, 0, 0]]);

// ---- the board of notes ----
const board = d.noteBoard([
  { id: 'late', due: '2026-12-15' }, { id: 'now', due: D }, { id: 'next', due: '2026-12-17' }, { id: 'far', due: '2026-12-30' }, { id: 'free' },
  { id: 'hid', due: D, snoozedUntil: '2026-12-18' }, { id: 'over', done: true, due: D }, { id: 'wait', waitingFor: 'Brand', due: '2026-12-20' },
].map((t) => task(t)), D);
check('each note in its place, the hidden one counted', [board.columns.map((x) => [x.id, x.tasks.map((t) => t.id)]), board.hidden], [[['today', ['late', 'now']], ['tomorrow', ['next']], ['later', ['wait', 'far']], ['none', ['free']]], 1]);
check('where a note lands when it is dropped', board.columns.map((x) => x.date), [D, '2026-12-17', '2026-12-21', '']);
check('on a Sunday, later is not tomorrow', d.noteBoard([], '2026-12-20').columns.map((x) => x.date), ['2026-12-20', '2026-12-21', '2026-12-28']);

// ---- when a task shows ----
const bucket = (extra) => d.taskBucket(task(extra), D);
check('late, today, coming, no date', [bucket({ due: '2026-12-15' }), bucket({ due: D }), bucket({ due: '2026-12-17' }), bucket({})], ['overdue', 'today', 'upcoming', 'undated']);
check('done and hidden', [bucket({ done: true, due: '2026-12-01' }), bucket({ due: '2026-12-15', snoozedUntil: '2026-12-18' })], ['done', 'snoozed']);
check('back from hiding on its day, or later', [bucket({ snoozedUntil: D }), bucket({ snoozedUntil: '2026-12-14', due: '2026-12-20' }), bucket({ snoozedUntil: D, due: '2026-12-10' })], ['today', 'today', 'overdue']);
check('waiting, until the day to check on it', [bucket({ waitingFor: 'Brand' }), bucket({ waitingFor: 'Brand', due: '2026-12-20' }), bucket({ waitingFor: 'Brand', due: D })], ['waiting', 'waiting', 'today']);
const next = (repeat, due, more) => d.nextDue(task({ repeat, due, ...more }), D);
check('the next time', [next('daily', D), next('weekdays', '2026-12-18'), next('weekly', D), next('biweekly', D), next('', D), next('daily', '')], ['2026-12-17', '2026-12-21', '2026-12-23', '2026-12-30', '', '']);
check('finished late: the next one isn’t late too', [next('daily', '2026-12-01'), next('weekly', '2026-12-01')], ['2026-12-17', '2026-12-22']);
check('monthly keeps its day after a short month', [d.nextDue(task({ repeat: 'monthly', due: '2027-01-31', repeatDay: 31 }), '2027-01-31'), d.nextDue(task({ repeat: 'monthly', due: '2027-02-28', repeatDay: 31 }), '2027-02-28'), next('monthly', D)], ['2027-02-28', '2027-03-31', '2027-01-16']);
check('every date to move to is after today, once', d.laterDates('2026-12-14'), [['Tomorrow', '2026-12-15'], ['Next Monday', '2026-12-21'], ['In two weeks', '2026-12-28']]);

// ---- saving tasks ----
let data = world({ deals: [deal()] });
let t = c.saveTask(data, task({ dealId: 'd1', steps: [{ id: 's1', text: 'One', done: false }, { id: 's2', text: ' ', done: false }], due: T, repeat: 'daily' }), null);
check('a deal brings its creator and brand; empty steps go', [t.creatorId, t.brandName, t.aboutName, t.steps.length], ['c1', 'Brixo', 'Brixo', 1]);
check('steps are ticked on their own', c.tickStep(data, 't1', 's1', true).steps[0].done, true);
let done = c.tickTask(data, 't1', true);
check('a repeating task leaves the next one ready', [done.task.done, done.next.due, done.next.steps[0].done, data.tasks.length], [true, addDays(T, 1), false, 2]);
check('ticking twice doesn’t add another', [c.tickTask(data, 't1', true).next, data.tasks.length], [null, 2]);
c.tickTask(data, 't1', false);
check('unticking takes the next one back', [data.tasks.length, data.tasks[0].done, data.tasks[0].repeat], [1, false, 'daily']);
done = c.tickTask(data, 't1', true);
await new Promise((resolve) => setTimeout(resolve, 5));
c.saveTask(data, { ...done.next, notes: 'Changed' }, done.next);
c.tickTask(data, 't1', false);
check('but not if it was changed, and then only one repeats', [data.tasks.length, data.tasks.filter((x) => x.repeat).length], [2, 1]);
check('what a task needs', [fails(() => c.saveTask(data, task({ id: 'x', title: ' ' }), null)), fails(() => c.saveTask(data, task({ id: 'x', repeat: 'daily' }), null)), fails(() => c.saveTask(data, task({ id: 'x', due: '2026-02-30' }), null))], ['Write what needs to be done.', 'A task that repeats needs its first date.', 'The date isn’t a valid date.']);
data = world({ tasks: [task({ due: addDays(T, -3) }), task({ id: 't2', due: T }), task({ id: 't3', due: addDays(T, -1), done: true }), task({ id: 't4', due: addDays(T, -1), snoozedUntil: addDays(T, 2) })] });
check('carry forward moves only what’s late', [c.carryForward(data), data.tasks.find((x) => x.id === 't1').due, data.tasks.find((x) => x.id === 't3').due, data.tasks.find((x) => x.id === 't4').due], [1, T, addDays(T, -1), addDays(T, -1)]);
c.moveTask(data, 't2', { snoozedUntil: addDays(T, 1) });
check('hiding keeps the date; moving ends the hiding', [data.tasks.find((x) => x.id === 't2').due, c.moveTask(data, 't2', { due: addDays(T, 4) }).snoozedUntil], [T, '']);
check('hidden until a day that’s gone', fails(() => c.moveTask(data, 't2', { snoozedUntil: T })), 'Choose a day after today.');
check('waiting gets a start date', c.saveTask(data, task({ id: 'w', waitingFor: 'Brand', waitingWho: 'Sam' }), null).waitingSince, T);
check('changed in another window', fails(() => c.saveTask(data, task({ title: 'Other' }), { ...task(), updatedAt: 'old' })).startsWith('This was changed in another window'), true);

// ---- Gmail from a follow-up ----
const { creatorGmail, gmailAccount } = await import('../src/daily/gmail.js');
const CHAT = 'https://mail.google.com/mail/?authuser=me@agency.test#all/thread-f:123';
const dueAna = { ...ana, email: 'ana@ruiz.test', followUp: D };
const planOf = (extra) => d.dayPlan(world(extra), D);
check('a follow-up opens the saved conversation', planOf({ creators: [{ ...dueAna, gmailUrl: CHAT }] }).today.map((x) => [x.mail, x.mailFirst]), [[CHAT, true]]);
check('without one, every email with the address, in the same account', planOf({ creators: [dueAna], deals: [deal({ gmailUrl: CHAT, nextFollowUp: '' })] }).today[0].mail, 'https://mail.google.com/mail/?authuser=me%40agency.test#search/from%3Aana%40ruiz.test%20OR%20to%3Aana%40ruiz.test');
check('no address, or a link to somewhere else: the profile', [creatorGmail(ana), creatorGmail({ ...ana, gmailUrl: 'https://evil.test/' }), creatorGmail(undefined), gmailAccount({})], ['', '', '', '']);
check('a deal opens here, with its conversation at the side', planOf({ deals: [deal({ gmailUrl: CHAT, nextFollowUp: '' })] }).undated.map((x) => [x.mail, !!x.mailFirst]), [[CHAT, false]]);

// ---- inbox ----
data = world();
const G = 'https://mail.google.com/mail/u/0/#inbox/FMfcgzQXKabcdefgh';
const mail = (extra) => ({ ...d.EMPTY_THREAD, id: 'm1', subject: 'Summer campaign', ...extra });
c.saveThread(data, mail({ gmailUrl: G, brandName: 'brixo' }), null);
check('the brand is recognised by name', [data.threads[0].brandId, data.threads[0].brandName], ['b1', 'Brixo']);
check('the same conversation isn’t saved twice', fails(() => c.saveThread(data, mail({ id: 'm2', gmailUrl: G.replace('inbox', 'label/Deals') }), null)), 'This conversation is already in your inbox: “Summer campaign”.');
check('links to a list aren’t a conversation', [d.threadKey('https://mail.google.com/mail/u/0/#inbox'), d.threadKey(G), d.threadKey('https://example.com/#inbox/FMfcgzQXKabcdefgh')], ['', 'FMfcgzQXKabcdefgh', '']);
check('only Gmail links', fails(() => c.saveThread(data, mail({ id: 'm3', gmailUrl: 'https://example.com/a' }), null)), 'The Gmail link should start with https://mail.google.com');
check('a suggestion isn’t a draft in Gmail', [c.saveThread(data, mail({ id: 'm4', suggestion: 'Hi!' }), null).draft, d.inThreadView(data.threads.find((x) => x.id === 'm4'), 'draft')], ['No draft', false]);
const m4 = data.threads.find((x) => x.id === 'm4');
check('marking a draft keeps the day', c.saveThread(data, { ...m4, draft: 'Saved in Gmail' }, m4).draftOn, T);
check('views', [d.inThreadView(mail({ stage: 'Contract' }), 'contracts'), d.inThreadView(mail({ archived: true, urgent: true }), 'urgent'), d.inThreadView(mail({ archived: true }), 'archived')], [true, false, true]);
const made = c.dealFromThread(data, 'm1');
check('a deal from an email', [made.brandId, made.stage, made.gmailUrl, data.threads.find((x) => x.id === 'm1').dealId === made.id], ['b1', 'Interested', G, true]);
check('once', [c.dealFromThread(data, 'm1').id === made.id, data.deals.length], [true, 1]);
check('a deal needs the brand', fails(() => c.dealFromThread(data, 'm4')), 'Add the brand to the email first.');

// ---- approvals ----
data = world({ deals: [deal({ creatorApproval: 'Waiting' })] });
const yes = (extra) => ({ ...d.EMPTY_APPROVAL, id: 'a1', title: 'Accept the deal', type: 'Campaign acceptance', dealId: 'd1', requestedOn: T, ...extra });
let a = c.saveApproval(data, yes(), null);
check('a new one waits', [a.status, a.decidedOn, data.deals[0].creatorApproval], ['Waiting', '', 'Waiting']);
a = c.saveApproval(data, { ...a, status: 'Approved', decision: 'Yes!', nextFollowUp: T }, a, { updateDeal: true });
check('a yes has its date, ends the reminders and updates the deal', [a.decidedOn, a.nextFollowUp, data.deals[0].creatorApproval], [T, '', 'Approved']);
a = c.saveApproval(data, { ...a, status: 'Declined' }, a);
check('the deal only changes when asked', data.deals[0].creatorApproval, 'Approved');
check('who answers for which box', [d.dealField(yes({ from: 'Tom' })), d.dealField(yes({ from: 'Brand' })), d.dealField(yes({ type: 'Content approval' })), d.dealField(yes({ dealId: '' }))], ['managementApproval', '', '', '']);
check('silence is never a yes', [d.isWaiting(yes({ deadline: '2020-01-01' })), d.approvalLate(yes({ deadline: '2020-01-01' }), D)], [true, true]);
check('someone else needs a name', fails(() => c.saveApproval(data, yes({ id: 'a2', from: 'Someone else' }), null)), 'Add the person’s name.');

// ---- waiting for ----
const W = world({
  deals: [deal({ creatorApproval: 'Waiting', managementApproval: 'Waiting' }), deal({ id: 'd2', stage: 'Contract pending' }), deal({ id: 'd3', stage: 'Lost', creatorApproval: 'Waiting' })],
  approvals: [yes({ requestedOn: '2026-12-10', nextFollowUp: D }), yes({ id: 'a3', from: 'Me', dealId: '' })],
  outreach: [{ ...EMPTY_OUTREACH, id: 'o1', brandId: 'b1', brandName: 'Brixo', stage: 'First follow-up', sentOn: '2026-12-01', firstFollowUpOn: '2026-12-08' }],
  payments: [{ ...EMPTY_PAYMENT, id: 'p1', dealId: 'd2', amount: '100', invoiceDate: '2026-11-01', dueDate: '2026-12-01' }],
  threads: [mail({ stage: 'Waiting for response', dealId: 'd1' }), mail({ id: 'm5', stage: 'Waiting for response', lastEmail: '2026-12-15' }), mail({ id: 'm6' })],
  tasks: [task({ waitingFor: 'Analytics', waitingWho: 'Ana', waitingSince: '2026-12-14' })],
  campaigns: [{ ...EMPTY_CAMPAIGN, id: 'k1', dealId: 'd2', status: 'Active', brandName: 'Brixo', creatorId: 'c1' }],
  deliverables: [{ ...EMPTY_PIECE, id: 'x1', campaignId: 'k1', item: 'Reel', stage: 'Sent to brand', rounds: [{ id: 'r', sentOn: '2026-12-13' }] }],
});
const waiting = d.waitingList(W, D);
const ids = waiting.map((x) => x.id).sort();
check('each pending thing once', ids, ['approval:a1', 'deal:d1:management', 'deal:d2:contract', 'outreach:o1', 'payment:p1', 'piece:x1:feedback', 'task:t1', 'thread:m5']);
check('how long', ids.map((id) => waiting.find((x) => x.id === id).days), [6, null, null, 8, 45, 3, 2, 1]);
check('late and important first', waiting.slice(0, 2).map((x) => x.id), ['payment:p1', 'approval:a1']);
check('approvals to follow: not the one already followed', d.untracked(W, D).map((x) => [x.id, x.start?.from || '']), [['piece:x1:feedback', ''], ['deal:d1:management', 'Other manager']]);

// ---- My Day ----
const event = (extra) => ({ id: 'e1', type: 'task', title: 'Plan', date: D, time: '', done: false, creatorName: '', ...extra });
const M = world({
  creators: [{ ...ana, followUp: '2026-12-14' }],
  deals: [deal({ nextFollowUp: D }), deal({ id: 'd2', campaign: 'Winter' })],
  events: [event(), event({ id: 'e2', type: 'meeting', time: '10:00' }), event({ id: 'e3', type: 'meeting', date: '2026-12-15' }), event({ id: 'gcal-4', date: '2026-12-15' }), event({ id: 'e5', date: '2026-12-15' }), event({ id: 'e6', done: true }), event({ id: 'e7', date: '2026-10-01' })],
  tasks: [task({ due: '2026-12-15', priority: 'High' }), task({ id: 't2', due: '2026-12-30' }), task({ id: 't3' }), task({ id: 't4', due: D, snoozedUntil: '2026-12-20' })],
  payments: [{ ...EMPTY_PAYMENT, id: 'p1', dealId: 'd1', amount: '100', invoiceDate: '2026-11-01', dueDate: '2026-12-01' }],
  campaigns: [{ ...EMPTY_CAMPAIGN, id: 'k1', dealId: 'd9', status: 'Active', brandName: 'Brixo' }],
  deliverables: [{ ...EMPTY_PIECE, id: 'x1', campaignId: 'k1', item: 'Reel', draftDue: '2026-12-18', usageUntil: '2026-12-01' }],
});
const plan = d.dayPlan(M, D);
const name = (list) => list.map((x) => x.id);
check('late', name(plan.overdue), ['payment:p1:due', 'followup:c1', 'task:t1', 'event:e5']);
check('today: a meeting by its time', name(plan.today), ['event:e2', 'deal:d1:follow-up', 'event:e1']);
check('the week ahead, done, hidden', [name(plan.upcoming), name(plan.completed), name(plan.snoozed)], [['campaign:k1:draftDue:2026-12-18'], ['event:e6'], ['task:t4']]);
check('what has no date yet', name(plan.undated), ['undated:d2', 'task:t3']);
check('one thing at a time: the same order, then what has no day', d.nextThings(plan, D).map((x) => x.id), [...d.startHere(plan, D, Infinity).map((x) => x.id), ...plan.undated.map((x) => x.id)]);
{
  const at = (id, time, done = false) => ({ id, time, event: { done } });
  const day = { today: [at('late', '16:30'), at('done', '10:00', true), at('gone', '08:00'), at('next', '11:15'), { id: 'no time', time: '' }] };
  const soon = d.nextTimed(day, '09:10');
  check('the next thing with a time, and how long there is', [soon.id, d.inWords(soon.minutes), d.nextTimed(day, '11:15').minutes, d.nextTimed(day, '17:00')], ['next', '2 h 5 min', 0, null]);
  check('minutes in words', [0, 45, 60, 61].map(d.inWords), ['0 min', '45 min', '1 h', '1 h 1 min']);
}
check('where to start, with the reason', d.startHere(plan, D).map((x) => [x.id, x.why]), [['task:t1', 'high priority, 1 day late'], ['payment:p1:due', '15 days late'], ['followup:c1', '2 days late']]);
const loose = world({ creators: [{ ...ana, nextAction: 'Send the rates' }, { ...ana, id: 'c2', nextAction: 'Old step', outreach: 'Declined' }, { ...ana, id: 'c3', nextAction: 'Call', followUp: D }], deals: [deal({ nextFollowUp: '' })] });
const loosePlan = d.dayPlan(loose, D);
check('a creator with a next step and no day isn’t forgotten', loosePlan.undated.filter((x) => x.kind === 'creator').map((x) => [x.id, x.title, x.item.creatorId]), [['undated:c1', 'Send the rates', 'c1']]);
check('once it has a day, the step still shows', loosePlan.today.map((x) => [x.id, x.about]), [['followup:c3', 'Call']]);
const plate = d.onPlate(loose, loosePlan, D);
check('on your plate: today and what has no day', [plate.late, plate.today, plate.undated], [0, 1, 2]);
check('on your plate adds up, with the company’s late updates', plate.total, plate.late + plate.today + plate.undated + plate.company);
check('a clear day is really clear', d.onPlate(world(), d.dayPlan(world(), D), D).total, 0);
const lines = d.briefing(M, plan, D);
check('the briefing', lines, ['1 meeting today, the first at 10:00 AM.', '2 things to do today and 4 overdue.', 'That includes 1 creator follow-up, 1 brand or deal follow-up and 1 payment to ask about.', 'You’re waiting for 1 thing. The oldest: Brixo, 45 days.', '1 open deal has no follow-up date.', '2 things to update in the company’s Orvane OS.']);
check('no amounts in it', /100|\$|USD/.test(d.briefingText(lines, D)), false);
check('an empty day', d.briefing(world(), d.dayPlan(world(), D), D), ['No meetings today.', 'Nothing is due and nothing is overdue.']);
check('targets only when they’re set', [d.dailyTargets({ settings: { discovery: { criteria: { dailyTarget: 0 } } } }, D), d.dailyTargets({ outreach: [{ sentOn: D }], settings: { outreach: { day: 5 }, discovery: { criteria: { dailyTarget: 0 } } } }, D).map((x) => [x.id, x.done, x.goal])], [[], [['outreach', 1, 5]]]);

// ---- calendar ----
const dates = d.dailyItems({ tasks: [task({ due: D }), task({ id: 't2', done: true, due: D }), task({ id: 't3' })], threads: [mail({ followUp: D }), mail({ id: 'm2', followUp: D, archived: true })], approvals: [yes({ deadline: D, nextFollowUp: D }), yes({ id: 'a2', deadline: D, status: 'Approved' })] });
check('dates for the calendar', dates.map((x) => [x.id, !!x.locked]), [['task:t1', false], ['thread:m1', false], ['approval:a1:follow-up', false], ['approval:a1:deadline', true]]);

// ---- the company's Orvane OS ----
data = world({ deals: [deal({ stage: 'Confirmed' })], creators: [{ ...ana, relationship: 'Signed Creator' }] });
check('suggests the roster and signed deals', d.companyMissing(data).map(([kind, r]) => [kind, r.id]), [['creator', 'c1'], ['deal', 'd1']]);
const note = { ...d.EMPTY_COMPANY, id: 'o1', kind: 'deal', recordId: 'd1' };
const first = c.saveCompany(data, { ...note, pending: 'New amount' }, null);
check('pending until she confirms', [first.name, d.companyPending(data).length, d.companyMissing(data).length], ['Brixo · Ana Ruiz', 1, 1]);
check('“updated” needs a date and nothing pending', [fails(() => c.saveCompany(data, { ...first, status: 'Updated in Orvane OS' }, first)), fails(() => c.saveCompany(data, { ...first, status: 'Updated in Orvane OS', confirmedOn: T }, first))], ['Add the day you updated it there.', 'There are still changes written as pending. Clear them, or leave it as pending.']);
c.saveCompany(data, { ...first, status: 'Updated in Orvane OS', confirmedOn: T, pending: '' }, first);
check('then it’s off the list', d.companyPending(data).length, 0);
check('one note per record', fails(() => c.saveCompany(data, { ...note, id: 'o2' }, null)), 'This was added in another window. Close it and open it again.');

// ---- when the record it was about is gone ----
data = world({ tasks: [task({ dealId: 'gone', creatorId: 'gone', creatorName: 'Leo Paz', aboutName: 'Strivo · Run' })] });
check('names stay', d.aboutText(data.tasks[0], data), 'Strivo · Run · Leo Paz');
const kept = c.saveTask(data, data.tasks[0], data.tasks[0]);
check('and after saving', [kept.dealId, kept.creatorId, d.aboutText(kept, data)], ['', '', 'Strivo · Run · Leo Paz']);

finish();
