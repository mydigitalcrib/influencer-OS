// Today as a string of lights: one for each thing, lit when it's done. Point at one to see what it is, click it to open it.
import { useState } from 'react';
import { Layers } from 'lucide-react';
import { shortDay } from '../ui.jsx';
import { KIND_LABEL, dayLights, facts } from './model.js';

const MOST = 40;

/** plan: dayPlan(). onDeck: goes through them one at a time. */
export default function DayLights({ plan, day, onOpen, onDeck }) {
  const [at, setAt] = useState('');
  const { lights, done, left } = dayLights(plan, day);
  if (!lights.length) return null;
  const shown = lights.slice(0, MOST);
  const x = shown.find((l) => l.id === at);
  return (
    <section className={`panel dayLights${left ? '' : ' allLit'}`} aria-label="Today, as lights">
      <div className="lightString" onPointerLeave={() => setAt('')}>
        {shown.map((l) => (
          <button
            key={l.id}
            type="button"
            className={`light${l.lit ? ' lit' : ''}${l.late ? ' isLate' : ''}`}
            aria-label={`${l.title}. ${l.lit ? 'Done' : l.late ? 'Late' : 'For today'}`}
            onPointerEnter={() => setAt(l.id)}
            onFocus={() => setAt(l.id)}
            onBlur={() => setAt('')}
            onClick={() => onOpen(l)}
          >
            <i />
          </button>
        ))}
      </div>
      <div className="lightCaption">
        <span>
          {x ? (
            <>
              <b>{x.title}</b>
              <small>{facts(KIND_LABEL[x.kind], x.about, x.lit ? 'Done today' : x.late ? `Since ${shortDay(x.date)}` : 'Today')}</small>
            </>
          ) : (
            <>
              <b>{left ? `${done} done, ${left} to go` : 'Every light is on'}</b>
              <small>{left ? 'Each light is something for today. It turns on when it’s done.' : 'That’s today done.'}</small>
            </>
          )}
        </span>
        {left > 0 && (
          <button type="button" className="primary" onClick={onDeck}>
            <Layers size={14} /> One at a time
          </button>
        )}
      </div>
    </section>
  );
}
