// Brand Outreach: every conversation with a brand by stage, with targets and follow-ups. Emails are always sent by hand.
import { useState } from 'react';
import { Columns3, Layers, Rows3, Search, Send, Settings2 } from 'lucide-react';
import Tile from '../alive/Tile.jsx';
import Board, { StageSelect } from '../Board.jsx';
import { plural, today } from '../data.js';
import { Empty, RecordWindow } from '../talent/parts.jsx';
import { Segmented, shortDay } from '../ui.jsx';
import { OUTREACH_OVER, OUTREACH_STAGES, WAITING, contactName, creatorLabel, followUpStop, letterRack, outreachDue, outreachSettings, outreachTurns, plain, sentCounts } from './model.js';
import { confirmOutreach } from './parts.jsx';
import LetterRack from './LetterRack.jsx';
import OutreachDeck from './OutreachDeck.jsx';

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SHOW = [
  ['active', 'In progress'],
  ['due', 'Follow-up due'],
  ['waiting', 'Waiting for a reply'],
  ['over', 'Finished'],
  ['all', 'All'],
];

/** Asks what needs asking, then moves it. Returns what was saved, or nothing. */
export async function moveOutreach(crm, outreach, stage, notify, onOpen) {
  if (outreach.stage === stage) return;
  if (stage === 'Converted to deal') {
    const deal = await crm.dealFromOutreach(outreach.id).catch((err) => notify(err.message, 8000));
    if (deal) onOpen('deal', deal);
    return;
  }
  const answer = await confirmOutreach(outreach, stage);
  if (!answer) return;
  try {
    const next = await crm.moveOutreach(outreach.id, stage, answer);
    notify(`${next.brandName} moved to ${stage}${next.nextFollowUp ? `. Follow up on ${shortDay(next.nextFollowUp)}` : ''}`, 6000);
    return next;
  } catch (err) {
    notify(err.message, 8000);
  }
}

export default function OutreachPage({ crm, creators, requests, prefs, onPrefs, notify, onOpen }) {
  const [query, setQuery] = useState('');
  const [creatorId, setCreatorId] = useState('');
  const [show, setShow] = useState('active');
  const [showEmpty, setShowEmpty] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [holeId, setHoleId] = useState('');
  const [deck, setDeck] = useState(null);
  const settings = outreachSettings(crm.settings);
  const counts = sentCounts(crm.outreach);
  const asTable = prefs.outreachView === 'table';
  const day = today();
  const contactOf = new Map(crm.contacts.map((c) => [c.id, c]));
  const within = {
    active: (o) => !OUTREACH_OVER.includes(o.stage),
    due: (o) => outreachDue(o, crm, day),
    waiting: (o) => WAITING.includes(o.stage),
    over: (o) => OUTREACH_OVER.includes(o.stage),
    all: () => true,
  };
  const q = plain(query);
  const rack = letterRack(crm.outreach.filter((o) => !creatorId || o.creatorId === creatorId), crm, day);
  const hole = rack.find((h) => h.id === holeId && h.letters.length);
  const inHole = hole && new Set(hole.letters);
  const shown = crm.outreach.filter(
    (o) =>
      (inHole ? inHole.has(o) : within[show](o)) &&
      (!creatorId || o.creatorId === creatorId) &&
      (!q || plain([o.brandName, o.agencyName, creatorLabel(o, creators), o.concept, o.subject, o.notes, contactOf.has(o.contactId) && contactName(contactOf.get(o.contactId))].filter(Boolean).join(' ')).includes(q)),
  );
  const people = [...new Map(crm.outreach.filter((o) => o.creatorId).map((o) => [o.creatorId, creatorLabel(o, creators)]))].sort((a, b) => a[1].localeCompare(b[1]));
  const move = (o, stage) => moveOutreach(crm, o, stage, notify, onOpen);
  const turns = outreachTurns(shown);
  const later = (o, date) =>
    crm.patchOutreach(o.id, { nextFollowUp: date }).then(
      (next) => notify(`${next.brandName}: follow up on ${shortDay(date)}`) || next,
      (err) => void notify(err.message, 8000),
    );
  const followUp = (o) => {
    if (!o.nextFollowUp) return null;
    const stopped = followUpStop(o, crm);
    if (stopped) return <small>{stopped}</small>;
    return (
      <small className={o.nextFollowUp <= day ? 'warnText' : ''}>
        {o.nextFollowUp <= day ? 'Follow-up due' : 'Follow up'} {shortDay(o.nextFollowUp)}
      </small>
    );
  };
  const target = (label, sent, goal) => (
    <div>
      <small>{label}</small>
      <b>
        {sent}
        {goal > 0 && <span> of {goal}</span>}
      </b>
      {goal > 0 && (
        <div className="progress" role="img" aria-label={`${sent} of ${goal}`}>
          <i style={{ width: `${Math.min(100, (sent / goal) * 100)}%` }} />
        </div>
      )}
    </div>
  );

  return (
    <>
      <section className="panel targets" aria-label="Emails sent">
        {target('Sent today', counts.day, settings.day)}
        {target('This week', counts.week, settings.week)}
        {target('This month', counts.month, settings.month)}
        <div>
          <small>Follow-ups due</small>
          <b>{crm.outreach.filter((o) => outreachDue(o, crm, day)).length}</b>
        </div>
        <button type="button" onClick={() => setPlanning(true)}>
          <Settings2 size={14} />
          Targets & follow-ups
        </button>
      </section>

      {requests.length > 0 && (
        <section className="panel requests">
          <h2>Asked for in My calendar</h2>
          <p className="help">Your calendar item stays. Following it here adds the pitch, dates and follow-ups.</p>
          <ul className="recordList">
            {requests.slice(0, 6).map((e) => (
              <li key={e.id}>
                <div>
                  <b>
                    {e.brand} <span>· {e.creatorName}</span>
                  </b>
                  <small>
                    {shortDay(e.date)} · {e.status}
                  </small>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    crm.outreachFromEvent(e.id).then(
                      (o) => onOpen('outreach', o),
                      (err) => notify(err.message, 8000),
                    )
                  }
                >
                  Follow it here
                </button>
              </li>
            ))}
          </ul>
          {requests.length > 6 && <p className="help">And {requests.length - 6} more, as you work through these.</p>}
        </section>
      )}

      <LetterRack rack={rack} open={hole?.id || ''} contactOf={contactOf} creators={creators} onHole={(id) => setHoleId(id === holeId ? '' : id)} onLetter={(o) => onOpen('outreach', o)} onMove={later} />

      <div className="toolbar panel talentTools">
        <div className="search">
          <Search size={17} />
          <input aria-label="Search outreach" placeholder="Search brands, creators, notes…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select aria-label="Which ones" value={show} onChange={(e) => (setHoleId(''), setShow(e.target.value))}>
          {SHOW.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        {people.length > 0 && (
          <select aria-label="Filter by creator" value={creatorId} onChange={(e) => setCreatorId(e.target.value)}>
            <option value="">All creators</option>
            {people.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
        {turns.length > 1 && (
          <button type="button" className="primary" onClick={() => setDeck(turns.map((o) => o.id))}>
            <Layers size={14} /> One at a time
          </button>
        )}
        {!asTable && (
          <button type="button" aria-pressed={showEmpty} onClick={() => setShowEmpty(!showEmpty)}>
            {showEmpty ? 'Hide empty stages' : 'Show all stages'}
          </button>
        )}
        <Segmented
          label="View"
          value={asTable ? 'table' : 'board'}
          options={[
            ['board', 'Board', Columns3],
            ['table', 'Table', Rows3],
          ]}
          onChange={(outreachView) => onPrefs({ outreachView })}
        />
      </div>

      {!shown.length && (
        <section className="panel">
          <Empty icon={Send} title={crm.outreach.length ? 'Nothing matches' : 'No outreach yet'}>
            <p>{crm.outreach.length ? 'Try another search, or choose “All”.' : 'Add the first brand you want to write to for one of your creators.'}</p>
          </Empty>
        </section>
      )}
      {shown.length > 0 && !asTable && (
        <Board
          stages={OUTREACH_STAGES}
          items={shown}
          stageOf={(o) => o.stage}
          nameOf={(o) => o.brandName}
          showEmpty={showEmpty}
          onMove={move}
          onOpen={(o) => onOpen('outreach', o)}
          card={(o) => (
            <>
              <Tile name={o.brandName} />
              <span>
                <b>{o.brandName}</b>
                <small>{[creatorLabel(o, creators) || 'No creator yet', o.direction === 'Inbound' && 'Inbound', o.priority === 'High' && 'High priority'].filter(Boolean).join(' · ')}</small>
                {followUp(o)}
              </span>
            </>
          )}
        />
      )}
      {shown.length > 0 && asTable && (
        <section className="panel database">
          <div className="resultcount">{plural(shown.length, 'conversation')}</div>
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>BRAND</th>
                  <th>CREATOR</th>
                  <th>STAGE</th>
                  <th>CONTACT</th>
                  <th>SENT</th>
                  <th>FOLLOW-UP</th>
                </tr>
              </thead>
              <tbody>
                {[...shown]
                  .sort((a, b) => (a.nextFollowUp || '9').localeCompare(b.nextFollowUp || '9') || a.brandName.localeCompare(b.brandName))
                  .map((o) => (
                    <tr key={o.id} tabIndex={0} onClick={() => onOpen('outreach', o)} onKeyDown={(e) => e.key === 'Enter' && onOpen('outreach', o)}>
                      <td>
                        <strong>{o.brandName}</strong>
                        <small>{o.direction}</small>
                      </td>
                      <td>{creatorLabel(o, creators) || <span className="muted">Not added</span>}</td>
                      <td>
                        <StageSelect stages={OUTREACH_STAGES} value={o.stage} label={`Stage of ${o.brandName}`} onChange={(stage) => move(o, stage)} />
                      </td>
                      <td>{contactOf.has(o.contactId) ? contactName(contactOf.get(o.contactId)) : <span className="muted">Not added</span>}</td>
                      <td>{shortDay(o.sentOn) || '—'}</td>
                      <td>{followUp(o) || '—'}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {deck && (
        <OutreachDeck
          ids={deck}
          crm={crm}
          creators={creators}
          contactOf={contactOf}
          onMove={move}
          onLater={later}
          onOpen={(o) => {
            setDeck(null);
            onOpen('outreach', o);
          }}
          onClose={() => setDeck(null)}
        />
      )}
      {planning && (
        <RecordWindow
          title="Targets & follow-ups"
          eyebrow="BRAND OUTREACH"
          isNew
          value={{ id: 'outreach-settings', ...settings }}
          fields={[
            { key: 'day', label: 'Emails a day', type: 'number', step: 1 },
            { key: 'week', label: 'Emails a week', type: 'number', step: 1 },
            { key: 'month', label: 'Emails a month', type: 'number', step: 1 },
            { key: 'outreachDay', label: 'Outreach day in My calendar', type: 'select', options: [...WEEKDAYS.slice(0, 5).map((name, i) => [i, name]), [-1, 'No fixed day']] },
            { key: 'firstAfter', label: 'First follow-up after (business days)', type: 'number', step: 1, required: true },
            { key: 'secondAfter', label: 'Second follow-up after (business days)', type: 'number', step: 1, required: true },
          ]}
          onSave={async ({ id, ...value }) => {
            const numbers = Object.fromEntries(Object.entries(value).map(([key, v]) => [key, Math.round(Number(v)) || 0]));
            if (numbers.firstAfter < 1 || numbers.secondAfter < 1) throw new Error('Wait at least one business day before a follow-up.');
            await crm.saveCrmSettings('outreach', numbers);
            notify('Saved');
          }}
          onClose={() => setPlanning(false)}
        >
          <p className="help">A target of 0 means no target. Only emails you mark as sent count, never drafts. New waiting times apply from the next email you send.</p>
        </RecordWindow>
      )}
    </>
  );
}
