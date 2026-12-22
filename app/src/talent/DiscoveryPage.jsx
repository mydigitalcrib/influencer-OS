// Creator Discovery: people worth a look, checked against Isabelle's own search. They are creators like any other, at
// an early stage, so recruiting someone never makes a second copy of them.
import { useMemo, useState } from 'react';
import { Check, ChevronDown, Download, ListChecks, ScanSearch, Search, ShieldCheck, SlidersHorizontal, Upload } from 'lucide-react';
import { STAGES, plural, searchText, today } from '../data.js';
import Queue from '../corporate/Queue.jsx';
import { queue, stateOf } from '../corporate/model.js';
import { Segmented, Window, download } from '../ui.jsx';
import { DEFAULT_WEIGHTS, NO_FILTERS, PRIORITIES, REPRESENTATION, SCORING, biggestPlatform, checkCriteria, criteriaFrom, isProspect, matchesFilters, scoreOf, toCompare, weightsFrom, whyNot } from './discovery.js';
import AddedMonths from './AddedMonths.jsx';
import { isArchived, withoutMonths } from './added.js';
import { fullName, numberOr, toList } from './model.js';
import { Avatar, Badge, Empty, StageBadge } from './parts.jsx';
import { ScoreText } from './Research.jsx';

const FIT = { yes: 'Meets your search', no: 'Outside your search', unknown: 'Details missing' };
const CSV_HEADERS =
  'First name,Last name,Public name,Instagram handle,TikTok handle,YouTube URL,Primary platform,Instagram followers,TikTok followers,YouTube subscribers,Average views,Engagement rate,Country,Language,Niche,Sub-niche,Public business email,Representation status,Existing agency,Recent activity,Last publication date,Previous partnerships,Commercial fit,Sources,Verification date,Notes';

function SearchSettings({ talent, notify, onClose }) {
  const criteria = criteriaFrom(talent.settings);
  const [form, setForm] = useState({ dailyTarget: criteria.dailyTarget, minFollowers: criteria.minFollowers, countries: criteria.countries.join(', '), niches: criteria.niches.join(', '), activeDays: criteria.activeDays, needSources: criteria.needSources !== false });
  const [weights, setWeights] = useState(weightsFrom(talent.settings));
  const [error, setError] = useState('');
  const total = SCORING.reduce((sum, [key]) => sum + (Number(weights[key]) || 0), 0);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  async function save(e) {
    e.preventDefault();
    if (total !== 100) return setError(`The points add up to ${total}. They need to add up to 100.`);
    try {
      await talent.saveSettings('discovery', {
        criteria: { dailyTarget: Number(form.dailyTarget) || 0, minFollowers: Number(form.minFollowers) || 0, countries: toList(form.countries), niches: toList(form.niches), activeDays: Math.max(0, Math.round(Number(form.activeDays)) || 0), needSources: form.needSources },
        weights: Object.fromEntries(SCORING.map(([key]) => [key, Number(weights[key]) || 0])),
      });
      notify('Your search was saved');
      return onClose();
    } catch (err) {
      return setError(err.message);
    }
  }
  return (
    <Window
      eyebrow="CREATOR DISCOVERY"
      title="What you’re looking for"
      className="recordWindow"
      onClose={onClose}
      footer={
        <>
          {error && (
            <span className="saveError" role="alert">
              {error}
            </span>
          )}
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" form="discovery-settings">
            Save <Check size={16} />
          </button>
        </>
      }
    >
      <form id="discovery-settings" className="stackForm" onSubmit={save}>
        <div className="formgrid">
          <label>
            Prospects per business day
            <input type="number" min={0} value={form.dailyTarget} onChange={set('dailyTarget')} />
          </label>
          <label>
            Followers on one platform, at least
            <input type="number" min={0} value={form.minFollowers} onChange={set('minFollowers')} />
          </label>
          <label className="full">
            Countries
            <input value={form.countries} placeholder="Empty = any country" onChange={set('countries')} />
          </label>
          <label className="full">
            Niches
            <input value={form.niches} placeholder="Empty = any niche" onChange={set('niches')} />
          </label>
          <label>
            Posted in the last (days)
            <input type="number" min={0} value={form.activeDays} onChange={set('activeDays')} />
          </label>
          <label className="checkRow">
            <input type="checkbox" checked={form.needSources} onChange={(e) => setForm({ ...form, needSources: e.target.checked })} />
            Needs a public link in Sources
          </label>
        </div>
        <p className="help">Only people who meet all of this count towards your day. The days are counted back from when they were checked; 0 turns it off. This is only your discovery search. My Digital Crib’s general follower minimum doesn’t change.</p>
        <div>
          <span className="fieldLabel">Points for each part of the score ({total} of 100)</span>
          <div className="formgrid weights">
            {SCORING.map(([key, label]) => (
              <label key={key}>
                {label}
                <input type="number" min={0} max={100} value={weights[key]} onChange={(e) => setWeights({ ...weights, [key]: e.target.value })} />
              </label>
            ))}
          </div>
          <button type="button" className="textButton" onClick={() => setWeights({ ...DEFAULT_WEIGHTS })}>
            Use the original points
          </button>
        </div>
      </form>
    </Window>
  );
}

/** Two ways to see the same people: the research list, and the check in the company's Crib HQ. */
export default function DiscoveryPage({ start = '', copy, onCreatorSaved, ...props }) {
  const { creators, talent, notify, onOpenCreator } = props;
  const [tab, setTab] = useState(start ? 'queue' : 'list');
  const waiting = useMemo(() => queue(creators, talent.settings).pending.length, [creators, talent.settings]);
  return (
    <>
      <div className="dayTabs">
        <Segmented
          label="What to show"
          value={tab}
          options={[
            ['list', 'Research', ScanSearch],
            ['queue', waiting ? `Check in Crib HQ (${waiting})` : 'Check in Crib HQ', ShieldCheck],
          ]}
          onChange={setTab}
        />
      </div>
      {tab === 'list' ? <Research {...props} /> : <Queue key={start} start={start || 'pending'} creators={creators} crm={talent} notify={notify} copy={copy} onCreatorSaved={onCreatorSaved} onOpenCreator={onOpenCreator} />}
    </>
  );
}

function Research({ creators, hiddenMonths, onHiddenMonths, talent, workflow, busy, notify, onImport, onWorkflow, onOpenCreator }) {
  const [filters, setFilters] = useState(NO_FILTERS);
  const [query, setQuery] = useState('');
  const [moreFilters, setMoreFilters] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [onlyDoubts, setOnlyDoubts] = useState(false);
  const criteria = criteriaFrom(talent.settings);
  const weights = weightsFrom(talent.settings);
  const prospects = creators.filter((c) => isProspect(c) && (filters.stage === 'Closed' || !isArchived(c)));
  const compare = useMemo(() => new Set(toCompare(creators).map((c) => c.id)), [creators]);
  const q = query.trim().toLowerCase();
  const shown = withoutMonths(prospects, hiddenMonths).filter((c) => (!q || searchText(c).includes(q)) && matchesFilters(c, filters, criteria) && (!onlyDoubts || compare.has(c.id)));
  const foundToday = creators.filter((c) => c.discoveryDate === today());
  const qualified = foundToday.filter((c) => checkCriteria(c, criteria).result === 'yes').length;
  const values = (key) => [...new Set(prospects.map((c) => c[key]).filter(Boolean))].sort();
  const set = (key) => (e) => setFilters({ ...filters, [key]: e.target.value });
  const active = Object.values(filters).filter(Boolean).length + (onlyDoubts ? 1 : 0);
  const pick = (key, label, options) => (
    <select aria-label={label} value={filters[key]} onChange={set(key)}>
      <option value="">{label}</option>
      {options.map((option) => (
        <option key={Array.isArray(option) ? option[0] : option} value={Array.isArray(option) ? option[0] : option}>
          {Array.isArray(option) ? option[1] : option}
        </option>
      ))}
    </select>
  );

  return (
    <>
      <section className="panel discoveryGoal">
        <div>
          <b>
            {qualified} of {criteria.dailyTarget} today
          </b>
          <small>
            {foundToday.length > qualified ? `${plural(foundToday.length, 'prospect')} found, ${qualified} confirmed to meet your search. The rest stay here to complete.` : 'Prospects found today that meet your search.'}
          </small>
          <div className="progress">
            <i style={{ width: `${criteria.dailyTarget ? Math.min(100, (qualified / criteria.dailyTarget) * 100) : 0}%` }} />
          </div>
        </div>
        <div>
          <b>Your search</b>
          <small>
            {numberOr(criteria.minFollowers)}+ followers on one platform · {criteria.countries.join(', ') || 'any country'} · {criteria.niches.join(', ') || 'any niche'}
            {Number(criteria.activeDays) > 0 && ` · posted in the last ${criteria.activeDays} days`}
            {criteria.needSources !== false && ' · public sources'}
          </small>
          <button type="button" className="textButton" onClick={() => setSettingsOpen(true)}>
            Change
          </button>
        </div>
        <div className="goalActions">
          {workflow && (
            <button type="button" onClick={() => onWorkflow(workflow)}>
              <ListChecks size={14} />
              Start the research workflow
            </button>
          )}
          <label className={`fileButton${busy ? ' off' : ''}`}>
            <Upload size={14} />
            Import research CSV
            <input
              type="file"
              accept=".csv"
              disabled={busy}
              onChange={(e) => {
                if (e.target.files?.[0]) onImport(e.target.files[0]);
                e.target.value = '';
              }}
            />
          </label>
          <button type="button" className="textButton" onClick={() => download(`${CSV_HEADERS}\r\n`, 'creator-research-template.csv', 'text/csv')}>
            <Download size={13} />
            Empty CSV with the right columns
          </button>
        </div>
      </section>

      <section className="panel database">
        <div className="toolbar">
          <div className="search">
            <Search size={17} />
            <input aria-label="Search prospects" placeholder="Search prospects…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          {pick('criteria', 'Any match', Object.entries(FIT))}
          {pick('stage', 'Any stage', STAGES)}
          <button type="button" aria-expanded={moreFilters} onClick={() => setMoreFilters(!moreFilters)}>
            <SlidersHorizontal size={15} />
            Filters{active ? ` · ${active}` : ''}
            <ChevronDown size={14} />
          </button>
        </div>
        {moreFilters && (
          <div className="moreFilters">
            {pick('country', 'Any country', values('country'))}
            {pick('niche', 'Any niche', values('niche'))}
            {pick('platform', 'Any platform', ['Instagram', 'TikTok', 'YouTube'])}
            <input type="number" min={0} aria-label="Followers from" placeholder="Followers from" value={filters.min} onChange={set('min')} />
            <input type="number" min={0} aria-label="Followers up to" placeholder="Followers up to" value={filters.max} onChange={set('max')} />
            <input type="number" min={0} aria-label="Engagement from (%)" placeholder="Engagement from %" value={filters.engagement} onChange={set('engagement')} />
            {pick('representation', 'Any representation', REPRESENTATION)}
            {pick('found', 'Found any time', [['0', 'Found today'], ['7', 'Last 7 days'], ['30', 'Last 30 days']])}
            {pick('priority', 'Any priority', PRIORITIES)}
            {pick('contact', 'With or without email', [['yes', 'Has an email'], ['no', 'No email yet']])}
            <label className="checkRow">
              <input type="checkbox" checked={onlyDoubts} onChange={(e) => setOnlyDoubts(e.target.checked)} />
              May be a duplicate
            </label>
            <button
              type="button"
              onClick={() => {
                setFilters(NO_FILTERS);
                setOnlyDoubts(false);
              }}
            >
              Clear filters
            </button>
          </div>
        )}
        <AddedMonths creators={prospects} hidden={hiddenMonths} onHidden={onHiddenMonths} />
        <div className="resultcount">
          {plural(shown.length, 'prospect')} <span>Not contacted yet, or found through research</span>
        </div>
        {shown.length > 0 && (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>PROSPECT</th>
                  <th>BIGGEST PLATFORM</th>
                  <th>NICHE</th>
                  <th>COUNTRY</th>
                  <th>YOUR SEARCH</th>
                  <th>REPRESENTATION</th>
                  <th>CRIB HQ</th>
                  <th>SCORE</th>
                  <th>STAGE</th>
                  <th>FOUND</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((c) => {
                  const biggest = biggestPlatform(c);
                  const fit = checkCriteria(c, criteria);
                  return (
                    <tr key={c.id} tabIndex={0} onClick={() => onOpenCreator(c)} onKeyDown={(e) => e.key === 'Enter' && onOpenCreator(c)}>
                      <td>
                        <div className="person">
                          <Avatar creator={c} />
                          <span>
                            <strong>{fullName(c)}</strong>
                            <small>{c.email || 'No email yet'}</small>
                            {compare.has(c.id) && <small className="warnText">May be a duplicate</small>}
                          </span>
                        </div>
                      </td>
                      <td>
                        {biggest ? <strong>{numberOr(biggest.followers)}</strong> : <span className="muted">Unknown</span>}
                        {biggest && <small>{biggest.platform || 'Platform not said'}</small>}
                      </td>
                      <td>{[c.niche, c.subNiche].filter(Boolean).join(' / ') || <span className="muted">Not added</span>}</td>
                      <td>{c.country || <span className="muted">Not added</span>}</td>
                      <td>
                        <Badge value={FIT[fit.result]} />
                        {fit.result !== 'yes' && <small>{whyNot(fit)}</small>}
                      </td>
                      <td>{c.representation || <span className="muted">Not checked</span>}</td>
                      <td>
                        <Badge value={stateOf(c, talent.settings)} />
                      </td>
                      <td>
                        <ScoreText score={scoreOf(c, weights)} />
                      </td>
                      <td>
                        <StageBadge creator={c} />
                      </td>
                      <td>{c.discoveryDate || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!shown.length && (
          <Empty icon={ScanSearch} title={prospects.length ? 'No prospects match these filters' : 'No prospects yet'}>
            <p>{prospects.length ? 'Try another search, clear the filters or show the months you hid.' : 'Do your research in ChatGPT, then import the CSV here. People you already have are recognised, not added twice.'}</p>
          </Empty>
        )}
      </section>
      {settingsOpen && <SearchSettings talent={talent} notify={notify} onClose={() => setSettingsOpen(false)} />}
    </>
  );
}
