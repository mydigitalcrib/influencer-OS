// What she's waiting for, as candles: each one burns down as the days go by. An unlit one has no start date.
import { useRef, useState } from 'react';
import { plural } from '../data.js';
import { WAIT_FOR, candleLeft } from './model.js';

/** items: waitingList(). onPick(item): goes to its line in the list. */
export default function CandleShelf({ items, onPick }) {
  const [at, setAt] = useState(-1);
  const row = useRef(null);
  const list = [...items].sort((a, b) => (b.days ?? -1) - (a.days ?? -1));
  const x = list[at];
  const oldest = list[0];
  if (list.length < 2) return null;
  function move(e) {
    const now = [...row.current.children].indexOf(e.target.closest('.candle'));
    const to = { ArrowRight: now + 1, ArrowLeft: now - 1, Home: 0, End: list.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    row.current.children[Math.max(0, Math.min(list.length - 1, to))].focus();
  }
  return (
    <section className="panel candleShelf" aria-label="How long you’ve been waiting">
      <div className="candles" ref={row} role="group" aria-label="The oldest first. Move with the arrow keys" onKeyDown={move} onPointerLeave={() => setAt(-1)}>
        {list.map((c, i) => (
          <button
            key={c.id}
            type="button"
            className={`candle t${WAIT_FOR.indexOf(c.kind) % 6}${c.days === null ? ' unlit' : ''}${c.late ? ' isLate' : ''}`}
            style={{ '--left': candleLeft(c.days) }}
            tabIndex={i === Math.max(at, 0) ? 0 : -1}
            aria-label={`${c.what}, ${c.who || c.kind}. ${c.days === null ? 'No start date' : `${plural(c.days, 'day')} waiting`}`}
            onPointerEnter={() => setAt(i)}
            onFocus={() => setAt(i)}
            onClick={() => onPick(c)}
          >
            <span>
              <i />
            </span>
          </button>
        ))}
      </div>
      <p className="candleCaption">
        {x ? (
          <>
            <b>{x.what}</b> {[x.who, x.days === null ? 'no start date noted' : x.days ? `${plural(x.days, 'day')} waiting` : 'since today'].filter(Boolean).join(' · ')}
          </>
        ) : (
          <>
            <b>{oldest.days ? `The longest wait: ${plural(oldest.days, 'day')}` : 'Nothing has waited long'}</b> The lower the candle, the longer you’ve waited.
          </>
        )}
      </p>
    </section>
  );
}
