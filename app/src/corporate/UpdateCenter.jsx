// What still has to be typed by hand into the company's Orvane OS. The list makes itself from what changes here.
import { useMemo, useState } from 'react';
import { Building, ClipboardCopy, Plus, Settings2 } from 'lucide-react';
import { shortDay, today } from '../data.js';
import { Chips, Some } from '../daily/parts.jsx';
import { Badge, Empty } from '../talent/parts.jsx';
import { ask, Window } from '../ui.jsx';
import { DONE, SKIPPED, TRIGGERS, UPDATE_KINDS, triggerOn, updatesList } from './updates.js';
import { corporateSettings } from './model.js';

const VIEWS = [
  ['open', 'To update', (u) => u.open],
  ['ready', 'Ready to enter', (u) => u.status === 'Ready to enter'],
  ['missing', 'Missing information', (u) => u.status === 'Missing information'],
  ['late', 'Overdue', (u) => u.late],
  ['done', 'Updated', (u) => u.status === DONE],
  ['skipped', 'Not applicable', (u) => u.status === SKIPPED],
];

/** Asks whether she really did it there, then notes it. Resolves to whether it was saved. */
export async function confirmUpdated(update, crm, notify) {
  const answer = await ask({
    title: 'Did you update it in the company’s Orvane OS?',
    body: <p>{`“${update.action}” for ${update.name}. This app isn’t connected to it, so only you can confirm it.`}</p>,
    actions: [{ value: 'yes', label: 'Yes, it’s updated', tone: 'primary' }],
  });
  if (!answer) return false;
  try {
    await crm.saveUpdate({ ...update, status: DONE, doneOn: today() });
    notify('Noted as updated by you');
    return true;
  } catch (err) {
    notify(err.message);
    return false;
  }
}

export default function UpdateCenter({ data, crm, notify, onOpen, start = 'open' }) {
  const [view, setView] = useState(start);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const all = useMemo(() => updatesList(data), [data]);
  const shown = all.filter(VIEWS.find(([id]) => id === view)[2]);
  return (
    <>
      <p className="help dayNote">Worked out from what changes here. This app isn’t connected to the company’s system: you type it there, then mark it as updated.</p>
      <div className="updateBar">
        <Chips label="Which updates" value={view} options={VIEWS.map(([id, label, test]) => [id, label, all.filter(test).length])} onChange={setView} />
        <div className="deskActions">
          <button type="button" onClick={() => onOpen('update', null, { createdOn: today() })}>
            <Plus size={14} /> Add one
          </button>
          <button type="button" onClick={() => setSettingsOpen(true)}>
            <Settings2 size={14} /> What to remind me of
          </button>
        </div>
      </div>
      <section className="panel requests">
        {shown.length ? (
          <Some items={shown} limit={30}>
            {(some) => (
              <ul className="recordList wrapList">
                {some.map((u) => (
                  <li key={u.id}>
                    <div>
                      <b>
                        {u.name} <span>· {UPDATE_KINDS[u.kind]}</span>
                      </b>
                      <p>{u.action}</p>
                      <small>{[u.reason, u.destination].filter(Boolean).join(' · ')}</small>
                      <small className={u.late ? 'warnText' : ''}>
                        {u.status === DONE ? `You updated it on ${shortDay(u.doneOn)}` : [u.createdOn && `Since ${shortDay(u.createdOn)}`, u.late && 'overdue', u.priority && `${u.priority} priority`].filter(Boolean).join(' · ')}
                      </small>
                    </div>
                    <Badge value={u.status} />
                    <div className="rowActions">
                      {u.open && u.kind !== 'campaign' && (
                        <button type="button" onClick={() => onOpen('prepare', { id: u.id, update: u })}>
                          <ClipboardCopy size={13} /> Prepare
                        </button>
                      )}
                      {u.open && (
                        <button type="button" onClick={() => confirmUpdated(u, crm, notify)}>
                          Updated
                        </button>
                      )}
                      <button type="button" onClick={() => onOpen('update', { ...u, status: u.said })}>
                        Open
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Some>
        ) : (
          <Empty icon={Building} title={view === 'open' ? 'Nothing left to update' : 'Nothing here'}>
            <p>{view === 'open' ? 'When a creator replies or signs, or a deal moves, it shows here.' : 'Choose another list above.'}</p>
          </Empty>
        )}
      </section>
      {settingsOpen && <Reminders crm={crm} notify={notify} onClose={() => setSettingsOpen(false)} />}
    </>
  );
}

function Reminders({ crm, notify, onClose }) {
  const [on, setOn] = useState(() => Object.fromEntries(TRIGGERS.map(([id]) => [id, triggerOn(id, crm.settings)])));
  const [days, setDays] = useState(corporateSettings(crm.settings).remindAfter);
  const [error, setError] = useState('');
  const group = (verified) =>
    TRIGGERS.filter((t) => t[2] === verified).map(([id, label, , source]) => (
      <label key={id} className="checkRow">
        <input type="checkbox" checked={on[id]} onChange={(e) => setOn({ ...on, [id]: e.target.checked })} />
        <span>
          {label}
          {source && <small>{source.replace('Orvane Academy · ', '')}</small>}
        </span>
      </label>
    ));
  return (
    <Window eyebrow="CORPORATE ORVANE OS" title="What to remind me of" className="recordWindow" onClose={onClose}>
      <form
        className="stackForm"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await crm.saveCorporateSettings({ triggers: on, remindAfter: days });
            notify('Saved');
            onClose();
          } catch (err) {
            setError(err.message);
          }
        }}
      >
        <fieldset className="checkList">
          <legend>The handbook says these go in Orvane OS</legend>
          {group(true)}
        </fieldset>
        <fieldset className="checkList">
          <legend>Not confirmed by the handbook. Ask management before relying on them</legend>
          {group(false)}
        </fieldset>
        <label>
          Call it overdue after this many days (0 = never)
          <input type="number" min={0} max={365} value={days} onChange={(e) => setDays(e.target.value)} />
        </label>
        {error && (
          <p className="saveError" role="alert">
            {error}
          </p>
        )}
        <div className="questionActions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary">Save</button>
        </div>
      </form>
    </Window>
  );
}

