// The open tasks as paper notes on a cork board: today, tomorrow and later. Drag a note to another day, tick its next step without opening
// it, and when it's done the pin comes out and the note falls.
import { useState } from 'react';
import { Check, Play } from 'lucide-react';
import { colourOf } from '../alive/model.js';
import { plural } from '../data.js';
import { prefersReducedMotion } from '../motion.jsx';
import { shortDay } from '../ui.jsx';
import { aboutText, noteBoard, stepsText, taskBucket } from './model.js';
import { MoveMenu, Tick, attempt, taskMoves, tick } from './parts.jsx';

const FALL = 650; // as long as noteFall in scenes.css
const still = () => prefersReducedMotion() || !document.documentElement.hasAttribute('data-moving');

/** onFocus(minutes, line): starts focus time. onHidden(): shows the ones hidden for now. */
export default function NoteBoard({ data, crm, notify, onOpen, onFocus, onHidden }) {
  const [dragged, setDragged] = useState(null);
  const [over, setOver] = useState('');
  const [falling, setFalling] = useState([]);
  const { columns, hidden } = noteBoard(crm.tasks);
  const stop = () => {
    setDragged(null);
    setOver('');
  };
  async function finish(task) {
    if (falling.includes(task.id)) return;
    setFalling((ids) => [...ids, task.id]);
    if (!still()) await new Promise((r) => setTimeout(r, FALL));
    await tick(crm, task, true, notify);
    setFalling((ids) => ids.filter((id) => id !== task.id));
  }

  return (
    <section className="noteBoard" aria-label="Your tasks on the board">
      <div className="noteColumns">
        {columns.map((c) => {
          const takes = !!dragged && !!c.date && !c.tasks.some((t) => t.id === dragged.id && t.due >= c.from);
          return (
            <div
              key={c.id}
              className={`noteColumn${takes ? ' takes' : ''}${over === c.id ? ' over' : ''}`}
              onDragOver={(e) => {
                if (!takes) return;
                e.preventDefault();
                setOver(c.id);
              }}
              onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setOver('')}
              onDrop={(e) => {
                e.preventDefault();
                if (takes) taskMoves(crm, dragged, notify).onMove(c.date);
                stop();
              }}
            >
              <h2>
                {c.label}
                <span>{takes ? shortDay(c.date) : c.tasks.length || ''}</span>
              </h2>
              <ul>
                {c.tasks.map((t) => (
                  <Note
                    key={t.id}
                    task={t}
                    about={aboutText(t, data)}
                    dated={c.id === 'later'}
                    state={falling.includes(t.id) ? ' falling' : dragged?.id === t.id ? ' lifted' : ''}
                    drag={{
                      draggable: true,
                      onDragStart: (e) => {
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', t.title);
                        setTimeout(() => setDragged(t)); // after the browser has taken its picture of the note
                      },
                      onDragEnd: stop,
                    }}
                    onOpen={() => onOpen('task', t)}
                    onDone={() => finish(t)}
                    onStep={(s) => attempt(crm.tickStep(t.id, s.id, true), notify)}
                    onStart={() => onFocus(5, { id: `task:${t.id}`, title: t.title })}
                    moves={taskMoves(crm, t, notify)}
                  />
                ))}
              </ul>
              {!c.tasks.length && <p className="noteNone">{dragged ? 'Pin it here' : c.id === 'today' ? 'Nothing for today' : 'Free'}</p>}
            </div>
          );
        })}
      </div>
      {hidden > 0 && (
        <button type="button" className="noteHidden" onClick={onHidden}>
          {plural(hidden, 'task')} hidden for now
        </button>
      )}
    </section>
  );
}

function Note({ task, about, dated, state, drag, onOpen, onDone, onStep, onStart, moves }) {
  const late = taskBucket(task) === 'overdue';
  const step = task.steps.find((s) => !s.done);
  const facts = [late ? `Late, from ${shortDay(task.due)}` : dated && shortDay(task.due), task.waitingFor && `waiting for ${task.waitingWho || task.waitingFor.toLowerCase()}`].filter(Boolean);
  if (task.priority === 'High') facts.unshift('High priority');
  return (
    <li className={`note t${colourOf(about || task.title)}${task.priority === 'High' ? ' isHigh' : ''}${state}`} style={{ '--tilt': `${(colourOf(task.id, 5) - 2) * 0.6}deg` }} {...drag}>
      <i className="notePin" aria-hidden="true" />
      <button type="button" className="noteMain" onClick={onOpen}>
        <b>{task.title}</b>
        {about && <span>{about}</span>}
        {facts.length > 0 && <small className={late ? 'late' : ''}>{facts.join(' · ')}</small>}
      </button>
      {task.steps.length > 0 && (
        <div className="noteSteps">
          <div className="noteBar" role="img" aria-label={stepsText(task)}>
            {task.steps.map((s) => (
              <i key={s.id} className={s.done ? 'on' : ''} />
            ))}
          </div>
          {step ? (
            <div className="noteStep" key={step.id}>
              <Tick done={false} label={`Done: ${step.text}`} onChange={() => onStep(step)} />
              <span>{step.text}</span>
            </div>
          ) : (
            <p>Every step is done</p>
          )}
        </div>
      )}
      <div className="noteFoot">
        <button type="button" onClick={onDone}>
          <Check size={14} /> Done
        </button>
        <button type="button" onClick={onStart} title="Start, just 5 minutes" aria-label={`Start “${task.title}”, just 5 minutes`}>
          <Play size={13} /> 5 min
        </button>
        <MoveMenu label={`Move “${task.title}”`} {...moves} />
      </div>
    </li>
  );
}
