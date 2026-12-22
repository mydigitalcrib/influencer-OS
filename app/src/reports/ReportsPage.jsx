// Trend Report Center: every issue with its stage, the shared research library, and the original master prompt.
import { useState } from 'react';
import { CalendarPlus, Copy, FlaskConical, Newspaper, Pencil, Plus, Search, Sparkles } from 'lucide-react';
import { plain } from '../crm/model.js';
import { Chips, Some, attempt } from '../daily/parts.jsx';
import { plural, today } from '../data.js';
import { Badge, Empty, OutLink } from '../talent/parts.jsx';
import { ActionMenu, Segmented, shortDay } from '../ui.jsx';
import { RESEARCH_KINDS, creatorsOf, isFinished, nextIssue, reportLate, reportText, reportTitle, researchText, stageRank, usedIn } from './model.js';

const TABS = [
  ['reports', 'Reports', Newspaper],
  ['research', 'Research library', FlaskConical],
  ['prompt', 'Master prompt', Sparkles],
];

const VIEWS = [
  ['open', 'In progress', (r) => stageRank(r.stage) < stageRank('Published')],
  ['late', 'Late', (r) => reportLate(r)],
  ['send', 'Ready to send', (r) => r.stage === 'Published'],
  ['done', 'Delivered', (r) => r.stage === 'Delivered'],
  ['archived', 'Archived', (r) => r.stage === 'Archived'],
  ['all', 'All', () => true],
];
/** Open ones by delivery date, the soonest first; finished ones with the newest first. */
const order = (a, b) => Number(isFinished(a)) - Number(isFinished(b)) || (isFinished(a) ? (b.end || '').localeCompare(a.end || '') : (a.due || '9').localeCompare(b.due || '9')) || Number(b.issueNumber) - Number(a.issueNumber);

const SearchBox = ({ label, placeholder, value, onChange }) => (
  <div className="search">
    <Search size={17} />
    <input aria-label={label} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
  </div>
);

function Reports({ crm, onOpen }) {
  const [view, setView] = useState('open');
  const [query, setQuery] = useState('');
  const found = crm.reports.filter((r) => !query || reportText(r).includes(plain(query)));
  const shown = found.filter(VIEWS.find(([id]) => id === view)[2]).sort(order);
  return (
    <>
      <div className="toolbar panel talentTools">
        <SearchBox label="Search reports" placeholder="Search reports, creators, topics…" value={query} onChange={setQuery} />
      </div>
      <Chips label="Which reports" value={view} options={VIEWS.map(([id, label, test]) => [id, label, found.filter(test).length])} onChange={setView} />
      <section className="panel requests">
        {!shown.length ? (
          <Empty icon={Newspaper} title={crm.reports.length ? 'Nothing here' : 'No reports yet'}>
            <p>{crm.reports.length ? 'Try another view or search.' : 'Add each weekly issue here to follow it from research to delivery.'}</p>
          </Empty>
        ) : (
          <Some items={shown} limit={20} key={view}>
            {(some) => (
              <ul className="recordList wrapList">
                {some.map((r) => {
                  const late = reportLate(r);
                  return (
                    <li key={r.id}>
                      <div>
                        <button type="button" className="dayMain" onClick={() => onOpen('report', r)}>
                          <b>{reportTitle(r)}</b>
                          <small>{[r.title && r.creatorName, r.title && r.issueNumber && `Issue ${r.issueNumber}`, r.start && r.end && `${shortDay(r.start)} to ${shortDay(r.end)}`, r.niche].filter(Boolean).join(' · ')}</small>
                        </button>
                        {!isFinished(r) && r.due && <small className={late ? 'stopText' : ''}>{late ? 'It was due' : 'Due'} {shortDay(r.due)}</small>}
                        {r.deliveredOn && isFinished(r) && <small>Sent {shortDay(r.deliveredOn)}</small>}
                        <OutLink href={r.publishedUrl}>Open the report</OutLink>
                      </div>
                      <Badge value={r.stage} />
                      <ActionMenu
                        label={`More for ${reportTitle(r)}`}
                        items={[
                          { label: 'Open', icon: Pencil, onSelect: () => onOpen('report', r) },
                          { label: 'Plan the next issue', icon: CalendarPlus, onSelect: () => onOpen('report', null, nextIssue(r, crm.reports)) },
                        ]}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </Some>
        )}
      </section>
    </>
  );
}

function Research({ crm, creators, notify, onOpen }) {
  const [kind, setKind] = useState('');
  const [query, setQuery] = useState('');
  const live = crm.research.filter((x) => (kind === 'archived' ? x.archived : !x.archived) && (!query || researchText(x).includes(plain(query))));
  const shown = live.filter((x) => !kind || kind === 'archived' || x.kind === kind).sort((a, b) => (b.seenOn || b.createdAt).localeCompare(a.seenOn || a.createdAt));
  return (
    <>
      <div className="toolbar panel talentTools">
        <SearchBox label="Search research" placeholder="Search trends, sources, platforms…" value={query} onChange={setQuery} />
        <select aria-label="Kind of research" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">Everything</option>
          {RESEARCH_KINDS.map((k) => (
            <option key={k}>{k}</option>
          ))}
          <option value="archived">Archived</option>
        </select>
        <button type="button" onClick={() => onOpen('research', null, { seenOn: today() })}>
          <Plus size={14} />
          Add research
        </button>
      </div>
      <p className="autoNote">Save a finding once and use it in as many reports as you need.</p>
      <section className="panel requests">
        {!shown.length ? (
          <Empty icon={FlaskConical} title={crm.research.length ? 'Nothing here' : 'No research yet'}>
            <p>{crm.research.length ? 'Try another search or kind.' : 'Add a finding, or open a research file in the Import Center.'}</p>
          </Empty>
        ) : (
          <Some items={shown} limit={25}>
            {(some) => (
              <ul className="recordList wrapList">
                {some.map((x) => {
                  const uses = usedIn(x, crm.reports).length;
                  const who = creatorsOf(x, { reports: crm.reports, creators });
                  return (
                    <li key={x.id}>
                      <div>
                        <button type="button" className="dayMain" onClick={() => onOpen('research', x)}>
                          <b>{x.title}</b>
                          <small>{[x.kind, x.platform, x.niche, x.seenOn && shortDay(x.seenOn), uses ? `used in ${plural(uses, 'report')}` : 'not used yet'].filter(Boolean).join(' · ')}</small>
                        </button>
                        {x.summary && <p className="clamp">{x.summary}</p>}
                        {who.length > 0 && <small>For {who.join(', ')}</small>}
                      </div>
                      <Badge value={x.evidence} />
                      <ActionMenu
                        label={`More for ${x.title}`}
                        items={[
                          { label: 'Open', icon: Pencil, onSelect: () => onOpen('research', x) },
                          { label: x.archived ? 'Bring back' : 'Archive', onSelect: () => attempt(crm.saveResearch({ ...x, archived: !x.archived }, x), notify, x.archived ? 'Back in the library' : 'Archived') },
                        ]}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </Some>
        )}
      </section>
    </>
  );
}

/** Her own copy, from the Prompt Library, or the original text when she has none. */
function MasterPrompt({ text, version, copyPrompt, onCopy }) {
  return (
    <section className="panel trendTemplate">
      <div className="panelHead">
        <h2>
          Report template <span>{text.split('\n').length} LINES</span>
        </h2>
        <button type="button" onClick={onCopy}>
          <Copy size={14} />
          Copy
        </button>
      </div>
      {copyPrompt && (
        <p className="help trendNote">
          This is your copy, version {version}. Earlier versions are kept in its history.{' '}
          <button type="button" className="textButton" onClick={copyPrompt}>
            <Sparkles size={13} />
            Edit it
          </button>
        </p>
      )}
      <pre>{text}</pre>
    </section>
  );
}

export default function ReportsPage({ crm, creators, notify, onOpen, masterPrompt, masterVersion, onCopyMaster, onEditMaster }) {
  const [tab, setTab] = useState('reports');
  return (
    <>
      <div className="pageTabs">
        <Segmented label="Trend Report Center" value={tab} options={TABS} onChange={setTab} />
      </div>
      {tab === 'reports' && <Reports crm={crm} onOpen={onOpen} />}
      {tab === 'research' && <Research crm={crm} creators={creators} notify={notify} onOpen={onOpen} />}
      {tab === 'prompt' && <MasterPrompt text={masterPrompt} version={masterVersion} onCopy={onCopyMaster} copyPrompt={onEditMaster} />}
    </>
  );
}
