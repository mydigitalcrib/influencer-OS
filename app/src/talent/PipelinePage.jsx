// Recruitment Pipeline: the same creators by stage, as a board or a table. Moving someone saves right away.
import { useMemo, useState } from 'react';
import { Columns3, Rows3, Search, Users } from 'lucide-react';
import { STAGES, formatFollowers, isDue, plural, searchText, stageOf } from '../data.js';
import Board, { StageSelect } from '../Board.jsx';
import { Segmented } from '../ui.jsx';
import AddedMonths, { ArchivedToggle } from './AddedMonths.jsx';
import { isArchived, withoutMonths } from './added.js';
import { fullName } from './model.js';
import { Avatar, Badge, Empty } from './parts.jsx';

export default function PipelinePage({ creators, prefs, onPrefs, readOnly, onMove, onOpenCreator }) {
  const [query, setQuery] = useState('');
  const [niche, setNiche] = useState('');
  const [stage, setStage] = useState('');
  const [showEmpty, setShowEmpty] = useState(false);
  const asTable = prefs.pipelineView === 'table';

  const niches = useMemo(() => [...new Set(creators.map((c) => c.niche).filter(Boolean))].sort(), [creators]);
  const current = prefs.showArchived ? creators : creators.filter((c) => !isArchived(c));
  const q = query.trim().toLowerCase();
  const shown = withoutMonths(current, prefs.hiddenPipelineMonths).filter((c) => (!q || searchText(c).includes(q)) && (!niche || c.niche === niche) && (!asTable || !stage || stageOf(c) === stage));
  const move = (creator, next) => stageOf(creator) !== next && onMove(creator, next);

  return (
    <>
      <div className="toolbar panel talentTools">
        <div className="search">
          <Search size={17} />
          <input aria-label="Search the pipeline" placeholder="Search names, emails, notes…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select aria-label="Filter by niche" value={niche} onChange={(e) => setNiche(e.target.value)}>
          <option value="">All niches</option>
          {niches.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        {asTable ? (
          <select aria-label="Filter by stage" value={stage} onChange={(e) => setStage(e.target.value)}>
            <option value="">All stages</option>
            {STAGES.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        ) : (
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
          onChange={(pipelineView) => onPrefs({ pipelineView })}
        />
        <AddedMonths creators={current} hidden={prefs.hiddenPipelineMonths} onHidden={(hiddenPipelineMonths) => onPrefs({ hiddenPipelineMonths })} />
        <ArchivedToggle creators={creators} shown={prefs.showArchived} onShown={(showArchived) => onPrefs({ showArchived })} />
      </div>
      {!shown.length && (
        <section className="panel">
          <Empty icon={Users} title={creators.length ? 'Nobody matches these filters' : 'No creators yet'}>
            <p>{creators.length ? 'Try another search or niche, or show the months or archived creators you hid.' : 'Add a creator or a prospect to start your pipeline.'}</p>
          </Empty>
        </section>
      )}

      {shown.length > 0 && !asTable && (
        <Board
          stages={STAGES}
          items={shown}
          stageOf={stageOf}
          nameOf={fullName}
          showEmpty={showEmpty}
          readOnly={readOnly}
          onMove={move}
          onOpen={onOpenCreator}
          card={(c) => (
            <>
              <Avatar creator={c} />
              <span>
                <b>{fullName(c)}</b>
                <small>{[c.niche, c.followers && formatFollowers(c.followers)].filter(Boolean).join(' · ') || 'No details yet'}</small>
                {c.followUp && <small className={isDue(c) ? 'warnText' : ''}>{isDue(c) ? 'Follow-up due' : 'Follow up'} {c.followUp}</small>}
              </span>
            </>
          )}
        />
      )}

      {shown.length > 0 && asTable && (
        <section className="panel database">
          <div className="resultcount">{plural(shown.length, 'creator')}</div>
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>CREATOR</th>
                  <th>STAGE</th>
                  <th>NICHE</th>
                  <th>FOLLOWERS</th>
                  <th>APPROVAL</th>
                  <th>PRIORITY</th>
                  <th>FOLLOW-UP</th>
                </tr>
              </thead>
              <tbody>
                {[...shown].sort((a, b) => STAGES.indexOf(stageOf(a)) - STAGES.indexOf(stageOf(b))).map((c) => (
                  <tr key={c.id} tabIndex={0} onClick={() => onOpenCreator(c)} onKeyDown={(e) => e.key === 'Enter' && onOpenCreator(c)}>
                    <td>
                      <div className="person">
                        <Avatar creator={c} />
                        <strong>{fullName(c)}</strong>
                      </div>
                    </td>
                    <td>
                      <StageSelect stages={STAGES} value={stageOf(c)} label={`Stage of ${fullName(c)}`} disabled={readOnly} onChange={(next) => move(c, next)} />
                    </td>
                    <td>{c.niche || <span className="muted">Not added</span>}</td>
                    <td>{formatFollowers(c.followers)}</td>
                    <td>
                      <Badge value={c.approval} />
                    </td>
                    <td>{c.priority || '—'}</td>
                    <td className={isDue(c) ? 'due' : ''}>{c.followUp || '—'}</td>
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
