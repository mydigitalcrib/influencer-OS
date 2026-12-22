// The way money goes, from an offer to paid. Each step is a pile of coins, one pile per currency; click it to see its deals.
import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { creatorLabel, dealTitle } from '../crm/model.js';
import { plural } from '../data.js';
import { money } from '../talent/model.js';
import { coinsFor, moneyPath } from './model.js';
import { Totals } from './parts.jsx';

/** all: dealFinance() of every deal. */
export default function MoneyPath({ all, finance, day, creators, onOpen }) {
  const [open, setOpen] = useState('');
  const steps = moneyPath(all, day);
  if (!steps.some((s) => s.deals.length)) return null;
  const chosen = steps.find((s) => s.id === open);
  return (
    <section className="panel moneyPath" aria-label="From an offer to paid">
      <div className="pathSteps">
        {steps.map((s) => (
          <button key={s.id} type="button" className={`pathStep${open === s.id ? ' here' : ''}${s.late ? ' isLate' : ''}`} aria-expanded={open === s.id} disabled={!s.deals.length} onClick={() => setOpen(open === s.id ? '' : s.id)}>
            <span className="coinPiles" aria-hidden="true">
              {Object.entries(s.totals)
                .sort((a, b) => a[0].localeCompare(b[0]))
                .map(([currency, amount]) => (
                  <span key={currency} className="coins">
                    {Array.from({ length: coinsFor(steps, currency, amount) }, (_, i) => (
                      <i key={i} style={{ '--i': i }} />
                    ))}
                  </span>
                ))}
            </span>
            <span className="moneyCard pathText">
              <small className="moneyLabel">{s.label}</small>
              <Totals totals={s.totals} finance={finance} />
              <small className={s.late ? 'stopText' : ''}>{s.late ? `${plural(s.late, 'late payment')}` : s.deals.length ? plural(s.deals.length, 'deal') : s.help}</small>
            </span>
          </button>
        ))}
      </div>
      {chosen && (
        <ul className="recordList pathDeals" aria-label={chosen.label}>
          {chosen.deals.map(({ deal, amount, currency, late }) => (
            <li key={deal.id}>
              <div>
                <b>
                  {dealTitle(deal)} <span>· {creatorLabel(deal, creators) || 'No creator yet'}</span>
                </b>
                <small className={late ? 'stopText' : ''}>{late ? 'The payment is late' : deal.stage}</small>
              </div>
              <b className="pathAmount">{money(amount, currency)}</b>
              <button type="button" onClick={() => onOpen('deal', deal, {}, chosen.id === 'offers' ? undefined : 'money')}>
                Open <ArrowRight size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
