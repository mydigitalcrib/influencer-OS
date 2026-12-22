// Tasks, and what still has to be updated by hand in the company's own Orvane OS.
import { useMemo, useState } from 'react';
import { Building, ListTodo, Search } from 'lucide-react';
import { plain } from '../crm/model.js';
import { plural, today } from '../data.js';
import { Badge, Empty, OutLink } from '../talent/parts.jsx';
import { Segmented, shortDay } from '../ui.jsx';
import UpdateCenter from '../corporate/UpdateCenter.jsx';
import { updatesList } from '../corporate/updates.js';
import { COMPANY_KINDS, COMPANY_STATUS, aboutText, companyMissing, companyName, companyPending, companyRecord, sortTasks, taskBucket } from './model.js';
import NoteBoard from './NoteBoard.jsx';
import { Chips, QuickAdd, Some, TaskRow, attempt } from './parts.jsx';

const BUCKETS = [
  ['overdue', 'Overdue'],
  ['today', 'Today'],
  ['upcoming', 'Coming up'],
  ['undated', 'No date'],
  ['waiting', 'Waiting for someone'],
  ['snoozed', 'Hidden for now'],
];

export default function TasksPage({ data, crm, notify, onOpen, start = '', taskView, onTaskView, onFocus }) {
  const [tab, setTab] = useState(start ? 'company' : 'tasks');
  const pending = useMemo(() => updatesList(data).filter((u) => u.open).length + companyPending(data).length, [data]);
  return (
    <>
      <div className="dayTabs">
        <Segmented
          label="What to show"
          value={tab}
          options={[
            ['tasks', 'My tasks', ListTodo],
            ['company', pending ? `Company’s Orvane OS (${pending})` : 'Company’s Orvane OS', Building],
          ]}
          onChange={setTab}
        />
      </div>
      {tab === 'tasks' ? <MyTasks data={data} crm={crm} notify={notify} onOpen={onOpen} taskView={taskView} onTaskView={onTaskView} onFocus={onFocus} /> : (
        <>
          <UpdateCenter data={data} crm={crm} notify={notify} onOpen={onOpen} start={start || 'open'} />
          <CompanyList data={data} onOpen={onOpen} />
        </>
      )}
    </>
  );
}

function MyTasks({ data, crm, notify, onOpen, taskView, onTaskView, onFocus }) {
  const [view, setView] = useState(taskView === 'open' ? 'open' : 'notes');
  function show(id) {
    setView(id);
    if (['notes', 'open'].includes(id)) onTaskView(id); // the way she likes to see them is remembered
    if (id === 'notes') {
      setQuery('');
      setPriority('');
    }
  }
  const [query, setQuery] = useState('');
  const [priority, setPriority] = useState('');
  const day = today();
  const q = plain(query);
  const found = useMemo(
    () => crm.tasks.filter((t) => (!priority || t.priority === priority) && (!q || plain([t.title, t.notes, t.waitingWho, aboutText(t, data), ...t.steps.map((s) => s.text)].join(' ')).includes(q))),
    [crm.tasks, data, priority, q],
  );
  const open = sortTasks(found.filter((t) => !t.done));
  const done = found.filter((t) => t.done).sort((a, b) => b.doneAt.localeCompare(a.doneAt));
  const repeating = open.filter((t) => t.repeat);
  const groups = ({
    notes: [],
    open: BUCKETS.map(([id, label]) => [id, label, open.filter((t) => taskBucket(t, day) === id)]),
    repeating: [['repeating', 'Repeating', repeating]],
    done: [['done', 'Done', done]],
  })[view].filter(([, , items]) => items.length);
  return (
    <>
      <QuickAdd crm={crm} notify={notify} />
      <Chips
        label="Which tasks"
        value={view}
        options={[
          ['notes', 'Notes'],
          ['open', 'List', open.length],
          ['repeating', 'Repeating', repeating.length],
          ['done', 'Done', done.length],
        ]}
        onChange={show}
      />
      {view === 'notes' && open.length > 0 && <NoteBoard data={data} crm={crm} notify={notify} onOpen={onOpen} onFocus={onFocus} onHidden={() => show('open')} />}
      {view !== 'notes' && <div className="toolbar panel talentTools">
        <div className="search">
          <Search size={17} />
          <input aria-label="Search tasks" placeholder="Search tasks, people, brands…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select aria-label="Filter by priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="">Any priority</option>
          {['High', 'Medium', 'Low'].map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </div>}
      {!groups.length && !(view === 'notes' && open.length > 0) && (
        <section className="panel">
          <Empty icon={ListTodo} title={crm.tasks.length ? 'Nothing here' : 'No tasks yet'}>
            <p>{crm.tasks.length ? 'Try another search or view.' : 'Write one above, or add it from a deal, brand, creator or email so it stays linked.'}</p>
          </Empty>
        </section>
      )}
      {groups.map(([id, label, items]) => (
        <section key={id} className="panel dayGroup" aria-label={label}>
          <div className="dayHead">
            <h2>
              {label} <span>{items.length}</span>
            </h2>
            {id === 'overdue' && !q && !priority && (
              <button type="button" onClick={() => attempt(crm.carryForward(), notify, (n) => `${plural(n, 'task')} moved to today`)}>
                Move to today
              </button>
            )}
          </div>
          <Some items={items} limit={25}>
            {(some) => (
              <ul className="dayList">
                {some.map((t) => (
                  <TaskRow key={t.id} task={t} data={data} crm={crm} notify={notify} onOpen={onOpen} />
                ))}
              </ul>
            )}
          </Some>
        </section>
      ))}
    </>
  );
}

function CompanyList({ data, onOpen }) {
  const [show, setShow] = useState('pending');
  const list = [...data.company].sort((a, b) => COMPANY_STATUS.indexOf(a.status) - COMPANY_STATUS.indexOf(b.status) || a.name.localeCompare(b.name));
  const pending = companyPending(data);
  const missing = companyMissing(data);
  const shown = show === 'pending' ? list.filter((x) => pending.includes(x)) : list;
  return (
    <>
      <h2 className="sectionTitle">Records you follow</h2>
      <p className="help dayNote">Your own notes on single records: their link, their number there and what’s pending.</p>
      <Chips
        label="Which records"
        value={show}
        options={[
          ['pending', 'Still to update', pending.length],
          ['all', 'All', list.length],
        ]}
        onChange={setShow}
      />
      {shown.length ? (
        <section className="panel requests">
          <ul className="recordList wrapList">
            {shown.map((x) => {
              const record = companyRecord(x, data);
              return (
                <li key={x.id}>
                  <div>
                    <b>
                      {record ? companyName(x.kind, record) : `${x.name} (deleted)`} <span>· {COMPANY_KINDS[x.kind]}</span>
                    </b>
                    <small>{[x.pending, x.confirmedOn ? `Last updated there ${shortDay(x.confirmedOn)}` : 'No update noted', x.companyId].filter(Boolean).join(' · ')}</small>
                    <OutLink href={x.url}>Open the official record</OutLink>
                  </div>
                  <Badge value={x.status} />
                  <button type="button" onClick={() => onOpen('company', x)}>
                    Open
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <section className="panel">
          <Empty icon={Building} title={list.length ? 'Nothing left to update' : 'Nothing here yet'}>
            <p>{list.length ? 'Choose “All” to see the rest.' : 'Open a creator, deal, brand or campaign and press “Company’s Orvane OS” to note what has to change there.'}</p>
          </Empty>
        </section>
      )}
      {missing.length > 0 && (
        <section className="panel requests">
          <h2>Not checked yet</h2>
          <p className="help">Creators on your roster and signed deals you haven’t noted here.</p>
          <Some items={missing}>
            {(some) => (
              <ul className="recordList wrapList">
                {some.map(([kind, r]) => (
                  <li key={kind + r.id}>
                    <div>
                      <b>
                        {companyName(kind, r)} <span>· {COMPANY_KINDS[kind]}</span>
                      </b>
                    </div>
                    <button type="button" onClick={() => onOpen('company', null, { kind, recordId: r.id })}>
                      Add status
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Some>
        </section>
      )}
    </>
  );
}
