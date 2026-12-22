// The rate card: agreed rates with their history, kept apart from the calculator's estimates.
// Minimums stay hidden until asked for, and "Copy rates to share" can never include them.
import { useState } from 'react';
import { BadgeDollarSign, Copy, Eye, EyeOff, Pencil, Plus, RefreshCw } from 'lucide-react';
import { today } from '../data.js';
import { currencyList } from '../finance/model.js';
import { rateSummary } from '../rates.js';
import { APPROVED, CHARGES, DELIVERABLES, RATE_STATUS, fullName, known, money, rateCard } from './model.js';
import { Badge, Empty, RecordWindow } from './parts.jsx';

const fields = (currencies) => [
  { key: 'item', label: 'What it’s for', type: 'select', options: [{ label: 'Content', items: DELIVERABLES }, { label: 'Additional charges', items: CHARGES }] },
  { key: 'detail', label: 'Details (optional)', placeholder: '3 stories, 30 days, up to 60 seconds…' },
  { key: 'currency', label: 'Currency', type: 'select', options: currencies },
  { key: 'effectiveDate', label: 'In use from', type: 'date' },
  { key: 'asking', label: 'Asking rate', type: 'number' },
  { key: 'preferred', label: 'Preferred rate (private)', type: 'number' },
  { key: 'minimum', label: 'Minimum approved rate (private)', type: 'number' },
  { key: 'previous', label: 'Last negotiated rate (private)', type: 'number' },
  { key: 'status', label: 'Status', type: 'select', options: RATE_STATUS, full: true },
  { key: 'notes', label: 'Notes', type: 'textarea', rows: 2 },
];

function Rate({ rate, showPrivate, onEdit, onUpdate }) {
  const inside = [
    ['Preferred', rate.preferred],
    ['Minimum', rate.minimum],
    ['Last negotiated', rate.previous],
  ].filter(([, amount]) => known(amount));
  return (
    <li>
      <div>
        <b>
          {rate.item}
          {rate.detail && <span> · {rate.detail}</span>}
        </b>
        <small>
          {money(rate.asking, rate.currency) ? `Asking ${money(rate.asking, rate.currency)}` : 'No asking rate'}
          {rate.effectiveDate && ` · from ${rate.effectiveDate}`}
        </small>
        {showPrivate && inside.length > 0 && <small className="privateLine">{inside.map(([label, amount]) => `${label} ${money(amount, rate.currency)}`).join(' · ')}</small>}
        {rate.notes && <small>{rate.notes}</small>}
      </div>
      <Badge value={rate.status} />
      {onUpdate && (
        <button type="button" className="icon" aria-label={`New rate for ${rate.item}`} title="New rate (keeps this one in the history)" onClick={onUpdate}>
          <RefreshCw size={15} />
        </button>
      )}
      <button type="button" className="icon" aria-label={`Correct ${rate.item}`} title="Correct a mistake" onClick={onEdit}>
        <Pencil size={15} />
      </button>
    </li>
  );
}

export default function RatesTab({ creator, talent, notify, copy }) {
  const [editing, setEditing] = useState(null); // { value, opened }
  const [showPrivate, setShowPrivate] = useState(false);
  const { current, upcoming, earlier } = rateCard(talent.rates, creator.id);
  const estimate = rateSummary(creator);
  const toShare = current.filter((r) => r.status === APPROVED && known(r.asking));
  const groups = [
    ['Content', current.filter((r) => !CHARGES.includes(r.item))],
    ['Additional charges', current.filter((r) => CHARGES.includes(r.item))],
    ['Starting later', upcoming],
    ['Earlier rates', earlier],
  ].filter(([, rates]) => rates.length);

  const edit = (rate) => setEditing({ value: rate, opened: rate });
  const add = (from = {}) =>
    setEditing({
      value: { item: DELIVERABLES[0], detail: '', currency: current[0]?.currency || 'USD', asking: '', preferred: '', minimum: '', previous: '', notes: '', ...from, id: crypto.randomUUID(), creatorId: creator.id, status: RATE_STATUS[0], effectiveDate: today(), createdAt: '', updatedAt: '' },
    });

  return (
    <>
      <div className="tabHead">
        <p className="help">What {creator.firstName || 'they'} charges. A new rate never erases the old one.</p>
        <button type="button" onClick={() => add()}>
          <Plus size={14} />
          Add rate
        </button>
      </div>
      {estimate && (
        <p className="estimate">
          <b>Estimate only: {estimate}</b>
          <small>From average views with My Digital Crib’s calculator. It isn’t an agreed rate.</small>
        </p>
      )}
      {!groups.length && (
        <Empty icon={BadgeDollarSign} title="No rates yet">
          <p>Add the rates they’ve told you, and mark them approved once they confirm.</p>
        </Empty>
      )}
      {groups.length > 0 && (
        <div className="tabTools">
          <button type="button" aria-pressed={showPrivate} onClick={() => setShowPrivate(!showPrivate)}>
            {showPrivate ? <EyeOff size={14} /> : <Eye size={14} />}
            {showPrivate ? 'Hide private rates' : 'Show private rates'}
          </button>
          <button
            type="button"
            disabled={!toShare.length}
            title={toShare.length ? 'Approved asking rates only' : 'Nothing approved with an asking rate yet'}
            onClick={() =>
              copy(
                [`${fullName(creator)} · rates`, ...toShare.map((r) => `${r.item}${r.detail ? ` (${r.detail})` : ''}: ${money(r.asking, r.currency)}`)].join('\n'),
                'Approved asking rates copied. No private rates are included.',
              )
            }
          >
            <Copy size={14} />
            Copy rates to share
          </button>
        </div>
      )}
      {groups.map(([label, rates]) => (
        <section key={label}>
          <h3>{label}</h3>
          <ul className="recordList">
            {rates.map((rate) => (
              <Rate key={rate.id} rate={rate} showPrivate={showPrivate} onEdit={() => edit(rate)} onUpdate={current.includes(rate) ? () => add(rate) : null} />
            ))}
          </ul>
        </section>
      ))}
      {editing && (
        <RecordWindow
          eyebrow="RATE CARD"
          title={editing.opened ? 'Correct this rate' : 'Add a rate'}
          value={editing.value}
          isNew={!editing.opened}
          fields={fields(currencyList(talent.settings, editing.value.currency))}
          onSave={async (value) => {
            if (!['asking', 'preferred', 'minimum', 'previous'].some((key) => known(value[key]))) throw new Error('Add at least one amount.');
            await talent.saveLinked('rates', value, editing.opened);
            notify('Rate saved');
          }}
          onDelete={() => talent.deleteLinked('rates', editing.value.id)}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
