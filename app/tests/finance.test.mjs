// Money: payments, commission rules, currencies, periods, reminders and saving. Every figure here is made up.
import { check, finish, fakeStorage } from './helpers.mjs';

fakeStorage();
const f = await import('../src/finance/model.js');
const m = await import('../src/crm/model.js');
const { changes } = await import('../src/crm/store.js');
const { financeChanges: c } = await import('../src/finance/store.js');
const { emptyWorkspace } = await import('../src/schema.js');
const { reminderAt } = await import('../src/calendar.js');
const { today } = await import('../src/data.js');
const fails = (fn) => {
  try {
    fn();
  } catch (err) {
    return err.message;
  }
  return '';
};
const D = '2026-12-19';
const deal = (extra) => ({ ...m.EMPTY_DEAL, id: 'd1', brandId: 'b1', brandName: 'Brixo', creatorId: 'c1', creatorName: 'Ana Ruiz', stage: 'Confirmed', agreed: '1000', signedOn: '2026-11-10', ...extra });
const pay = (extra) => ({ ...f.EMPTY_PAYMENT, id: 'p1', dealId: 'd1', currency: 'USD', amount: '1000', invoiceDate: '2026-11-15', dueDate: '2026-12-15', ...extra });
const got = (date, amount) => ({ id: date, date, amount, note: '' });
const world = (extra) => ({ deals: [deal()], payments: [], commissions: [], campaigns: [], deliverables: [], settings: {}, ...extra });

// ---- splitting a deal ----
const T = (agencyType, agencyValue, managerType, managerValue, more) => ({ ...f.EMPTY_TERMS, agencyType, agencyValue, managerType, managerValue, ...more });
const parts = (value, terms, deductions) => {
  const s = f.split(value, terms, deductions);
  return [s.creator, s.agency, s.manager, s.agencyNet];
};
check('a share of the agency’s commission', parts(1000, T('percent', '20', 'agency', '25')), [800, 200, 50, 150]);
check('a share of the deal', parts(1000, T('percent', '20', 'gross', '5')), [800, 200, 50, 150]);
check('fixed amounts', parts(1000, T('flat', '300', 'flat', '75')), [700, 300, 75, 225]);
check('deductions, with the percentage before or after them', [parts(1000, T('percent', '20', 'agency', '50'), 100), parts(1000, T('percent', '20', 'agency', '50', { afterDeductions: true }), 100)], [[700, 200, 100, 100], [720, 180, 90, 90]]);
check('cents are rounded', parts(999.99, T('percent', '33.3', 'agency', '10')), [666.99, 333, 33.3, 299.7]);
check('what isn’t set is unknown, not zero', [parts(1000, T('', '', 'gross', '5')), parts(1000, T('', '', 'agency', '5'))], [[null, null, 50, null], [null, null, null, null]]);

// ---- a percentage that changes from deal to deal ----
const pick = T('choose', '10, 15', 'agency', '50');
const chosen = (record) => f.dealFinance(deal(), world({ settings: { finance: { general: pick } }, commissions: record ? [{ ...f.EMPTY_COMMISSION, dealId: 'd1', terms: record }] : [] }));
check('unknown until it’s chosen', [f.percentChoices(pick), chosen().manager, chosen().creator, f.commissionStatus(chosen())], [[10, 15], null, null, 'Choose the %']);
check('once chosen', [chosen(f.withPercent(pick, 10)).manager, chosen(f.withPercent(pick, 15)).manager], [50, 75]);
check('it’s listed as something to check', f.financeWarnings(chosen(), world(), D).join(' ').includes('10% or 15%'), true);
check('the list has to be percentages', [fails(() => c.saveFinance(emptyWorkspace(), { general: T('choose', '10, x', '', '') })).includes('choose from'), fails(() => c.saveFinance(emptyWorkspace(), { general: pick }))], [true, '']);

// ---- proposals ----
const asks = proposalsOf(pick);
function proposalsOf(general) {
  const list = [deal({ id: 'a', stage: 'Negotiating', agreed: '', initialOffer: '2000' }), deal({ id: 'b', stage: 'Lead identified', agreed: '' }), deal({ id: 'c' }), deal({ id: 'e', stage: 'Lost' })];
  return f.proposals(world({ deals: list, settings: { finance: { general } } }));
}
check('open offers with both possible commissions', asks.map((x) => [x.deal.id, x.low, x.high]), [['a', 100, 150], ['b', null, null]]);
check('as text', [f.proposalTotals(asks), f.proposalTotals(proposalsOf(T('percent', '10', 'agency', '50')))], [['USD 100–150'], ['USD 100']]);
check('no rule, no promise', [proposalsOf(null)[0].low, f.proposalTotals(proposalsOf(null))], [null, []]);

// ---- which rule ----
const rules = { finance: { general: T('percent', '20', 'agency', '10'), inbound: T('percent', '20', 'agency', '20'), creators: { c2: T('percent', '15', 'agency', '30') } } };
const which = (d, record) => f.termsFor(d, record, f.financeSettings(rules))?.from;
check('the most specific rule wins', [which(deal({ direction: 'Outbound' })), which(deal({ direction: 'Inbound' })), which(deal({ creatorId: 'c2' })), which(deal({ creatorId: 'c2' }), { terms: T('flat', '1', 'flat', '1') })], ['General rule', 'Rule for inbound deals', 'Rule for this creator', 'Only for this deal']);
check('no rule at all', f.termsFor(deal(), null, f.financeSettings({})), null);
check('nothing is assumed', f.dealFinance(deal(), world()).manager, null);

// ---- payments ----
const status = (p) => f.paymentStatus(pay(p), D);
check('status follows the facts', [status({ invoiceDate: '', dueDate: '' }), status({ dueDate: '2026-12-30' }), status({ dueDate: '2026-12-30', receipts: [got('2026-12-01', '400')] }), status({ receipts: [got('2026-12-01', '400')] }), status({ receipts: [got('2026-12-01', '1000')] }), status({ cancelled: true }), status({ dueDate: D })], ['Not invoiced', 'Invoiced', 'Partially paid', 'Overdue', 'Paid', 'Cancelled', 'Invoiced']);
check('balance with an adjustment and a refund', [f.balanceOf(pay({ adjustment: '-100', receipts: [got('2026-12-01', '500')] })), f.balanceOf(pay({ receipts: [got('2026-12-01', '1000'), got('2026-12-02', '-200')] })), f.balanceOf(pay({ cancelled: true }))], [400, 200, 0]);
check('due date from the terms', [f.dueFromTerms('Net 30', '2026-12-01'), f.dueFromTerms('30 days after posting', '2026-12-01', '2026-12-10'), f.dueFromTerms('30 days after posting', '2026-12-01'), f.dueFromTerms('Due on receipt', '2026-12-01'), f.dueFromTerms('50% upfront', '2026-12-01'), f.dueFromTerms('', '2026-12-01')], ['2026-12-31', '2027-01-09', '', '2026-12-01', '', '']);

// ---- one deal, through its life: nothing is counted twice ----
const settings = { finance: { general: T('percent', '20', 'agency', '50') } }; // yours: 100 of 1,000
const at = (extra, d = {}) => {
  const data = world({ settings, deals: [deal(d)], ...extra });
  const x = f.dealFinance(data.deals[0], data);
  return [x.expected, x.earned, x.received, x.pending];
};
check('signed: all expected', at({}), [100, 0, 0, 0]);
check('part paid: part earned', at({ payments: [pay({ receipts: [got('2026-12-01', '400')] })] }), [60, 40, 0, 40]);
check('all paid', at({ payments: [pay({ receipts: [got('2026-12-01', '400'), got('2026-12-05', '600')] })] }, { stage: 'Paid' }), [0, 100, 0, 100]);
check('commission received', at({ payments: [pay({ receipts: [got('2026-12-01', '1000')] })], commissions: [{ ...f.EMPTY_COMMISSION, dealId: 'd1', receipts: [got('2026-12-10', '30')] }] }, { stage: 'Paid' }), [0, 100, 30, 70]);
check('paid in full after a discount', at({ payments: [pay({ adjustment: '-100', receipts: [got('2026-12-01', '900')] })] }), [0, 90, 0, 90]);
check('a deal not signed expects nothing', at({}, { stage: 'Negotiating' }), [0, 0, 0, 0]);
check('earned when signed', at({ settings: { finance: { ...settings.finance, earnWhen: 'signed' } } }), [0, 100, 0, 100]);
const content = { campaigns: [{ id: 'k', dealId: 'd1' }], deliverables: [{ id: 'x', campaignId: 'k', stage: 'Published', publishedOn: '2026-12-02' }] };
check('earned when published', [at({ settings: { finance: { ...settings.finance, earnWhen: 'published' } } }), at({ ...content, settings: { finance: { ...settings.finance, earnWhen: 'published' } } })], [[100, 0, 0, 0], [0, 100, 0, 100]]);

// ---- the deal's stage is only suggested ----
const stageFor = (stage, ...list) => f.paymentStageFor(deal({ stage }), list);
check('what the payments say', [stageFor('Confirmed', pay()), stageFor('Published', pay()), stageFor('Published', pay({ receipts: [got('2026-12-01', '1')] })), stageFor('Invoiced', pay({ receipts: [got('2026-12-01', '1000')] })), stageFor('Invoiced', pay({ amount: '500', receipts: [got('2026-12-01', '500')] })), stageFor('Paid', pay({ receipts: [got('2026-12-01', '1000')] }))], ['', 'Invoiced', 'Partially paid', 'Paid', 'Partially paid', '']);

// ---- the dashboard ----
const euro = deal({ id: 'd2', currency: 'EUR', agreed: '500', signedOn: '2026-12-03', creatorId: 'c2', creatorName: 'Bo Li', brandId: 'b2', brandName: 'Oat', source: 'Agency' });
const open = deal({ id: 'd3', stage: 'Negotiating', agreed: '', initialOffer: '2000', signedOn: '' });
const data = world({ settings: { finance: { ...settings.finance, odds: { Negotiating: '40' } } }, deals: [deal(), euro, open, deal({ id: 'd4', stage: 'Lost' })], payments: [pay({ receipts: [got('2026-12-01', '400')] }), pay({ id: 'p2', dealId: 'd2', currency: 'EUR', amount: '500', invoiceDate: '2026-12-04', dueDate: '2027-01-04' })] });
const report = f.financeReport(data, ['2026-12-01', '2026-12-31'], D);
check('right now', report.now, { pipeline: { USD: 2000 }, weighted: { USD: 800 }, outstanding: { USD: 600, EUR: 500 }, overdue: { USD: 600 }, expected: { USD: 60, EUR: 50 }, pending: { USD: 40 } });
check('in December', report.period, { confirmed: { EUR: 500 }, invoiced: { EUR: 500 }, collected: { USD: 400 }, earned: { USD: 40 }, received: {} });
check('all time', f.financeReport(data, ['', ''], D).period.confirmed, { USD: 1000, EUR: 500 });
check('a signed deal without a date is mentioned, not hidden', f.financeReport(world({ deals: [deal({ signedOn: '' })] }), ['2026-12-01', '2026-12-31'], D).undated, 1);
check('the signing date can come from the history', [f.signedDate(deal({ signedOn: '', history: ['2026-12-05T10:00:00.000Z | Stage: Confirmed → In production', '2026-12-04T10:00:00.000Z | Agreed amount: — → USD 5 · Stage: Negotiating → Contract signed', '2026-12-01T10:00:00.000Z | Added at Negotiating'] })), f.signedDate(deal({ signedOn: '', history: ['2026-12-02T10:00:00.000Z | Added at Confirmed'] }))], ['2026-12-04', '2026-12-02']);
const by = (what) => f.revenueRows(report.all, what).map((r) => [r.label, r.currency, r.deals, r.confirmed, r.collected]);
check('by month', by('month'), [['2026-12', 'EUR', 1, 500, 0], ['2026-12', 'USD', 0, 0, 400], ['2026-11', 'USD', 1, 1000, 0]]);
check('by creator', by('creator'), [['Bo Li', 'EUR', 1, 500, 0], ['Ana Ruiz', 'USD', 1, 1000, 400]]);
check('by source', by('source').map((r) => r[0]), ['Agency', 'Source not noted']);

// ---- currencies ----
const fx = { ...f.financeSettings({}), base: 'USD', fx: [{ currency: 'EUR', base: 'USD', rate: '1.1', date: '2026-12-01' }, { currency: 'EUR', base: 'USD', rate: '2', date: '2026-01-01' }, { currency: 'GBP', base: 'EUR', rate: '9', date: '2026-12-01' }] };
check('one total only with a rate, the newest one', [f.combined({ USD: 100, EUR: 50 }, fx).amount, f.combined({ USD: 100, EUR: 50 }, fx).rates[0].date], [155, '2026-12-01']);
check('a missing rate is said, not skipped', [f.combined({ USD: 100, GBP: 50 }, fx).missing, f.combined({ USD: 100, GBP: 50 }, fx).amount], [['GBP'], undefined]);
check('nothing to combine', [f.combined({ USD: 100 }, fx), f.combined({ USD: 100, EUR: 1 }, f.financeSettings({}))], [null, null]);

// ---- periods ----
check('periods', ['month', 'lastMonth', 'quarter', 'year', 'all'].map((id) => f.periodRange({ id }, '2026-12-19').join('/')), ['2026-12-01/2026-12-31', '2026-11-01/2026-11-30', '2026-10-01/2026-12-31', '2026-01-01/2026-12-31', '/']);
check('last month in January', f.periodRange({ id: 'lastMonth' }, '2027-01-05'), ['2026-12-01', '2026-12-31']);

// ---- things to check ----
const says = (d, list, more = {}) => {
  const w = world({ settings, deals: [deal(d)], payments: list, ...more });
  return f.financeWarnings(f.dealFinance(w.deals[0], w), w, D).join(' ');
};
check('late', says({}, [pay()]).includes('4 days late: USD 1,000'), true);
check('due soon, and no due date', [says({}, [pay({ dueDate: '2026-12-22' })]).includes('due in 3 days'), says({}, [pay({ dueDate: '' })]).includes('no due date')], [true, true]);
check('payments that don’t add up', [says({}, [pay({ amount: '600' })]).includes('USD 400 of the deal isn’t'), says({}, [pay({ amount: '1200' })]).includes('more than the deal')], [true, true]);
check('published and not invoiced', [says({ stage: 'Published' }, []).includes('nothing is invoiced'), says({}, [], content).includes('nothing is invoiced'), says({}, []).includes('invoiced')], [true, true, false]);
check('says Paid without the money', says({ stage: 'Paid' }, [pay({ receipts: [got('2026-12-01', '400')] })]).includes('USD 600 isn’t recorded'), true);
check('a lost deal with an open invoice', says({ stage: 'Cancelled' }, [pay()]).includes('still waiting to be paid'), true);
check('no rule', says({}, [], { settings: {} }).includes('no commission rule'), true);

// ---- calendar ----
const items = f.financeItems({ payments: [pay({ nextFollowUp: '2026-12-21' }), pay({ id: 'p3', receipts: [got('2026-12-01', '1000')] }), pay({ id: 'p4', invoiceDate: '' })], deals: [deal()] });
check('due date and follow-up, without amounts', items.map((i) => [i.title, i.date, !!i.locked]), [['Payment due: Brixo', '2026-12-15', true], ['Ask about the payment: Brixo', '2026-12-21', false]]);
check('reminders: three days before, and the day after', [reminderAt(items[0]).toISOString().slice(0, 10), f.overdueReminders({ payments: [pay()], deals: [deal()] }).map((i) => [i.title, i.date])], ['2026-12-12', [['Payment late: Brixo', '2026-12-16']]]);
check('prompt values', f.paymentValues(pay({ invoiceNumber: 'A-1', receipts: [got('2026-12-01', '400')] })), { invoiceNumber: 'A-1', invoiceDate: '2026-11-15', paymentDue: '2026-12-15', amountDue: 'USD 600' });

// ---- saving ----
const ws = emptyWorkspace();
let d = changes.saveDeal(ws, deal({ brandId: '', creatorId: '', stage: 'Negotiating', signedOn: '' }));
check('not signed yet', d.signedOn, '');
d = changes.moveDeal(ws, 'd1', 'Contract signed');
check('signing writes the date', d.signedOn, today());
check('moving on keeps it, going back clears it', [changes.moveDeal(ws, 'd1', 'In production').signedOn, changes.moveDeal(ws, 'd1', 'Negotiating').signedOn, changes.moveDeal(ws, 'd1', 'Confirmed').signedOn], [today(), '', today()]);
const p = c.savePayment(ws, pay({ currency: '', invoiceNumber: 'A-1', invoiceDate: '', dueDate: '' }));
check('a payment uses the deal’s currency', [p.currency, p.history.length], ['USD', 1]);
check('no invoice number twice', fails(() => c.savePayment(ws, pay({ id: 'p2', invoiceNumber: 'a-1' }))).includes('already saved'), true);
check('what can’t be saved', [fails(() => c.savePayment(ws, { ...p, amount: '' }, p)), fails(() => c.savePayment(ws, { ...p, receipts: [got('2099-01-01', '5')] }, p)).includes('future'), fails(() => c.savePayment(ws, { ...p, invoiceDate: '2026-12-10', dueDate: '2026-12-01' }, p)).includes('before')], ['Add the amount.', true, true]);
const paid = c.savePayment(ws, { ...p, nextFollowUp: today(), receipts: [got(today(), '1000')] }, p);
check('paid: no more follow-up, and it’s in the history', [paid.nextFollowUp, paid.history[0].split(' | ')[1]], ['', 'Received: USD 0 → USD 1,000 · Not invoiced → Paid']);
check('money received is kept', fails(() => c.deletePayment(ws, 'p1')).includes('kept'), true);
d = ws.deals[0];
check('the currency can’t change under a payment', fails(() => changes.saveDeal(ws, { ...d, currency: 'EUR' }, d)).includes('USD'), true);
check('a deal with payments stays', fails(() => changes.deleteDeal(ws, 'd1')).includes('has payments'), true);
check('the first rule reaches signed deals', [c.saveFinance(ws, { general: T('percent', '20', 'agency', '50') }).kept, f.dealFinance(ws.deals[0], ws).manager], [0, 100]);
check('a new rule doesn’t rewrite them', [c.saveFinance(ws, { general: T('percent', '20', 'agency', '10') }).kept, f.dealFinance(ws.deals[0], ws).manager, f.dealFinance(ws.deals[0], ws).rule.from], [1, 100, 'The rule when it was signed']);
check('bad rules are refused', [fails(() => c.saveFinance(ws, { general: T('percent', '120', '', '') })).includes('100'), fails(() => c.saveFinance(ws, { general: T('', '', 'agency', '10') })).includes('depends'), fails(() => c.saveFinance(ws, { general: T('percent', '', '', '') })).includes('number')], [true, true, true]);
const own = ws.commissions[0];
const changed = c.saveCommission(ws, { ...own, terms: T('flat', '100', 'flat', '40'), receipts: [got(today(), '40')] }, own);
check('a rule only for this deal', [changed.kept, f.commissionStatus(f.dealFinance(ws.deals[0], ws))], [false, 'Received']);
check('one commission per deal', fails(() => c.saveCommission(ws, { ...f.EMPTY_COMMISSION, id: 'zz', dealId: 'd1' })).includes('another window'), true);
finish();
