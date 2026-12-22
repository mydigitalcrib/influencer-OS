// Small pieces shared by the finance screens: totals by currency, periods, commission rules and lists of received money.
import { Plus, Trash2 } from 'lucide-react';
import { today } from '../data.js';
import { money } from '../talent/model.js';
import { Badge, Field } from '../talent/parts.jsx';
import { shortDay } from '../ui.jsx';
import { AGENCY_TYPES, EMPTY_RECEIPT, EMPTY_TERMS, MANAGER_TYPES, PERIODS, balanceOf, combined, dealFinance, dueAmount, hasTerms, isConfirmed, paymentStatus, paymentTitle, percentChoices, receivedOf, split, totalsText, withPercent } from './model.js';

/** Amounts by currency, one per line, with one combined total when every currency has a rate. */
export function Totals({ totals, finance, none = '—' }) {
  const lines = totalsText(totals);
  const one = combined(totals, finance);
  if (!lines.length) return <b>{none}</b>;
  return (
    <>
      {lines.map((text) => (
        <b key={text}>{text}</b>
      ))}
      {one?.amount !== undefined && (
        <small title={one.rates.map((r) => `1 ${r.currency} = ${r.rate} ${one.currency}, ${r.date}`).join('\n')}>
          ≈ {money(one.amount, one.currency)} together, with your {one.rates.length === 1 ? `rate from ${shortDay(one.rates[0].date)}` : 'rates'}
        </small>
      )}
      {one?.missing.length > 0 && <small>Add a rate for {one.missing.join(', ')} to see one total</small>}
    </>
  );
}

export const Card = ({ label, totals, finance, help, warn, none }) => (
  <div className={`panel moneyCard${warn && Object.keys(totals).length ? ' warn' : ''}`}>
    <small className="moneyLabel">{label}</small>
    <Totals totals={totals} finance={finance} none={none} />
    {help && <small>{help}</small>}
  </div>
);

export function PeriodPicker({ value, onChange }) {
  return (
    <div className="periodPicker">
      <select aria-label="Period" value={value.id} onChange={(e) => onChange({ ...value, id: e.target.value })}>
        {PERIODS.map(([id, label]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
      {value.id === 'custom' && (
        <>
          <input type="date" aria-label="From" value={value.from} onChange={(e) => onChange({ ...value, from: e.target.value })} />
          <input type="date" aria-label="To" value={value.to} onChange={(e) => onChange({ ...value, to: e.target.value })} />
        </>
      )}
    </div>
  );
}

/** The two halves of a commission rule, with an example so a wrong number is easy to spot. */
export function TermsFields({ terms, currency = 'USD', example = 1000, deductions = 0, onChange }) {
  const t = { ...EMPTY_TERMS, ...terms };
  const set = (patch) => onChange({ ...t, ...patch });
  const say = (amount) => (amount === null ? 'not set' : money(amount, currency));
  return (
    <>
      <div className="formgrid">
        <Field field={{ key: 'agencyType', label: 'The agency’s commission', type: 'select', options: AGENCY_TYPES }} value={t.agencyType} onChange={set} />
        {t.agencyType ? <Field field={{ key: 'agencyValue', ...(t.agencyType === 'choose' ? { label: 'Percentages to choose from', placeholder: 'Separated by commas' } : { label: t.agencyType === 'percent' ? 'Percentage (%)' : 'Amount', type: 'number', placeholder: 'Type it' }) }} value={t.agencyValue} onChange={set} /> : <span />}
        <Field field={{ key: 'managerType', label: 'Your commission', type: 'select', options: MANAGER_TYPES }} value={t.managerType} onChange={set} />
        {t.managerType ? <Field field={{ key: 'managerValue', label: t.managerType === 'flat' ? 'Amount' : 'Percentage (%)', type: 'number', placeholder: 'Type it' }} value={t.managerValue} onChange={set} /> : <span />}
        <Field field={{ key: 'afterDeductions', label: 'Percentages count after deductions', type: 'checkbox' }} value={t.afterDeductions} onChange={set} />
      </div>
      {hasTerms(t) &&
        (percentChoices(t).length ? percentChoices(t).map((p) => [`${p}%`, withPercent(t, p)]) : [['', t]]).map(([label, terms]) => {
          const s = split(example, terms, deductions);
          return (
            <p className="help" key={label}>
              On {money(example, currency)}
              {label && ` at ${label}`}: creator {say(s.creator)}, agency {say(s.agency)}, you {say(s.manager)}.
            </p>
          );
        })}
    </>
  );
}

/** One button for each percentage the agency may take on this deal. Nothing when it's already known. */
export const PercentPicker = ({ terms, onPick }) =>
  percentChoices(terms).length > 0 && (
    <div className="improvement stageHint">
      <span>What does the agency take on this deal?</span>
      <div className="percentPicker">
        {percentChoices(terms).map((p) => (
          <button type="button" key={p} onClick={() => onPick(withPercent(terms, p))}>
            {p}%
          </button>
        ))}
      </div>
    </div>
  );

/** What arrived, one line per transfer. */
export function ReceiptRows({ receipts, currency, left, notePlaceholder, onChange }) {
  const set = (id, patch) => onChange(receipts.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  return (
    <div className="itemRows receiptRows">
      {receipts.map((r) => (
        <div key={r.id}>
          <input type="date" aria-label="Date it arrived" max={today()} value={r.date} onChange={(e) => set(r.id, { date: e.target.value })} />
          <input type="number" step="any" aria-label={`Amount in ${currency}`} placeholder={currency} value={r.amount} onChange={(e) => set(r.id, { amount: e.target.value })} />
          <input aria-label="Note" placeholder={notePlaceholder} value={r.note} onChange={(e) => set(r.id, { note: e.target.value })} />
          <button type="button" className="icon" aria-label="Remove this line" title="Remove" onClick={() => onChange(receipts.filter((x) => x.id !== r.id))}>
            <Trash2 size={15} />
          </button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...receipts, { ...EMPTY_RECEIPT, id: crypto.randomUUID(), date: today(), amount: left > 0 ? String(left) : '' }])}>
        <Plus size={14} />
        Add money received
      </button>
    </div>
  );
}

export const PaymentList = ({ payments, isOpen = () => false, onOpen }) => (
  <ul className="recordList">
    {payments.map((p) => {
      const received = receivedOf(p);
      return (
        <li key={p.id}>
          <div>
            <b>
              {money(dueAmount(p), p.currency)} <span>· {paymentTitle(p)}</span>
            </b>
            <small>{[p.invoiceDate && `Invoiced ${shortDay(p.invoiceDate)}`, balanceOf(p) > 0 && p.dueDate && `Due ${shortDay(p.dueDate)}`, received !== 0 && `${money(received, p.currency)} received`].filter(Boolean).join(' · ')}</small>
            <Badge value={paymentStatus(p)} />
          </div>
          {!isOpen(p.id) && (
            <button type="button" onClick={() => onOpen('payment', p)}>
              Open
            </button>
          )}
        </li>
      );
    })}
  </ul>
);

/** One line about the money of a creator's or a brand's deals. Nothing when there isn't any. */
export function MoneyLine({ deals, data }) {
  const totals = { signed: {}, received: {}, waiting: {} };
  const add = (key, currency, amount) => amount && (totals[key][currency] = (totals[key][currency] || 0) + amount);
  for (const deal of deals) {
    const f = dealFinance(deal, data);
    if (isConfirmed(deal)) add('signed', f.currency, f.value);
    add('received', f.currency, f.collected);
    add('waiting', f.currency, f.outstanding);
  }
  const parts = [
    ['Signed deals', totals.signed],
    ['Paid by brands', totals.received],
    ['Waiting for payment', totals.waiting],
  ].filter(([, t]) => Object.keys(t).length);
  return parts.length ? <p className="help moneyLine">{parts.map(([label, t]) => `${label}: ${totalsText(t).join(' + ')}`).join(' · ')}</p> : null;
}

/** How one deal is shared out. */
export function SplitFacts({ f }) {
  const say = (amount) => (amount === null || amount === undefined ? <span className="muted">Unknown</span> : money(amount, f.currency));
  return (
    <dl className="facts">
      {[
        ['Deal value', say(f.value)],
        ['Deductions', f.deductions ? say(f.deductions) : 'None'],
        ['Creator’s share', say(f.creator)],
        ['Agency’s commission', say(f.agency)],
        ['Your commission', say(f.manager)],
        ['Left for the agency after yours', say(f.agencyNet)],
        ['Earned so far', say(f.manager === null ? null : f.earned)],
        ['Received by you', say(f.received)],
      ].map(([label, text]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  );
}
