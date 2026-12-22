// The notebook on the desk, opened: the day on one side and a place to write on the other. Every page comes from saved records.
import { useState } from 'react';
import { ArrowRight, CalendarDays, Feather, Library, Shuffle, Sun } from 'lucide-react';
import { formatDate, formatTime } from '../calendar.js';
import { KIND_LABEL, dailyTargets, startHere } from '../daily/model.js';
import { PlanMain } from '../daily/PlanLink.jsx';
import { QuickAdd, TaskRow } from '../daily/parts.jsx';
import { shortDay } from '../data.js';
import { Window } from '../ui.jsx';

const PAGES = [
  ['today', 'Today', Sun],
  ['week', 'This week', CalendarDays],
  ['library', 'From your library', Library],
];
const plainText = (text) => text.replace(/^#+ /gm, '').replace(/[*_`]/g, '').trim();

export default function Notebook({ data, plan, day, crm, notify, onPlan, onOpen, goTo, pages, onClose }) {
  const [page, setPage] = useState('today');
  const [back, setBack] = useState(false); // which way the page turns
  const notes = data.knowledge.filter((e) => e.quick);
  const [note, setNote] = useState(() => Math.floor(Math.random() * 1000));
  const at = PAGES.findIndex(([id]) => id === page);
  const turn = (id) => {
    setBack(PAGES.findIndex(([x]) => x === id) < at);
    setPage(id);
  };
  const card = notes[note % (notes.length || 1)];
  const first = startHere(plan, day);
  // After those, her own tasks for today (the newest first, so what she just wrote shows), then the rest
  const others = [...plan.today, ...plan.overdue].filter((x) => !first.some((f) => f.id === x.id));
  const now = [...first, ...others.filter((x) => x.task).reverse(), ...others.filter((x) => !x.task)].slice(0, 6);
  const left = first.length + others.length - now.length;
  const days = [...new Set(plan.upcoming.map((x) => x.date))];
  const targets = dailyTargets(data, day);
  const row = (x) =>
    x.task ? (
      <TaskRow key={x.id} task={x.task} data={data} crm={crm} notify={notify} onOpen={onOpen} />
    ) : (
      <li key={x.id} className="dayRow">
        <span className="dayDot" aria-hidden="true" />
        <PlanMain x={x} className="dayMain" onOpen={onPlan}>
          <b>{x.title}</b>
          <small className={x.date < day ? 'late' : ''}>{[KIND_LABEL[x.kind], x.why || (x.date < day && shortDay(x.date)), x.time && formatTime(x.time)].filter(Boolean).join(' · ')}</small>
        </PlanMain>
      </li>
    );
  return (
    <Window className="notebook wide" eyebrow={formatDate(day, { weekday: 'long', month: 'long', day: 'numeric' })} title="Your notebook" onClose={onClose}>
      <div className="notebookTabs" role="tablist" aria-label="Pages">
        {PAGES.map(([id, label, Icon]) => (
          <button key={id} type="button" role="tab" aria-selected={page === id} onClick={() => turn(id)}>
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>
      <div className={`notebookPages${back ? ' back' : ''}`} key={page + (page === 'library' ? note : '')}>
        <section>
          {page === 'today' && (
            <>
              <h3>Start here</h3>
              {now.length ? <ul className="dayList">{now.map(row)}</ul> : <p>Nothing late and nothing due. A clear page.</p>}
              {left > 0 && <p className="notebookMore">and {left} more in My Day</p>}
            </>
          )}
          {page === 'week' && (
            <>
              <h3>The next 7 days</h3>
              {days.length ? (
                days.slice(0, 5).map((date) => (
                  <div key={date} className="notebookDay">
                    <b>{formatDate(date, { weekday: 'long', day: 'numeric' })}</b>
                    <ul className="dayList">{plan.upcoming.filter((x) => x.date === date).slice(0, 4).map(row)}</ul>
                  </div>
                ))
              ) : (
                <p>Nothing planned yet.</p>
              )}
            </>
          )}
          {page === 'library' &&
            (card ? (
              <>
                <h3>{card.title}</h3>
                <p className="notebookCard">{plainText(card.content)}</p>
              </>
            ) : (
              <>
                <h3>No quick references yet</h3>
                <p>Mark an entry as a quick reference in the Knowledge Base and it shows here.</p>
              </>
            ))}
        </section>
        <section>
          {page === 'library' ? (
            <>
              <h3>A page at random</h3>
              <p>One thing from your quick references, to read in under a minute.</p>
              <div className="notebookActions">
                {notes.length > 1 && (
                  <button type="button" onClick={() => setNote(note + 1)}>
                    <Shuffle size={14} /> Another one
                  </button>
                )}
                {card && (
                  <button type="button" onClick={() => onOpen('entry', card)}>
                    Read it all <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <h3>
                <Feather size={15} aria-hidden="true" /> Write it down
              </h3>
              <QuickAdd crm={crm} notify={notify} />
              {targets.length > 0 && (
                <div className="notebookTargets">
                  <h3>Today’s targets</h3>
                  {targets.map((t) => (
                    <div key={t.id}>
                      <span>
                        {t.label} <b>{t.done} of {t.goal}</b>
                      </span>
                      <progress value={Math.min(t.done, t.goal)} max={t.goal} aria-label={t.label} />
                    </div>
                  ))}
                </div>
              )}
              <div className="notebookActions">
                <button type="button" onClick={() => goTo(page === 'week' ? pages.week : pages.today)}>
                  Open {page === 'week' ? 'the calendar' : 'My Day'} <ArrowRight size={14} />
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </Window>
  );
}
