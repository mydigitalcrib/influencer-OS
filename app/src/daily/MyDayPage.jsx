// My Day: what's late, what's today and what's coming, from every part of the workspace, with a short briefing.
import { useMemo, useState } from 'react';
import { ArrowRight, CalendarPlus, Copy, Sun } from 'lucide-react';
import { formatDate, formatTime } from '../calendar.js';
import { DISCOVERY, OUTREACH, WAITING_FOR } from '../nav.js';
import { plural, today } from '../data.js';
import { burst } from '../motion.jsx';
import { Empty } from '../talent/parts.jsx';
import { shortDay } from '../ui.jsx';
import { DAY_KINDS, KIND_LABEL, briefing, briefingText, dailyTargets, dayPlan, facts, onPlate, startHere, waitingList } from './model.js';
import { PlanMain, PlanSide } from './PlanLink.jsx';
import DayLights from './DayLights.jsx';
import NowCard from './NowCard.jsx';
import PlateDeck from './PlateDeck.jsx';
import WeekStrip from './WeekStrip.jsx';
import { Capture, Chips, MoveMenu, PageLength, QuickAdd, Some, TaskRow, Tick, attempt, mover } from './parts.jsx';

const GROUPS = [
  ['overdue', 'Overdue'],
  ['today', 'Today'],
  ['undated', 'Needs a date'],
  ['upcoming', 'Next 7 days'],
  ['completed', 'Done today'],
];

/** data: every list, with creators and events. onItem / onMoveItem work on what comes from a creator, deal, payment… */
export default function MyDayPage({ onCorporate, data, crm, notify, copy, goTo, onOpen, onItem, onMoveItem, onEvent, onSaveEvent, now, short, onShort }) {
  const [kind, setKind] = useState('');
  const [picked, setPicked] = useState(''); // a day of the week strip
  const [dragging, setDragging] = useState(null);
  const [deck, setDeck] = useState(false);
  const [more, setMore] = useState(''); // the one part that's open on the short page
  const day = today();
  const plan = useMemo(() => dayPlan(data, day), [data, day]);
  const waiting = useMemo(() => waitingList(data, day), [data, day]);
  const lines = useMemo(() => briefing(data, plan, day), [data, plan, day]);
  const first = useMemo(() => startHere(plan, day), [plan, day]);
  const targets = useMemo(() => dailyTargets(data, day), [data, day]);

  const open = (x) => (x.task ? onOpen('task', x.task) : x.event ? onEvent(x.event) : x.open ? onOpen(...x.open) : onItem(x.item));
  const all = GROUPS.flatMap(([id]) => plan[id]);
  const kinds = DAY_KINDS.map(([id, label]) => [id, label, all.filter((x) => !id || x.kind === id).length]).filter(([id, , n]) => !id || n || id === kind);
  const company = useMemo(() => onPlate(data, plan, day).company, [data, plan, day]);
  const ofDay = [...plan.today, ...plan.upcoming].filter((x) => x.date === picked && (!kind || x.kind === kind));
  const quiet = !all.length && !company && !plan.snoozed.length && !waiting.length;

  const tools = { crm, notify, onSaveEvent, onMoveItem };
  /** Lines that can change day can also be dragged onto one. */
  const dragOf = (x) =>
    mover(x, tools) && {
      draggable: true,
      onDragStart: (e) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', x.title);
        setDragging(x);
      },
      onDragEnd: () => setDragging(null),
    };
  const row = (x) => {
    if (x.task) return <TaskRow key={x.id} task={x.task} data={data} crm={crm} notify={notify} onOpen={onOpen} drag={dragOf(x)} />;
    const move = mover(x, tools);
    const done = !!x.event?.done;
    return (
      <li key={x.id} className={`dayRow${done ? ' isDone' : ''}`} {...dragOf(x)}>
        {x.event ? <Tick done={done} label={`Done: ${x.title}`} onChange={(next) => onSaveEvent({ ...x.event, done: next })} /> : <span className="dayDot" aria-hidden="true" />}
        <PlanMain x={x} className="dayMain" onOpen={open}>
          <b>{x.title}</b>
          <small className={x.date && x.date < day && !done ? 'late' : ''}>{[KIND_LABEL[x.kind], x.about, x.date && x.date !== day && shortDay(x.date), x.time && formatTime(x.time)].filter(Boolean).join(' · ')}</small>
        </PlanMain>
        <PlanSide x={x} onOpen={open} />
        {move && <MoveMenu label={`${x.date ? 'Move' : 'Set a date for'} “${x.title}”`} date={x.date} onMove={move} className={x.date ? undefined : 'setDate'}>
          {!x.date && (
            <>
              <CalendarPlus size={14} /> Set a date
            </>
          )}
        </MoveMenu>}
      </li>
    );
  };

  const lists = (id) => <ul className="dayList">{plan[id].map(row)}</ul>;
  const deckWindow = deck && (
    <PlateDeck
      items={[...plan.overdue, ...plan.today].filter((x) => x.kind !== 'meeting')}
      company={company}
      day={day}
      tools={tools}
      onOpen={(x) => {
        setDeck(false);
        open(x);
      }}
      onCompany={() => onCorporate('tasks', 'late')}
      onList={() => setDeck(false)}
      onClose={() => setDeck(false)}
    />
  );
  const week = (
    <WeekStrip
      day={day}
      items={[...plan.today, ...plan.upcoming]}
      picked={picked}
      onPick={setPicked}
      dragging={dragging}
      onDrop={(x, date, target) => {
        setDragging(null);
        burst(target);
        mover(x, tools)(date);
      }}
    />
  );
  const waitingRows = (
    <ul className="dayList">
      {waiting.slice(0, 5).map((w) => (
        <li key={w.id} className="dayRow">
          <span className="dayDot" aria-hidden="true" />
          <button type="button" className="dayMain" onClick={() => onOpen(...w.open)}>
            <b>{w.what}</b>
            <small>{facts(w.who, w.about, w.days !== null && (w.days ? `${plural(w.days, 'day')} waiting` : 'since today'))}</small>
          </button>
        </li>
      ))}
    </ul>
  );
  const seeWaiting = (
    <button type="button" onClick={() => goTo(WAITING_FOR)}>
      See all <ArrowRight size={14} />
    </button>
  );
  const card = <NowCard plan={plan} day={day} tools={tools} now={now} onOpen={open} />;

  if (short) {
    const nowList = [...plan.overdue, ...plan.today];
    const parts = [
      ['week', 'Next 7 days', plan.upcoming.length],
      ['undated', 'Needs a date', plan.undated.length],
      ['waiting', 'Waiting for someone', waiting.length],
      ['company', 'Late in the company’s Orvane OS', company],
      ['completed', 'Done today', plan.completed.length],
      ['snoozed', 'Hidden for now', plan.snoozed.length],
    ].filter(([id, , n]) => n || id === more);
    const label = parts.find(([id]) => id === more)?.[1];
    return (
      <>
        {card}
        <DayLights plan={plan} day={day} onOpen={open} onDeck={() => setDeck(true)} />
        <Capture crm={crm} notify={notify} />
        {nowList.length > 0 && (
          <DayGroup label="Today" count={nowList.length}>
            <Some items={nowList} limit={5}>{(list) => <ul className="dayList">{list.map(row)}</ul>}</Some>
          </DayGroup>
        )}
        <Chips label="The rest, one part at a time" value={more} options={parts} onChange={(id) => setMore(id === more ? '' : id)} />
        {more === 'week' && week}
        {label && (
          <DayGroup
            label={more === 'week' && picked ? formatDate(picked, { weekday: 'long', month: 'long', day: 'numeric' }) : label}
            count={more === 'week' && picked ? ofDay.length : parts.find(([id]) => id === more)[2]}
            action={
              more === 'waiting' ? (
                seeWaiting
              ) : more === 'company' ? (
                <button type="button" onClick={() => onCorporate('tasks', 'late')}>
                  See them <ArrowRight size={14} />
                </button>
              ) : more === 'week' && picked ? (
                <button type="button" onClick={() => setPicked('')}>
                  Show every day
                </button>
              ) : null
            }
          >
            {more === 'waiting' ? (
              waitingRows
            ) : more === 'company' ? (
              <p className="help">Updates you make there yourself. Mark each one “Updated” here when it’s done.</p>
            ) : more === 'week' ? (
              picked && !ofDay.length ? (
                <p className="help">Nothing on this day yet. Drag something here, or use “Set a date”.</p>
              ) : (
                <Some key={picked} items={picked ? ofDay : plan.upcoming}>{(list) => <ul className="dayList">{list.map(row)}</ul>}</Some>
              )
            ) : (
              lists(more)
            )}
          </DayGroup>
        )}
        <PageLength short onShort={onShort} />
        {deckWindow}
      </>
    );
  }

  return (
    <>
      <PageLength onShort={onShort} />
      {card}
      <DayLights plan={plan} day={day} onOpen={open} onDeck={() => setDeck(true)} />
      <div className="dayTop">
        <section className="panel briefing" aria-label="Your briefing">
          <div className="dayHead">
            <h2>{formatDate(day, { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
            <button type="button" onClick={() => copy(briefingText(lines, day), 'Briefing copied')}>
              <Copy size={14} />
              Copy
            </button>
          </div>
          <ul>
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {targets.length > 0 && (
            <div className="dayTargets">
              {targets.map((t) => (
                <button type="button" key={t.id} onClick={() => (t.id === 'checked' ? onCorporate('discovery', 'pending') : goTo(t.id === 'outreach' ? OUTREACH : DISCOVERY))}>
                  <span>
                    {t.label} today
                    <b>
                      {t.done} of {t.goal}
                    </b>
                  </span>
                  <span className="progress">
                    <i style={{ width: `${Math.min(100, (t.done / t.goal) * 100)}%` }} />
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
        <section className="panel startHere" aria-label="Start here">
          <div className="dayHead">
            <h2>Start here</h2>
          </div>
          {first.length ? (
            <ol>
              {first.map((x) => (
                <li key={x.id}>
                  <PlanMain x={x} onOpen={open}>
                    <b>{x.title}</b>
                    <small>{[x.about, x.why].filter(Boolean).join(' · ')}</small>
                  </PlanMain>
                  <PlanSide x={x} onOpen={open} />
                </li>
              ))}
            </ol>
          ) : (
            <p className="help">{plan.undated.length || company ? 'Nothing is set for today. Start with the lists below.' : 'Nothing is pressing. A good moment to plan ahead or write to a brand.'}</p>
          )}
        </section>
      </div>

      <QuickAdd crm={crm} notify={notify} />
      {quiet ? (
        <section className="panel">
          <Empty icon={Sun} title="Your day is clear">
            <p>Tasks, meetings and follow-ups show here when they have a date.</p>
          </Empty>
        </section>
      ) : (
        <>
          <Chips label="Show" value={kind} options={kinds} onChange={setKind} />
          {week}
          {picked && (
            <DayGroup
              label={formatDate(picked, { weekday: 'long', month: 'long', day: 'numeric' })}
              count={ofDay.length}
              action={
                <button type="button" onClick={() => setPicked('')}>
                  Show every day
                </button>
              }
            >
              {ofDay.length ? <ul className="dayList">{ofDay.map(row)}</ul> : <p className="help">Nothing on this day yet. Drag something here, or use “Set a date”.</p>}
            </DayGroup>
          )}
          {!picked && !kind && company > 0 && (
            <DayGroup
              label="Late in the company’s Orvane OS"
              count={company}
              action={
                <button type="button" onClick={() => onCorporate('tasks', 'late')}>
                  See them <ArrowRight size={14} />
                </button>
              }
            >
              <p className="help">Updates you make there yourself. Mark each one “Updated” here when it’s done.</p>
            </DayGroup>
          )}
          {GROUPS.filter(([id]) => !picked || id === 'undated').map(([id, label]) => {
            const items = plan[id].filter((x) => !kind || x.kind === kind);
            const late = id === 'overdue' ? items.filter((x) => x.task).length : 0;
            if (!items.length && id !== 'today') return null;
            return (
              <DayGroup
                key={id}
                label={label}
                count={items.length}
                action={
                  late > 0 && (
                    <button type="button" onClick={() => attempt(crm.carryForward(), notify, (n) => `${plural(n, 'task')} moved to today`)}>
                      Move {plural(late, 'task')} to today
                    </button>
                  )
                }
              >
                {items.length ? <Some items={items}>{(list) => <ul className="dayList">{list.map(row)}</ul>}</Some> : <p className="help">{kind ? 'Nothing of this kind today.' : 'Nothing left for today.'}</p>}
              </DayGroup>
            );
          })}
          {!picked && !kind && waiting.length > 0 && (
            <DayGroup
              label="Waiting for someone"
              count={waiting.length}
              action={seeWaiting}
            >
              {waitingRows}
            </DayGroup>
          )}
          {!picked && !kind && plan.snoozed.length > 0 && (
            <DayGroup label="Hidden for now" count={plan.snoozed.length}>
              {lists('snoozed')}
            </DayGroup>
          )}
        </>
      )}
      {deckWindow}
    </>
  );
}

const DayGroup = ({ label, count, action, children }) => (
  <section className="panel dayGroup" aria-label={label}>
    <div className="dayHead">
      <h2>
        {label} {count > 0 && <span>{count}</span>}
      </h2>
      {action}
    </div>
    {children}
  </section>
);
