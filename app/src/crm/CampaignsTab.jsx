// The Campaigns part of a creator's profile: what they have to deliver, what's approved, and what's published.
import { Megaphone, ShieldCheck } from 'lucide-react';
import { Empty } from '../talent/parts.jsx';
import { campaignTitle, isRunning, piecesOf, rightState, rightsList } from './campaigns.js';
import { CampaignList, PieceList, RightsList } from './campaignParts.jsx';

export default function CampaignsTab({ creator, crm, notify, onOpen }) {
  const own = crm.campaigns.filter((c) => c.creatorId === creator.id);
  const running = own.filter(isRunning);
  const finished = own.filter((c) => !isRunning(c));
  const rights = rightsList({ ...crm, creators: [creator] }).filter((r) => r.creatorId === creator.id && rightState(r) !== 'ended');
  return (
    <>
      {!own.length && (
        <Empty icon={Megaphone} title="No campaigns yet">
          <p>One starts from a signed deal, with its deliverables and dates.</p>
        </Empty>
      )}
      {running.map((c) => (
        <section key={c.id}>
          <div className="tabHead campaignHead">
            <h3>{campaignTitle(c)}</h3>
            <button type="button" onClick={() => onOpen('campaign', c)}>
              Open campaign
            </button>
          </div>
          <PieceList pieces={piecesOf(c, crm.deliverables)} crm={crm} notify={notify} onOpen={onOpen} />
        </section>
      ))}
      {finished.length > 0 && (
        <section>
          <h3>Completed or cancelled</h3>
          <CampaignList campaigns={finished} crm={crm} creators={[]} withCreator={false} onOpen={onOpen} />
        </section>
      )}
      {rights.length > 0 && (
        <section>
          <h3>Rights and exclusivity</h3>
          <RightsList rights={rights} icon={ShieldCheck} />
        </section>
      )}
    </>
  );
}
