// The open deals one at a time: read where each one stands, write its next step, choose when to come back to it.
import { useState } from 'react';
import { CalendarDays, Check, ExternalLink, PanelRightOpen } from 'lucide-react';
import CardDeck from '../alive/CardDeck.jsx';
import Tile from '../alive/Tile.jsx';
import { plural, today } from '../data.js';
import { PickDate } from '../daily/parts.jsx';
import { money } from '../talent/model.js';
import { shortDay } from '../ui.jsx';
import { creatorLabel, dealTitle, onTheTable } from './model.js';

export default function DealDeck({ ids, crm, creators, notify, onOpen, onClose }) {
  const [typed, setTyped] = useState({}); // id → a next step not saved yet
  const [picking, setPicking] = useState(null);
  const byId = new Map(crm.deals.map((d) => [d.id, d]));
  const day = today();
  const save = (d, patch, said) =>
    crm.patchDeal(d.id, patch).then(
      (next) => notify(`${next.brandName}: ${said}`) || next,
      (err) => void notify(err.message, 8000),
    );
  const stepOf = (d) => typed[d.id] ?? d.nextAction;
  const saveStep = (d) => (stepOf(d).trim() === d.nextAction ? Promise.resolve(d) : save(d, { nextAction: stepOf(d).trim() }, 'next step saved'));
  const askDate = (d) => new Promise((resolve) => setPicking({ d, resolve }));
  return (
    <>
      <CardDeck
        title="Your deals"
        items={ids.map((id) => byId.get(id))}
        summary={(done) => (done ? `${plural(done, 'deal')} looked at.` : 'Everything stays as it was.')}
        choices={(d) => [
          { label: stepOf(d).trim() === d.nextAction ? 'It’s right' : 'Save and next', icon: <Check size={14} />, run: () => saveStep(d) },
          { label: 'Come back on…', icon: <CalendarDays size={14} />, run: () => askDate(d) },
          { label: 'Open it', icon: <PanelRightOpen size={14} />, run: async () => (await saveStep(d)) && onOpen(byId.get(d.id)), stay: true },
        ]}
        onClose={onClose}
      >
        {(d) => {
          const offer = onTheTable(d);
          return (
            <>
              <Tile name={d.brandName} />
              <div className="deckText">
                <b>{dealTitle(d)}</b>
                <small>{[creatorLabel(d, creators) || 'No creator yet', d.stage, offer && `${money(offer.amount, offer.currency)} offered`].filter(Boolean).join(' · ')}</small>
                {d.nextFollowUp && <small className={d.nextFollowUp <= day ? 'late' : ''}>Follow up {shortDay(d.nextFollowUp)}</small>}
                <label>
                  Next step
                  <textarea rows={2} value={stepOf(d)} onChange={(e) => setTyped({ ...typed, [d.id]: e.target.value })} />
                </label>
                {d.gmailUrl && (
                  <a href={d.gmailUrl} target="_blank" rel="noreferrer">
                    Open the email <ExternalLink size={12} />
                  </a>
                )}
              </div>
            </>
          );
        }}
      </CardDeck>
      {picking && (
        <PickDate
          title={`Come back to ${picking.d.brandName} on`}
          start={picking.d.nextFollowUp}
          min={day}
          onPick={(date) => picking.resolve(save(picking.d, { nextFollowUp: date, nextAction: stepOf(picking.d).trim() }, `follow up on ${shortDay(date)}`))}
          onClose={() => {
            picking.resolve(null); // no effect when a date was chosen
            setPicking(null);
          }}
        />
      )}
    </>
  );
}
