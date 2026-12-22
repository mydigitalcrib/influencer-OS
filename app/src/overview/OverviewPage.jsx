// The Overview: what needs Isabelle today, what's coming, what just changed, and where everything stands. Figures come from
// overview/model.js, and each one opens the records it counts.
import { useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, BadgeDollarSign, CalendarDays, CircleCheck, HeartHandshake, History, Plus, Sun, Upload, UserPlus, Users } from 'lucide-react';
import { formatDate, formatTime } from '../calendar.js';
import CorporateSummary from '../corporate/Summary.jsx';
import { creatorLabel } from '../crm/model.js';
import { KIND_LABEL, onPlate, startHere } from '../daily/model.js';
import { PlanMain, PlanSide } from '../daily/PlanLink.jsx';
import NowCard from '../daily/NowCard.jsx';
import PlateDeck from '../daily/PlateDeck.jsx';
import { MoveMenu, PageLength, TaskRow, mover } from '../daily/parts.jsx';
import { missingDetails, plural, shortDay } from '../data.js';
import { PERIODS, financeReport, periodRange, revenueRows, totalsText } from '../finance/model.js';
import { PeriodPicker } from '../finance/parts.jsx';
import { CountUp } from '../motion.jsx';
import { CALENDAR, COMMISSIONS, DEALS, INSIGHTS, MY_DAY, PIPELINE, REVENUE, ROSTER } from '../nav.js';
import { fullName, isActive, money } from '../talent/model.js';
import { Empty } from '../talent/parts.jsx';
import CreatorShelf from './CreatorShelf.jsx';
import { NoticeRow } from './Notices.jsx';
import { ago, averageDeal, commissionProgress, figures, inRecruitment, outreachResults, recentActivity } from './model.js';
import { byRule } from './notices.js';
import { Bar, FigureRow, FigureWindow } from './parts.jsx';

const SHOW = 6;
const GROUPS = [
  ['talent', 'Talent'],
  ['work', 'To do'],
  ['brands', 'Brands & deals'],
  ['money', 'Money'],
];
/** "Ana, Bea and 3 more", naming each one once. */
const namesOf = (items) => {
  const names = [...new Set(items.map((n) => n.title))];
  return names.slice(0, 2).join(', ') + (names.length > 2 ? ` and ${names.length - 2} more` : '');
};
/** A glimpse of who's behind a figure, shown while the pointer is on its card. The card itself opens the whole list. */
const Peek = ({ rows }) =>
  rows.length > 0 && (
    <span className="peek" aria-hidden="true">
      <i>{rows.slice(0, 2).map((r) => r.title).join(', ')}</i>
      <em>{rows.length > 2 ? `and ${rows.length - 2} more` : 'Click to open'}</em>
    </span>
  );
const share = (x) => (x.percent === null ? '—' : `${x.percent}%`);

/** data: every list; plan: dayPlan(). onPlan opens something of the plan, onNotice a notice, onNotices the window for a rule. */
export default function OverviewPage({ data, plan, day, crm, notices, allNotices, prefs, onPrefs, notify, goTo, onOpen, onPlan, onNotice, onNotices, onAddCreator, onImport, nicheCounts, onNiche, onCorporate, onSaveEvent, onMoveItem, now: focusTime, short, onShort }) {
  const [deck, setDeck] = useState(false);
  const [shown, setShown] = useState(null); // the id of a figure, or { label, rows }
  const [activity, setActivity] = useState(SHOW);
  const period = prefs.overviewPeriod;
  const range = periodRange(period, day);
  const when = PERIODS.find(([id]) => id === period.id)?.[1] || '';
  const report = useMemo(() => financeReport(data, range, day), [data, range.join(), day]);
  const list = useMemo(() => figures(data, { report, plan, range, day, hiddenMonths: prefs.hiddenPipelineMonths }), [data, report, plan, range.join(), day, prefs.hiddenPipelineMonths]);
  const tucked = useMemo(() => data.creators.filter(inRecruitment).length, [data.creators]) - list.find((f) => f.id === 'recruiting').rows.length;
  const results = useMemo(() => outreachResults(data, range), [data, range.join()]);
  const recent = useMemo(() => recentActivity(data, activity + 1), [data, activity]);
  const figure = (id) => list.find((f) => f.id === id);
  const size = (id) => figure(id).rows.length;

  const { creators } = data;
  if (!creators.length && !data.deals.length && !data.brands.length && !data.events.length && !data.tasks.length)
    return (
      <section className="panel">
        <Empty icon={Users} title="Your next great partnership starts here">
          <p>Add a creator or open a file, and this page fills in by itself.</p>
          <div className="emptyActions">
            <button type="button" onClick={onAddCreator}>
              <Plus size={14} /> Add creator
            </button>
            <button type="button" onClick={onImport}>
              <Upload size={14} /> Import a file
            </button>
          </div>
        </Empty>
      </section>
    );

  const now = [...plan.overdue, ...plan.today];
  // The three to start with, then the rest by date.
  const first = startHere(plan, day);
  const all = [...first, ...now.filter((x) => !first.some((f) => f.id === x.id)), ...plan.undated]; // what has no day yet goes last
  const show = short ? 3 : SHOW;
  const priorities = all.slice(0, show);
  const plate = onPlate(data, plan, day);
  const late = plate.late + plate.company;
  // What's already dated for today isn't said twice.
  const dated = new Set(now.flatMap((x) => [x.task?.id, x.item?.recordId, ...(x.item?.pieceIds || [])]).filter(Boolean));
  const attention = notices.filter((n) => !dated.has(n.about));
  const groups = byRule(attention);
  const tools = { crm, all: allNotices, day, notify, withRule: true };
  const complete = creators.filter((c) => !missingDetails(c).length).length;
  const days = [...new Set(plan.upcoming.map((x) => x.date))];
  const pipeline = totalsText(figure('pipeline').totals);
  const current = typeof shown === 'string' ? figure(shown) : shown;

  const moves = { crm, notify, onSaveEvent, onMoveItem };
  const planRow = (x) =>
    x.task ? (
      <TaskRow key={x.id} task={x.task} data={data} crm={crm} notify={notify} onOpen={onOpen} />
    ) : (
      <li key={x.id} className="dayRow">
        <span className="dayDot" aria-hidden="true" />
        <PlanMain x={x} className="dayMain" onOpen={onPlan}>
          <b>{x.title}</b>
          <small className={x.date && x.date < day ? 'late' : ''}>{[KIND_LABEL[x.kind], x.about, x.date ? x.date < day && shortDay(x.date) : 'No date yet', x.time && formatTime(x.time)].filter(Boolean).join(' · ')}</small>
        </PlanMain>
        <PlanSide x={x} onOpen={onPlan} />
        {mover(x, moves) && <MoveMenu label={`${x.date ? 'Move' : 'Set a date for'} “${x.title}”`} date={x.date} onMove={mover(x, moves)} />}
      </li>
    );
  const head = (title, count, text, go, Arrow = ArrowRight) => (
    <div className="dayHead">
      <h2>
        {title} {count > 0 && <span>{count}</span>}
      </h2>
      {text && (
        <button type="button" onClick={go}>
          {text} <Arrow size={14} />
        </button>
      )}
    </div>
  );

  return (
    <>
      {!short && <PageLength onShort={onShort} />}
      <NowCard plan={plan} day={day} tools={moves} now={focusTime} onOpen={onPlan} />
      <div className="stats">
        <button aria-haspopup={plate.total ? 'dialog' : undefined} onClick={() => (plate.total ? setDeck(true) : goTo(MY_DAY))}>
          <span>
            On your plate <Sun size={17} />
          </span>
          <strong>
            <CountUp value={plate.total} />
            <small>{late ? `${late} late` : 'nothing late'}</small>
          </strong>
          <footer>{plate.total ? `${plate.today} for today · ${plate.undated} without a date` : 'A clear day'}</footer>
          <Peek rows={priorities} />
        </button>
        <button onClick={() => goTo(ROSTER)}>
          <span>
            Creators you manage <HeartHandshake size={17} />
          </span>
          <strong>
            <CountUp value={creators.filter(isActive).length} />
            <small>active</small>
          </strong>
          <footer>
            {size('signed')} signed · {size('partnered')} partnered
          </footer>
          <Peek rows={creators.filter(isActive).map((c) => ({ key: c.id, title: fullName(c) }))} />
        </button>
        <button onClick={() => goTo(PIPELINE)}>
          <span>
            In recruitment <UserPlus size={17} />
          </span>
          <strong>
            <CountUp value={size('recruiting')} />
            <small>of {plural(creators.length, 'creator')}</small>
          </strong>
          <footer>
            {tucked > 0 ? `${tucked} hidden by month` : `${plural(size('discovered'), 'new creator')}, ${when.toLowerCase()}`}
          </footer>
          <Peek rows={figure('recruiting').rows} />
        </button>
        <button onClick={() => goTo(DEALS)}>
          <span>
            Active negotiations <BadgeDollarSign size={17} />
          </span>
          <strong>
            <CountUp value={size('negotiating')} />
            <small>{plural(size('campaigns'), 'campaign')} running</small>
          </strong>
          <footer>{pipeline.length ? `${pipeline.join(' + ')} not signed yet` : 'No offers noted yet'}</footer>
          <Peek rows={figure('negotiating').rows} />
        </button>
      </div>

      {!short && (
        <>
          <CorporateSummary data={data} day={day} onOpen={onCorporate} />
          <CreatorShelf data={data} day={day} onOpen={onOpen} onQueue={() => onCorporate('discovery', 'pending')} />
        </>
      )}

      <div className="panels even">
        <section className="panel dayGroup" aria-label="Today’s priorities">
          {head('Today’s priorities', all.length, 'My Day', () => goTo(MY_DAY))}
          {priorities.length ? (
            <ul className="dayList">{priorities.map(planRow)}</ul>
          ) : (
            <Empty icon={CircleCheck} title="Nothing late, nothing due today">
              <p>Tasks, meetings, follow-ups, deadlines and payments show here on their day.</p>
            </Empty>
          )}
          {all.length > show && (
            <button type="button" className="textButton" onClick={() => goTo(MY_DAY)}>
              {all.length - show} more in My Day
            </button>
          )}
        </section>

        <section className="panel dayGroup" aria-label="Needs your attention">
          {head('Needs your attention', attention.length, 'All notices', () => onNotices(''))}
          {groups.length ? (
            <ul className="dayList">
              {groups.slice(0, show).map(({ rule, title, items }) =>
                items.length === 1 ? (
                  <NoticeRow key={rule} notice={items[0]} tools={tools} onOpen={onNotice} />
                ) : (
                  <li key={rule} className="dayRow">
                    <button type="button" className="dayMain" onClick={() => onNotices(rule)}>
                      <b>
                        {title} <span className="countPill">{items.length}</span>
                      </b>
                      <small>
                        {namesOf(items)}
                      </small>
                    </button>
                  </li>
                ),
              )}
            </ul>
          ) : (
            <Empty icon={CircleCheck} title="Nothing is stuck">
              <p>Quiet negotiations, missing contracts, late answers and rights that end show here.</p>
            </Empty>
          )}
          {groups.length > show && (
            <button type="button" className="textButton" onClick={() => onNotices('')}>
              See all {attention.length}
            </button>
          )}
        </section>

        {!short && (
        <>
        <section className="panel dayGroup" aria-label="Next 7 days">
          {head('Next 7 days', plan.upcoming.length, 'Calendar', () => goTo(CALENDAR))}
          {days.length ? (
            <div className="weekAhead">
              {days.map((date) => {
                const items = plan.upcoming.filter((x) => x.date === date);
                return (
                  <div key={date}>
                    <h3>{formatDate(date, { weekday: 'short', month: 'short', day: 'numeric' })}</h3>
                    <ul>
                      {items.slice(0, 4).map((x) => (
                        <li key={x.id}>
                          <PlanMain x={x} onOpen={onPlan}>
                            {x.time && <span>{formatTime(x.time)}</span>}
                            {x.title}
                          </PlanMain>
                        </li>
                      ))}
                      {items.length > 4 && <li className="help">and {items.length - 4} more</li>}
                    </ul>
                  </div>
                );
              })}
            </div>
          ) : (
            <Empty icon={CalendarDays} title="Nothing planned yet">
              <p>Meetings and deadlines of the next week show here.</p>
            </Empty>
          )}
        </section>

        <section className="panel dayGroup" aria-label="Recent activity">
          {head('Recent activity')}
          {recent.length ? (
            <ul className="dayList">
              {recent.slice(0, activity).map((x) => (
                <li key={x.key} className="dayRow">
                  <button type="button" className="dayMain" onClick={() => (x.open ? onOpen(...x.open) : setShown({ label: x.text, rows: x.items.map((i) => ({ key: i.key, title: i.title, sub: ago(i.at), open: i.open })) }))}>
                    <b>{x.title}</b>
                    <small>
                      {x.text} · {ago(x.at)}
                    </small>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <Empty icon={History} title="No changes yet">
              <p>What you add and update shows here.</p>
            </Empty>
          )}
          {recent.length > activity && activity < 60 && (
            <button type="button" className="textButton" onClick={() => setActivity(activity + 12)}>
              Show earlier changes
            </button>
          )}
        </section>
        </>
        )}
      </div>

      {short ? <PageLength short onShort={onShort} /> : (
      <>
      <div className="financeHead">
        <h2>Where everything stands</h2>
        <PeriodPicker value={period} onChange={(next) => onPrefs({ overviewPeriod: next })} />
      </div>
      <div className="figureGroups">
        {GROUPS.map(([id, label]) => (
          <section key={id} className="panel" aria-label={label}>
            <h3>{label}</h3>
            {list
              .filter((f) => f.group === id)
              .map((f) => (
                <FigureRow key={f.id} figure={f} when={when} onOpen={(x) => setShown(x.id)} />
              ))}
          </section>
        ))}
      </div>

      <div className="panels even">
        <section className="panel dayGroup" aria-label="Business performance">
          {head('Business performance', 0, 'Insights', () => goTo(INSIGHTS), ArrowUpRight)}
          <Performance data={data} report={report} results={results} range={range} goTo={goTo} />
        </section>
        <section className="panel dayGroup" aria-label="Your network">
          {head('A world of talent', creators.length, 'All creators', () => goTo('Creators'))}
          {nicheCounts.slice(0, 5).map(({ name, count }) => (
            <Bar key={name} label={name} value={count} percent={(count / creators.length) * 100} onClick={() => onNiche(name)} />
          ))}
          {creators.length > 0 && <Bar label="Profiles with every detail" value={`${complete} of ${creators.length}`} percent={(complete / creators.length) * 100} onClick={() => goTo('Creators', 'Missing information')} />}
        </section>
      </div>
      </>
      )}

      {deck && (
        <PlateDeck
          items={all.filter((x) => x.kind !== 'meeting')}
          company={plate.company}
          day={day}
          tools={moves}
          onOpen={(x) => {
            setDeck(false);
            onPlan(x);
          }}
          onCompany={() => onCorporate('tasks', 'late')}
          onList={() => goTo(MY_DAY)}
          onClose={() => setDeck(false)}
        />
      )}
      {current && (
        <FigureWindow
          figure={current}
          when={current.period ? when : ''}
          onRow={(row) => (row.plan ? onPlan(row.plan) : onOpen(...row.open))}
          onPage={() => {
            setShown(null);
            goTo(current.page);
          }}
          onClose={() => setShown(null)}
        />
      )}
    </>
  );
}

function Performance({ data, report, results, range, goTo }) {
  const average = averageDeal(report.all, range);
  const best = (by) => {
    const top = revenueRows(report.all, by, range, { creator: (d) => creatorLabel(d, data.creators) }).find((r) => r.confirmed);
    return top ? `${top.label}, ${money(top.confirmed, top.currency)}` : '—';
  };
  const commission = commissionProgress(report.all);
  const line = (label, value, page) => (
    <button type="button" className="figureRow" onClick={() => goTo(page)}>
      <span>{label}</span>
      <b>{value}</b>
    </button>
  );
  return (
    <>
      {line('Pitches sent', results.sent.length, INSIGHTS)}
      {line('Got a reply', share(results.replyRate), INSIGHTS)}
      {line('Were interested', share(results.positiveRate), INSIGHTS)}
      {line('Became a signed deal', share(results.signedRate), INSIGHTS)}
      {line('Average signed deal', average.map((a) => money(a.average, a.currency)).join(' + ') || '—', INSIGHTS)}
      {line('Most revenue, by creator', best('creator'), REVENUE)}
      {line('Most revenue, by brand', best('brand'), REVENUE)}
      {commission.map((c) => (
        <Bar key={c.currency} label="Commission received" value={`${money(c.received, c.currency)} of ${money(c.total, c.currency)}`} percent={(c.received / c.total) * 100} sub="On every signed deal so far" onClick={() => goTo(COMMISSIONS)} />
      ))}
    </>
  );
}
