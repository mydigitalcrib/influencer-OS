// Inbox: the conversations that matter, each with where it is and what comes next. It isn't connected to Gmail.
import { useState } from 'react';
import { Copy, Mail, Search, WandSparkles } from 'lucide-react';
import { plain } from '../crm/model.js';
import { today } from '../data.js';
import { Badge, Empty, OutLink } from '../talent/parts.jsx';
import { ActionMenu, shortDay } from '../ui.jsx';
import { THREAD_VIEWS, aboutText, facts, inThreadView, sortThreads, taskFrom, threadDue } from './model.js';
import { Chips, attempt } from './parts.jsx';

export default function InboxPage({ data, crm, lib, notify, copy, onOpen, onPrompt }) {
  const [view, setView] = useState('open');
  const [query, setQuery] = useState('');
  const day = today();
  const q = plain(query);
  const found = crm.threads.filter((t) => !q || plain([t.subject, t.sender, t.recipient, t.summary, t.nextAction, t.agencyName, aboutText(t, data)].join(' ')).includes(q));
  const shown = sortThreads(found.filter((t) => inThreadView(t, view)));
  const views = THREAD_VIEWS.map(([id, label]) => [id, label, found.filter((t) => inThreadView(t, id)).length]).filter(([id, , n]) => n || id === 'open' || id === view);
  const review = lib.prompts.find((p) => p.id === 'starter-gmail-inbox-review' && !p.archived);
  return (
    <>
      <div className="dayNote noteRow">
        <p className="help">This page isn’t connected to your Gmail. Add the conversations you want to follow, or ask Claude to read your Gmail and add them.</p>
        {review && (
          <button type="button" onClick={() => onPrompt(review)}>
            <WandSparkles size={14} />
            Prompt to review my inbox
          </button>
        )}
      </div>
      <div className="toolbar panel talentTools">
        <div className="search">
          <Search size={17} />
          <input aria-label="Search emails" placeholder="Search subjects, people, brands…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>
      <Chips label="Which emails" value={view} options={views} onChange={setView} />
      {!shown.length ? (
        <section className="panel">
          <Empty icon={Mail} title={crm.threads.length ? 'Nothing here' : 'No emails yet'}>
            <p>{crm.threads.length ? 'Try another view or search.' : 'Add a conversation to remember who has to answer, and when to follow up.'}</p>
          </Empty>
        </section>
      ) : (
        <section className="panel requests">
          <ul className="recordList wrapList">
            {shown.map((t) => (
              <li key={t.id}>
                <div>
                  <button type="button" className="dayMain" onClick={() => onOpen('thread', t)}>
                    <b>{t.subject}</b>
                    <small>{facts(t.sender, aboutText(t, data), t.lastEmail && `last email ${shortDay(t.lastEmail)}`)}</small>
                  </button>
                  {t.nextAction && <p>Next: {t.nextAction}</p>}
                  {t.followUp && <small className={threadDue(t, day) ? 'stopText' : ''}>Follow up {shortDay(t.followUp)}</small>}
                  <span className="threadTags">
                    <Badge value={t.stage} />
                    {t.urgent && <span className="dayFlag">Urgent</span>}
                    {t.draft !== 'No draft' ? <small>{t.draft === 'Sent' ? 'You marked the reply as sent' : 'You marked a draft in Gmail'}</small> : t.suggestion.trim() && <small>Suggested reply saved here, not in Gmail</small>}
                  </span>
                  <OutLink href={t.gmailUrl}>Open in Gmail</OutLink>
                </div>
                {t.suggestion.trim() && (
                  <button type="button" onClick={() => copy(t.suggestion, 'Suggested reply copied. Paste it in Gmail')}>
                    <Copy size={13} />
                    Copy reply
                  </button>
                )}
                <ActionMenu
                  label={`More for “${t.subject}”`}
                  items={[
                    { label: 'Open', onSelect: () => onOpen('thread', t) },
                    { label: 'Add a task', onSelect: () => onOpen('task', null, taskFrom(t)) },
                    { label: t.urgent ? 'Not urgent' : 'Mark as urgent', onSelect: () => attempt(crm.patchThread(t.id, { urgent: !t.urgent }), notify) },
                    { label: t.archived ? 'Move back to the inbox' : 'Archive here', onSelect: () => attempt(crm.patchThread(t.id, { archived: !t.archived }), notify, t.archived ? 'Back in your inbox' : 'Archived here. Gmail doesn’t change') },
                  ]}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
