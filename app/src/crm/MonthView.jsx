// One month of dates (deals, deliverables). On a phone it becomes a list of the days with something on them.
import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, formatDate, startOfWeek } from '../calendar.js';
import { today } from '../data.js';

/** items: [{ id, title, date, locked }]. `locked` ones are shown as deadlines. */
export default function MonthView({ items, empty, isDeadline = (item) => item.locked, onOpen }) {
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const start = startOfWeek(`${month}-01`);
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i)).filter((d, i, all) => i < 35 || all[35].slice(0, 7) === month);
  const turn = (by) => setMonth(addDays(`${month}-15`, by * 30).slice(0, 7));
  return (
    <section className="panel monthView">
      <div className="weekNav">
        <button type="button" className="icon" aria-label="Previous month" onClick={() => turn(-1)}>
          <ChevronLeft size={17} />
        </button>
        <button type="button" className="icon" aria-label="Next month" onClick={() => turn(1)}>
          <ChevronRight size={17} />
        </button>
        <h2>{formatDate(`${month}-01`, { month: 'long', year: 'numeric' })}</h2>
      </div>
      {!items.some((item) => item.date.slice(0, 7) === month) && <p className="help">{empty}</p>}
      <div className="month">
        {days.map((date) => {
          const own = items.filter((item) => item.date === date);
          return (
            <div key={date} className={`monthDay${date.slice(0, 7) === month ? '' : ' other'}${date === today() ? ' today' : ''}${own.length ? '' : ' free'}`}>
              <small>
                <span>{formatDate(date, { weekday: 'short' })} </span>
                {Number(date.slice(8))}
              </small>
              {own.map((item) => (
                <button type="button" key={item.id} className={isDeadline(item) ? 'deadline' : ''} onClick={() => onOpen(item)}>
                  {item.title}
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}
