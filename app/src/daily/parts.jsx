// Small pieces shared by My Day, Tasks, Inbox, Approvals and Waiting For.
import { useState } from 'react';
import { Building, CalendarClock, CheckCheck, Circle, CircleCheckBig, ClipboardCopy, Paperclip, Plus, Rows2, Rows3 } from 'lucide-react';
import { isDate } from '../calendar.js';
import { campaignTitle } from '../crm/campaigns.js';
import { creatorLabel, dealTitle, isOpen } from '../crm/model.js';
import { CreatorSelect } from '../crm/parts.jsx';
import { today } from '../data.js';
import { burst } from '../motion.jsx';
import { fullName } from '../talent/model.js';
import { Badge, OutLink } from '../talent/parts.jsx';
import { ActionMenu, Window, shortDay } from '../ui.jsx';
import { PRIORITIES, REPEATS, aboutText, aboutThis, approver, companyFor, inThreadView, isWaiting, laterDates, linksOf, sortTasks, stepsText, taskBucket } from './model.js';

/** Runs a change and says what happened, or why it didn't. */
export const attempt = (promise, notify, done) =>
  promise.then(
    (result) => {
      const text = typeof done === 'function' ? done(result) : done;
      if (text) notify(text);
      return result;
    },
    (err) => notify(err.message, 8000),
  );

// ---- moving something to another day ----

export function PickDate({ title, start = '', min, onPick, onClose }) {
  const [date, setDate] = useState(start);
  return (
    <Window title={title} className="question" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!isDate(date)) return;
          onPick(date);
          onClose();
        }}
      >
        <input type="date" autoFocus required aria-label="Date" min={min} value={date} onChange={(e) => setDate(e.target.value)} />
        <div className="questionActions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" disabled={!isDate(date)}>
            Choose
          </button>
        </div>
      </form>
    </Window>
  );
}

/** "Move" with the usual dates. onMove(date); onSnooze(date) and `more` (other menu items) are optional. */
export function MoveMenu({ label = 'Move', date = '', onMove, onSnooze, more = [], children, className }) {
  const [picking, setPicking] = useState('');
  const day = today();
  const choices = laterDates(day);
  return (
    <>
      <ActionMenu
        label={label}
        className={className}
        items={[
          date !== day && { label: 'Today', icon: CalendarClock, onSelect: () => onMove(day) },
          ...choices.map(([text, d]) => ({ label: text, onSelect: () => onMove(d) })),
          { label: 'Another date…', onSelect: () => setPicking('move') },
          onSnooze && { label: 'Hide until tomorrow', onSelect: () => onSnooze(choices[0][1]) },
          onSnooze && { label: 'Hide until…', onSelect: () => setPicking('snooze') },
          ...more,
        ]}
      >
        {children}
      </ActionMenu>
      {picking && (
        <PickDate title={picking === 'move' ? 'Move it to' : 'Hide it until'} start={picking === 'move' ? date : ''} min={picking === 'snooze' ? choices[0][1] : undefined} onPick={picking === 'move' ? onMove : onSnooze} onClose={() => setPicking('')} />
      )}
    </>
  );
}

// ---- tasks ----

export const tick = (crm, task, done, notify) =>
  attempt(crm.tickTask(task.id, done), notify, ({ next }) => (next ? `Done. The next one is ready for ${shortDay(next.due)}` : done ? 'Done' : 'Back on your list'));

export const Tick = ({ done, label, onChange }) => (
  <button type="button" className={`dayTick${done ? ' on' : ''}`} role="checkbox" aria-checked={done} aria-label={label} onClick={(e) => {
    if (!done) burst(e.currentTarget);
    onChange(!done);
  }}>
    {done ? <CircleCheckBig size={18} /> : <Circle size={18} />}
  </button>
);

export const taskMoves = (crm, task, notify) => ({
  date: task.due,
  onMove: (due) => attempt(crm.moveTask(task.id, { due }), notify, `Moved to ${shortDay(due)}`),
  onSnooze: (snoozedUntil) => attempt(crm.moveTask(task.id, { snoozedUntil }), notify, `Hidden until ${shortDay(snoozedUntil)}. Its date stays the same`),
});

/** How to move a line of the day to another date, or nothing when its date is fixed somewhere else. */
export function mover(x, { crm, notify, onSaveEvent, onMoveItem }) {
  if (x.task) return !x.task.done && taskMoves(crm, x.task, notify).onMove;
  if (x.event) return !x.event.done && !String(x.event.id).startsWith('gcal-') && (async (date) => (await onSaveEvent({ ...x.event, date })) && notify(`Moved to ${shortDay(date)}`));
  return x.item && !x.item.locked && ((date) => onMoveItem(x.item, date));
}

/** How to mark a line of the day as done, or nothing when that's decided in its own window (an answer, a payment…). */
export function finisher(x, { crm, notify, onSaveEvent }) {
  if (x.task) return !x.task.done && (() => tick(crm, x.task, true, notify));
  if (x.event) return !x.event.done && (() => onSaveEvent({ ...x.event, done: true }));
  return null;
}

/** One task in a list: tick it, open it or move it. `drag`: what makes the line draggable. */
export function TaskRow({ task, data, crm, notify, onOpen, withAbout = true, drag }) {
  const bucket = taskBucket(task);
  const about = withAbout && aboutText(task, data);
  const facts = [
    task.due && shortDay(task.due),
    task.repeat && REPEATS.find(([id]) => id === task.repeat)[1].toLowerCase(),
    bucket === 'snoozed' && `hidden until ${shortDay(task.snoozedUntil)}`,
    stepsText(task),
    task.waitingFor && !task.done && `waiting for ${task.waitingWho || task.waitingFor.toLowerCase()}`,
  ].filter(Boolean);
  return (
    <li className={`dayRow${task.done ? ' isDone' : ''}`} {...drag}>
      <Tick done={task.done} label={`Done: ${task.title}`} onChange={(done) => tick(crm, task, done, notify)} />
      <button type="button" className="dayMain" onClick={() => onOpen('task', task)}>
        <b>{task.title}</b>
        {(about || facts.length > 0) && (
          <small className={bucket === 'overdue' ? 'late' : ''}>
            {[about, ...facts].filter(Boolean).join(' · ')}
          </small>
        )}
      </button>
      {task.priority === 'High' && !task.done && <span className="dayFlag">High</span>}
      {!task.done && <MoveMenu label={`Move “${task.title}”`} {...taskMoves(crm, task, notify)} />}
    </li>
  );
}

// ---- what it's about ----

/** Choose the deal or campaign it belongs to, or just a creator and a brand (brandField replaces the brand box). */
export function AboutFields({ value, change, crm, creators, brandField }) {
  const has = (list, id) => id && crm[list].some((r) => r.id === id);
  const chosen = has('campaigns', value.campaignId) ? `campaign:${value.campaignId}` : has('deals', value.dealId) ? `deal:${value.dealId}` : '';
  const named = (r, title) => [title(r), creatorLabel(r, creators)].filter(Boolean).join(' · ');
  const byName = (a, b) => a[1].localeCompare(b[1]);
  const deals = crm.deals.filter((d) => isOpen(d) || d.id === value.dealId).map((d) => [`deal:${d.id}`, named(d, dealTitle)]).sort(byName);
  const campaigns = crm.campaigns.filter((c) => !['Completed', 'Cancelled'].includes(c.status) || c.id === value.campaignId).map((c) => [`campaign:${c.id}`, named(c, campaignTitle)]).sort(byName);
  function choose(id) {
    const [kind, key] = id.split(':');
    if (!kind) return change({ dealId: '', campaignId: '', aboutName: '' });
    return change(linksOf(kind, crm[`${kind}s`].find((r) => r.id === key)));
  }
  return (
    <>
      <label>
        Deal or campaign
        <select value={chosen} onChange={(e) => choose(e.target.value)}>
          <option value="">{value.aboutName && !chosen ? `${value.aboutName} (deleted)` : 'None'}</option>
          {deals.length > 0 && (
            <optgroup label="Deals">
              {deals.map(([id, text]) => (
                <option key={id} value={id}>
                  {text}
                </option>
              ))}
            </optgroup>
          )}
          {campaigns.length > 0 && (
            <optgroup label="Campaigns">
              {campaigns.map(([id, text]) => (
                <option key={id} value={id}>
                  {text}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </label>
      {!chosen && (
        <>
          <CreatorSelect value={value.creatorId} savedName={value.creatorName} creators={creators} empty="No creator" onChange={(creatorId) => change({ creatorId, creatorName: '' })} />
          {brandField || (
            <label>
              Brand
              <select value={value.brandId || ''} onChange={(e) => change({ brandId: e.target.value, brandName: crm.brands.find((b) => b.id === e.target.value)?.name || '' })}>
                <option value="">{!value.brandId && value.brandName ? `${value.brandName} (not in your brands)` : 'No brand'}</option>
                {[...crm.brands].sort((a, b) => a.name.localeCompare(b.name)).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
    </>
  );
}

// ---- the tasks of one record ----

/** Open tasks, emails and approvals of a creator, brand, deal or campaign, and its place in the company's Orvane OS. */
export function RecordDesk({ kind, record, crm, creators, notify, onOpen }) {
  const start = linksOf(kind, record);
  const data = { ...crm, creators };
  const tasks = sortTasks(aboutThis(crm.tasks, kind, record.id).filter((t) => !t.done));
  const asked = aboutThis(crm.approvals, kind, record.id).filter(isWaiting);
  const emails = aboutThis(crm.threads, kind, record.id).filter((t) => inThreadView(t, 'open'));
  const company = companyFor(crm.company, kind, record.id);
  const files = kind === 'creator' ? [] : aboutThis(crm.documents, kind, record.id); // creators have their own Files tab
  return (
    <section className="recordDesk">
      <h3>To do</h3>
      {tasks.length > 0 && (
        <ul className="dayList">
          {tasks.map((t) => (
            <TaskRow key={t.id} task={t} data={data} crm={crm} notify={notify} onOpen={onOpen} withAbout={kind === 'creator' || kind === 'brand'} />
          ))}
        </ul>
      )}
      {(asked.length > 0 || emails.length > 0) && (
        <ul className="recordList">
          {asked.map((a) => (
            <li key={a.id}>
              <div>
                <b>{a.title}</b>
                <small>
                  Waiting for {approver(a, creators) === 'You' ? 'your' : `${approver(a, creators)}’s`} answer{a.requestedOn ? ` since ${shortDay(a.requestedOn)}` : ''}
                </small>
              </div>
              <button type="button" onClick={() => onOpen('approval', a)}>
                Open
              </button>
            </li>
          ))}
          {emails.map((t) => (
            <li key={t.id}>
              <div>
                <b>{t.subject}</b>
                <small>Email · {t.stage}</small>
              </div>
              <button type="button" onClick={() => onOpen('thread', t)}>
                Open
              </button>
            </li>
          ))}
        </ul>
      )}
      {files.length > 0 && (
        <ul className="recordList">
          {files.map((d) => (
            <li key={d.id}>
              <div>
                <b>{d.title}</b>
                <small>{[d.type, d.place && `Saved in ${d.place}`].filter(Boolean).join(' · ')}</small>
                <OutLink href={d.link}>Open</OutLink>
              </div>
              <button type="button" onClick={() => onOpen('document', d)}>
                Edit
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="deskActions">
        <button type="button" onClick={() => onOpen('task', null, start)}>
          <Plus size={14} />
          Add task
        </button>
        <button type="button" onClick={() => onOpen('approval', null, { ...start, requestedOn: today() })}>
          <CheckCheck size={14} />
          Follow an approval
        </button>
        {kind !== 'creator' && (
          <button type="button" onClick={() => onOpen('document', null, { ...start, date: today() })}>
            <Paperclip size={14} />
            Add a file or link
          </button>
        )}
        <button type="button" title="Your notes on the company’s own system. This app isn’t connected to it." onClick={() => onOpen('company', company || null, { kind, recordId: record.id })}>
          <Building size={14} />
          Company’s Orvane OS
        </button>
        {['creator', 'deal'].includes(kind) && (
          <button type="button" title="Your details in the order of the company’s form, to copy" onClick={() => onOpen('prepare', { id: `prepare-${record.id}`, kind, recordId: record.id, name: kind === 'creator' ? fullName(record) : dealTitle(record) })}>
            <ClipboardCopy size={14} />
            Prepare for Orvane OS
          </button>
        )}
        {company && <Badge value={company.status} />}
      </div>
    </section>
  );
}

/** A line to add a task without opening anything. */
export function QuickAdd({ crm, notify }) {
  const [title, setTitle] = useState('');
  const [due, setDue] = useState(today);
  const [priority, setPriority] = useState('');
  const [busy, setBusy] = useState(false);
  async function add(e) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    const saved = await attempt(crm.quickTask({ title, due, priority }), notify, due ? `Added for ${shortDay(due)}` : 'Added, without a date');
    if (saved) {
      setTitle('');
      setPriority('');
    }
    setBusy(false);
  }
  return (
    <form className="panel quickAdd" onSubmit={add}>
      <input aria-label="New task" placeholder="Add a task, then press Enter" value={title} onChange={(e) => setTitle(e.target.value)} />
      <input type="date" aria-label="Date" value={due} onChange={(e) => setDue(e.target.value)} />
      <select aria-label="Priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
        {PRIORITIES.map((p) => (
          <option key={p} value={p}>
            {p || 'Normal'} priority
          </option>
        ))}
      </select>
      <button className="primary" disabled={!title.trim() || busy}>
        <Plus size={15} />
        Add
      </button>
    </form>
  );
}

// ---- lists ----

/** Buttons to choose one view, with how many there are in each. options: [id, label, count]. */
export const Chips = ({ label, value, options, onChange }) => (
  <div className="dayChips" role="group" aria-label={label}>
    {options.map(([id, text, count]) => (
      <button type="button" key={id} aria-pressed={value === id} onClick={() => onChange(id)}>
        {text}
        {count > 0 && <span>{count}</span>}
      </button>
    ))}
  </div>
);

/** Short pages show what matters now; the whole one is a click away. The choice is remembered for My Day and the Overview. */
export const PageLength = ({ short, onShort }) => (
  <div className={`pageLength${short ? '' : ' atTop'}`}>
    <button type="button" className="textButton" onClick={() => onShort(!short)}>
      {short ? <Rows3 size={14} /> : <Rows2 size={14} />} {short ? 'Show the whole page' : 'Back to the short page'}
    </button>
  </div>
);

/** A line to get something out of her head: for today, or for later without a date. */
export function Capture({ crm, notify }) {
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  async function add(due) {
    if (!title.trim() || busy) return;
    setBusy(true);
    if (await attempt(crm.quickTask({ title, due }), notify, due ? 'Added for today' : 'Saved for later, without a date')) setTitle('');
    setBusy(false);
  }
  return (
    <form
      className="panel quickAdd capture"
      onSubmit={(e) => {
        e.preventDefault();
        add(today());
      }}
    >
      <input aria-label="What’s on your mind?" placeholder="What’s on your mind? Write it and let it go" value={title} onChange={(e) => setTitle(e.target.value)} />
      <button className="primary" disabled={!title.trim() || busy}>
        Today
      </button>
      <button type="button" disabled={!title.trim() || busy} onClick={() => add('')}>
        Later
      </button>
    </form>
  );
}

/** A long list, a few at a time. children(items) draws them. */
export function Some({ items, limit = 8, children }) {
  const [all, setAll] = useState(false);
  return (
    <>
      {children(all ? items : items.slice(0, limit))}
      {items.length > limit && (
        <button type="button" className="textButton moreRows" onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show ${items.length - limit} more`}
        </button>
      )}
    </>
  );
}
