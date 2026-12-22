// The next seven days in My Day. Click one to see only that day, or drop something on it to move it there.
import { useState } from 'react';
import { addDays, formatDate } from '../calendar.js';
import { plural } from '../data.js';

/** items: what has a date. dragging: the line being dragged, or null. onDrop(line, date). */
export default function WeekStrip({ day, items, picked, onPick, dragging, onDrop }) {
  const [over, setOver] = useState('');
  return (
    <section className={`panel weekStrip${dragging ? ' isOpen' : ''}`} aria-label="Your next seven days">
      {Array.from({ length: 7 }, (_, i) => addDays(day, i)).map((date, i) => {
        const count = items.filter((x) => x.date === date).length;
        return (
          <button
            type="button"
            key={date}
            className={`${picked === date ? 'active' : ''}${dragging && over === date ? ' over' : ''}`}
            aria-pressed={picked === date}
            aria-label={`${formatDate(date, { weekday: 'long', month: 'long', day: 'numeric' })}: ${plural(count, 'thing')}`}
            onClick={() => onPick(picked === date ? '' : date)}
            onDragOver={(e) => {
              if (!dragging) return;
              e.preventDefault();
              setOver(date);
            }}
            onDragLeave={() => setOver('')}
            onDrop={(e) => {
              e.preventDefault();
              setOver('');
              if (dragging && dragging.date !== date) onDrop(dragging, date, e.currentTarget);
            }}
          >
            <small>{i ? formatDate(date, { weekday: 'short' }) : 'Today'}</small>
            <b>{Number(date.slice(8))}</b>
            <span>{count || '·'}</span>
            <span className="dayLoad" aria-hidden="true">
              {Array.from({ length: Math.min(count, 8) }, (_, n) => (
                <i key={n} />
              ))}
            </span>
          </button>
        );
      })}
    </section>
  );
}
