// Reminds Isabelle which deals still have to be typed into the company's Orvane OS. This app isn't connected to it, so a deal
// only counts as entered when she says so.
import { useMemo } from 'react';
import { ArrowRight, Building, CircleCheckBig, ClipboardCopy } from 'lucide-react';
import { confirmUpdated } from '../corporate/UpdateCenter.jsx';
import { DONE, SKIPPED, updatesList } from '../corporate/updates.js';
import { Some } from '../daily/parts.jsx';
import { plural, shortDay } from '../data.js';

/** data: every list, with creators. onOpen('prepare', …) shows what to copy; onAll opens the whole list in Tasks. */
export default function InOrvaneOs({ data, crm, day, notify, onOpen, onAll }) {
  const list = useMemo(() => updatesList(data, day).filter((u) => u.kind !== 'creator'), [data, day]);
  const open = list.filter((u) => u.open);
  const done = list.filter((u) => u.status === DONE).length;
  const aside = list.filter((u) => u.status === SKIPPED).length; // never called entered: she only put them away
  if (!list.length) return null;
  return (
    <section className="panel requests" aria-label="Deals in the company’s Orvane OS">
      <div className="dayHead">
        <h2>
          {open.length || aside ? <Building size={16} aria-hidden="true" /> : <CircleCheckBig size={16} aria-hidden="true" />} {open.length ? `${plural(open.length, 'thing')} to enter in Orvane OS` : aside ? 'Nothing new to enter in Orvane OS' : 'Everything is entered in Orvane OS'}
        </h2>
        <button type="button" onClick={onAll}>
          All updates <ArrowRight size={14} />
        </button>
      </div>
      <p className="help">
        {done > 0 && `${done} marked as entered. `}
        {aside > 0 && `${aside} put aside, not marked as entered. `}
        Orvane OS is where the money is really kept. Enter each deal there, then mark it here.
      </p>
      {open.length > 0 && (
        <Some items={open} limit={4}>
          {(some) => (
            <ul className="recordList wrapList">
              {some.map((u) => (
                <li key={u.id}>
                  <div>
                    <b>{u.name}</b>
                    <small>{u.action}</small>
                    {u.late && <small className="warnText">{`Waiting since ${shortDay(u.createdOn)}`}</small>}
                  </div>
                  <div className="rowActions">
                    {u.kind === 'deal' && (
                      <button type="button" onClick={() => onOpen('prepare', { id: u.id, update: u })}>
                        <ClipboardCopy size={13} /> Prepare
                      </button>
                    )}
                    <button type="button" onClick={() => confirmUpdated(u, crm, notify)}>
                      It’s entered
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Some>
      )}
    </section>
  );
}
