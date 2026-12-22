// One creator's check in the company's Orvane OS: what she found, what it was before, and what to do next.
import { useState } from 'react';
import { Archive, CalendarClock, MessageSquareText } from 'lucide-react';
import { shortDay } from '../data.js';
import { addDays } from '../calendar.js';
import { today } from '../data.js';
import { attempt } from '../daily/parts.jsx';
import { fullName } from '../talent/model.js';
import { Badge, OutLink, RecordWindow } from '../talent/parts.jsx';
import { ask } from '../ui.jsx';
import { CheckForm, CopyDetails } from './parts.jsx';
import { clarificationText, corporateOf, recordUrl, stateOf } from './model.js';
import { lastUpdate } from './updates.js';

export default function VerifyWindow({ record, crm, creators, notify, copy, onOpen, onCreatorSaved, onClose }) {
  const creator = creators.find((c) => c.id === record.id) || record;
  const [opened] = useState(() => corporateOf(creator));
  const settings = crm.settings;
  const updated = lastUpdate('creator', creator.id, crm);
  async function archive() {
    const answer = await ask({ title: `Archive ${fullName(creator)}?`, body: <p>They leave the queue and keep everything you saved. You can bring them back any time.</p>, actions: [{ value: 'yes', label: 'Archive prospect', tone: 'primary' }] });
    if (!answer) return;
    const saved = await attempt(crm.archiveProspect(creator.id), notify, 'Prospect archived');
    if (saved) {
      onCreatorSaved(saved);
      onClose();
    }
  }
  return (
    <RecordWindow
      eyebrow="CHECK IN CORPORATE ORVANE OS"
      title={fullName(creator)}
      className="crmWindow"
      noValidate
      value={{ ...opened, id: creator.id, profileUrl: creator.orvaneProfileUrl || '' }}
      onSave={async ({ id, ...value }) => {
        const saved = await crm.saveCheck(id, value, opened);
        onCreatorSaved(saved);
        notify('Saved here. Nothing changed in the company’s system.');
      }}
      onClose={onClose}
    >
      {(value, change) => (
        <>
          <p className="help">Look them up in the company’s system, then write down what it says. This app isn’t connected to it and changes nothing there.</p>
          <div className="noteFoot">
            <Badge value={stateOf(creator, settings)} />
            <small>{[opened.verifiedOn && `last checked ${shortDay(opened.verifiedOn)}`, updated && `last updated there ${updated}`].filter(Boolean).join(' · ') || 'Never checked'}</small>
            <OutLink href={recordUrl(creator, settings)}>{creator.orvaneProfileUrl ? 'Open their record' : 'Open Orvane OS'}</OutLink>
          </div>
          <CopyDetails creator={creator} copy={copy} />
          <CheckForm value={value} change={change} idPrefix={creator.id} />
          <div className="deskActions">
            <button type="button" onClick={() => copy(clarificationText({ ...creator, corporate: value }), 'Message copied. Check it and send it yourself on Slack.')}>
              <MessageSquareText size={14} /> Copy a question for the team
            </button>
            <button type="button" onClick={() => onOpen('task', null, { title: `Check ${fullName(creator)} again in Orvane OS`, creatorId: creator.id, creatorName: fullName(creator), due: addDays(today(), 7) })}>
              <CalendarClock size={14} /> Remind me to check
            </button>
            <button type="button" onClick={archive}>
              <Archive size={14} /> Archive prospect
            </button>
          </div>
          <h3>Earlier checks</h3>
          {opened.log.length ? (
            <ul className="activity">
              {opened.log.map((x) => (
                <li key={x.at}>
                  <small>{shortDay(x.on || x.at.slice(0, 10))}</small>
                  <p>{[x.state, x.status && `status ${x.status}`, x.manager && `manager ${x.manager}`, x.source, x.notes].filter(Boolean).join(' · ')}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="help">No checks yet.</p>
          )}
        </>
      )}
    </RecordWindow>
  );
}
