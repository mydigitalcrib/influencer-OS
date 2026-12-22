// Revenue: signed, invoiced and paid, by month, creator, brand, source or who started it. One row per currency.
import { useMemo, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { formatDate } from '../calendar.js';
import { creatorLabel } from '../crm/model.js';
import { today } from '../data.js';
import { money } from '../talent/model.js';
import { Empty } from '../talent/parts.jsx';
import { Segmented } from '../ui.jsx';
import { dealFinance, financeSettings, periodRange, revenueRows } from './model.js';
import { PeriodPicker, Totals } from './parts.jsx';

const GROUPS = [
  ['month', 'Month'],
  ['creator', 'Creator'],
  ['brand', 'Brand'],
  ['source', 'Source'],
  ['direction', 'Inbound & outbound'],
];

export default function RevenuePage({ crm, creators, prefs, onPrefs }) {
  const [by, setBy] = useState('month');
  const finance = financeSettings(crm.settings);
  const { period } = prefs;
  const range = periodRange(period, today());
  const all = useMemo(() => crm.deals.map((d) => dealFinance(d, crm)), [crm]);
  const rows = useMemo(() => revenueRows(all, by, range, { creator: (d) => creatorLabel(d, creators) }), [all, by, range.join(), creators]);
  const most = {}; // the longest bar of each currency
  for (const r of rows) most[r.currency] = Math.max(most[r.currency] || 0, r.confirmed, r.collected);
  const total = (key) => rows.reduce((sum, r) => (r[key] ? { ...sum, [r.currency]: Math.round(((sum[r.currency] || 0) + r[key]) * 100) / 100 } : sum), {});
  const label = (r) => (by === 'month' && r.key ? formatDate(`${r.key}-01`, { month: 'long', year: 'numeric' }) : r.label);
  return (
    <>
      <div className="toolbar panel talentTools">
        <PeriodPicker value={period} onChange={(next) => onPrefs({ period: next })} />
        <Segmented label="Group by" value={by} options={GROUPS} onChange={setBy} />
      </div>
      {!rows.length ? (
        <section className="panel">
          <Empty icon={TrendingUp} title={all.some((f) => f.value !== null && f.deal.signedOn) ? 'Nothing in this period' : 'No revenue yet'}>
            <p>{all.some((f) => f.value !== null && f.deal.signedOn) ? 'Try another period.' : 'It starts with the first signed deal that has an agreed amount.'}</p>
          </Empty>
        </section>
      ) : (
        <section className="panel database">
          <div className="tablewrap">
            <table className="moneyTable">
              <thead>
                <tr>
                  <th>{GROUPS.find(([id]) => id === by)[1].toUpperCase()}</th>
                  <th>DEALS SIGNED</th>
                  <th>CONFIRMED</th>
                  <th>INVOICED</th>
                  <th>PAID BY BRANDS</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{label(r)}</strong>
                    </td>
                    <td>{r.deals || '—'}</td>
                    <td>
                      {r.confirmed ? money(r.confirmed, r.currency) : '—'}
                      <div className="progress" aria-hidden="true">
                        <i style={{ width: `${most[r.currency] ? Math.max(0, (r.confirmed / most[r.currency]) * 100) : 0}%` }} />
                      </div>
                    </td>
                    <td>{r.invoiced ? money(r.invoiced, r.currency) : '—'}</td>
                    <td>{r.collected ? money(r.collected, r.currency) : '—'}</td>
                  </tr>
                ))}
                <tr className="sum">
                  <td>Total</td>
                  <td>{rows.reduce((sum, r) => sum + r.deals, 0)}</td>
                  {['confirmed', 'invoiced', 'collected'].map((key) => (
                    <td key={key}>
                      <Totals totals={total(key)} finance={finance} />
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}
      <p className="help financeNote">Confirmed counts by the day each deal was signed, so a deal appears once, whatever stage it reaches later.</p>
    </>
  );
}
