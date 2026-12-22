// Saving for payments, commissions and money settings: each function makes one complete change to the latest saved data.
import { isDate } from '../calendar.js';
import { today } from '../data.js';
import { known, money } from '../talent/model.js';
import { reached } from '../crm/model.js';
import { checkFresh, dates, find, links, note, put } from '../crm/saving.js';
import { EMPTY_COMMISSION, balanceOf, commissionOf, dueAmount, financeSettings, hasTerms, isConfirmed, paymentStatus, percentChoices, receivedOf, termsFor } from './model.js';

const isAmount = (value) => known(value) && Number.isFinite(Number(value));

function checkReceipts(receipts, what) {
  for (const r of receipts) {
    if (!isAmount(r.amount) || Number(r.amount) === 0) throw new Error(`Add the amount of each ${what}.`);
    if (!isDate(r.date)) throw new Error(`Add the date of each ${what}.`);
    if (r.date > today()) throw new Error(`The date of a ${what} is in the future. Add it once it arrives.`);
  }
}
export function checkTerms(terms) {
  if (!terms) return;
  for (const [type, value, who] of [
    ['agencyType', 'agencyValue', 'agency’s commission'],
    ['managerType', 'managerValue', 'your commission'],
  ]) {
    if (!terms[type]) continue;
    const n = terms[value];
    if (terms[type] === 'choose') {
      const list = percentChoices(terms);
      if (!list.length || list.some((p) => !(p >= 0 && p <= 100))) throw new Error('Write the percentages to choose from, like “10, 15”.');
      continue;
    }
    if (!isAmount(n) || Number(n) < 0) throw new Error(`Add the number for ${who === 'your commission' ? who : `the ${who}`}.`);
    if (['percent', 'gross', 'agency'].includes(terms[type]) && Number(n) > 100) throw new Error('A percentage can’t be more than 100.');
  }
  if (terms.managerType === 'agency' && !terms.agencyType) throw new Error('Your commission depends on the agency’s, so add that one too.');
}

export const financeChanges = {
  savePayment(data, record, opened) {
    const deal = find(data, 'deals', record.dealId);
    checkFresh(data, 'payments', record, opened);
    if (!isAmount(record.amount) || Number(record.amount) <= 0) throw new Error('Add the amount.');
    if (known(record.adjustment) && !isAmount(record.adjustment)) throw new Error('The adjustment must be a number.');
    if (dueAmount(record) < 0) throw new Error('The adjustment is bigger than the amount.');
    dates(record, [['invoiceDate', 'invoice date'], ['dueDate', 'due date'], ['nextFollowUp', 'next follow-up']]);
    if (record.invoiceDate && record.dueDate && record.dueDate < record.invoiceDate) throw new Error('The due date is before the invoice date.');
    checkReceipts(record.receipts, 'payment received');
    const number = record.invoiceNumber.trim();
    const twin = number && data.payments.find((p) => p.id !== record.id && !p.cancelled && p.invoiceNumber.trim().toLowerCase() === number.toLowerCase());
    if (twin && !record.cancelled) throw new Error(`Invoice ${number} is already saved${twin.dealId === record.dealId ? ' for this deal' : ' for another deal'}.`);
    const next = links({ ...record, invoiceNumber: number, currency: deal.currency }, [['link', 'invoice link']]);
    if (!balanceOf(next)) next.nextFollowUp = '';
    if (!opened) return put(data, 'payments', note(next, `Added: ${money(dueAmount(next), next.currency)}`));
    const text = [
      dueAmount(opened) !== dueAmount(next) && `Amount: ${money(dueAmount(opened), next.currency)} → ${money(dueAmount(next), next.currency)}`,
      receivedOf(opened) !== receivedOf(next) && `Received: ${money(receivedOf(opened), next.currency)} → ${money(receivedOf(next), next.currency)}`,
      opened.dueDate !== next.dueDate && `Due: ${opened.dueDate || '—'} → ${next.dueDate || '—'}`,
      paymentStatus(opened) !== paymentStatus(next) && `${paymentStatus(opened)} → ${paymentStatus(next)}`,
    ].filter(Boolean);
    return put(data, 'payments', text.length ? note(next, text.join(' · ')) : next);
  },
  patchPayment(data, id, patch) {
    dates(patch, [['nextFollowUp', 'next follow-up']]);
    return put(data, 'payments', { ...find(data, 'payments', id), ...patch });
  },
  /** Once money arrived it's part of the history, so it can only be cancelled. */
  deletePayment(data, id) {
    if (find(data, 'payments', id).receipts.length) throw new Error('Money was received on this one, so it’s kept. Remove what was received first if it was a mistake.');
    data.payments = data.payments.filter((p) => p.id !== id);
    return true;
  },

  /** One per deal: a second window adding one at the same time gets told to open the saved one. */
  saveCommission(data, record, opened) {
    find(data, 'deals', record.dealId);
    checkFresh(data, 'commissions', record, opened);
    if (!opened && commissionOf({ id: record.dealId }, data.commissions)) throw new Error('This deal’s commission was added in another window. Close this and open it again.');
    checkTerms(record.terms);
    if (known(record.deductions) && (!isAmount(record.deductions) || Number(record.deductions) < 0)) throw new Error('Deductions must be a number.');
    checkReceipts(record.receipts, 'commission received');
    const next = { ...record, terms: hasTerms(record.terms) ? record.terms : null };
    next.kept = next.kept && !!next.terms && JSON.stringify(next.terms) === JSON.stringify(opened?.terms);
    const changed = [
      JSON.stringify(opened?.terms || null) !== JSON.stringify(next.terms) && 'Rule changed',
      String(opened?.deductions || '') !== String(next.deductions || '') && 'Deductions changed',
      receivedOf(opened || {}) !== receivedOf(next) && `Received: ${receivedOf(opened || {}).toLocaleString('en-US')} → ${receivedOf(next).toLocaleString('en-US')}`,
    ].filter(Boolean);
    return put(data, 'commissions', changed.length ? note(next, changed.join(' · ')) : next);
  },

  /**
   * Saves money settings. A new commission rule is for deals signed from now on: deals already signed keep the rule
   * they had, copied onto them. Returns how many were kept.
   */
  saveFinance(data, patch) {
    const before = financeSettings(data.settings);
    const after = { ...before, ...patch };
    for (const terms of [after.general, after.inbound, after.outbound, ...Object.values(after.creators)]) checkTerms(terms);
    for (const x of after.fx) if (!isAmount(x.rate) || Number(x.rate) <= 0 || !isDate(x.date) || !x.currency) throw new Error('Each exchange rate needs a currency, a number and a date.');
    for (const [stage, percent] of Object.entries(after.odds)) if (known(percent) && (Number(percent) < 0 || Number(percent) > 100)) throw new Error(`The chance for “${stage}” must be between 0 and 100.`);
    let kept = 0;
    for (const deal of data.deals.filter(isConfirmed)) {
      const record = commissionOf(deal, data.commissions);
      const old = termsFor(deal, record, before);
      if (!old || hasTerms(record?.terms) || JSON.stringify(old.terms) === JSON.stringify(termsFor(deal, record, after)?.terms)) continue;
      put(data, 'commissions', note({ ...(record || { ...EMPTY_COMMISSION, id: crypto.randomUUID(), dealId: deal.id }), terms: old.terms, kept: true }, 'Kept the rule it was signed with'));
      kept += 1;
    }
    data.settings = { ...data.settings, finance: after };
    return { kept };
  },
};

/** The signing date follows the stage: added when a deal is signed, cleared if it goes back, kept if it's lost later. */
export function withSigned(deal, before) {
  if (reached(deal, 'Contract signed')) return deal.signedOn || (before && reached(before, 'Contract signed')) ? deal : { ...deal, signedOn: today() };
  return deal.signedOn && !['Lost', 'Cancelled'].includes(deal.stage) ? { ...deal, signedOn: '' } : deal;
}
/** Payments are in the deal's currency, so that can't change underneath them. */
export function checkDealMoney(data, deal) {
  const other = data.payments.find((p) => p.dealId === deal.id && p.currency !== deal.currency);
  if (other) throw new Error(`This deal has payments in ${other.currency}, so its currency can’t change.`);
  if (commissionOf(deal, data.commissions)?.receipts.length && find(data, 'deals', deal.id).currency !== deal.currency) throw new Error('This deal has commission received, so its currency can’t change.');
}
export function checkDealUnused(data, id) {
  if (data.payments.some((p) => p.dealId === id) || data.commissions.some((c) => c.dealId === id && c.receipts.length)) throw new Error('This deal has payments. Delete them first, or mark the deal as Cancelled to keep its history.');
}
