// Performance Insights: how outreach, deals and revenue are going. Only what's saved, with the number behind every percentage.
import { useMemo, useState } from 'react';
import { ArrowRight, ChartSpline } from 'lucide-react';
import { formatDate } from '../calendar.js';
import { creatorLabel } from '../crm/model.js';
import { facts } from '../daily/model.js';
import { plural, shortDay } from '../data.js';
import { PERIODS, financeReport, periodRange, revenueRows } from '../finance/model.js';
import { PeriodPicker } from '../finance/parts.jsx';
import { COMMISSIONS, OUTREACH, REVENUE } from '../nav.js';
import { money } from '../talent/model.js';
import { Empty } from '../talent/parts.jsx';
import { Segmented } from '../ui.jsx';
import { averageDeal, commissionProgress, dealsDecided, outreachResults, pitchesBy } from './model.js';
import { Bar, FigureWindow } from './parts.jsx';

const BY = [
  ['creator', 'Creator'],
  ['industry', 'Industry'],
  ['month', 'Month'],
];
const FEW = 10; // under this many, a percentage says little

export default function InsightsPage({ data, day, prefs, onPrefs, goTo, onOpen }) {
  const [by, setBy] = useState('creator');
  const [shown, setShown] = useState(null);
  const period = prefs.overviewPeriod;
  const range = periodRange(period, day);
  const when = PERIODS.find(([id]) => id === period.id)?.[1] || '';
  const r = useMemo(() => outreachResults(data, range), [data, range.join()]);
  const report = useMemo(() => financeReport(data, range, day), [data, range.join(), day]);
  const average = averageDeal(report.all, range);
  const decided = dealsDecided(data.deals);
  const commission = commissionProgress(report.all);
  const groups = pitchesBy(by, r, data);
  const step = (label, list, rate) => (
    <Bar
      label={label}
      value={rate ? `${list.length} (${rate.percent}%)` : list.length}
      percent={rate ? rate.percent : 100}
      onClick={() => setShown({ label, page: OUTREACH, rows: list.map((o) => ({ key: o.id, title: facts(o.brandName, creatorLabel(o, data.creators)), sub: facts(`sent ${shortDay(o.sentOn)}`, o.stage), open: ['outreach', o] })) })}
    />
  );
  const revenue = (kind) => {
    const rows = revenueRows(report.all, kind, range, { creator: (d) => creatorLabel(d, data.creators) }).filter((x) => x.confirmed);
    const most = {};
    for (const x of rows) most[x.currency] = Math.max(most[x.currency] || 0, x.confirmed);
    return rows.slice(0, 8).map((x) => <Bar key={x.id} label={x.label} value={money(x.confirmed, x.currency)} sub={plural(x.deals, 'deal')} percent={(x.confirmed / most[x.currency]) * 100} onClick={() => goTo(REVENUE)} />);
  };
  const byCreator = revenue('creator');
  return (
    <>
      <div className="toolbar panel talentTools">
        <PeriodPicker value={period} onChange={(next) => onPrefs({ overviewPeriod: next })} />
      </div>
      <div className="panels even">
        <section className="panel dayGroup" aria-label="From pitch to deal">
          <div className="dayHead">
            <h2>From pitch to deal</h2>
          </div>
          {r.sent.length ? (
            <>
              {step('Pitches sent', r.sent)}
              {step('Got a reply', r.replied, r.replyRate)}
              {step('Were interested', r.positive, r.positiveRate)}
              {step('Became a signed deal', r.signed, r.signedRate)}
              <p className="help">
                Of the pitches sent in this period, so far.
                {r.waiting > 0 && ` ${r.waiting} still ${r.waiting === 1 ? 'has' : 'have'} no answer.`}
                {r.daysToReply !== null && ` A reply usually takes ${plural(r.daysToReply, 'day')}.`}
                {r.sent.length < FEW && ` With only ${r.sent.length}, the percentages can change a lot.`}
              </p>
            </>
          ) : (
            <Empty icon={ChartSpline} title="No pitches sent in this period">
              <p>Mark a pitch as sent in Brand Outreach and it counts here. Try another period for earlier ones.</p>
              <button type="button" onClick={() => goTo(OUTREACH)}>
                Go to Brand Outreach
              </button>
            </Empty>
          )}
        </section>
        <section className="panel dayGroup" aria-label="Where replies come from">
          <div className="dayHead">
            <h2>Where replies come from</h2>
            <Segmented label="Group by" value={by} options={BY} onChange={setBy} />
          </div>
          {groups.length ? (
            (by === 'month' ? groups : groups.slice(0, 8)).map((g) => <Bar key={g.key} label={by === 'month' ? formatDate(`${g.key}-01`, { month: 'long', year: 'numeric' }) : g.label} value={`${g.replied} of ${g.sent} replied`} percent={g.percent} />)
          ) : (
            <p className="help">It fills in with the pitches you send.</p>
          )}
        </section>
        <section className="panel dayGroup" aria-label="Deals">
          <div className="dayHead">
            <h2>Deals</h2>
          </div>
          <dl className="facts">
            <div>
              <dt>Average signed deal, {when.toLowerCase()}</dt>
              <dd>{average.map((a) => `${money(a.average, a.currency)} (${plural(a.deals, 'deal')})`).join(', ') || 'No signed deals with an amount'}</dd>
            </div>
            <div>
              <dt>Signed, of the deals that were decided</dt>
              <dd>{decided.percent === null ? 'None decided yet' : `${decided.won} of ${decided.whole} (${decided.percent}%), all time`}</dd>
            </div>
          </dl>
          <h3 className="groupTitle">Your commission on signed deals</h3>
          {commission.length ? (
            commission.map((c) => (
              <Bar
                key={c.currency}
                label="Received"
                value={`${money(c.received, c.currency)} of ${money(c.total, c.currency)}`}
                percent={(c.received / c.total) * 100}
                sub={[c.collect && `${money(c.collect, c.currency)} to collect`, c.expected && `${money(c.expected, c.currency)} not earned yet`].filter(Boolean).join(' · ')}
                onClick={() => goTo(COMMISSIONS)}
              />
            ))
          ) : (
            <p className="help">It starts with your first signed deal.</p>
          )}
        </section>
        <section className="panel dayGroup" aria-label="Confirmed revenue">
          <div className="dayHead">
            <h2>Confirmed revenue</h2>
            <button type="button" onClick={() => goTo(REVENUE)}>
              Revenue <ArrowRight size={14} />
            </button>
          </div>
          {byCreator.length ? (
            <>
              <h3 className="groupTitle">By creator</h3>
              {byCreator}
              <h3 className="groupTitle">By brand</h3>
              {revenue('brand')}
            </>
          ) : (
            <p className="help">No deals were signed in this period, or their amount or signing date isn’t noted.</p>
          )}
        </section>
      </div>
      {shown && (
        <FigureWindow
          figure={shown}
          when={when}
          onRow={(row) => onOpen(...row.open)}
          onPage={() => {
            setShown(null);
            goTo(shown.page);
          }}
          onClose={() => setShown(null)}
        />
      )}
    </>
  );
}
