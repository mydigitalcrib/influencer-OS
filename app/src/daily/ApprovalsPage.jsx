// Approvals: what needs a yes, from whom, and what they answered. Silence never counts as an answer.
import { useState } from 'react';
import { CheckCheck, Search } from 'lucide-react';
import { plain } from '../crm/model.js';
import { today } from '../data.js';
import { Badge, Empty, OutLink } from '../talent/parts.jsx';
import { shortDay } from '../ui.jsx';
import { aboutText, approvalLate, approver, facts, isWaiting, untracked } from './model.js';
import { Chips, MoveMenu, Some, attempt } from './parts.jsx';

const VIEWS = [
  ['waiting', 'Waiting', isWaiting],
  ['late', 'Late', (a) => approvalLate(a)],
  ['mine', 'For me to decide', (a) => isWaiting(a) && a.from === 'Me'],
  ['decided', 'Answered', (a) => !isWaiting(a)],
  ['all', 'All', () => true],
];
/** Late first, then by deadline; answered ones by date, the newest first. */
const order = (day) => (a, b) =>
  Number(approvalLate(b, day)) - Number(approvalLate(a, day)) ||
  Number(isWaiting(b)) - Number(isWaiting(a)) ||
  (isWaiting(a) ? (a.deadline || '9').localeCompare(b.deadline || '9') : b.decidedOn.localeCompare(a.decidedOn));

export default function ApprovalsPage({ data, crm, creators, notify, onOpen }) {
  const [view, setView] = useState('waiting');
  const [query, setQuery] = useState('');
  const day = today();
  const q = plain(query);
  const found = crm.approvals.filter((a) => !q || plain([a.title, a.type, approver(a, creators), a.info, a.decision, aboutText(a, data)].join(' ')).includes(q));
  const shown = found.filter(VIEWS.find(([id]) => id === view)[2]).sort(order(day));
  const others = untracked(data, day);
  return (
    <>
      <div className="toolbar panel talentTools">
        <div className="search">
          <Search size={17} />
          <input aria-label="Search approvals" placeholder="Search approvals, people, brands…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>
      <Chips label="Which approvals" value={view} options={VIEWS.map(([id, label, test]) => [id, label, found.filter(test).length])} onChange={setView} />
      {!shown.length ? (
        <section className="panel">
          <Empty icon={CheckCheck} title={crm.approvals.length ? 'Nothing here' : 'No approvals yet'}>
            <p>{crm.approvals.length ? 'Try another view or search.' : 'Add one when you ask a creator, a manager or a brand for a yes.'}</p>
          </Empty>
        </section>
      ) : (
        <section className="panel requests">
          <ul className="recordList wrapList">
            {shown.map((a) => {
              const open = isWaiting(a);
              const dates = open ? [a.deadline && `Answer needed by ${shortDay(a.deadline)}`, a.nextFollowUp && `Ask again ${shortDay(a.nextFollowUp)}`] : [a.decidedOn && `Answered ${shortDay(a.decidedOn)}`];
              return (
                <li key={a.id}>
                  <div>
                    <button type="button" className="dayMain" onClick={() => onOpen('approval', a)}>
                      <b>{a.title}</b>
                      <small>{facts(approver(a, creators), a.type, aboutText(a, data), a.requestedOn && `asked ${shortDay(a.requestedOn)}`)}</small>
                    </button>
                    {!open && a.decision && <p>{a.decision}</p>}
                    {dates.some(Boolean) && <small className={approvalLate(a, day) ? 'stopText' : ''}>{dates.filter(Boolean).join(' · ')}</small>}
                    <OutLink href={a.link}>Open the message</OutLink>
                  </div>
                  <Badge value={a.status} />
                  <button type="button" onClick={() => onOpen('approval', a)}>
                    {open ? 'Add the answer' : 'Open'}
                  </button>
                  {open && a.from !== 'Me' && (
                    <MoveMenu
                      label={`Ask again about “${a.title}”`}
                      date={a.nextFollowUp}
                      onMove={(nextFollowUp) => attempt(crm.patchApproval(a.id, { nextFollowUp }), notify, `You’ll be reminded to ask again ${shortDay(nextFollowUp)}`)}
                      more={[{ label: 'I asked again today', onSelect: () => attempt(crm.patchApproval(a.id, { lastFollowUp: day }), notify, 'Noted') }]}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {others.length > 0 && view === 'waiting' && (
        <section className="panel requests">
          <h2>Also waiting for a yes</h2>
          <p className="help">From your deals, content and creators. Answer them there, or follow one here to add a deadline and reminders.</p>
          <Some items={others}>
            {(some) => (
              <ul className="recordList wrapList">
                {some.map((x) => (
                  <li key={x.id}>
                    <div>
                      <b>{x.what}</b>
                      <small>{facts(x.who, x.about)}</small>
                    </div>
                    {x.start && (
                      <button type="button" onClick={() => onOpen('approval', null, x.start)}>
                        Follow it here
                      </button>
                    )}
                    <button type="button" onClick={() => onOpen(...x.open)}>
                      Open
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
