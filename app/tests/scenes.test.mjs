// The pictures made of her own data: the lights of the day, the candles, the coins and the books of My Roster.
import { check, fakeStorage, finish } from './helpers.mjs';
fakeStorage();
const { candleLeft, dayLights } = await import('../src/daily/model.js');
const { EMPTY_PAYMENT, coinsFor, dealFinance, financeReport, moneyPath } = await import('../src/finance/model.js');
const { EMPTY_DEAL, EMPTY_OUTREACH, dealTurns, letterRack, nextEmail, outreachTurns } = await import('../src/crm/model.js');
const { byNeed, rosterFacts } = await import('../src/talent/roster.js');

const day = '2026-12-16';
const plan = { completed: [{ id: 'a', kind: 'task', date: day }], overdue: [{ id: 'b', kind: 'task', date: '2026-12-10' }], today: [{ id: 'c', kind: 'creator', date: day }, { id: 'd', kind: 'meeting', date: day }], undated: [{ id: 'e' }], upcoming: [{ id: 'f' }] };
const lights = dayLights(plan, day);
check('one light for each thing of today, the done ones first and lit', lights.lights.map((l) => [l.id, l.lit, l.late]), [['a', true, false], ['b', false, true], ['c', false, false]]);
check('it says how many are done and left', [lights.done, lights.left], [1, 2]);
check('a candle burns down for a month, never away', [0, 15, 30, 400, null].map(candleLeft), [100, 60, 20, 20, 100]);

const deal = (id, more) => ({ ...EMPTY_DEAL, id, creatorId: 'c1', brandName: id, ...more });
const pay = (dealId, more) => ({ ...EMPTY_PAYMENT, id: `p-${dealId}`, dealId, currency: 'USD', ...more });
const data = {
  settings: {},
  commissions: [],
  deals: [
    deal('offer', { stage: 'Negotiating', initialOffer: '500', nextFollowUp: '2026-12-20' }),
    deal('pounds', { stage: 'Interested', initialOffer: '300', currency: 'GBP' }),
    deal('silent', { stage: 'Interested' }),
    deal('signed', { stage: 'Contract signed', agreed: '2000', signedOn: '2026-12-08' }),
    deal('half', { stage: 'Published', agreed: '1500', signedOn: '2026-11-08' }),
    deal('paid', { stage: 'Paid', agreed: '900', signedOn: '2026-10-08' }),
    deal('lost', { stage: 'Lost', initialOffer: '700' }),
  ],
  payments: [
    pay('half', { invoiceDate: '2026-12-01', dueDate: '2026-12-10', amount: '1000', receipts: [{ id: 'r', date: '2026-12-11', amount: '400' }] }),
    pay('paid', { invoiceDate: '2026-11-01', dueDate: '2026-11-20', amount: '900', receipts: [{ id: 'r', date: '2026-11-11', amount: '900' }] }),
  ],
};
const all = data.deals.map((d) => dealFinance(d, data));
const steps = moneyPath(all, day);
const step = (id) => steps.find((s) => s.id === id);
check('each step has its own part of the money, by currency', steps.map((s) => [s.id, s.totals]), [
  ['offers', { USD: 500, GBP: 300 }],
  ['toInvoice', { USD: 2500 }],
  ['waiting', { USD: 600 }],
  ['paid', { USD: 1300 }],
]);
check('a late payment is said, and an offer without an amount isn’t guessed', [step('waiting').late, step('offers').deals.map((d) => d.deal.id)], [1, ['pounds', 'offer']]);
const { now } = financeReport(data, ['', ''], day);
check('it agrees with the figures it replaced', [step('offers').totals, step('waiting').totals], [now.pipeline, now.outstanding]);
check('the biggest pile of each currency has ten coins', [coinsFor(steps, 'USD', 2500), coinsFor(steps, 'GBP', 300), coinsFor(steps, 'USD', 1)], [10, 10, 1]);

const creator = (id, more) => ({ id, firstName: id, lastName: 'Sol', relationship: 'Signed Creator', ...more });
const talent = { deals: data.deals, outreach: [{ ...EMPTY_OUTREACH, creatorId: 'c1', stage: 'Sent', nextFollowUp: '2026-12-18' }, { ...EMPTY_OUTREACH, creatorId: 'c1', stage: 'Declined', nextFollowUp: '2026-12-01' }] };
const facts = rosterFacts(creator('c1'), talent, day);
check('a book says what its open deals add up to and the next date', [facts.money, facts.next], [{ USD: 4000, GBP: 300 }, '2026-12-18']);
check('someone who left has no next date', rosterFacts(creator('c1', { relationship: 'Former Creator' }), talent, day).next, '');
check('whoever needs something comes first', byNeed([['Ana', []], ['Bea', ['x']], ['Abe', []]].map(([id, needs]) => ({ c: creator(id), facts: { needs } }))).map((x) => x.c.id), ['Bea', 'Abe', 'Ana']);
const letter = (id, stage, nextFollowUp = '', more) => ({ ...EMPTY_OUTREACH, id, brandId: id, brandName: id, creatorId: 'c1', stage, nextFollowUp, ...more });
const letters = [
  letter('answer', 'Replied'),
  letter('old', 'Sent', '2026-12-10'),
  letter('friday', 'First follow-up', '2026-12-18'),
  letter('sunday', 'Sent', '2026-12-27'),
  letter('far', 'Sent', '2027-03-01'),
  letter('paused', 'Sent', '2026-12-18', { followUpsPaused: true }),
  letter('talking', 'Sent', '2026-12-18'),
  letter('draft', 'Draft prepared'),
  letter('no', 'Declined'),
];
const rack = letterRack(letters, { deals: [{ ...EMPTY_DEAL, brandId: 'talking', creatorId: 'c1', stage: 'Negotiating' }] }, day);
check('the rack has answers first, then late, the days in order, later and no follow-up', rack.map((h) => h.id), ['answered', 'late', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-21', '2026-12-22', '2026-12-27', 'later', 'none']);
check('each letter is in one hole; drafts and finished ones are out', rack.filter((h) => h.letters.length).map((h) => [h.id, h.letters.map((o) => o.id)]), [['answered', ['answer']], ['late', ['old']], ['2026-12-18', ['friday']], ['2026-12-27', ['sunday']], ['later', ['far']], ['none', ['paused', 'talking']]]);
check('only days take a letter', rack.filter((h) => !h.date).map((h) => h.id), ['answered', 'late', 'later', 'none']);
check('on a weekend it starts on Monday', letterRack([], {}, '2026-12-19').map((h) => h.id)[0], '2026-12-21');
check('one at a time: answers, then by date', outreachTurns(letters).map((o) => o.id), ['answer', 'old', 'friday', 'paused', 'talking', 'sunday', 'far']);
check('the next email of each stage', ['Sent', 'First follow-up', 'Second follow-up', 'Replied'].map((stage) => nextEmail({ stage })), ['First follow-up', 'Second follow-up', '', '']);
check('deals one at a time: open ones by date, then the oldest change', dealTurns([deal('b', { stage: 'Negotiating', updatedAt: '2' }), deal('a', { stage: 'Interested', updatedAt: '1' }), deal('dated', { stage: 'Interested', nextFollowUp: '2027-01-01' }), deal('lost2', { stage: 'Lost' })]).map((d) => d.id), ['dated', 'a', 'b']);

finish();
