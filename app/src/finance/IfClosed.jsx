// What Isabelle's commission would add up to if the open proposals close. Click a deal to leave it out or count it again.
// Nothing here is saved, and it's never part of revenue or commission.
import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { dealTitle } from '../crm/model.js';
import { plural } from '../data.js';
import { burst } from '../motion.jsx';
import { proposalTotals, rangeText } from './model.js';

/** list: proposals(). noRule: there's no commission rule at all. */
export default function IfClosed({ list, noRule }) {
  const [out, setOut] = useState([]); // ids of the ones left out
  const counted = list.filter((p) => p.low !== null);
  const chosen = counted.filter((p) => !out.includes(p.deal.id));
  const unknown = list.length - counted.length;
  const totals = proposalTotals(chosen);
  return (
    <div className="panel moneyCard ifClosed" role="group" aria-label="Commission if you close the deals">
      <div aria-live="polite">
        <small className="moneyLabel">Commission if you close the deals</small>
        {totals.length ? totals.map((text) => <b key={text}>{text}</b>) : <b>{noRule ? 'No rule yet' : '—'}</b>}
        <small>
          {counted.length > 0 && `${chosen.length} of ${plural(counted.length, 'proposal')} counted. `}
          {unknown > 0 && `${plural(unknown, 'more', 'more')} without an amount or a rule. `}
          Not yours until they’re signed
        </small>
      </div>
      {counted.length > 0 && (
        <div className="ifClosedDeals">
          {counted.map(({ deal, offer, low, high }) => {
            const on = !out.includes(deal.id);
            const Icon = on ? Check : Plus;
            return (
              <button
                type="button"
                key={deal.id}
                className={on ? 'chosen' : 'off'}
                aria-pressed={on}
                title={on ? 'Click to leave it out' : 'Click to count it'}
                onClick={(e) => {
                  setOut(on ? [...out, deal.id] : out.filter((id) => id !== deal.id));
                  if (!on) burst(e.currentTarget);
                }}
              >
                <Icon size={13} aria-hidden="true" /> {deal.brandName || dealTitle(deal)} <span>{rangeText(low, high, offer.currency)}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
