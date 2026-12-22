// Business rules: revenue, payments and commissions. Plain data in, plain data out; saving is in store.js.
//
// - The deal holds the agreed amount. Payments point to a deal and use its currency.
// - Commission rules are Isabelle's own. Without one, a commission is unknown (null), never zero and never guessed.
// - Amounts in different currencies are only added together with a rate she typed, and the result says which rate.
import { addDays, isDate, weekday } from '../calendar.js';
import { today } from '../data.js';
import { CURRENCIES, amountText, known, money } from '../talent/model.js';
import { dealTitle, isLost, isOpen, onTheTable, reached } from '../crm/model.js';
import { isCancelled, pieceAt } from '../crm/campaigns.js';

const cents = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const num = (value) => (known(value) ? Number(value) : 0);
const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

// ---- settings ----

export const EMPTY_TERMS = { agencyType: '', agencyValue: '', managerType: '', managerValue: '', afterDeductions: false, note: '' };
export const AGENCY_TYPES = [
  ['', 'Not set'],
  ['percent', 'A percentage of the deal'],
  ['choose', 'A percentage chosen on each deal'], // agencyValue lists the options: "10, 15"
  ['flat', 'A fixed amount'],
];
export const MANAGER_TYPES = [
  ['', 'Not set'],
  ['gross', 'A percentage of the deal'],
  ['agency', 'A percentage of the agency’s commission'],
  ['flat', 'A fixed amount'],
];
export const EARN_WHEN = [
  ['paid', 'As the brand pays'],
  ['published', 'When the content is published'],
  ['signed', 'When the deal is signed'],
];
const NO_FINANCE = { general: null, inbound: null, outbound: null, creators: {}, earnWhen: 'paid', odds: {}, currencies: [], base: '', fx: [] };
export const financeSettings = (settings) => ({ ...NO_FINANCE, ...settings?.finance });
export const currencyList = (settings, ...also) => [...new Set([...CURRENCIES, ...financeSettings(settings).currencies, ...also.filter(Boolean)])];
/** The percentages to pick from when the agency's commission changes from deal to deal. */
export const percentChoices = (terms) => (terms?.agencyType === 'choose' ? [...new Set(String(terms.agencyValue).split(/[\s,;%]+/).filter(Boolean).map(Number))] : []);
export const withPercent = (terms, percent) => ({ ...EMPTY_TERMS, ...terms, agencyType: 'percent', agencyValue: String(percent) });
export const hasTerms = (terms) => !!(terms && (terms.agencyType || terms.managerType));

/** Which rule a deal uses, most specific first: { terms, from } or null when there isn't one. */
export function termsFor(deal, record, finance) {
  const options = [
    [record?.terms, record?.kept ? 'The rule when it was signed' : 'Only for this deal'],
    [finance.creators?.[deal.creatorId], 'Rule for this creator'],
    [deal.direction === 'Inbound' ? finance.inbound : finance.outbound, `Rule for ${deal.direction.toLowerCase()} deals`],
    [finance.general, 'General rule'],
  ];
  const [terms, from] = options.find(([t]) => hasTerms(t)) || [];
  return terms ? { terms: { ...EMPTY_TERMS, ...terms }, from } : null;
}

/** Splits an amount. A percentage still to be chosen leaves what depends on it unknown: { value, deductions, agency, manager, creator, agencyNet }. Anything the rule doesn't say is null. */
export function split(value, terms, deductions = 0) {
  const base = terms.afterDeductions ? value - deductions : value;
  const v = (key) => (known(terms[key]) ? Number(terms[key]) : null);
  const a = terms.agencyType === 'choose' ? null : v('agencyValue');
  const m = v('managerValue');
  const agency = a === null || !terms.agencyType ? null : cents(terms.agencyType === 'percent' ? (base * a) / 100 : a);
  const manager = m === null || !terms.managerType ? null : terms.managerType === 'gross' ? cents((base * m) / 100) : terms.managerType === 'agency' ? (agency === null ? null : cents((agency * m) / 100)) : cents(m);
  return { value, deductions, agency, manager, creator: agency === null ? null : cents(value - deductions - agency), agencyNet: agency === null || manager === null ? null : cents(agency - manager) };
}
export function describeTerms(terms, currency = '') {
  if (!hasTerms(terms)) return 'No rule';
  const amount = (value) => (currency ? money(value, currency) : Number(value).toLocaleString('en-US'));
  const agency = { percent: `Agency: ${terms.agencyValue}% of the deal`, choose: `Agency: ${percentChoices(terms).map((p) => `${p}%`).join(' or ')} of the deal, chosen on each one`, flat: `Agency: ${amount(terms.agencyValue)} fixed` }[terms.agencyType];
  const manager = { gross: `You: ${terms.managerValue}% of the deal`, agency: `You: ${terms.managerValue}% of the agency’s commission`, flat: `You: ${amount(terms.managerValue)} fixed` }[terms.managerType];
  return [agency, manager, terms.afterDeductions && 'after deductions'].filter(Boolean).join(' · ');
}

// ---- payments ----

export const EMPTY_PAYMENT = {
  id: '',
  dealId: '',
  currency: '', // always the deal's
  label: '',
  invoiceNumber: '',
  invoiceDate: '',
  terms: '',
  dueDate: '',
  amount: '',
  adjustment: '', // a discount (minus) or an extra; it changes what the deal is worth
  adjustmentNote: '',
  receipts: [], // what arrived: [{ id, date, amount, note }]. A refund is a minus amount
  nextFollowUp: '',
  link: '',
  cancelled: false,
  notes: '',
  history: [],
};
export const EMPTY_RECEIPT = { id: '', date: '', amount: '', note: '' };
export const PAYMENT_STATUS = ['Not invoiced', 'Invoiced', 'Partially paid', 'Overdue', 'Paid', 'Cancelled'];

const sum = (list, pick) => cents(list.reduce((total, item) => total + num(pick(item)), 0));
export const dueAmount = (p) => cents(num(p.amount) + num(p.adjustment));
export const receivedOf = (p) => sum(p.receipts || [], (r) => r.amount);
export const balanceOf = (p) => (p.cancelled ? 0 : Math.max(0, cents(dueAmount(p) - receivedOf(p))));
/** When it counts as invoiced: the invoice date, or the day money arrived without one. */
export const invoicedOn = (p) => p.invoiceDate || [...(p.receipts || [])].map((r) => r.date).sort()[0] || '';

export function paymentStatus(p, day = today()) {
  if (p.cancelled) return 'Cancelled';
  const received = receivedOf(p);
  if (dueAmount(p) > 0 && received >= dueAmount(p)) return 'Paid';
  if (p.dueDate && p.dueDate < day && invoicedOn(p)) return 'Overdue';
  return received > 0 ? 'Partially paid' : p.invoiceDate ? 'Invoiced' : 'Not invoiced';
}
export const isUnpaid = (p) => balanceOf(p) > 0 && !!invoicedOn(p);
export const paymentsOf = (deal, payments) => payments.filter((p) => p.dealId === deal.id).sort((a, b) => (invoicedOn(a) || '9').localeCompare(invoicedOn(b) || '9') || String(a.createdAt).localeCompare(String(b.createdAt)));
export const paymentTitle = (p) => [p.invoiceNumber && `Invoice ${p.invoiceNumber}`, p.label].filter(Boolean).join(' · ') || 'Payment';

/** The due date, from terms like "Net 30". Terms that count from posting need the publication date. '' when it can't be known. */
export function dueFromTerms(terms, invoiceDate, publishedOn = '') {
  const found = String(terms || '').match(/(\d+)/);
  const from = /post|publi|live/i.test(terms || '') ? publishedOn : invoiceDate;
  const days = found ? Number(found[1]) : /receipt|immediate/i.test(terms || '') ? 0 : null;
  return days === null || days > 365 || /month|week|%/i.test(terms) || !isDate(from) ? '' : addDays(from, days);
}

// ---- dates of a deal ----

/** The day a deal was signed: the saved date, or the first time its history says so. '' when it isn't known. */
export function signedDate(deal) {
  if (deal.signedOn) return deal.signedOn;
  const first = [...(deal.history || [])].reverse().find((entry) => {
    const stage = entry.match(/(?:Stage: .+? → |Added at )([A-Za-z ]+)/)?.[1]?.trim();
    return stage && reached({ stage }, 'Contract signed');
  });
  return first ? first.slice(0, 10) : '';
}
/** The day the last piece of content went live, or '' while something is missing. */
export function publishedDate(deal, { campaigns = [], deliverables = [] }) {
  const campaign = campaigns.find((c) => c.dealId === deal.id);
  const pieces = campaign ? deliverables.filter((p) => p.campaignId === campaign.id && !isCancelled(p)) : [];
  if (!pieces.length || !pieces.every((p) => pieceAt(p, 'Published') && p.publishedOn)) return '';
  return pieces.map((p) => p.publishedOn).sort().at(-1);
}

// ---- one deal ----

export const EMPTY_COMMISSION = {
  id: '',
  dealId: '',
  terms: null, // only when this deal has its own rule
  kept: false, // the rule was copied here because the general one changed after signing
  deductions: '',
  deductionsNote: '',
  receipts: [], // commission that reached you, in the deal's currency: [{ id, date, amount, note }]
  notes: '',
  history: [],
};
export const commissionOf = (deal, commissions) => commissions.find((c) => c.dealId === deal.id) || null;
export const isConfirmed = (deal) => reached(deal, 'Contract signed');

/**
 * Everything about the money of one deal. `value` is the agreed amount plus adjustments. A commission is split into what's
 * still expected, what's earned and what arrived, so moving a deal along never counts it twice.
 */
export function dealFinance(deal, data) {
  const finance = financeSettings(data.settings);
  const payments = paymentsOf(deal, data.payments || []);
  const active = payments.filter((p) => !p.cancelled);
  const record = commissionOf(deal, data.commissions || []);
  const adjustments = sum(active, (p) => p.adjustment);
  const value = known(deal.agreed) ? cents(Number(deal.agreed) + adjustments) : null;
  const invoicedList = active.filter(invoicedOn);
  const receipts = payments.flatMap((p) => p.receipts || []).filter((r) => known(r.amount));
  const collected = sum(receipts, (r) => r.amount);
  const rule = termsFor(deal, record, finance);
  const parts = rule && value !== null ? split(value, rule.terms, num(record?.deductions)) : null;
  const manager = parts?.manager ?? null;
  const earnings = manager === null ? [] : earningsOf(deal, { manager, value, receipts, mode: finance.earnWhen, data });
  const earned = sum(earnings, (e) => e.amount);
  const received = sum(record?.receipts || [], (r) => r.amount);
  return {
    deal,
    currency: deal.currency,
    payments,
    record,
    value,
    adjustments,
    planned: sum(active, (p) => dueAmount(p)),
    invoiced: sum(invoicedList, (p) => dueAmount(p)),
    collected,
    outstanding: sum(invoicedList, balanceOf),
    receipts,
    rule,
    ...(parts || { agency: null, manager: null, creator: null, agencyNet: null, deductions: num(record?.deductions) }),
    earnings,
    earned,
    received,
    expected: manager === null || !isConfirmed(deal) ? 0 : Math.max(0, cents(manager - earned)),
    pending: Math.max(0, cents(earned - received)),
  };
}

/** When the commission is earned: [{ date, amount }]. */
function earningsOf(deal, { manager, value, receipts, mode, data }) {
  if (mode === 'signed') return isConfirmed(deal) ? [{ date: signedDate(deal), amount: manager }] : [];
  if (mode === 'published') {
    const date = publishedDate(deal, data);
    return isConfirmed(deal) && (date || reached(deal, 'Published')) ? [{ date, amount: manager }] : [];
  }
  if (!(value > 0)) return [];
  let collected = 0;
  let before = 0;
  return [...receipts]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => {
      collected += Number(r.amount);
      const total = cents(manager * Math.min(1, Math.max(0, collected / value)));
      const amount = cents(total - before);
      before = total;
      return { date: r.date, amount };
    })
    .filter((e) => e.amount);
}

export function commissionStatus(f) {
  if (f.manager === null) return f.received ? 'Received' : percentChoices(f.rule?.terms).length ? 'Choose the %' : f.rule && f.value === null ? 'No amount yet' : 'No rule';
  if (f.received > 0 && f.received >= f.manager) return 'Received';
  if (f.received > 0 && !f.pending) return 'Partly received';
  return f.pending > 0 ? 'To collect' : 'Expected';
}

/** The deal stage that matches the payments, or ''. Only a suggestion, and only once the content is published. */
export function paymentStageFor(deal, payments) {
  if (!reached(deal, 'Published') || !known(deal.agreed)) return '';
  const active = paymentsOf(deal, payments).filter((p) => !p.cancelled && invoicedOn(p));
  if (!active.length) return '';
  const covers = sum(active, (p) => p.amount) >= Number(deal.agreed);
  const stage = covers && active.every((p) => balanceOf(p) === 0) ? 'Paid' : active.some((p) => receivedOf(p) > 0) ? 'Partially paid' : 'Invoiced';
  return stage === deal.stage ? '' : stage;
}

// ---- things to check (advice only) ----

const inDays = (n) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);
export function paymentWarnings(p, day = today()) {
  if (p.cancelled) return [];
  const list = [];
  const left = p.dueDate ? daysBetween(day, p.dueDate) : null;
  if (isUnpaid(p)) {
    if (left === null) list.push('There’s no due date.');
    else if (left < 0) list.push(`Payment is ${-left} day${left === -1 ? '' : 's'} late: ${money(balanceOf(p), p.currency)} (due ${p.dueDate}).`);
    else if (left <= 7) list.push(`Payment is due ${inDays(left)} (${p.dueDate}).`);
  }
  if (receivedOf(p) > dueAmount(p) && dueAmount(p) > 0) list.push(`${money(cents(receivedOf(p) - dueAmount(p)), p.currency)} more arrived than was due.`);
  return list;
}

export function financeWarnings(f, data, day = today()) {
  const { deal, currency } = f;
  const list = f.payments.flatMap((p) => paymentWarnings(p, day).map((text) => `${paymentTitle(p)}. ${text}`));
  if (isLost(deal)) {
    if (f.outstanding) list.push(`The deal is ${deal.stage.toLowerCase()}, and ${money(f.outstanding, currency)} is still waiting to be paid. Cancel the invoice if it won’t be.`);
    return list;
  }
  if (!isConfirmed(deal)) return list;
  if (f.value === null) list.push('The agreed amount isn’t noted, so it isn’t counted as revenue.');
  else {
    if (f.payments.length && f.planned > f.value) list.push(`The payments add up to ${money(f.planned, currency)}, more than the deal (${money(f.value, currency)}).`);
    else if (f.payments.length && f.planned < f.value) list.push(`${money(cents(f.value - f.planned), currency)} of the deal isn’t in any payment yet.`);
    if (reached(deal, 'Paid') && f.collected < f.value) list.push(`The deal says Paid, but ${money(cents(f.value - f.collected), currency)} isn’t recorded as received.`);
  }
  if ((reached(deal, 'Published') || publishedDate(deal, data)) && !f.payments.some(invoicedOn) && !reached(deal, 'Paid')) list.push('The content is published and nothing is invoiced yet.');
  if (f.manager === null && f.value !== null) list.push(percentChoices(f.rule?.terms).length ? `Choose the agency’s percentage for this deal: ${percentChoices(f.rule.terms).map((p) => `${p}%`).join(' or ')}.` : 'There’s no commission rule for this deal.');
  if (f.agency !== null && f.creator < 0) list.push('The agency commission and deductions are more than the deal.');
  if (f.agencyNet !== null && f.agencyNet < 0) list.push('Your commission is more than the agency’s.');
  if (f.manager !== null && f.received > f.manager) list.push('You received more commission than the rule gives.');
  return list;
}

// ---- proposals ----

/**
 * Open deals that aren't signed, with what Isabelle's commission would be: [{ deal, offer, low, high }]. low and high differ
 * while the agency's percentage is still to be chosen, and are null without an amount or a rule. Never part of any total
 * of revenue or commission.
 */
export function proposals(data) {
  const finance = financeSettings(data.settings);
  return data.deals
    .filter((deal) => isOpen(deal) && !isConfirmed(deal))
    .map((deal) => {
      const offer = onTheTable(deal);
      const record = commissionOf(deal, data.commissions || []);
      const terms = termsFor(deal, record, finance)?.terms;
      const options = terms && percentChoices(terms).length ? percentChoices(terms).map((p) => withPercent(terms, p)) : [terms];
      const amounts = offer && terms ? options.map((t) => split(offer.amount, t, num(record?.deductions)).manager).filter((n) => n !== null) : [];
      return { deal, offer, low: amounts.length ? Math.min(...amounts) : null, high: amounts.length ? Math.max(...amounts) : null };
    })
    .sort((a, b) => Number(!!b.offer) - Number(!!a.offer) || (a.offer?.currency || '').localeCompare(b.offer?.currency || '') || (b.offer?.amount || 0) - (a.offer?.amount || 0));
}
/** "USD 50–75" for a proposal, or for several of one currency. */
export const rangeText = (low, high, currency) => (low === high ? money(low, currency) : `${money(low, currency)}–${amountText(high)}`);
export function proposalTotals(list) {
  const totals = {};
  for (const { offer, low, high } of list) {
    if (low === null) continue;
    const t = (totals[offer.currency] ||= { low: 0, high: 0 });
    t.low = cents(t.low + low);
    t.high = cents(t.high + high);
  }
  return Object.entries(totals).sort((a, b) => a[0].localeCompare(b[0])).map(([currency, t]) => rangeText(t.low, t.high, currency));
}

// ---- periods ----

export const PERIODS = [
  ['today', 'Today'],
  ['week', 'This week'],
  ['month', 'This month'],
  ['lastMonth', 'Last month'],
  ['quarter', 'This quarter'],
  ['year', 'This year'],
  ['all', 'All time'],
  ['custom', 'Choose dates'],
];
/** [from, to], both included. An open side is ''. */
export function periodRange({ id = 'year', from = '', to = '' } = {}, day = today()) {
  const [y, m] = day.split('-').map(Number);
  const first = (year, month) => `${year + Math.floor((month - 1) / 12)}-${String(((((month - 1) % 12) + 12) % 12) + 1).padStart(2, '0')}-01`;
  const months = (start, count) => [first(y, start), addDays(first(y, start + count), -1)];
  if (id === 'today') return [day, day];
  if (id === 'week') return [addDays(day, -weekday(day)), addDays(day, 6 - weekday(day))];
  if (id === 'month') return months(m, 1);
  if (id === 'lastMonth') return months(m - 1, 1);
  if (id === 'quarter') return months(Math.floor((m - 1) / 3) * 3 + 1, 3);
  if (id === 'year') return months(1, 12);
  return id === 'custom' ? [from, to] : ['', ''];
}
export const inRange = (date, [from, to]) => (!from && !to ? true : !!date && (!from || date >= from) && (!to || date <= to));

// ---- totals, always by currency ----

const add = (totals, currency, amount) => {
  if (amount) totals[currency] = cents((totals[currency] || 0) + amount);
};
export const totalsText = (totals) =>
  Object.entries(totals)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([currency, amount]) => money(amount, currency));

/** The newest rate she typed for a currency: 1 `currency` = `rate` base. */
export const rateFor = (currency, finance) => (currency === finance.base ? { rate: 1, date: '' } : [...finance.fx].filter((x) => x.currency === currency && x.base === finance.base && Number(x.rate) > 0).sort((a, b) => b.date.localeCompare(a.date))[0] || null);
/** One total in her main currency: { amount, currency, rates, missing }, or null when there's nothing to combine. */
export function combined(totals, finance) {
  const list = Object.entries(totals);
  if (!finance.base || !list.length || (list.length === 1 && list[0][0] === finance.base)) return null;
  const missing = list.filter(([currency]) => !rateFor(currency, finance)).map(([currency]) => currency);
  if (missing.length) return { missing, currency: finance.base };
  return {
    missing,
    currency: finance.base,
    amount: cents(list.reduce((total, [currency, amount]) => total + amount * Number(rateFor(currency, finance).rate), 0)),
    rates: list.filter(([currency]) => currency !== finance.base).map(([currency]) => ({ currency, ...rateFor(currency, finance) })),
  };
}

/**
 * The dashboard. `now`: where things stand today. `period`: what happened between two dates. `undated`: signed deals that
 * can't be placed in a period. Each deal is either in the pipeline or confirmed, never both.
 */
export function financeReport(data, range = ['', ''], day = today()) {
  const finance = financeSettings(data.settings);
  const all = data.deals.map((deal) => dealFinance(deal, data));
  const now = { pipeline: {}, weighted: {}, outstanding: {}, overdue: {}, expected: {}, pending: {} };
  const period = { confirmed: {}, invoiced: {}, collected: {}, earned: {}, received: {} };
  let undated = 0;
  let withoutOdds = 0;
  let withoutAmount = 0;
  let withoutRule = 0;
  for (const f of all) {
    const { deal, currency } = f;
    if (isOpen(deal) && !isConfirmed(deal)) {
      const offer = onTheTable(deal);
      if (offer) {
        add(now.pipeline, offer.currency, offer.amount);
        if (known(finance.odds[deal.stage])) add(now.weighted, offer.currency, cents((offer.amount * Number(finance.odds[deal.stage])) / 100));
        else withoutOdds += 1;
      }
    }
    add(now.outstanding, currency, f.outstanding);
    for (const p of f.payments) if (paymentStatus(p, day) === 'Overdue') add(now.overdue, currency, balanceOf(p));
    add(now.expected, currency, f.expected);
    add(now.pending, currency, f.pending);
    if (isConfirmed(deal)) {
      if (f.value === null) withoutAmount += 1;
      else {
        if (f.manager === null) withoutRule += 1;
        const signed = signedDate(deal);
        if (!signed && (range[0] || range[1])) undated += 1;
        else if (inRange(signed, range)) add(period.confirmed, currency, f.value);
      }
    }
    for (const p of f.payments) if (!p.cancelled && invoicedOn(p) && inRange(invoicedOn(p), range)) add(period.invoiced, currency, dueAmount(p));
    for (const r of f.receipts) if (inRange(r.date, range)) add(period.collected, currency, Number(r.amount));
    for (const e of f.earnings) if (inRange(e.date, range)) add(period.earned, currency, e.amount);
    for (const r of f.record?.receipts || []) if (inRange(r.date, range)) add(period.received, currency, num(r.amount));
  }
  return { all, now, period, undated, withoutOdds, withoutAmount, withoutRule };
}

/**
 * Revenue grouped by 'month', 'creator', 'brand', 'source' or 'direction': [{ key, label, currency, deals, confirmed, invoiced,
 * collected }]. Each currency is its own row.
 */
export function revenueRows(all, by, range = ['', ''], nameOf = {}) {
  const rows = new Map();
  const row = (f, date) => {
    const { deal } = f;
    const [key, label] = {
      month: [date ? date.slice(0, 7) : '', date ? date.slice(0, 7) : 'No date'],
      creator: [deal.creatorId || deal.creatorName, nameOf.creator?.(deal) || deal.creatorName || 'No creator'],
      brand: [deal.brandId || deal.brandName, deal.brandName || 'No brand'],
      source: [deal.source, deal.source || 'Source not noted'],
      direction: [deal.direction, deal.direction],
    }[by];
    const id = `${key}|${f.currency}`;
    if (!rows.has(id)) rows.set(id, { id, key, label, currency: f.currency, deals: 0, confirmed: 0, invoiced: 0, collected: 0 });
    return rows.get(id);
  };
  const bump = (r, what, amount) => (r[what] = cents(r[what] + amount));
  for (const f of all) {
    const signed = signedDate(f.deal);
    if (isConfirmed(f.deal) && f.value !== null && inRange(signed, range)) {
      const r = row(f, signed);
      r.deals += 1;
      bump(r, 'confirmed', f.value);
    }
    for (const p of f.payments) if (!p.cancelled && invoicedOn(p) && inRange(invoicedOn(p), range)) bump(row(f, invoicedOn(p)), 'invoiced', dueAmount(p));
    for (const x of f.receipts) if (inRange(x.date, range)) bump(row(f, x.date), 'collected', Number(x.amount));
  }
  return [...rows.values()].sort((a, b) => (by === 'month' ? b.key.localeCompare(a.key) : 0) || a.currency.localeCompare(b.currency) || b.confirmed - a.confirmed || b.collected - a.collected || a.label.localeCompare(b.label));
}

// ---- My calendar ----

export const followUpDue = (p, day = today()) => isUnpaid(p) && !!p.nextFollowUp && p.nextFollowUp <= day;
export const paymentDue = (p, day = today()) => paymentStatus(p, day) === 'Overdue' || followUpDue(p, day);

/** When each payment is due (fixed) and when to ask about it (can be dragged). Amounts stay out of the titles. */
export function financeItems({ payments = [], deals = [] }) {
  const byId = new Map(deals.map((d) => [d.id, d]));
  const base = { time: '', duration: 30, notes: '', done: false, niche: '', status: '', type: 'task', source: 'payment' };
  return payments.filter(isUnpaid).flatMap((p) => {
    const deal = byId.get(p.dealId);
    if (!deal) return [];
    const item = { ...base, recordId: p.id, brand: deal.brandName, creatorId: deal.creatorId, creatorName: deal.creatorName };
    return [
      isDate(p.dueDate) && { ...item, id: `payment:${p.id}:due`, title: `Payment due: ${dealTitle(deal)}`, date: p.dueDate, locked: true, reminder: '4320' },
      isDate(p.nextFollowUp) && { ...item, id: `payment:${p.id}:follow-up`, title: `Ask about the payment: ${dealTitle(deal)}`, date: p.nextFollowUp, reminder: '0' },
    ].filter(Boolean);
  });
}
/** A reminder for the day after a payment was due. Only for reminders: the calendar already shows the due date. */
export const overdueReminders = (data) => financeItems(data).filter((i) => i.id.endsWith(':due')).map((i) => ({ ...i, id: `${i.id}:late`, title: i.title.replace('Payment due', 'Payment late'), date: addDays(i.date, 1), reminder: '0' }));

// ---- prompts ----

export function paymentValues(p) {
  const values = { invoiceNumber: p.invoiceNumber, invoiceDate: p.invoiceDate, paymentDue: p.dueDate, amountDue: balanceOf(p) ? money(balanceOf(p), p.currency) : '', paymentTerms: p.terms };
  return Object.fromEntries(Object.entries(values).filter(([, value]) => String(value || '').trim()));
}

// ---- the way from an offer to paid ----

const PATH = [
  ['offers', 'Offers', 'Not signed yet'],
  ['toInvoice', 'Signed, to invoice', 'Nothing left to invoice'],
  ['waiting', 'Waiting for payment', 'No invoices waiting'],
  ['paid', 'Paid by brands', 'Nothing received yet'],
];
/**
 * Where the money of every deal is today: [{ id, label, help, totals, late, deals: [{ deal, amount, currency, late }] }].
 * One deal can be in several steps, each with its own part of the amount. all: dealFinance() of every deal.
 */
export function moneyPath(all, day = today()) {
  const steps = PATH.map(([id, label, help]) => ({ id, label, help, totals: {}, late: 0, deals: [] }));
  const put = (i, deal, amount, currency, late = false) => {
    if (!(amount > 0)) return;
    add(steps[i].totals, currency, amount);
    steps[i].deals.push({ deal, amount, currency, late });
    if (late) steps[i].late += 1;
  };
  for (const f of all) {
    const { deal, currency } = f;
    const offer = isOpen(deal) && !isConfirmed(deal) && onTheTable(deal);
    if (offer) put(0, deal, offer.amount, offer.currency);
    if (isConfirmed(deal) && !reached(deal, 'Paid') && f.value !== null) put(1, deal, cents(f.value - Math.max(f.invoiced, f.collected)), currency);
    put(2, deal, f.outstanding, currency, f.payments.some((p) => paymentStatus(p, day) === 'Overdue'));
    put(3, deal, f.collected, currency);
  }
  for (const s of steps) s.deals.sort((a, b) => Number(b.late) - Number(a.late) || a.currency.localeCompare(b.currency) || b.amount - a.amount);
  return steps;
}
/** How many coins to draw: 10 for the biggest pile of that currency, at least 1. */
export const coinsFor = (steps, currency, amount) => Math.max(1, Math.round((amount / Math.max(...steps.map((s) => s.totals[currency] || 0))) * 10));
