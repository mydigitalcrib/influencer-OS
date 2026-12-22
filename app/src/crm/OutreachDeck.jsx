// Brand Outreach one letter at a time: open the email, note an answer or a follow-up that went out, or choose another day.
import { useState } from 'react';
import { CalendarDays, ExternalLink, Mail, MessageSquareText, PanelRightOpen } from 'lucide-react';
import CardDeck from '../alive/CardDeck.jsx';
import Tile from '../alive/Tile.jsx';
import { plural, today } from '../data.js';
import { PickDate } from '../daily/parts.jsx';
import { shortDay } from '../ui.jsx';
import { WAITING, contactName, creatorLabel, followUpStop, nextEmail } from './model.js';

/** ids: the pile, in order. onMove(o, stage) and onLater(o, date) return what was saved, or nothing. */
export default function OutreachDeck({ ids, crm, creators, contactOf, onMove, onLater, onOpen, onClose }) {
  const [picking, setPicking] = useState(null);
  const askDate = (o) => new Promise((resolve) => setPicking({ o, resolve }));
  const byId = new Map(crm.outreach.map((o) => [o.id, o]));
  const day = today();
  return (
    <>
      <CardDeck
        title="Your letters"
        items={ids.map((id) => byId.get(id))}
        summary={(done) => (done ? `${plural(done, 'letter')} updated.` : 'Everything stays as it was.')}
        choices={(o) => [
          WAITING.includes(o.stage) && { label: 'They answered', icon: <MessageSquareText size={14} />, run: () => onMove(o, 'Replied') },
          nextEmail(o) && { label: `${nextEmail(o)} sent`, icon: <Mail size={14} />, run: () => onMove(o, nextEmail(o)) },
          WAITING.includes(o.stage) && !followUpStop(o, crm) && { label: 'Another day…', icon: <CalendarDays size={14} />, run: () => askDate(o) },
          { label: 'Open it', icon: <PanelRightOpen size={14} />, run: () => onOpen(o), stay: true },
        ]}
        onClose={onClose}
      >
        {(o) => (
          <>
            <Tile name={o.brandName} />
            <div className="deckText">
              <b>{o.brandName}</b>
              <small>{[contactOf.has(o.contactId) && contactName(contactOf.get(o.contactId)), creatorLabel(o, creators)].filter(Boolean).join(' · ')}</small>
              <small className={o.nextFollowUp && o.nextFollowUp <= day ? 'late' : ''}>
                {[o.stage, o.sentOn && `sent ${shortDay(o.sentOn)}`, o.nextFollowUp && `follow up ${shortDay(o.nextFollowUp)}`].filter(Boolean).join(' · ')}
              </small>
              {o.notes && <p>{o.notes}</p>}
              {o.gmailUrl && (
                <a href={o.gmailUrl} target="_blank" rel="noreferrer">
                  Open the email <ExternalLink size={12} />
                </a>
              )}
            </div>
          </>
        )}
      </CardDeck>
      {picking && (
        <PickDate
          title={`Follow up with ${picking.o.brandName} on`}
          start={picking.o.nextFollowUp}
          min={day}
          onPick={(date) => picking.resolve(onLater(picking.o, date))}
          onClose={() => {
            picking.resolve(null); // no effect when a date was chosen
            setPicking(null);
          }}
        />
      )}
    </>
  );
}
