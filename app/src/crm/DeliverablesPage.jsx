// Deliverables: every piece of content from every campaign, by stage, in a table or on a calendar.
import { useMemo, useState } from 'react';
import { CalendarDays, Clapperboard, Columns3, Rows3, Search } from 'lucide-react';
import Tile from '../alive/Tile.jsx';
import Board, { StageSelect } from '../Board.jsx';
import { plural, today } from '../data.js';
import { Empty } from '../talent/parts.jsx';
import { Segmented, shortDay } from '../ui.jsx';
import { PIECE_STAGES, campaignItems, campaignTitle, isRunning, nextDeadline, pieceAt, pieceDue, pieceTitle, pieceWarnings } from './campaigns.js';
import { Flag, NextDate, movePiece } from './campaignParts.jsx';
import MonthView from './MonthView.jsx';
import { creatorLabel, plain } from './model.js';

const SHOW = [
  ['open', 'In progress'],
  ['due', 'Due now'],
  ['waiting', 'Waiting for the brand'],
  ['publish', 'Approved, not published'],
  ['published', 'Published'],
  ['all', 'All'],
];

export default function DeliverablesPage({ crm, creators, prefs, onPrefs, notify, onOpen }) {
  const [query, setQuery] = useState('');
  const [show, setShow] = useState('open');
  const [creatorId, setCreatorId] = useState('');
  const [showEmpty, setShowEmpty] = useState(false);
  const view = prefs.pieceView;
  const day = today();
  const all = useMemo(() => {
    const campaigns = new Map(crm.campaigns.map((c) => [c.id, c]));
    const deals = new Map(crm.deals.map((d) => [d.id, d]));
    return crm.deliverables
      .filter((p) => campaigns.has(p.campaignId))
      .map((p) => {
        const campaign = campaigns.get(p.campaignId);
        return { id: p.id, p, campaign, warnings: pieceWarnings(p, { campaign, deal: deals.get(campaign.dealId) }, day) };
      });
  }, [crm.campaigns, crm.deliverables, crm.deals, day]);
  const within = {
    open: ({ p, campaign }) => isRunning(campaign) && !['Results sent', 'Cancelled'].includes(p.stage),
    due: ({ p, campaign }) => isRunning(campaign) && pieceDue(p, day),
    waiting: ({ p, campaign }) => isRunning(campaign) && p.stage === 'Sent to brand',
    publish: ({ p, campaign }) => isRunning(campaign) && ['Approved', 'Scheduled'].includes(p.stage),
    published: ({ p }) => pieceAt(p, 'Published'),
    all: () => true,
  };
  const q = plain(query);
  const shown = all.filter(
    (x) => within[show](x) && (!creatorId || x.campaign.creatorId === creatorId) && (!q || plain([pieceTitle(x.p), x.p.platform, campaignTitle(x.campaign), creatorLabel(x.campaign, creators), x.p.notes].join(' ')).includes(q)),
  );
  const people = [...new Map(all.filter((x) => x.campaign.creatorId).map((x) => [x.campaign.creatorId, creatorLabel(x.campaign, creators)]))].sort((a, b) => a[1].localeCompare(b[1]));
  const move = (x, stage) => movePiece(crm, x.p, stage, notify);
  const dates = () => campaignItems({ campaigns: crm.campaigns, deliverables: shown.map((x) => x.p) });

  return (
    <>
      <div className="toolbar panel talentTools">
        <div className="search">
          <Search size={17} />
          <input aria-label="Search deliverables" placeholder="Search content, brands, creators…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select aria-label="Which ones" value={show} onChange={(e) => setShow(e.target.value)}>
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
        {view === 'board' && (
          <button type="button" aria-pressed={showEmpty} onClick={() => setShowEmpty(!showEmpty)}>
            {showEmpty ? 'Hide empty stages' : 'Show all stages'}
          </button>
        )}
        <Segmented
          label="View"
          value={view}
          options={[
            ['board', 'Board', Columns3],
            ['table', 'Table', Rows3],
            ['calendar', 'Calendar', CalendarDays],
          ]}
          onChange={(pieceView) => onPrefs({ pieceView })}
        />
      </div>

      {!shown.length && (
        <section className="panel">
          <Empty icon={Clapperboard} title={all.length ? 'Nothing matches' : 'No deliverables yet'}>
            <p>{all.length ? 'Try another search, or choose “All”.' : 'They appear here when you start a campaign from a signed deal.'}</p>
          </Empty>
        </section>
      )}
      {shown.length > 0 && view === 'board' && (
        <Board
          stages={PIECE_STAGES}
          items={shown}
          stageOf={(x) => x.p.stage}
          nameOf={(x) => `${pieceTitle(x.p)} for ${x.campaign.brandName}`}
          showEmpty={showEmpty}
          onMove={move}
          onOpen={(x) => onOpen('piece', x.p)}
          card={({ p, campaign, warnings }) => (
            <>
              <Tile name={campaign.brandName} />
              <span>
                <b>{pieceTitle(p)}</b>
                <small>{[campaign.brandName, creatorLabel(campaign, creators)].filter(Boolean).join(' · ')}</small>
                <NextDate pieces={[p]} />
                <Flag warnings={warnings} />
              </span>
            </>
          )}
        />
      )}
      {shown.length > 0 && view === 'table' && (
        <section className="panel database">
          <div className="resultcount">{plural(shown.length, 'deliverable')}</div>
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>CONTENT</th>
                  <th>CAMPAIGN</th>
                  <th>CREATOR</th>
                  <th>STAGE</th>
                  <th>NEXT</th>
                  <th>PUBLISH BY</th>
                </tr>
              </thead>
              <tbody>
                {[...shown]
                  .sort((a, b) => (nextDeadline([a.p])?.date || '9').localeCompare(nextDeadline([b.p])?.date || '9') || pieceTitle(a.p).localeCompare(pieceTitle(b.p)))
                  .map((x) => (
                    <tr key={x.id} tabIndex={0} onClick={() => onOpen('piece', x.p)} onKeyDown={(e) => e.key === 'Enter' && onOpen('piece', x.p)}>
                      <td>
                        <strong>{pieceTitle(x.p)}</strong>
                        <small>{x.p.platform}</small>
                        <Flag warnings={x.warnings} />
                      </td>
                      <td>{campaignTitle(x.campaign)}</td>
                      <td>{creatorLabel(x.campaign, creators) || <span className="muted">Not added</span>}</td>
                      <td>
                        <StageSelect stages={PIECE_STAGES} value={x.p.stage} label={`Stage of ${pieceTitle(x.p)}`} onChange={(stage) => move(x, stage)} />
                      </td>
                      <td>{nextDeadline([x.p]) ? <NextDate pieces={[x.p]} /> : '—'}</td>
                      <td>{x.p.publishedOn ? `Published ${shortDay(x.p.publishedOn)}` : shortDay(x.p.publishOn) || '—'}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {shown.length > 0 && view === 'calendar' && (
        <MonthView
          items={dates()}
          empty="No deadlines this month."
          onOpen={(item) =>
            item.pieceIds.length === 1
              ? onOpen(
                  'piece',
                  crm.deliverables.find((p) => p.id === item.pieceIds[0]),
                )
              : onOpen(
                  'campaign',
                  crm.campaigns.find((c) => c.id === item.recordId),
                )
          }
        />
      )}
    </>
  );
}
