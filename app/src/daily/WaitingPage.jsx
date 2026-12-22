// Waiting For: everything that depends on someone else, worked out from your records.
import { useMemo, useState } from 'react';
import CandleShelf from './CandleShelf.jsx';
import { flashRow } from '../motion.jsx';
import { Hourglass, Search } from 'lucide-react';
import { plain } from '../crm/model.js';
import { plural, today } from '../data.js';
import { Empty } from '../talent/parts.jsx';
import { shortDay } from '../ui.jsx';
import { WAIT_FOR, waitingList } from './model.js';
import { Chips, MoveMenu, attempt } from './parts.jsx';

export default function WaitingPage({ data, crm, lib, notify, onOpen, onPrompt, onMoveFollowUp }) {
  const [kind, setKind] = useState('');
  const [query, setQuery] = useState('');
  const day = today();
  const list = useMemo(() => waitingList(data, day), [data, day]);
  const q = plain(query);
  const found = list.filter((x) => !q || plain([x.what, x.who, x.about, x.kind].join(' ')).includes(q));
  const shown = found.filter((x) => !kind || x.kind === kind);
  const write = lib.prompts.find((p) => p.id === 'starter-follow-up' && !p.archived);

  /** The reminder is the record's own follow-up date, so My Day, the calendar and that page all agree. */
  function remind({ open: [what, r] }) {
    if (what === 'creator') return (date) => onMoveFollowUp(r.id, date);
    const save = {
      task: (due) => crm.moveTask(r.id, { due }),
      approval: (nextFollowUp) => crm.patchApproval(r.id, { nextFollowUp }),
      thread: (followUp) => crm.patchThread(r.id, { followUp }),
      deal: (nextFollowUp) => crm.patchDeal(r.id, { nextFollowUp }),
      outreach: (nextFollowUp) => crm.patchOutreach(r.id, { nextFollowUp }),
      payment: (nextFollowUp) => crm.patchPayment(r.id, { nextFollowUp }),
    }[what];
    return save && ((date) => attempt(save(date), notify, `You’ll be reminded ${shortDay(date)}`));
  }
  function promptFor([what, r]) {
    const deal = what === 'deal' ? r : crm.deals.find((d) => d.id === r.dealId);
    onPrompt(write, { creatorId: what === 'creator' ? r.id : r.creatorId || deal?.creatorId, brandName: r.brandName || deal?.brandName, deal });
  }

  return (
    <>
      <div className="toolbar panel talentTools">
        <div className="search">
          <Search size={17} />
          <input aria-label="Search what you’re waiting for" placeholder="Search people, brands, what’s pending…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>
      <Chips label="Waiting for" value={kind} options={[['', 'Everything', found.length], ...WAIT_FOR.map((k) => [k, k, found.filter((x) => x.kind === k).length]).filter(([k, , n]) => n || k === kind)]} onChange={setKind} />
      <CandleShelf items={shown} onPick={(x) => flashRow(document.getElementById(`wait-${x.id}`))} />
      {!shown.length ? (
        <section className="panel">
          <Empty icon={Hourglass} title={list.length ? 'Nothing here' : 'You’re not waiting for anyone'}>
            <p>{list.length ? 'Try another search.' : 'Pitches without an answer, approvals, contracts and payments show here by themselves. For anything else, add it yourself.'}</p>
          </Empty>
        </section>
      ) : (
        <section className="panel requests">
          <ul className="recordList wrapList">
            {shown.map((x) => {
              const move = remind(x);
              return (
                <li key={x.id} id={`wait-${x.id}`}>
                  <div>
                    <button type="button" className="dayMain" onClick={() => onOpen(...x.open)}>
                      <b>
                        {x.what} {x.who && <span>· {x.who}</span>}
                      </b>
                      <small>{x.about && x.about !== x.who ? `${x.kind} · ${x.about}` : x.kind}</small>
                    </button>
                    {x.next && <p>Next: {x.next}</p>}
                    <small className={x.late ? 'stopText' : ''}>
                      {x.days === null ? 'No start date noted' : x.days ? `Waiting ${plural(x.days, 'day')}, since ${shortDay(x.since)}` : 'Since today'}
                      {' · '}
                      {x.remind ? `${x.isDue ? 'Due' : 'Reminder'} ${shortDay(x.remind)}` : 'No reminder'}
                    </small>
                  </div>
                  {x.priority === 'High' && <span className="dayFlag">High</span>}
                  {write && (
                    <button type="button" onClick={() => promptFor(x.open)}>
                      Write a follow-up
                    </button>
                  )}
                  {move && <MoveMenu label={`Remind me about “${x.what}”`} date={x.remind} onMove={move} />}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
