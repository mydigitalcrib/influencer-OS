// What's on her plate, one card at a time: choose a day, open it or leave it for later. The keys 1, 2, 3 and the right arrow work too.
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CalendarDays, CircleCheckBig, SkipForward } from 'lucide-react';
import { plural } from '../data.js';
import { burst } from '../motion.jsx';
import { Window, shortDay } from '../ui.jsx';
import { KIND_LABEL, laterDates } from './model.js';
import { PickDate, mover } from './parts.jsx';
import { PlanMain, PlanSide } from './PlanLink.jsx';

/** items: lines of dayPlan(). tools: what mover() needs. company: late updates in the company's Orvane OS. */
export default function PlateDeck({ items, company, day, tools, onOpen, onCompany, onList, onClose }) {
  const [queue] = useState(items); // the pile doesn't reshuffle while she goes through it
  const [at, setAt] = useState(0);
  const [planned, setPlanned] = useState(0);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const card = useRef(null);
  const x = queue[at];
  const move = x && mover(x, tools);
  const days = x ? [x.date === day ? ['Keep it today', day] : ['Today', day], ...laterDates(day).slice(0, 2)] : [];
  const next = () => setAt((n) => n + 1);

  async function plan(date) {
    if (busy) return;
    if (date !== x.date) {
      setBusy(true);
      try {
        await move(date);
      } finally {
        setBusy(false);
      }
    }
    burst(card.current);
    setPlanned((n) => n + 1);
    next();
  }
  const keys = useRef(null);
  keys.current = (e) => {
    if (!x || picking || busy || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const choice = days[Number(e.key) - 1];
    if (choice && move) plan(choice[1]);
    else if (e.key === 'ArrowRight') next();
  };
  useEffect(() => {
    const onKey = (e) => keys.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <Window
      title="On your plate"
      eyebrow={x ? `${at + 1} of ${queue.length}` : 'One at a time'}
      className="plateDeck"
      onClose={onClose}
      footer={
        <button type="button" onClick={onList}>
          See the whole list <ArrowRight size={14} />
        </button>
      }
    >
      <span className="progress" role="progressbar" aria-label="How far you are" aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={at}>
        <i style={{ width: `${queue.length ? (at / queue.length) * 100 : 100}%` }} />
      </span>
      {x ? (
        <>
          <div className={`deck${queue.length - at > 1 ? ' hasMore' : ''}`} ref={card}>
            <div className="deckCard" key={x.id}>
              <PlanMain x={x} className="dayMain" onOpen={onOpen}>
                <b>{x.title}</b>
                <small className={x.date && x.date < day ? 'late' : ''}>{[KIND_LABEL[x.kind], x.about, !x.date ? 'No date yet' : x.date < day ? `Since ${shortDay(x.date)}` : 'Today'].filter(Boolean).join(' · ')}</small>
              </PlanMain>
              <PlanSide x={x} onOpen={onOpen} />
            </div>
          </div>
          {move ? <p className="help">When will you do it?</p> : <p className="help">Its date is set where it was saved. Open it to change it.</p>}
          <div className="deckDays">
            {move &&
              days.map(([label, date], i) => (
                <button type="button" key={date} className={i ? '' : 'primary'} disabled={busy} onClick={() => plan(date)}>
                  {label} <kbd>{i + 1}</kbd>
                </button>
              ))}
            {move && (
              <button type="button" disabled={busy} onClick={() => setPicking(true)}>
                <CalendarDays size={14} /> Another date…
              </button>
            )}
            <button type="button" disabled={busy} onClick={next}>
              <SkipForward size={14} /> Not now
            </button>
          </div>
        </>
      ) : (
        <div className="deckEnd">
          <CircleCheckBig size={34} aria-hidden="true" />
          <h3>{queue.length ? 'You went through everything' : 'Nothing to plan'}</h3>
          {queue.length > 0 && <p>{`${plural(planned, 'thing')} planned${queue.length > planned ? `, ${queue.length - planned} left as they were` : ''}.`}</p>}
          {company > 0 && (
            <button type="button" onClick={onCompany}>
              {plural(company, 'late update')} in the company’s Orvane OS <ArrowRight size={14} />
            </button>
          )}
        </div>
      )}
      {picking && <PickDate title="Do it on" start={x.date} min={day} onPick={plan} onClose={() => setPicking(false)} />}
    </Window>
  );
}
