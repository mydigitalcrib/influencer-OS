// Campaigns: signed deals being delivered, and the rights and exclusivities that end.
import { useMemo, useState } from 'react';
import { Megaphone, Rows3, Search, ShieldCheck } from 'lucide-react';
import { plural, today } from '../data.js';
import { Badge, Empty } from '../talent/parts.jsx';
import { Segmented } from '../ui.jsx';
import { CAMPAIGN_STATUS, campaignTitle, campaignWarnings, isRunning, nextDeadline, piecesOf, readyDeals, rightState, rightsList } from './campaigns.js';
import { Flag, NextDate, Progress, RightsList } from './campaignParts.jsx';
import { creatorLabel, dealTitle, plain } from './model.js';

const SHOW = [
  ['running', 'In progress'],
  ['attention', 'Something to check'],
  ['finished', 'Completed or cancelled'],
  ['all', 'All campaigns'],
];
const RIGHTS = [
  ['current', 'Active now'],
  ['soon', 'Ending in 30 days'],
  ['open', 'No end date'],
  ['ended', 'Ended'],
  ['all', 'All'],
];

/** Starts the campaign of a signed deal and opens it. */
export const startCampaign = (crm, deal, notify, onOpen) =>
  crm.startCampaign(deal.id).then(
    (campaign) => {
      notify('Campaign started with the deal’s details. Check the dates of each deliverable.', 7000);
      onOpen('campaign', campaign);
    },
    (err) => notify(err.message, 8000),
  );

export default function CampaignsPage({ crm, creators, notify, onOpen, onOpenCreator }) {
  const [view, setView] = useState('campaigns');
  const [show, setShow] = useState('running');
  const [rightsShow, setRightsShow] = useState('current');
  const [creatorId, setCreatorId] = useState('');
  const [query, setQuery] = useState('');
  const day = today();
  const ready = readyDeals(crm.deals, crm.campaigns);
  const all = useMemo(() => crm.campaigns.map((c) => ({ c, pieces: piecesOf(c, crm.deliverables), warnings: campaignWarnings(c, crm, day) })), [crm.campaigns, crm.deliverables, crm.deals, day]);
  const rights = useMemo(() => rightsList({ ...crm, creators }), [crm, creators]);
  const people = [...new Map((view === 'rights' ? rights : crm.campaigns).filter((x) => x.creatorId).map((x) => [x.creatorId, creatorLabel(x, creators)]))].sort((a, b) => a[1].localeCompare(b[1]));
  const q = plain(query);
  const has = (...texts) => !q || plain(texts.filter(Boolean).join(' ')).includes(q);
  const mine = (x) => !creatorId || x.creatorId === creatorId;
  const within = { running: (x) => isRunning(x.c), attention: (x) => x.warnings.length > 0, finished: (x) => !isRunning(x.c), all: () => true };
  const shown = all
    .filter((x) => within[show](x) && mine(x.c) && has(campaignTitle(x.c), x.c.agencyName, creatorLabel(x.c, creators), x.c.notes))
    .sort((a, b) => CAMPAIGN_STATUS.indexOf(a.c.status) - CAMPAIGN_STATUS.indexOf(b.c.status) || (nextDeadline(a.pieces)?.date || '9').localeCompare(nextDeadline(b.pieces)?.date || '9'));
  const inRights = { current: (s) => s !== 'ended', soon: (s) => s === 'soon', open: (s) => s === 'open', ended: (s) => s === 'ended', all: () => true };
  const shownRights = rights.filter((r) => inRights[rightsShow](rightState(r, day)) && mine(r) && has(r.brandName, r.kind, r.what, r.creatorName, r.terms));

  return (
    <>
      {ready.length > 0 && view === 'campaigns' && (
        <section className="panel requests">
          <h2>Signed, with no campaign yet</h2>
          <p className="help">Starting one copies the brief, deliverables and dates from the deal, so there’s nothing to type again.</p>
          <ul className="recordList">
            {ready.map((d) => (
              <li key={d.id}>
                <div>
                  <b>
                    {dealTitle(d)} {creatorLabel(d, creators) && <span>· {creatorLabel(d, creators)}</span>}
                  </b>
                  <Badge value={d.stage} />
                </div>
                <button type="button" onClick={() => startCampaign(crm, d, notify, onOpen)}>
                  Start campaign
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="toolbar panel talentTools">
        <div className="search">
          <Search size={17} />
          <input aria-label="Search" placeholder="Search brands, creators, campaigns…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select aria-label="Which ones" value={view === 'rights' ? rightsShow : show} onChange={(e) => (view === 'rights' ? setRightsShow : setShow)(e.target.value)}>
          {(view === 'rights' ? RIGHTS : SHOW).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        {people.length > 0 && (
          <select aria-label="Filter by creator" value={creatorId} onChange={(e) => setCreatorId(e.target.value)}>
            <option value="">All creators</option>
            {creatorId && !people.some(([id]) => id === creatorId) && <option value={creatorId}>{creatorLabel({ creatorId }, creators) || 'Chosen creator'}</option>}
            {people.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
        <Segmented
          label="View"
          value={view}
          options={[
            ['campaigns', 'Campaigns', Rows3],
            ['rights', 'Rights & exclusivity', ShieldCheck],
          ]}
          onChange={setView}
        />
      </div>

      {view === 'rights' ? (
        <section className="panel rightsPanel">
          <RightsList
            rights={shownRights}
            icon={ShieldCheck}
            empty={rights.length ? 'Nothing matches these filters.' : 'Usage rights, ad codes and exclusivities appear here from your deals, published content and creator profiles.'}
            onOpen={(r) => {
              if (r.open) return onOpen(...r.open);
              const creator = creators.find((c) => c.id === r.creatorId);
              return creator && onOpenCreator(creator);
            }}
          />
        </section>
      ) : !shown.length ? (
        <section className="panel">
          <Empty icon={Megaphone} title={all.length ? 'No campaigns match' : 'No campaigns yet'}>
            <p>{all.length ? 'Try another search, or choose “All campaigns”.' : 'A campaign starts from a deal, once the contract is signed.'}</p>
          </Empty>
        </section>
      ) : (
        <section className="panel database">
          <div className="resultcount">{plural(shown.length, 'campaign')}</div>
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>CAMPAIGN</th>
                  <th>CREATOR</th>
                  <th>STATUS</th>
                  <th>CONTENT</th>
                  <th>NEXT</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(({ c, pieces, warnings }) => (
                  <tr key={c.id} tabIndex={0} onClick={() => onOpen('campaign', c)} onKeyDown={(e) => e.key === 'Enter' && onOpen('campaign', c)}>
                    <td>
                      <strong>{campaignTitle(c)}</strong>
                      <Flag warnings={warnings} />
                    </td>
                    <td>{creatorLabel(c, creators) || <span className="muted">Not added</span>}</td>
                    <td>
                      <Badge value={c.status} />
                    </td>
                    <td>
                      <Progress pieces={pieces} />
                    </td>
                    <td>{isRunning(c) && nextDeadline(pieces) ? <NextDate pieces={pieces} /> : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
