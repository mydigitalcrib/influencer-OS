// The Deals part of a creator's profile: their deals by situation, and the brands being approached for them.
import { Handshake, Plus } from 'lucide-react';
import { MoneyLine } from '../finance/parts.jsx';
import { fullName } from '../talent/model.js';
import { Empty } from '../talent/parts.jsx';
import { DEAL_STAGES, isLost, isNegotiating, isOpen, openTotals, reached } from './model.js';
import { DealList, OutreachList } from './parts.jsx';

export default function DealsTab({ creator, crm, onOpen }) {
  const deals = crm.deals.filter((d) => d.creatorId === creator.id).sort((a, b) => DEAL_STAGES.indexOf(b.stage) - DEAL_STAGES.indexOf(a.stage));
  const outreach = crm.outreach.filter((o) => o.creatorId === creator.id && o.stage !== 'Converted to deal');
  const groups = [
    ['Confirmed', deals.filter((d) => reached(d, 'Contract signed'))],
    ['Negotiating', deals.filter(isNegotiating)],
    ['Inbound', deals.filter((d) => isOpen(d) && !reached(d, 'Interested') && d.direction === 'Inbound')],
    ['Outbound', deals.filter((d) => isOpen(d) && !reached(d, 'Interested') && d.direction !== 'Inbound')],
    ['Lost or cancelled', deals.filter(isLost)],
  ].filter(([, list]) => list.length);
  const totals = openTotals(deals);
  const start = { creatorId: creator.id, creatorName: fullName(creator) };
  return (
    <>
      <div className="tabHead">
        <p className="help">{totals.length ? `${totals.join(' + ')} in open deals.` : 'Deals and brand outreach for this creator.'}</p>
        <div className="tabTools">
          <button type="button" onClick={() => onOpen('outreach', null, start)}>
            <Plus size={14} />
            Outreach
          </button>
          <button type="button" onClick={() => onOpen('deal', null, start)}>
            <Plus size={14} />
            Deal
          </button>
        </div>
      </div>
      <MoneyLine deals={deals} data={crm} />
      {!groups.length && !outreach.length && (
        <Empty icon={Handshake} title="No deals yet">
          <p>Add an offer they received, or a brand you want to write to for them.</p>
        </Empty>
      )}
      {groups.map(([label, list]) => (
        <section key={label}>
          <h3>{label}</h3>
          <DealList deals={list} creators={[]} withCreator={false} onOpen={onOpen} />
        </section>
      ))}
      {outreach.length > 0 && (
        <section>
          <h3>Brand outreach</h3>
          <OutreachList outreach={outreach} creators={[]} data={crm} withCreator={false} onOpen={onOpen} />
        </section>
      )}
    </>
  );
}
