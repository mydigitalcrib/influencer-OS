// A pile of cards in a window, one at a time. Swipe a card or use the arrow keys to go on or back; the numbers press its buttons.
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CircleCheckBig, SkipForward } from 'lucide-react';
import { burst } from '../motion.jsx';
import { Window } from '../ui.jsx';

const FAR = 90; // how far a card is pulled before it goes

/**
 * items: the records of the pile (one can be missing, if it was deleted). children(item): the card.
 * choices(item): [{ label, icon, run, stay }]; run() returns something when it was done, and then the next card comes, unless `stay`.
 */
export default function CardDeck({ title, items, choices, children, summary, onClose }) {
  const [at, setAt] = useState(0);
  const [done, setDone] = useState(0);
  const [busy, setBusy] = useState(false);
  const [pull, setPull] = useState(0);
  const from = useRef(null);
  const card = useRef(null);
  const keys = useRef(null);
  const x = items[at];
  const go = (step) => {
    setPull(0);
    setAt((n) => Math.max(0, Math.min(items.length, n + step)));
  };
  const list = x ? choices(x).filter(Boolean) : [];

  async function press(choice) {
    if (busy) return;
    setBusy(true);
    try {
      if (!(await choice.run()) || choice.stay) return;
      burst(card.current);
      setDone((n) => n + 1);
      go(1);
    } finally {
      setBusy(false);
    }
  }
  keys.current = (e) => {
    if (busy || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select')) return;
    if (!card.current?.closest('dialog, [role="dialog"]')?.contains(document.activeElement) && document.activeElement !== document.body) return; // another window is on top
    if (e.key === 'ArrowRight' && at < items.length) go(1);
    else if (e.key === 'ArrowLeft') go(-1);
    else if (list[Number(e.key) - 1]) press(list[Number(e.key) - 1]);
  };
  useEffect(() => {
    const onKey = (e) => keys.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const release = () => {
    if (from.current === null) return;
    from.current = null;
    if (pull < -FAR) go(1);
    else if (pull > FAR && at > 0) go(-1);
    else setPull(0);
  };

  return (
    <Window title={title} eyebrow={at < items.length ? `${at + 1} of ${items.length}` : 'One at a time'} className="plateDeck" onClose={onClose}>
      <span className="progress" role="progressbar" aria-label="How far you are" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={at}>
        <i style={{ width: `${items.length ? (at / items.length) * 100 : 100}%` }} />
      </span>
      <div ref={card}>
        {at < items.length ? (
          <>
            <div className={`deck${items.length - at > 1 ? ' hasMore' : ''}`}>
              <div
                key={at}
                className={`deckCard pullCard${pull ? ' pulled' : ''}`}
                style={pull ? { transform: `translateX(${pull}px) rotate(${pull / 40}deg)` } : undefined}
                onPointerDown={(e) => {
                  if (e.button || e.target.closest('input, textarea, a, button')) return;
                  from.current = e.clientX;
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => from.current !== null && setPull(e.clientX - from.current)}
                onPointerUp={release}
                onPointerCancel={() => {
                  from.current = null;
                  setPull(0);
                }}
              >
                {x ? children(x) : <p>This one isn’t here any more.</p>}
              </div>
            </div>
            <div className="deckDays">
              {list.map((c, i) => (
                <button type="button" key={c.label} className={i ? '' : 'primary'} disabled={busy} onClick={() => press(c)}>
                  {c.icon} {c.label} <kbd>{i + 1}</kbd>
                </button>
              ))}
            </div>
            <div className="deckNav">
              <button type="button" className="textButton" disabled={!at || busy} onClick={() => go(-1)}>
                <ArrowLeft size={14} /> Back
              </button>
              <small>Swipe the card, or use the arrow keys</small>
              <button type="button" className="textButton" disabled={busy} onClick={() => go(1)}>
                Not now <SkipForward size={14} />
              </button>
            </div>
          </>
        ) : (
          <div className="deckEnd">
            <CircleCheckBig size={34} aria-hidden="true" />
            <h3>You went through everything</h3>
            <p>{summary(done)}</p>
            <button type="button" onClick={() => setAt(0)}>
              Start again
            </button>
          </div>
        )}
      </div>
    </Window>
  );
}
