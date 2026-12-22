// One payment from a brand: the invoice, when it's due and what arrived.
import QuickActions from '../QuickActions.jsx';
import { creatorLabel, dealTitle, isLost } from '../crm/model.js';
import { Warnings } from '../crm/campaignParts.jsx';
import { HistoryList } from '../crm/parts.jsx';
import { known, money } from '../talent/model.js';
import { Badge, Field, OutLink, RecordWindow } from '../talent/parts.jsx';
import { ask, shortDay } from '../ui.jsx';
import { balanceOf, dealFinance, dueAmount, dueFromTerms, invoicedOn, isConfirmed, isUnpaid, paymentStageFor, paymentStatus, paymentTitle, paymentValues, paymentWarnings, publishedDate, receivedOf } from './model.js';
import { ReceiptRows } from './parts.jsx';

/** A new payment for what isn't in one yet, with the deal's terms. */
export function paymentStart(deal, data) {
  const f = dealFinance(deal, data);
  const left = f.value === null ? 0 : Math.max(0, Math.round((f.value - f.planned) * 100) / 100);
  return { dealId: deal.id, currency: deal.currency, terms: deal.paymentTerms, amount: left ? String(left) : '' };
}

export default function PaymentWindow({ record, isNew, crm, creators, lib, notify, isOpenBelow, onOpen, onPrompt, onClose }) {
  const dealOf = (value) => crm.deals.find((d) => d.id === value.dealId);
  const label = (d) => [dealTitle(d), creatorLabel(d, creators)].filter(Boolean).join(' for ');

  async function save(value) {
    if (!value.dealId) throw new Error('Choose the deal.');
    const saved = await crm.savePayment(value, isNew ? null : record);
    notify('Payment saved');
    // The deal only follows when she says so, and never while its own window is open underneath.
    const deal = dealOf(saved);
    const stage = paymentStageFor(deal, [...crm.payments.filter((p) => p.id !== saved.id), saved]);
    if (!stage || isOpenBelow(deal.id)) return;
    const yes = await ask({ title: `Move the deal to “${stage}”?`, body: <p>The payment is saved. {deal.brandName} is at “{deal.stage}” in the Deal Pipeline.</p>, actions: [{ value: 'yes', label: `Move to ${stage}`, tone: 'primary' }], cancel: 'Leave it' });
    if (yes) await crm.moveDeal(deal.id, stage).then(() => notify(`${deal.brandName} moved to ${stage}`));
  }

  return (
    <RecordWindow
      eyebrow={isNew ? 'NEW PAYMENT' : 'PAYMENT'}
      title={isNew && !record.dealId ? 'Add a payment' : `${paymentTitle(record)}${dealOf(record) ? `, ${label(dealOf(record))}` : ''}`}
      className="wide crmWindow"
      noValidate
      value={record}
      isNew={isNew}
      deleteText="Only for mistakes. If the invoice was real and won’t be paid, tick “Cancelled” instead."
      onSave={save}
      onDelete={() => crm.deletePayment(record.id).then(() => notify('Payment deleted'))}
      onClose={onClose}
    >
      {(value, change) => {
        const field = (item) => <Field key={item.key} field={item} value={value[item.key]} onChange={change} />;
        const deal = dealOf(value);
        const p = { ...value, currency: deal?.currency || value.currency };
        const published = deal ? publishedDate(deal, crm) : '';
        const suggested = dueFromTerms(value.terms, value.invoiceDate, published);
        const choices = crm.deals.filter((d) => d.id === value.dealId || (isConfirmed(d) && !isLost(d)));
        return (
          <>
            <Warnings list={paymentWarnings(p)} open />
            {record.dealId ? null : (
              <div className="formgrid">
                <label className="full">
                  Deal
                  <select value={value.dealId} onChange={(e) => change(paymentStart(crm.deals.find((d) => d.id === e.target.value), crm))}>
                    <option value="" disabled>
                      {choices.length ? 'Choose one' : 'There are no signed deals yet'}
                    </option>
                    {choices.map((d) => (
                      <option key={d.id} value={d.id}>
                        {label(d)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            <h3>Invoice</h3>
            <div className="formgrid">
              {field({ key: 'amount', label: `Amount${p.currency ? ` (${p.currency})` : ''}`, type: 'number' })}
              {field({ key: 'label', label: 'What it’s for', placeholder: 'First half, final payment…' })}
              {field({ key: 'invoiceNumber', label: 'Invoice number' })}
              {field({ key: 'invoiceDate', label: 'Invoice date', type: 'date' })}
              {field({ key: 'terms', label: 'Payment terms', placeholder: 'Net 30' })}
              {field({ key: 'dueDate', label: 'Due date', type: 'date' })}
            </div>
            {suggested && suggested !== value.dueDate && (
              <p className="help">
                With “{value.terms}” it’s due {shortDay(suggested)}.{' '}
                <button type="button" className="textButton" onClick={() => change({ dueDate: suggested })}>
                  Use this date
                </button>
              </p>
            )}
            <details className="moreFields" open={known(record.adjustment) || record.cancelled}>
              <summary>Discount, extra charge or cancellation</summary>
              <div className="formgrid">
                {field({ key: 'adjustment', label: 'Adjustment (minus for a discount)', type: 'number', placeholder: '0' })}
                {field({ key: 'adjustmentNote', label: 'Why' })}
                {field({ key: 'cancelled', label: 'Cancelled: it won’t be paid', type: 'checkbox' })}
              </div>
            </details>

            <h3>Money received from the brand</h3>
            <ReceiptRows receipts={value.receipts} currency={p.currency} left={balanceOf(p)} notePlaceholder="Note" onChange={(receipts) => change({ receipts })} />
            {dueAmount(p) > 0 && (
              <p className="help balance">
                <Badge value={paymentStatus(p)} /> {money(receivedOf(p), p.currency)} of {money(dueAmount(p), p.currency)} received
                {balanceOf(p) > 0 && `, ${money(balanceOf(p), p.currency)} left`}.
              </p>
            )}
            {!invoicedOn(p) && <p className="help">Without an invoice date it’s only planned, so it isn’t counted as invoiced or late.</p>}

            <h3>Follow-up and notes</h3>
            <div className="formgrid">
              {isUnpaid(p) && field({ key: 'nextFollowUp', label: 'Ask about it on', type: 'date' })}
              {field({ key: 'link', label: 'Link to the invoice', full: true, placeholder: 'https://…' })}
              {field({ key: 'notes', label: 'Notes', type: 'textarea', rows: 2 })}
            </div>
            <p className="help">Don’t write bank details here. They belong in the invoice.</p>
            <div className="socialLinks">
              <OutLink href={value.link}>Open the invoice</OutLink>
            </div>
            {deal && !isOpenBelow(deal.id) && (
              <button type="button" className="textButton" onClick={() => onOpen('deal', deal, {}, 'money')}>
                Open the deal
              </button>
            )}
            {!isNew && deal && isUnpaid(p) && (
              <QuickActions kind="payment" lib={lib} onPrompt={(prompt) => onPrompt(prompt, { creatorId: deal.creatorId, brandName: deal.brandName, contactId: deal.contactId, deal, campaign: paymentValues(p) })} />
            )}
            {!isNew && (
              <>
                <h3>History</h3>
                <HistoryList history={record.history} />
              </>
            )}
          </>
        );
      }}
    </RecordWindow>
  );
}
