// The pitches as letters in a wooden rack, one hole per follow-up day. Point at a letter to see who it's for, click it to open it, drag it
// to another day to change its follow-up. A click on the plate of a hole shows only those below.
import { useRef, useState } from 'react';
import { colourOf } from '../alive/model.js';
import { plural, today } from '../data.js';
import { shortDay } from '../ui.jsx';
import { WAITING, contactName, creatorLabel } from './model.js';

const NAMES = { answered: 'Answered', late: 'Late', later: 'Later on', none: 'No date' };

const dayName = (date) => new Date(`${date}T12:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

/** rack: letterRack(). open: the chosen hole. onHole(id), onLetter(o), onMove(o, date). */
export default function LetterRack({ rack, open, contactOf, creators, onHole, onLetter, onMove }) {
  const [at, setAt] = useState(null);
  const [dragged, setDragged] = useState(null);
  const [over, setOver] = useState('');
  const box = useRef(null);
  const day = today();
  const total = rack.reduce((sum, h) => sum + h.letters.length, 0);
  if (total < 2) return null;
  const nameOf = (h) => NAMES[h.id] || (h.id === day ? 'Today' : dayName(h.date));
  const about = (o) =>
    [contactOf.has(o.contactId) && contactName(contactOf.get(o.contactId)), creatorLabel(o, creators), o.nextFollowUp ? `follow up ${shortDay(o.nextFollowUp)}` : o.stage].filter(Boolean).join(' · ');
  function walk(e) {
    const letters = [...box.current.querySelectorAll('.rackLetter')];
    const now = letters.indexOf(e.target.closest('.rackLetter'));
    const to = { ArrowRight: now + 1, ArrowLeft: now - 1, Home: 0, End: letters.length - 1 }[e.key];
    if (now < 0 || to === undefined) return;
    e.preventDefault();
    letters[Math.max(0, Math.min(letters.length - 1, to))].focus();
  }
  const stop = () => {
    setDragged(null);
    setOver('');
  };
  const first = rack.find((h) => h.letters.length)?.letters[0];

  return (
    <section className="panel letterRack" aria-label="Your letters by follow-up day">
      <div className="rackHoles" ref={box} onKeyDown={walk} onPointerLeave={() => setAt(null)}>
        {rack.map((h) => {
          const takes = !!dragged && !!h.date && dragged.nextFollowUp !== h.date;
          return (
            <div
              key={h.id}
              className={`rackHole${h.id === 'late' ? ' isLate' : ''}${h.id === 'answered' ? ' isAnswer' : ''}${takes ? ' takes' : ''}${over === h.id ? ' over' : ''}${open === h.id ? ' open' : ''}`}
              style={{ '--n': Math.max(4, h.letters.length) }}
              onDragOver={(e) => {
                if (!takes) return;
                e.preventDefault();
                setOver(h.id);
              }}
              onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setOver('')}
              onDrop={(e) => {
                e.preventDefault();
                if (takes) onMove(dragged, h.date);
                stop();
              }}
            >
              <div className="letters">
                {h.letters.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    className={`rackLetter t${colourOf(o.brandName)}${dragged?.id === o.id ? ' lifted' : ''}`}
                    tabIndex={(at || first)?.id === o.id ? 0 : -1}
                    aria-label={`${o.brandName}. ${about(o)}`}
                    draggable={WAITING.includes(o.stage) && h.id !== 'none'}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', o.brandName);
                      setTimeout(() => setDragged(o)); // after the browser has taken its picture of the letter
                    }}
                    onDragEnd={stop}
                    onPointerEnter={() => setAt(o)}
                    onFocus={() => setAt(o)}
                    onClick={() => onLetter(o)}
                  >
                    <i />
                  </button>
                ))}
              </div>
              <button type="button" className="rackPlate" aria-pressed={open === h.id} disabled={!h.letters.length} onClick={() => onHole(h.id)}>
                {nameOf(h)}
                {h.letters.length > 0 && <b>{h.letters.length}</b>}
              </button>
            </div>
          );
        })}
      </div>
      <p className="candleCaption">
        {dragged ? (
          <>
            <b>{dragged.brandName}</b> Drop it on the day you want to follow up
          </>
        ) : at ? (
          <>
            <b>{at.brandName}</b> {about(at)}
          </>
        ) : (
          <>
            <b>{plural(total, 'letter')} out there</b> Drag one to another day to move its follow-up. Click a day to see only those.
          </>
        )}
      </p>
    </section>
  );
}
