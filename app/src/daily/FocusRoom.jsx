// A quiet window with one thing in it: a candle that burns down with the time, its steps, and a place to leave whatever else comes to mind.
import { useEffect, useRef, useState } from 'react';
import { Check, ExternalLink, Plus, Square } from 'lucide-react';
import { plural } from '../data.js';
import { burst } from '../motion.jsx';
import { Window } from '../ui.jsx';
import { stepsText } from './model.js';
import { MoveMenu, Tick, attempt, finisher, mover } from './parts.jsx';

/** focus: see focus.jsx. x: its line of the day as it is now, if it's still there. onMore(minutes), onStop(), onHide() closes only the window. */
export default function FocusRoom({ focus, x, tools, onOpen, onParked, onMore, onStop, onHide }) {
  const [, tick] = useState(0);
  const [thought, setThought] = useState('');
  const [busy, setBusy] = useState(false);
  const title = useRef(null);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const { crm, notify } = tools;
  const { over } = focus;
  const left = Math.max(0, focus.until - Date.now());
  const minutes = Math.ceil(left / 60_000);
  const finish = x && finisher(x, tools);
  const move = x && mover(x, tools);
  const steps = x?.task?.steps || [];

  async function park(e) {
    e.preventDefault();
    if (!thought.trim() || busy) return;
    setBusy(true);
    const saved = await attempt(crm.quickTask({ title: thought, due: '' }), notify);
    if (saved) {
      setThought('');
      onParked();
    }
    setBusy(false);
  }
  async function done() {
    burst(title.current);
    if (await finish()) onStop();
  }

  return (
    <Window
      title={focus.title || 'Quiet time'}
      eyebrow={over ? 'Time’s up' : 'Only this'}
      className="focusRoom"
      onClose={onHide}
      footer={
        <>
          <button type="button" onClick={onStop}>
            <Square size={13} /> {over ? 'That’s enough' : 'Stop'}
          </button>
          <button type="button" onClick={onHide}>
            Keep it at the top of the page
          </button>
        </>
      }
    >
      <div className="focusScene">
        <div className={`candle t0 focusCandle${over ? ' unlit' : ''}`} style={{ '--left': over ? 6 : Math.max(6, (left / (focus.minutes * 60_000)) * 100) }} aria-hidden="true">
          <span>
            <i />
          </span>
        </div>
        <div className="focusSide">
          <p className="focusTime" role="timer" ref={title}>
            {over ? 'You did it' : minutes > 1 ? `${minutes} minutes` : 'Last minute'}
          </p>
          <p className="help">{over ? 'Is it finished? If not, a little more or another day are both fine.' : 'The candle is your time. Nothing else needs you now.'}</p>
          <div className="nowButtons">
            {finish && (
              <button type="button" className="primary" onClick={done}>
                <Check size={15} /> It’s done
              </button>
            )}
            {x && (x.mail && x.mailFirst ? (
              <a className="primary focusOpen" href={x.mail} target="_blank" rel="noreferrer">
                <ExternalLink size={14} /> Open in Gmail
              </a>
            ) : (
              <button type="button" onClick={() => onOpen(x)}>
                <ExternalLink size={14} /> Open it
              </button>
            ))}
            <button type="button" onClick={() => onMore(5)}>
              <Plus size={14} /> 5 minutes
            </button>
            {over && move && (
              <MoveMenu
                label="Leave it for another day"
                date={x.date}
                className="setDate"
                onMove={async (date) => {
                  await move(date);
                  onStop();
                }}
              >
                Another day
              </MoveMenu>
            )}
          </div>
        </div>
      </div>
      {steps.length > 0 && (
        <section className="focusSteps" aria-label="Steps">
          <h3>{stepsText(x.task)}</h3>
          <ul className="dayList">
            {steps.map((s) => (
              <li key={s.id} className={`dayRow${s.done ? ' isDone' : ''}`}>
                <Tick done={s.done} label={`Done: ${s.text}`} onChange={(on) => attempt(crm.tickStep(x.task.id, s.id, on), notify)} />
                <span className="dayMain">
                  <b>{s.text}</b>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <form className="parkThought" onSubmit={park}>
        <label htmlFor="parkThought">Something else came to mind? Leave it here and carry on.</label>
        <div>
          <input id="parkThought" placeholder="Write it, press Enter" value={thought} autoComplete="off" onChange={(e) => setThought(e.target.value)} />
          <button disabled={!thought.trim() || busy}>Leave it</button>
        </div>
        <small aria-live="polite">{focus.parked > 0 ? `${plural(focus.parked, 'thought')} saved in My Day, under “Needs a date”.` : ''}</small>
      </form>
    </Window>
  );
}
