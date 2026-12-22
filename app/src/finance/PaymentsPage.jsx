// Payments: every invoice with its due date, what arrived and what's late.
import { useMemo, useState } from 'react';
import { ReceiptText, Search } from 'lucide-react';
import { creatorLabel, dealTitle, plain, reached } from '../crm/model.js';
import { plural, today } from '../data.js';
import { money } from '../talent/model.js';
import { Badge, Empty } from '../talent/parts.jsx';
import { shortDay } from '../ui.jsx';
import { PAYMENT_STATUS, balanceOf, dueAmount, invoicedOn, isConfirmed, isUnpaid, paymentDue, paymentStatus, publishedDate, receivedOf } from './model.js';
import { paymentStart } from './PaymentWindow.jsx';

const SHOW = [
  ['open', 'Not paid yet'],
  ['due', 'Late or to follow up'],
  ['planned', 'Not invoiced'],
  ['paid', 'Paid'],
  ['all', 'All payments'],
];

export default function PaymentsPage({ crm, creators, onOpen }) {
  const [query, setQuery] = useState('');
  const [show, setShow] = useState('open');
  const [creatorId, setCreatorId] = useState('');
  const day = today();
  const all = useMemo(() => {
    const deals = new Map(crm.deals.map((d) => [d.id, d]));
    return crm.payments.filter((p) => deals.has(p.dealId)).map((p) => ({ p, deal: deals.get(p.dealId), status: paymentStatus(p, day) }));
  }, [crm.payments, crm.deals, day]);
  const ready = crm.deals.filter((d) => isConfirmed(d) && !reached(d, 'Paid') && (reached(d, 'Published') || publishedDate(d, crm)) && !crm.payments.some((p) => p.dealId === d.id && !p.cancelled));
  const people = [...new Map(all.filter((x) => x.deal.creatorId).map((x) => [x.deal.creatorId, creatorLabel(x.deal, creators)]))].sort((a, b) => a[1].localeCompare(b[1]));
  const within = { open: ({ p }) => !p.cancelled && (balanceOf(p) > 0 || isUnpaid(p)), due: ({ p }) => paymentDue(p, day), planned: ({ status }) => status === 'Not invoiced', paid: ({ status }) => status === 'Paid', all: () => true };
  const q = plain(query);
  const shown = all
    .filter((x) => within[show](x) && (!creatorId || x.deal.creatorId === creatorId) && (!q || plain([dealTitle(x.deal), creatorLabel(x.deal, creators), x.p.invoiceNumber, x.p.label, x.p.notes].join(' ')).includes(q)))
    .sort((a, b) => Number(b.status === 'Overdue') - Number(a.status === 'Overdue') || (a.p.dueDate || '9').localeCompare(b.p.dueDate || '9') || PAYMENT_STATUS.indexOf(a.status) - PAYMENT_STATUS.indexOf(b.status));
  return (
    <>
      {ready.length > 0 && (
        <section className="panel requests">
          <h2>Published, ready to invoice</h2>
          <ul className="recordList">
            {ready.map((d) => (
              <li key={d.id}>
                <div>
                  <b>
                    {dealTitle(d)} {creatorLabel(d, creators) && <span>· {creatorLabel(d, creators)}</span>}
                  </b>
                  <small>{[money(d.agreed, d.currency), d.paymentTerms].filter(Boolean).join(' · ') || 'No agreed amount noted'}</small>
                </div>
                <button type="button" onClick={() => onOpen('payment', null, paymentStart(d, crm))}>
                  Add payment
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="toolbar panel talentTools">
        <div className="search">
          <Search size={17} />
          <input aria-label="Search payments" placeholder="Search brands, creators, invoices…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select aria-label="Which payments" value={show} onChange={(e) => setShow(e.target.value)}>
          {SHOW.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        {people.length > 0 && (
          <select aria-label="Filter by creator" value={creatorId} onChange={(e) => setCreatorId(e.target.value)}>
            <option value="">All creators</option>
            {people.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
      </div>
      {!shown.length ? (
        <section className="panel">
          <Empty icon={ReceiptText} title={all.length ? 'Nothing here' : 'No payments yet'}>
            <p>{all.length ? 'Try another search, or choose “All payments”.' : 'Add one when you invoice a brand for a signed deal.'}</p>
          </Empty>
        </section>
      ) : (
        <section className="panel database">
          <div className="resultcount">{plural(shown.length, 'payment')}</div>
          <div className="tablewrap">
            <table className="moneyTable">
              <thead>
                <tr>
                  <th>DEAL</th>
                  <th>CREATOR</th>
                  <th>INVOICE</th>
                  <th>AMOUNT</th>
                  <th>LEFT TO PAY</th>
                  <th>DUE</th>
                  <th>STATUS</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(({ p, deal, status }) => (
                  <tr key={p.id} tabIndex={0} onClick={() => onOpen('payment', p)} onKeyDown={(e) => e.key === 'Enter' && onOpen('payment', p)}>
                    <td>
                      <strong>{dealTitle(deal)}</strong>
                      <small>{p.label}</small>
                    </td>
                    <td>{creatorLabel(deal, creators) || <span className="muted">Not added</span>}</td>
                    <td>
                      {p.invoiceNumber || '—'}
                      <small>{shortDay(invoicedOn(p))}</small>
                    </td>
                    <td>
                      {money(dueAmount(p), p.currency)}
                      {receivedOf(p) !== 0 && <small>{money(receivedOf(p), p.currency)} received</small>}
                    </td>
                    <td>{balanceOf(p) ? money(balanceOf(p), p.currency) : '—'}</td>
                    <td className={status === 'Overdue' ? 'due' : ''}>
                      {shortDay(p.dueDate) || '—'}
                      {p.nextFollowUp && isUnpaid(p) && <small>Ask on {shortDay(p.nextFollowUp)}</small>}
                    </td>
                    <td>
                      <Badge value={status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
