// One thing to do now, big, instead of the whole list. Start it for just five minutes, or ask for another one.
import { useEffect, useRef, useState } from 'react';
import { CalendarClock, Check, Dices, Play, Shuffle } from 'lucide-react';
import { formatTime } from '../calendar.js';
import { TEAM_TIMEZONE } from '../data.js';
import { burst, prefersReducedMotion } from '../motion.jsx';
import { KIND_LABEL, facts, inWords, nextThings, nextTimed } from './model.js';
import { MoveMenu, finisher, mover } from './parts.jsx';
import { PlanMain, PlanSide } from './PlanLink.jsx';

const clock = () => new Date().toLocaleTimeString('en-GB', { timeZone: TEAM_TIMEZONE, hour: '2-digit', minute: '2-digit' });

/** plan: dayPlan(). tools: what mover() needs. now: { focus, start(minutes, x), open() }. */
export default function NowCard({ plan, day, tools, now, onOpen }) {
  const [at, setAt] = useState('');
  const [rolling, setRolling] = useState(false);
  const [time, setTime] = useState(clock);
  const box = useRef(null);
  const roll = useRef(0);
  useEffect(() => {
    const timer = setInterval(() => setTime(clock()), 20_000);
    return () => {
      clearInterval(timer);
      clearInterval(roll.current);
    };
  }, []);
  const things = nextThings(plan, day);
  const index = Math.max(0, things.findIndex((x) => x.id === at));
  const x = things[index];
  const soon = nextTimed(plan, time);
  const { focus } = now;

  function pick() {
    const others = things.filter((t) => t.id !== x.id);
    const any = () => others[Math.floor(Math.random() * others.length)].id;
    if (prefersReducedMotion() || !document.documentElement.hasAttribute('data-moving')) return setAt(any());
    let left = 9;
    setRolling(true);
    roll.current = setInterval(() => {
      setAt(any());
      left -= 1;
      if (left) return;
      clearInterval(roll.current);
      setRolling(false);
      burst(box.current);
    }, 80);
  }
  const finish = x && finisher(x, tools);
  const move = x && mover(x, tools);

  return (
    <section className="panel nowCard" aria-label="One thing now" ref={box}>
      <div className="nowTop">
        <span className="eyebrow">{focus ? (focus.over ? 'Time’s up' : 'You’re on this') : 'Just this one'}</span>
        {soon && (
          <span className={`nowNext${soon.minutes <= 15 ? ' isSoon' : ''}`}>
            <CalendarClock size={14} aria-hidden="true" /> {soon.title} at {formatTime(soon.time)}, {soon.minutes ? `in ${inWords(soon.minutes)}` : 'now'}
          </span>
        )}
      </div>
      {focus ? (
        <div className="nowMain">
          <b className="nowTitle">{focus.title || 'Quiet time'}</b>
          <div className="nowButtons">
            <button type="button" className="primary" onClick={now.open}>
              <Play size={15} /> {focus.over ? 'What’s next?' : 'Back to it'}
            </button>
          </div>
        </div>
      ) : x ? (
        <>
          <div className={`nowMain${rolling ? ' isRolling' : ''}`}>
            <div className="nowLine">
              <PlanMain x={x} className="nowTitle" onOpen={onOpen}>
                {x.title}
              </PlanMain>
              <PlanSide x={x} onOpen={onOpen} />
            </div>
            <small>{facts(KIND_LABEL[x.kind], x.about, x.why)}</small>
          </div>
          <div className="nowButtons">
            <button type="button" className="primary" disabled={rolling} onClick={() => now.start(5, x)}>
              <Play size={15} /> Start, just 5 minutes
            </button>
            <button type="button" disabled={rolling} onClick={() => now.start(25, x)}>
              25 minutes
            </button>
            {finish && (
              <button
                type="button"
                disabled={rolling}
                onClick={() => {
                  burst(box.current);
                  finish();
                }}
              >
                <Check size={15} /> It’s done
              </button>
            )}
            {move && (
              <MoveMenu label={`Another day for “${x.title}”`} date={x.date} onMove={move} className="setDate">
                <CalendarClock size={15} /> Another day
              </MoveMenu>
            )}
          </div>
          {things.length > 1 && (
            <div className="nowOther">
              <button type="button" className="textButton" disabled={rolling} onClick={() => setAt(things[(index + 1) % things.length].id)}>
                <Shuffle size={14} /> Something else
              </button>
              <button type="button" className="textButton" disabled={rolling} onClick={pick}>
                <Dices size={14} /> Pick for me
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="nowMain">
          <b className="nowTitle">Nothing is waiting for you</b>
          <small>You can stop here, or write to a brand if you feel like it.</small>
        </div>
      )}
    </section>
  );
}
