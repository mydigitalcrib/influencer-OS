// Deal Pipeline: board, table and calendar over the same deals, with filters that can be saved.
import { useMemo, useState } from 'react';
import { Bookmark, CalendarDays, Columns3, Handshake, Layers, Rows3, Search, TriangleAlert, X } from 'lucide-react';
import Board, { StageSelect } from '../Board.jsx';
import Tile from '../alive/Tile.jsx';
import { plural } from '../data.js';
import { money } from '../talent/model.js';
import { Empty, RecordWindow } from '../talent/parts.jsx';
import { Segmented, ask, shortDay } from '../ui.jsx';
import { DEAL_STAGES, DIRECTIONS, NO_DEAL_FILTERS, businessItems, creatorLabel, dealDue, dealMatches, dealRef, dealTitle, dealTurns, dealWarnings, isOpen, onTheTable, openTotals } from './model.js';
import { readyDeals } from './campaigns.js';
import MonthView from './MonthView.jsx';
import { confirmDeal } from './parts.jsx';
import DealDeck from './DealDeck.jsx';

const SHOW = [
  ['open', 'Open deals'],
  ['attention', 'Something to check'],
  ['due', 'Follow-up due'],
  ['closed', 'Paid, lost or cancelled'],
  ['all', 'All deals'],
];
const sameFilters = (a, b) => Object.keys(NO_DEAL_FILTERS).every((key) => (a[key] || '') === (b[key] || ''));

export async function moveDeal(crm, deal, stage, notify) {
  if (deal.stage === stage || !(await confirmDeal(stage))) return;
  crm.moveDeal(deal.id, stage).then(
    (next) => notify(`${deal.brandName} moved to ${stage}${readyDeals([next], crm.campaigns).length ? '. Open it to start its campaign' : ''}`, 6000),
    (err) => notify(err.message, 8000),
  );
}

export default function DealsPage({ crm, creators, prefs, onPrefs, notify, onOpen }) {
  const [filters, setFilters] = useState(NO_DEAL_FILTERS);
  const [showEmpty, setShowEmpty] = useState(false);
  const [naming, setNaming] = useState(false);
  const [deck, setDeck] = useState(null);
  const set = (patch) => setFilters((f) => ({ ...f, ...patch }));
  const view = prefs.dealView;
  const data = useMemo(() => ({ ...crm, creators }), [crm, creators]);
  const warnings = useMemo(() => new Map(crm.deals.map((d) => [d.id, dealWarnings(d, data)])), [data]);
  const text = (d) => [dealRef(d), d.brandName, d.agencyName, creatorLabel(d, creators), d.campaign, d.nextAction, d.notes].join(' ');
  const shown = crm.deals.filter((d) => dealMatches(d, filters, { warnings: () => warnings.get(d.id), text: text(d) }));
  const people = [...new Map(crm.deals.filter((d) => d.creatorId).map((d) => [d.creatorId, creatorLabel(d, creators)]))].sort((a, b) => a[1].localeCompare(b[1]));
  const brands = [...new Map(crm.deals.map((d) => [d.brandId, d.brandName]))].sort((a, b) => a[1].localeCompare(b[1]));
  const saved = crm.settings.dealFilters || [];
  const totals = openTotals(shown);
  const move = (deal, stage) => moveDeal(crm, deal, stage, notify);
  const offer = (d) => {
    const o = onTheTable(d);
    return o ? money(o.amount, o.currency) : '';
  };
  const flag = (d) =>
    warnings.get(d.id).length > 0 && (
      <small className="warnText" title={warnings.get(d.id).join('\n')}>
        <TriangleAlert size={11} /> {plural(warnings.get(d.id).length, 'thing')} to check
      </small>
    );

  async function removeFilter(filter) {
    const answer = await ask({ title: `Delete the filter “${filter.name}”?`, body: <p>Your deals aren’t touched.</p>, actions: [{ value: 'yes', label: 'Delete filter', tone: 'danger' }] });
    if (answer)
      crm
        .saveCrmSettings(
          'dealFilters',
          saved.filter((f) => f.id !== filter.id),
        )
        .catch((err) => notify(err.message));
  }
  const pick = (key, label, options) => (
    <select aria-label={label} value={filters[key]} onChange={(e) => set({ [key]: e.target.value })}>
      <option value="">{label}</option>
      {options.map(([id, name]) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </select>
  );

  return (
    <>
      <div className="toolbar panel talentTools">
        <div className="search">
          <Search size={17} />
          <input aria-label="Search deals" placeholder="Search brands, creators, campaigns…" value={filters.query} onChange={(e) => set({ query: e.target.value })} />
        </div>
        <select aria-label="Which deals" value={filters.show} onChange={(e) => set({ show: e.target.value })}>
          {SHOW.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        {people.length > 0 && pick('creatorId', 'All creators', people)}
        {brands.length > 0 && pick('brandId', 'All brands', brands)}
        {pick(
          'direction',
          'Inbound & outbound',
          DIRECTIONS.map((d) => [d, d]),
        )}
        {view !== 'board' &&
          pick(
            'stage',
            'All stages',
            DEAL_STAGES.map((s) => [s, s]),
          )}
        {shown.filter(isOpen).length > 1 && (
          <button type="button" className="primary" onClick={() => setDeck(dealTurns(shown).map((d) => d.id))}>
            <Layers size={14} /> One at a time
          </button>
        )}
        {view === 'board' && (
          <button type="button" aria-pressed={showEmpty} onClick={() => setShowEmpty(!showEmpty)}>
            {showEmpty ? 'Hide empty stages' : 'Show all stages'}
          </button>
        )}
        {!sameFilters(filters, NO_DEAL_FILTERS) && (
          <>
            {!saved.some((f) => sameFilters(f.filters, filters)) && (
              <button type="button" onClick={() => setNaming(true)}>
                <Bookmark size={14} />
                Save filter
              </button>
            )}
            <button type="button" className="textButton" onClick={() => setFilters(NO_DEAL_FILTERS)}>
              Clear
            </button>
          </>
        )}
        <Segmented
          label="View"
          value={view}
          options={[
            ['board', 'Board', Columns3],
            ['table', 'Table', Rows3],
            ['calendar', 'Calendar', CalendarDays],
          ]}
          onChange={(dealView) => {
            if (dealView === 'board') set({ stage: '' });
            onPrefs({ dealView });
          }}
        />
        {saved.length > 0 && (
          <div className="savedFilters">
            {saved.map((f) => (
              <span key={f.id} className={`nameChip${sameFilters(f.filters, filters) ? ' on' : ''}`}>
                <button
                  type="button"
                  className="textButton"
                  onClick={() => {
                    setFilters({ ...NO_DEAL_FILTERS, ...f.filters });
                    if (f.filters.stage && view === 'board') onPrefs({ dealView: 'table' });
                  }}
                >
                  {f.name}
                </button>
                <button type="button" className="icon" aria-label={`Delete the filter ${f.name}`} onClick={() => removeFilter(f)}>
                  <X size={13} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {shown.length > 0 && (
        <p className="help dealSummary">
          {plural(shown.length, 'deal')}
          {totals.length > 0 && ` · ${totals.join(' + ')} in open deals (currencies aren’t added together)`}
        </p>
      )}
      {!shown.length && (
        <section className="panel">
          <Empty icon={Handshake} title={crm.deals.length ? 'No deals match' : 'No deals yet'}>
            <p>{crm.deals.length ? 'Try other filters, or choose “All deals”.' : 'Add a deal when a brand makes an offer or shows real interest.'}</p>
          </Empty>
        </section>
      )}
      {shown.length > 0 && view === 'board' && (
        <Board
          stages={DEAL_STAGES}
          items={shown}
          stageOf={(d) => d.stage}
          nameOf={dealTitle}
          showEmpty={showEmpty}
          onMove={move}
          onOpen={(d) => onOpen('deal', d)}
          card={(d) => (
            <>
              <Tile name={d.brandName} />
              <span>
                <b>{dealTitle(d)}</b>
                <small>{creatorLabel(d, creators) || 'No creator yet'}</small>
                {offer(d) && <em className="offerTag">{offer(d)}</em>}
                {d.nextFollowUp && isOpen(d) && (
                  <small className={dealDue(d) ? 'warnText' : ''}>
                    {dealDue(d) ? 'Follow-up due' : 'Follow up'} {shortDay(d.nextFollowUp)}
                  </small>
                )}
                {flag(d)}
              </span>
            </>
          )}
        />
      )}
      {shown.length > 0 && view === 'table' && (
        <section className="panel database">
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>DEAL</th>
                  <th>CREATOR</th>
                  <th>STAGE</th>
                  <th>OFFER</th>
                  <th>NEXT ACTION</th>
                  <th>FOLLOW-UP</th>
                </tr>
              </thead>
              <tbody>
                {[...shown]
                  .sort((a, b) => DEAL_STAGES.indexOf(a.stage) - DEAL_STAGES.indexOf(b.stage) || a.brandName.localeCompare(b.brandName))
                  .map((d) => (
                    <tr key={d.id} tabIndex={0} onClick={() => onOpen('deal', d)} onKeyDown={(e) => e.key === 'Enter' && onOpen('deal', d)}>
                      <td>
                        <strong>{dealTitle(d)}</strong>
                        <small>
                          {dealRef(d)} · {d.direction}
                        </small>
                        {flag(d)}
                      </td>
                      <td>{creatorLabel(d, creators) || <span className="muted">Not added</span>}</td>
                      <td>
                        <StageSelect stages={DEAL_STAGES} value={d.stage} label={`Stage of ${dealTitle(d)}`} onChange={(stage) => move(d, stage)} />
                      </td>
                      <td>{offer(d) || <span className="muted">Unknown</span>}</td>
                      <td>{d.nextAction || '—'}</td>
                      <td className={dealDue(d) ? 'due' : ''}>{shortDay(d.nextFollowUp) || '—'}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {shown.length > 0 && view === 'calendar' && (
        <MonthView
          items={businessItems({ deals: shown, campaigns: crm.campaigns, deliverables: crm.deliverables })}
          empty="No follow-ups or deadlines this month."
          onOpen={(item) =>
            onOpen(
              'deal',
              shown.find((d) => d.id === item.recordId),
            )
          }
        />
      )}

      {deck && (
        <DealDeck
          ids={deck}
          crm={crm}
          creators={creators}
          notify={notify}
          onOpen={(d) => {
            setDeck(null);
            onOpen('deal', d);
          }}
          onClose={() => setDeck(null)}
        />
      )}
      {naming && (
        <RecordWindow
          title="Save this filter"
          eyebrow="DEAL PIPELINE"
          isNew
          value={{ id: crypto.randomUUID(), name: '' }}
          fields={[{ key: 'name', label: 'Name', full: true, required: true, placeholder: 'Deals waiting for approval' }]}
          onSave={async ({ id, name }) => {
            await crm.saveCrmSettings('dealFilters', [...saved, { id, name: name.trim(), filters }]);
            notify('Filter saved');
          }}
          onClose={() => setNaming(false)}
        />
      )}
    </>
  );
}
