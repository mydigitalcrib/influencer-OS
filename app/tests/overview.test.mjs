// Overview figures, business performance, recent activity, notices, and search.
import { check, fakeStorage, finish } from './helpers.mjs';
fakeStorage();
const m = await import('../src/overview/model.js');
const n = await import('../src/overview/notices.js');
const s = await import('../src/search/model.js');
const { dayPlan } = await import('../src/daily/model.js');
const daily = await import('../src/daily/model.js');
const f = await import('../src/finance/model.js');
const crm = await import('../src/crm/model.js');
const { EMPTY_CAMPAIGN, EMPTY_PIECE } = await import('../src/crm/campaigns.js');
const { EMPTY_REPORT } = await import('../src/reports/model.js');
const { emptyWorkspace } = await import('../src/schema.js');
const { EMPTY_CREATOR, withDefaults } = await import('../src/data.js');

const day = '2026-12-16'; // a Wednesday
const at = (d) => `${d}T15:00:00.000Z`;
const person = (id, firstName, lastName, more) => withDefaults({ ...EMPTY_CREATOR, id, firstName, lastName, ...more });
const data = {
  ...emptyWorkspace(),
  creators: [
    person('c1', 'Ana', 'Sol', { relationship: 'Signed Creator', outreach: 'Signed', relationshipStart: '2026-10-01', privateNotes: { goals: 'secretword' }, contractInfo: 'contractword', preferences: { avoid: 'Fizz' } }),
    person('c2', 'Bea', 'Luz', { relationship: 'Partnered Creator', outreach: 'Partnered' }),
    person('c3', 'Cam', 'Rey', { outreach: 'Contacted', discoveryDate: '2026-12-02', followUp: '2026-12-15' }),
    person('c4', 'Dan', 'Paz', { outreach: 'Not yet contacted', discoveryDate: '2026-11-02' }),
    person('c5', 'Eva', 'Mar', { relationship: 'Former Creator', outreach: 'Closed' }),
  ],
  brands: [
    { ...crm.EMPTY_BRAND, id: 'b1', name: 'Tobblo', industry: 'Toys', createdAt: at('2026-12-03'), updatedAt: at('2026-12-03') },
    { ...crm.EMPTY_BRAND, id: 'b2', name: 'Fizz', industry: 'Drinks', createdAt: at('2026-11-03'), updatedAt: at('2026-11-03') },
  ],
  outreach: [
    { ...crm.EMPTY_OUTREACH, id: 'o1', creatorId: 'c1', brandId: 'b1', brandName: 'Tobblo', stage: 'Converted to deal', dealId: 'd1', sentOn: '2026-12-01', lastResponse: '2026-12-04' },
    { ...crm.EMPTY_OUTREACH, id: 'o2', creatorId: 'c1', brandId: 'b2', brandName: 'Fizz', stage: 'Sent', sentOn: '2026-12-02', nextFollowUp: '2026-12-09' },
    { ...crm.EMPTY_OUTREACH, id: 'o3', creatorId: 'c2', brandId: 'b2', brandName: 'Fizz', stage: 'Declined', sentOn: '2026-12-03' },
    { ...crm.EMPTY_OUTREACH, id: 'o4', creatorId: 'c2', brandId: 'b1', brandName: 'Tobblo', stage: 'Interested', sentOn: '2026-11-03', lastResponse: '2026-11-10' },
    { ...crm.EMPTY_OUTREACH, id: 'o5', creatorId: 'c1', brandId: 'b2', brandName: 'Fizz', stage: 'Draft prepared', preparedOn: '2026-12-10' },
    { ...crm.EMPTY_OUTREACH, id: 'o6', creatorId: 'c1', brandId: 'b1', brandName: 'Tobblo', stage: 'Sent', direction: 'Inbound', sentOn: '2026-12-05' },
  ],
  deals: [
    { ...crm.EMPTY_DEAL, id: 'd1', creatorId: 'c1', brandId: 'b1', brandName: 'Tobblo', stage: 'Contract signed', agreed: '2000', signedOn: '2026-12-08', items: [{ id: 'i', item: 'Instagram Reel', qty: 1 }] },
    { ...crm.EMPTY_DEAL, id: 'd2', creatorId: 'c2', brandId: 'b1', brandName: 'Tobblo', stage: 'Confirmed', agreed: '1000', signedOn: '2026-11-08', contractRef: 'Drive', currency: 'GBP' },
    { ...crm.EMPTY_DEAL, id: 'd3', creatorId: 'c1', brandId: 'b2', brandName: 'Fizz', stage: 'Negotiating', initialOffer: '500', updatedAt: at('2026-12-01'), createdAt: at('2026-12-01') },
    { ...crm.EMPTY_DEAL, id: 'd4', creatorId: 'c2', brandId: 'b2', brandName: 'Fizz', stage: 'Lost' },
  ],
  payments: [{ ...f.EMPTY_PAYMENT, id: 'p1', dealId: 'd1', currency: 'USD', invoiceNumber: '7', invoiceDate: '2026-12-08', dueDate: '2026-12-10', amount: '1500', receipts: [{ id: 'r', date: '2026-12-11', amount: '500' }] }],
  commissions: [{ ...f.EMPTY_COMMISSION, id: 'k1', dealId: 'd1', receipts: [{ id: 'r', date: '2026-12-12', amount: '40' }] }],
  campaigns: [{ ...EMPTY_CAMPAIGN, id: 'm1', dealId: 'd1', creatorId: 'c1', brandName: 'Tobblo', status: 'Active' }],
  deliverables: [{ ...EMPTY_PIECE, id: 'w1', campaignId: 'm1', item: 'Instagram Reel', draftDue: '2026-12-18', publishOn: '2026-12-22' }],
  tasks: [{ ...daily.EMPTY_TASK, id: 't1', title: 'Send the brief', due: '2026-12-10', dealId: 'd1' }, { ...daily.EMPTY_TASK, id: 't2', title: 'Later', due: '2026-12-30' }],
  threads: [{ ...daily.EMPTY_THREAD, id: 'h1', subject: 'Rates', sender: 'Kim', lastEmail: '2026-12-12' }, { ...daily.EMPTY_THREAD, id: 'h2', subject: 'Brief', stage: 'No action needed', draft: 'Saved in Gmail' }],
  approvals: [{ ...daily.EMPTY_APPROVAL, id: 'a1', title: 'Sign Cam', from: 'Nadia', requestedOn: '2026-12-08', creatorId: 'c3' }, { ...daily.EMPTY_APPROVAL, id: 'a2', title: 'My call', from: 'Me', requestedOn: '2026-12-08' }],
  settings: { finance: { general: { agencyType: 'percent', agencyValue: '15', managerType: 'agency', managerValue: '30' } } },
};

// ---- periods ----
check('today and this week', [f.periodRange({ id: 'today' }, day), f.periodRange({ id: 'week' }, day), f.periodRange({ id: 'week' }, '2026-12-20'), f.periodRange({ id: 'week' }, '2026-12-21')], [['2026-12-16', '2026-12-16'], ['2026-12-14', '2026-12-20'], ['2026-12-14', '2026-12-20'], ['2026-12-21', '2026-12-27']]);

// ---- figures ----
const build = (id, d = data) => {
  const range = f.periodRange({ id }, day);
  const report = f.financeReport(d, range, day);
  return { range, report, list: m.figures(d, { report, plan: dayPlan(d, day), range, day }) };
};
check('months hidden in recruitment leave its figure too', [[], ['none']].map((hiddenMonths) => m.figures(data, { report: build('month').report, plan: dayPlan(data, day), range: build('month').range, day, hiddenMonths }).find((x) => x.id === 'recruiting').rows.length), [1, 0]);
const month = build('month');
const value = (list, id) => ((x) => (x.totals ? f.totalsText(x.totals).join(' + ') : x.rows.length))(list.find((x) => x.id === id));
const values = (list) => Object.fromEntries(list.map((x) => [x.id, value(list, x.id)]));
check('every figure, this month', values(month.list), {
  signed: 1, partnered: 1, recruiting: 1, discovered: 1,
  approvals: 1, followUps: 1, overdue: 1, drafts: 1,
  researched: 1, prepared: 1, sent: 3, negotiating: 1, campaigns: 1, deliverables: 1,
  outstanding: 'USD 1,000', pipeline: 'USD 500', confirmed: 'USD 2,000', expected: 'GBP 45 + USD 67.50', received: 'USD 40',
});
check('all 19 figures asked for', month.list.length, 19);
check('last month moves only the ones with dates', (({ signed, discovered, sent, confirmed, received, outstanding }) => [signed, discovered, sent, confirmed, received, outstanding])(values(build('lastMonth').list)), [1, 1, 1, 'GBP 1,000', '', 'USD 1,000']);
const totals = build('all');
for (const [id, key, group] of [['outstanding', 'outstanding', 'now'], ['pipeline', 'pipeline', 'now'], ['expected', 'expected', 'now'], ['confirmed', 'confirmed', 'period'], ['received', 'received', 'period']])
  check(`${id} is the same as in Financial Overview`, totals.list.find((x) => x.id === id).totals, totals.report[group][key]);
check('two currencies are never added together', value(totals.list, 'confirmed'), 'GBP 1,000 + USD 2,000');
check('every row opens something', totals.list.flatMap((x) => x.rows).every((r) => r.plan || (r.open?.length >= 2 && r.open[1])), true);
check('an empty workspace has empty figures', build('month', emptyWorkspace()).list.every((x) => !x.rows.length), true);

// ---- business performance ----
const r = m.outreachResults(data, month.range);
check('what we sent, not what brands sent us', r.sent.map((o) => o.id), ['o1', 'o2', 'o3']);
check('replies, interest and signed deals', [r.replyRate, r.positiveRate, r.signedRate], [{ part: 2, whole: 3, percent: 67 }, { part: 1, whole: 3, percent: 33 }, { part: 1, whole: 3, percent: 33 }]);
check('still waiting, and the days a reply takes', [r.waiting, r.daysToReply], [1, 3]);
const none = m.outreachResults(data, ['2025-01-01', '2025-01-31']);
check('no pitches: no percentage, not zero', [none.replyRate.percent, none.daysToReply], [null, null]);
check('average deal, one per currency', m.averageDeal(totals.report.all, ['', '']), [{ currency: 'GBP', average: 1000, deals: 1 }, { currency: 'USD', average: 2000, deals: 1 }].map(({ currency, average, deals }) => ({ currency, deals, average })));
check('decided deals', m.dealsDecided(data.deals), { won: 2, lost: 1, part: 2, whole: 3, percent: 67 });
check('commission progress adds up', m.commissionProgress(totals.report.all).map((c) => c.received + c.collect + c.expected === c.total), m.commissionProgress(totals.report.all).map(() => true));
check('pitches by industry', m.pitchesBy('industry', r, data).map((x) => [x.label, x.replied, x.sent, x.percent]), [['Drinks', 1, 2, 50], ['Toys', 1, 1, 100]]);

// ---- recent activity ----
const busy = { ...emptyWorkspace(), creators: [1, 2, 3, 4].map((i) => person(`x${i}`, `P${i}`, '', { history: [`2026-12-10T10:00:0${i}.000Z | Imported from CSV`] })), deals: [{ ...crm.EMPTY_DEAL, id: 'd', brandName: 'Tobblo', createdAt: at('2026-12-11'), updatedAt: at('2026-12-12'), history: [`${at('2026-12-12')} | Stage: Interested → Negotiating`, `${at('2026-12-11')} | Added at Interested`] }], brands: data.brands.slice(1), commissions: [{ id: 'k', history: [`${at('2026-12-15')} | 40%`], createdAt: at('2026-12-15') }] };
const recent = m.recentActivity(busy, 8);
check('newest first, and an import is one line', recent.map((x) => [x.title, x.text]), [['Tobblo', 'Stage: Interested → Negotiating'], ['Tobblo', 'Added at Interested'], ['4 creators', 'Imported from CSV'], ['Fizz', 'Added']]);
check('commissions are left out of activity', JSON.stringify(recent).includes('40%'), false);
check('changes in words', m.changeText('outreach: Contacted → Replied · followUp: — → 2026-12-20 (calendar)'), 'Stage: Contacted → Replied · Follow-up: — → Dec 20, 2026 (calendar)');
check('how long ago', ['2026-12-16T14:59:30Z', '2026-12-16T14:20:00Z', '2026-12-16T12:00:00Z', '2026-12-15T12:00:00Z', '2026-12-12T12:00:00Z', '2026-11-12T12:00:00Z'].map((x) => m.ago(x, new Date('2026-12-16T15:00:00Z'))), ['just now', '40 minutes ago', '3 hours ago', 'yesterday', '4 days ago', 'Nov 12, 2026']);

// ---- notices ----
const found = (d = data, o = {}) => n.notices(d, { day, ...o });
const rules = (list) => list.map((x) => `${x.rule}:${x.about}`).sort();
check('what needs attention', rules(found(data, { files: 2 })), ['approval:a1', 'conflict:d3', 'conflict:o5', 'contacted:o5', 'content:w1', 'contract:d1', 'deliverables:d2', 'imports:imports', 'invoice:p1', 'nextStep:d3', 'profile:c1', 'profile:c2', 'quiet:d3', 'unanswered:h1', 'update:c1']);
check('a pitch follow-up is due, unless a deal with that brand is already open', [found(), found({ ...data, deals: [] })].map((list) => rules(list).includes('outreach:o2')), [false, true]);
check('ids are unique and stay the same', [new Set(found().map((x) => x.id)).size, JSON.stringify(found())], [found().length, JSON.stringify(found())]);
check('each one can be opened', found().every((x) => x.page || (x.open[0] && x.open[1])), true);
check('a negotiation with a future follow-up isn’t quiet', rules(found({ ...data, deals: data.deals.map((d) => (d.id === 'd3' ? { ...d, nextFollowUp: '2026-12-20' } : d)) })).filter((x) => x.endsWith(':d3')), ['conflict:d3']);
const rights = { ...emptyWorkspace(), creators: [person('c1', 'Ana', 'Sol', { exclusivities: [{ id: 'e', brand: 'Cola', category: 'Drinks', until: '2027-01-05' }, { id: 'e2', brand: 'Old', until: '2026-12-01' }] })], campaigns: data.campaigns, deliverables: [{ ...EMPTY_PIECE, id: 'w1', campaignId: 'm1', item: 'UGC', stage: 'Published', usageUntil: '2026-12-25' }], reports: [{ ...EMPTY_REPORT, id: 'r1', title: 'Issue 4', due: '2026-12-17' }, { ...EMPTY_REPORT, id: 'r2', title: 'Issue 5', due: '2026-12-24' }], company: [{ ...daily.EMPTY_COMPANY, id: 'y', kind: 'creator', recordId: 'c1', name: 'Ana', pending: 'Add the contract' }] };
check('rights, reports and company updates', rules(found(rights)), ['company:y', 'exclusivity:creator:c1:e', 'report:r1', 'rights:usage:w1']);
const own = { ...data, settings: {} };
n.noticeChanges.saveNoticeSettings(own, { off: ['conflict', 'nope'], days: { ...n.noticeSettings({}).days, approval: 30 } });
check('her own limits; only what differs is saved', [own.settings.notices, rules(found(own)).some((x) => /^(conflict|approval)/.test(x))], [{ off: ['conflict'], days: { approval: 30 } }, false]);
for (const bad of ['', '1.5', '-1', '900', 'x']) {
  let said = '';
  try {
    n.noticeChanges.saveNoticeSettings(own, { off: [], days: { ...n.noticeSettings({}).days, quiet: bad } });
  } catch (err) {
    said = err.message;
  }
  check(`days can’t be “${bad}”`, said, '“Negotiation gone quiet” needs a whole number of days, from 0 to 365.');
}
const hiding = { ...data, settings: { ...data.settings } };
const invoice = found(hiding).find((x) => x.rule === 'invoice');
const ids = () => found(hiding, { all: true }).map((x) => x.id);
n.noticeChanges.hideNotice(hiding, invoice.id, '2026-12-17', ids());
check('hidden until tomorrow', [found(hiding).some((x) => x.id === invoice.id), n.notices(hiding, { day: '2026-12-17' }).some((x) => x.rule === 'invoice')], [false, true]);
n.noticeChanges.hideNotice(hiding, invoice.id, '', ids());
check('hidden for good, until the due date changes', [n.notices(hiding, { day: '2027-01-30' }).some((x) => x.rule === 'invoice'), found({ ...hiding, payments: hiding.payments.map((p) => ({ ...p, dueDate: '2026-12-12' })) }).some((x) => x.rule === 'invoice')], [false, true]);
n.noticeChanges.hideNotice(hiding, 'nextStep:d3', '', ['nextStep:d3']);
check('ones that are over are forgotten, and other settings stay', [Object.keys(hiding.settings.notices.hidden), hiding.settings.finance], [['nextStep:d3'], data.settings.finance]);
n.noticeChanges.showNotices(hiding);
check('all back', found(hiding).length, found().length);

// ---- search ----
const all = { ...data, events: [{ id: 'e1', type: 'meeting', title: 'Call with Kim', date: '2026-12-17', time: '10:00' }], prompts: [{ id: 'q1', title: 'Pitch email', body: 'Write to a toy brand', tags: ['pitch'] }, { id: 'q2', title: 'Old pitch', body: '', archived: true }], templates: [{ id: 'x1', title: 'Payment reminder', category: 'Payments', subject: 'Invoice', body: 'Hello', language: 'English', tone: 'Friendly', recipient: 'Brand' }], communications: [{ id: 'l1', creatorId: 'c1', title: 'Pricing call', type: 'Call', date: '2026-12-01', summary: 'She wants fewer stories' }] };
const index = s.searchIndex(all);
const hits = (q) => s.search(index, q).map((g) => [g.kind, g.total]);
check('a brand’s name shows the brand first', hits('tobblo')[0], ['brand', 1]);
check('it finds deals, campaigns, pitches and payments of a brand', Object.fromEntries(hits('tobblo')), { brand: 1, deal: 2, campaign: 1, outreach: 3, piece: 1, task: 1, payment: 1 });
check('accents and capitals don’t matter', [s.search(s.searchIndex({ creators: [person('z', 'José', 'Núñez')] }), 'jose nunez').length, hits('ANA SOL')[0]], [1, ['creator', 1]]);
check('people not written to yet are prospects', hits('dan paz'), [['prospect', 1]]);
check('notes of calls, calendar, prompts and templates', [hits('fewer stories'), hits('call with kim'), hits('toy brand'), hits('payment reminder')], [[['log', 1]], [['event', 1]], [['prompt', 1]], [['template', 1]]]);
check('private notes and contract details are never found', [hits('secretword'), hits('contractword'), JSON.stringify(index.map(({ title, sub, text }) => [title, sub, text])).match(/secretword|contractword/)], [[], [], null]);
check('archived prompts don’t show', hits('old pitch'), []);
check('nothing typed, nothing found', [hits(''), hits('   '), hits('zzzz')], [[], [], []]);
check('one letter only looks at names', hits('q'), []);
check('commands are found by other words for them', s.search([s.actionEntry('command', 'x', 'Add creator', '', 'new create', () => {})], 'new cre').length, 1);
check('what can be started from a brand, already linked', s.nextSteps(index.find((x) => x.key === 'brand:b1')).map(([label, kind, start]) => [label, kind, start.brandId]), [['Add task', 'task', 'b1'], ['Start brand outreach', 'outreach', 'b1'], ['Add deal', 'deal', 'b1'], ['Add contact', 'contact', 'b1'], ['Add email', 'thread', 'b1']]);
check('nothing to start from an email template', s.nextSteps(index.find((x) => x.kind === 'template')), []);
check('opened recently: newest first, once, only ids', s.withRecent(['deal:1', 'brand:2'], 'brand', '2'), ['brand:2', 'deal:1']);
check('at most 12', s.withRecent(Array.from({ length: 12 }, (_, i) => `deal:${i}`), 'brand', 'n').length, 12);

// ---- speed, with far more than she has ----
const many = { ...all, creators: Array.from({ length: 5000 }, (_, i) => person(`m${i}`, `Name${i}`, 'Last', { notes: 'some notes about them', relationship: i % 10 ? '' : 'Signed Creator' })), tasks: Array.from({ length: 3000 }, (_, i) => ({ ...daily.EMPTY_TASK, id: `mt${i}`, title: `Task ${i}`, due: '2026-12-10', creatorId: `m${i}` })) };
const time = (work) => {
  const start = performance.now();
  work();
  return performance.now() - start;
};
const took = { index: time(() => s.searchIndex(many)), search: 0, notices: time(() => found(many)), figures: time(() => build('month', many)), activity: time(() => m.recentActivity(many)) };
const big = s.searchIndex(many);
took.search = time(() => s.search(big, 'name49'));
check(`quick with 5,000 creators (${Object.entries(took).map(([k, v]) => `${k} ${Math.round(v)} ms`).join(', ')})`, Object.values(took).every((v) => v < 3000), true);
// The shelf of creators on the Overview
{
  const all = [
    { id: 'a', niche: 'Tech', n: 'Zoe', f: '' },
    { id: 'b', niche: 'Family', n: 'Bea', f: '10000000' },
    { id: 'c', niche: 'Family', n: 'Ana', f: '1000' },
    { id: 'd', n: 'Dan', f: null },
  ];
  const gates = { a: { level: 'stop', title: 'Do not contact' }, b: { level: 'ok', exempt: true }, c: { level: 'ok' }, d: { level: 'check' } };
  const books = m.shelfBooks(all, (c) => gates[c.id], (c) => c.n, (c) => c.f);
  check('shelf: biggest niche first, then by name, with state and height', books.map((b) => [b.id, b.state, b.tall]), [['c', 'clear', 52], ['b', 'together', 100], ['d', 'check', 52], ['a', 'stop', 52]]);
  check('shelf: no niche', books[2].niche, 'No niche yet');
}

finish();
