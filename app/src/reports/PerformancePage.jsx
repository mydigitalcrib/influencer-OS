// Performance Reports: how a creator did in a period, from saved checks and content results. She reads it before using it.
import { useMemo, useState } from 'react';
import { ChartNoAxesColumnIncreasing, Copy, Download, FolderPlus } from 'lucide-react';
import { addDays, isDate } from '../calendar.js';
import { CreatorSelect } from '../crm/parts.jsx';
import { attempt } from '../daily/parts.jsx';
import { plural, today } from '../data.js';
import { EMPTY_DOCUMENT } from '../knowledge/model.js';
import { fullName } from '../talent/model.js';
import { Avatar, Empty, OutLink } from '../talent/parts.jsx';
import { Segmented, download, shortDay } from '../ui.jsx';
import { changeText, performance, performanceText, valueText } from './performance.js';

const PERIODS = [['30', 'Last 30 days'], ['90', 'Last 90 days'], ['custom', 'Choose dates']];

export default function PerformancePage({ crm, creators, notify, copy, onOpen }) {
  const day = today();
  const [creatorId, setCreatorId] = useState('');
  const [period, setPeriod] = useState('30');
  const [dates, setDates] = useState({ from: addDays(day, -30), to: day });
  const [words, setWords] = useState('');
  const creator = creators.find((c) => c.id === creatorId);
  const from = period === 'custom' ? dates.from : addDays(day, -Number(period));
  const to = period === 'custom' ? dates.to : day;
  const valid = isDate(from) && isDate(to) && from <= to;
  const report = useMemo(() => creator && valid && performance(creator, crm, from, to), [creator, crm.analytics, crm.campaigns, crm.deliverables, from, to]);
  const text = report && !report.empty ? performanceText(creator, report, from, to, words) : '';
  const title = creator && `${fullName(creator)}: ${shortDay(from)} to ${shortDay(to)}`;
  // The ones with something to show come first in her mind: say how many there are.
  const withData = new Set([...crm.analytics, ...crm.campaigns].map((x) => x.creatorId));
  const readyOnes = creators.filter((c) => withData.has(c.id)).sort((a, b) => fullName(a).localeCompare(fullName(b)));
  const ready = readyOnes.length;

  return (
    <>
      <section className="panel requests perfTools">
        <div className="formgrid">
          <CreatorSelect
            value={creatorId}
            creators={creators}
            empty="Choose a creator"
            onChange={(id) => {
              setCreatorId(id);
              setWords('');
            }}
          />
          <div>
            <span className="boxLabel">Period</span>
            <Segmented label="Period" value={period} options={PERIODS} onChange={setPeriod} />
          </div>
          {period === 'custom' && (
            <>
              <label>
                From
                <input type="date" value={dates.from} max={dates.to} onChange={(e) => setDates({ ...dates, from: e.target.value })} />
              </label>
              <label>
                To
                <input type="date" value={dates.to} max={day} onChange={(e) => setDates({ ...dates, to: e.target.value })} />
              </label>
            </>
          )}
          {text && (
            <label className="full">
              Your words at the top (optional)
              <textarea rows={2} value={words} placeholder="What went well, and what you’d like to try next" onChange={(e) => setWords(e.target.value)} />
            </label>
          )}
        </div>
        {!valid && <p className="warnText">The last day has to come after the first one.</p>}
      </section>

      {!creator || !report || report.empty ? (
        <section className="panel">
          <Empty icon={ChartNoAxesColumnIncreasing} title={creator ? 'Nothing saved for this period' : 'Choose a creator'}>
            <p>
              {creator
                ? 'Add a check in their Social tab, or the results of their published content.'
                : ready
                  ? `${plural(ready, 'creator')} ${ready === 1 ? 'has' : 'have'} saved numbers or campaigns.`
                  : 'Reports use the checks in each creator’s Social tab and the results of their campaigns.'}
            </p>
            {!creator && ready > 0 && (
              <div className="pickPeople">
                {readyOnes.slice(0, 12).map((c) => (
                  <button type="button" key={c.id} onClick={() => setCreatorId(c.id)}>
                    <Avatar creator={c} /> {fullName(c)}
                  </button>
                ))}
              </div>
            )}
            {creator && (
              <button type="button" onClick={() => onOpen('creator', creator, {}, 'social')}>
                Open their Social tab
              </button>
            )}
          </Empty>
        </section>
      ) : (
        <section className="panel requests perfReport">
          <div className="perfHead">
            <div>
              <h2>{title}</h2>
              <p className="help">Only numbers you’ve saved. No amounts or private notes.</p>
            </div>
            <div className="deskActions">
              <button type="button" className="primary" onClick={() => copy(text, 'Report copied. Read it before you send it.')}>
                <Copy size={14} /> Copy
              </button>
              <button type="button" onClick={() => download(text, `performance-${fullName(creator).toLowerCase().replace(/[^\p{L}\d]+/gu, '-')}-${to}.md`, 'text/markdown')}>
                <Download size={14} /> Download
              </button>
              <button
                type="button"
                title="Keeps the report as it is today"
                onClick={() => attempt(crm.saveDocument({ ...EMPTY_DOCUMENT, id: crypto.randomUUID(), type: 'Performance report', title: `Performance, ${shortDay(from)} to ${shortDay(to)}`, date: day, content: text, creatorId: creator.id, creatorName: fullName(creator) }), notify, 'Saved in their files')}
              >
                <FolderPlus size={14} /> Save in their files
              </button>
            </div>
          </div>
          {report.platforms.map((p) => (
            <div key={p.platform}>
              <h3>{p.platform}</h3>
              <p className="help">{p.first ? `From ${shortDay(p.first)} to ${shortDay(p.last)}` : `Checked on ${shortDay(p.last)}`}</p>
              <dl className="perfNumbers">
                {p.rows.map((row) => (
                  <div key={row.key}>
                    <dt>{row.label}</dt>
                    <dd>
                      {valueText(row)}
                      {row.change && <small>{changeText(row)}</small>}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
          {report.pieces.length > 0 && (
            <>
              <h3>Brand content published</h3>
              <ul className="recordList">
                {report.pieces.map((p) => (
                  <li key={p.id}>
                    <div>
                      <b>{p.title}</b>
                      <small>{[p.campaign, shortDay(p.on)].join(' · ')}</small>
                      <p>{p.results.length ? p.results.map((r) => `${r.label}: ${r.value.toLocaleString('en-US')}`).join(' · ') : 'Results not in yet'}</p>
                      <OutLink href={p.url}>View</OutLink>
                    </div>
                    <button type="button" onClick={() => onOpen('piece', p.piece)}>
                      Open
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {report.results.length > 0 && (
            <>
              <h3>All content together</h3>
              <dl className="perfNumbers">
                {report.results.map((r) => (
                  <div key={r.label}>
                    <dt>{r.label}</dt>
                    <dd>
                      {r.total.toLocaleString('en-US')}
                      {r.from < report.pieces.length && <small>from {r.from} of {plural(report.pieces.length, 'piece')}</small>}
                    </dd>
                  </div>
                ))}
              </dl>
            </>
          )}
          {report.gaps.length > 0 && (
            <>
              <h3>What isn’t known</h3>
              {report.gaps.map((gap) => (
                <p className="help" key={gap}>
                  {gap}
                </p>
              ))}
            </>
          )}
        </section>
      )}
    </>
  );
}
