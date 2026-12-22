// The windows for one report and one research finding. They open like deals and brands do (see ../crm/CrmWindows.jsx).
import { useRef, useState } from 'react';
import { Copy, FileUp, Mail, Play } from 'lucide-react';
import { plain } from '../crm/model.js';
import { CreatorSelect, HistoryList, Tabs } from '../crm/parts.jsx';
import { plural } from '../data.js';
import { fullName } from '../talent/model.js';
import { Badge, Field, OutLink, RecordWindow } from '../talent/parts.jsx';
import { ask } from '../ui.jsx';
import { readIssue } from './issue.js';
import { CONFIRM_REPORT, DEPARTMENTS, EVIDENCE, REPORT_STAGES, REQUIREMENTS, RESEARCH_KINDS, atReportStage, missingChecks, reportTitle, reportValues, researchText, researchTwin, sourcesOf, stageRank, usedIn } from './model.js';

const PROMPTS = [
  ['starter-weekly-trend-research', 'Research'],
  ['starter-trend-verification', 'Check the sources'],
  ['starter-trend-report-yaml', 'Issue file'],
  ['starter-trend-report-publishing', 'Publishing'],
];
const FLOW = 'starter-flow-weekly-trend-report';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Asks before a stage that says something really happened, naming what's still missing. */
async function confirmStage(report, stage) {
  const question = CONFIRM_REPORT[stage];
  if (!question || stageRank(report.stage) >= stageRank(stage)) return true;
  const missing = missingChecks(report);
  return (
    (await ask({
      title: question,
      body: (
        <>
          {missing.length > 0 && (
            <>
              <p>Not ticked yet:</p>
              <ul>
                {missing.map(([id, label]) => (
                  <li key={id}>{label}</li>
                ))}
              </ul>
            </>
          )}
          <p>This only records it here. Nothing is published or sent for you.</p>
        </>
      ),
      actions: [{ value: 'yes', label: `Yes, mark as ${stage.toLowerCase()}`, tone: 'primary' }],
    })) === 'yes'
  );
}

/** Tick the findings a report uses. */
function ResearchPicker({ value, research, onChange }) {
  const [query, setQuery] = useState('');
  const q = plain(query);
  const list = research.filter((x) => value.includes(x.id) || !x.archived).filter((x) => !q || researchText(x).includes(q));
  const sorted = [...list].sort((a, b) => Number(value.includes(b.id)) - Number(value.includes(a.id)) || (b.seenOn || '').localeCompare(a.seenOn || ''));
  if (!research.length) return <p className="help">The research library is empty. Add findings there, then tick the ones this report uses.</p>;
  return (
    <>
      <input type="search" aria-label="Search the research library" placeholder="Search the research library" value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul className="tickList">
        {sorted.slice(0, 40).map((x) => (
          <li key={x.id}>
            <label className="checkRow">
              <input type="checkbox" checked={value.includes(x.id)} onChange={(e) => onChange(e.target.checked ? [...value, x.id] : value.filter((id) => id !== x.id))} />
              <span>
                <b>{x.title}</b>
                <small>{[x.kind, x.platform, x.evidence].filter(Boolean).join(' · ')}</small>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {sorted.length > 40 && <p className="help">And {sorted.length - 40} more. Search to narrow it down.</p>}
      {!sorted.length && <p className="help">Nothing matches that search.</p>}
    </>
  );
}

export function ReportWindow({ record, isNew, crm, creators, lib, notify, onClose, onPrompt, onWorkflow, onEmail }) {
  const [tab, setTab] = useState('report');
  const [found, setFound] = useState('');
  const file = useRef(null);

  async function fillFrom(chosen, value, change) {
    try {
      const issue = readIssue(await chosen.text());
      change({ ...issue.details, checks: { ...value.checks, ...issue.checks }, yaml: value.yaml.trim() || chosen.name, ...(stageRank(value.stage) < stageRank('YAML prepared') ? { stage: 'YAML prepared' } : {}) });
      setFound(`Read from ${chosen.name}: ${issue.found}. Check it, then save.`);
    } catch (err) {
      setFound('');
      notify(err.message, 8000);
    }
  }

  return (
    <RecordWindow
      eyebrow={isNew ? 'NEW REPORT' : 'TREND REPORT'}
      title={isNew ? 'Add a report' : reportTitle(record)}
      className="crmWindow"
      noValidate
      value={record}
      isNew={isNew}
      deleteText="The research it uses stays in your library, and the report’s website isn’t touched."
      onSave={async (value) => {
        await crm.saveReport(value, isNew ? null : record);
        notify('Report saved');
      }}
      onDelete={() => crm.deleteReport(record.id).then(() => notify('Report deleted here'))}
      onClose={onClose}
    >
      {(value, change) => {
        const box = (f) => <Field key={f.key} field={f} value={value[f.key]} onChange={change} />;
        const changed = !same(value, record);
        const start = { creatorId: value.creatorId, extra: reportValues(value) };
        const flow = lib.workflows.find((w) => w.id === FLOW);
        return (
          <>
            <Tabs
              label="Report"
              value={tab}
              onChange={setTab}
              tabs={[['report', 'Report'], ['research', `Research${value.researchIds.length ? ` (${value.researchIds.length})` : ''}`], ['links', 'Links & delivery'], !isNew && ['history', 'History']]}
            />
            {tab === 'report' && (
              <>
                <div className="formgrid">
                  <label>
                    Stage
                    <select
                      value={value.stage}
                      onChange={async (e) => {
                        const stage = e.target.value;
                        if (await confirmStage(value, stage)) change(atReportStage(value, stage));
                      }}
                    >
                      {REPORT_STAGES.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  {box({ key: 'due', label: 'Send it by', type: 'date' })}
                  <CreatorSelect
                    value={value.creatorId}
                    savedName={value.creatorName}
                    creators={creators}
                    empty="No creator"
                    onChange={(creatorId) => {
                      const c = creators.find((x) => x.id === creatorId);
                      change({ creatorId, creatorName: c ? fullName(c) : '', niche: value.niche || c?.niche || '' });
                    }}
                  />
                  {box({ key: 'issueNumber', label: 'Issue number', type: 'number', step: 1 })}
                  {box({ key: 'start', label: 'First day', type: 'date' })}
                  {box({ key: 'end', label: 'Last day', type: 'date' })}
                  {box({ key: 'niche', label: 'Topic or niche' })}
                  {box({ key: 'audience', label: 'Who it’s for' })}
                  {box({ key: 'department', label: 'Department', type: 'select', options: DEPARTMENTS })}
                  {box({ key: 'title', label: 'Title (optional)', placeholder: reportTitle({ ...value, title: '' }) })}
                </div>
                <div className="deskActions">
                  <button type="button" onClick={() => file.current.click()}>
                    <FileUp size={14} />
                    Fill in from an issue file
                  </button>
                  <input
                    ref={file}
                    type="file"
                    hidden
                    accept=".yaml,.yml"
                    aria-label="Issue file"
                    onChange={(e) => {
                      const [chosen] = e.target.files;
                      e.target.value = '';
                      if (chosen) fillFrom(chosen, value, change);
                    }}
                  />
                </div>
                <p className="help" role="status">{found || 'The .yaml file from the creator’s report site. It’s only read, never changed.'}</p>
                <h3>What every issue needs</h3>
                <ul className="tickList plainTicks">
                  {REQUIREMENTS.map(([id, label]) => (
                    <li key={id}>
                      <label className="checkRow">
                        <input type="checkbox" checked={!!value.checks[id]} onChange={(e) => change({ checks: { ...value.checks, [id]: e.target.checked } })} />
                        {label}
                      </label>
                    </li>
                  ))}
                </ul>
                <h3>Next step with a prompt</h3>
                <div className="deskActions">
                  {PROMPTS.map(([id, label]) => [lib.prompts.find((p) => p.id === id && !p.archived), label])
                    .filter(([p]) => p)
                    .map(([p, label]) => (
                      <button type="button" key={p.id} title={p.title} onClick={() => onPrompt(p, start)}>
                        <Copy size={14} />
                        {label}
                      </button>
                    ))}
                  {flow && !isNew && (
                    <button type="button" onClick={() => onWorkflow(flow, { creatorId: value.creatorId }, changed)}>
                      <Play size={14} />
                      Start the workflow
                    </button>
                  )}
                </div>
              </>
            )}
            {tab === 'research' && (
              <>
                <h3>From your library</h3>
                <ResearchPicker value={value.researchIds} research={crm.research} onChange={(researchIds) => change({ researchIds })} />
                <h3>About this research</h3>
                <div className="formgrid">
                  {box({ key: 'evidence', label: 'How far it’s been checked', type: 'select', options: EVIDENCE })}
                  {box({ key: 'researchDate', label: 'Research finished on', type: 'date' })}
                  {box({ key: 'notes', label: 'Notes', type: 'textarea', rows: 4 })}
                  {box({ key: 'sources', label: 'Other sources, one per line', type: 'textarea', rows: 3 })}
                </div>
              </>
            )}
            {tab === 'links' && (
              <>
                <div className="formgrid">
                  {box({ key: 'yaml', label: 'Issue file (YAML)', placeholder: 'orvane-…/src/content/issues/004-….yaml', full: true })}
                  {box({ key: 'previewUrl', label: 'Preview link', type: 'url', full: true, placeholder: 'http://localhost:…' })}
                  {box({ key: 'publishedUrl', label: 'Published link', type: 'url', full: true })}
                  {box({ key: 'pdf', label: 'PDF: link or where it’s saved', full: true })}
                  {box({ key: 'publishedOn', label: 'Published on', type: 'date' })}
                  {box({ key: 'deliveredOn', label: 'Sent to the creator on', type: 'date' })}
                  {box({ key: 'feedback', label: 'What the creator said', type: 'textarea', rows: 3 })}
                </div>
                <div className="deskActions">
                  <OutLink href={value.publishedUrl}>Open the report</OutLink>
                  <button type="button" onClick={() => onEmail('tpl-weekly-update', start)}>
                    <Mail size={14} />
                    Write the delivery message
                  </button>
                </div>
                <p className="help">You send it yourself. Then mark the report as delivered.</p>
              </>
            )}
            {tab === 'history' && <HistoryList history={record.history} />}
          </>
        );
      }}
    </RecordWindow>
  );
}

export function ResearchWindow({ record, isNew, crm, creators, notify, onOpen, isOpenBelow, onClose }) {
  const uses = usedIn(record, crm.reports);
  return (
    <RecordWindow
      eyebrow={isNew ? 'NEW RESEARCH' : 'TREND RESEARCH'}
      title={isNew ? 'Add research' : record.title}
      className="crmWindow"
      noValidate
      value={record}
      isNew={isNew}
      deleteText={uses.length ? `${plural(uses.length, 'report')} will stop using it.` : undefined}
      onSave={async (value) => {
        const twin = isNew && researchTwin(value, crm.research);
        if (twin) {
          const answer = await ask({
            title: 'You may already have this',
            body: (
              <p>
                “{twin.record.title}” has {twin.why}.
              </p>
            ),
            cancel: 'Keep editing',
            actions: [{ value: 'open', label: 'Open the saved one', tone: 'primary' }, { value: 'both', label: 'Save both' }],
          });
          if (answer === 'open') onOpen('research', twin.record);
          if (answer !== 'both') return answer === 'open';
        }
        await crm.saveResearch(value, isNew ? null : record);
        notify('Research saved');
        return true;
      }}
      onDelete={() => crm.deleteResearch(record.id).then(() => notify('Research deleted'))}
      onClose={onClose}
    >
      {(value, change) => {
        const box = (f) => <Field key={f.key} field={f} value={value[f.key]} onChange={change} />;
        const linked = sourcesOf(value.sources).filter((s) => s.url);
        return (
          <>
            <div className="formgrid">
              {box({ key: 'title', label: 'What you found', full: true })}
              {box({ key: 'kind', label: 'What it is', type: 'select', options: RESEARCH_KINDS })}
              {box({ key: 'seenOn', label: 'Seen on', type: 'date' })}
              {box({ key: 'platform', label: 'Platform', placeholder: 'TikTok, Instagram, Reddit…' })}
              {box({ key: 'niche', label: 'Niche' })}
              {box({ key: 'region', label: 'Region' })}
              {box({ key: 'evidence', label: 'How far it’s been checked', type: 'select', options: EVIDENCE })}
              {box({ key: 'summary', label: 'What’s happening, and why it matters', type: 'textarea', rows: 4 })}
              {box({ key: 'sources', label: 'Sources, one per line', type: 'textarea', rows: 3, placeholder: 'Name of the source https://…' })}
              {box({ key: 'limits', label: 'What couldn’t be confirmed', type: 'textarea', rows: 2 })}
            </div>
            {linked.length > 0 && (
              <div className="sourceLinks">
                {linked.map((s) => (
                  <OutLink key={s.url} href={s.url}>
                    {s.label}
                  </OutLink>
                ))}
              </div>
            )}
            <h3>Useful for</h3>
            <div className="chipRow">
              {value.creatorIds.map((id) => {
                const c = creators.find((x) => x.id === id);
                return (
                  c && (
                    <button type="button" key={id} className="nameChip" aria-label={`Remove ${fullName(c)}`} onClick={() => change({ creatorIds: value.creatorIds.filter((x) => x !== id) })}>
                      {fullName(c)} ×
                    </button>
                  )
                );
              })}
            </div>
            <div className="formgrid">
              <CreatorSelect label="Add a creator" value="" creators={creators.filter((c) => !value.creatorIds.includes(c.id))} empty="Choose a creator" onChange={(id) => id && change({ creatorIds: [...value.creatorIds, id] })} />
            </div>
            {uses.length > 0 && (
              <>
                <h3>Used in</h3>
                <ul className="recordList">
                  {uses.map((r) => (
                    <li key={r.id}>
                      <div>
                        <b>{reportTitle(r)}</b>
                      </div>
                      <Badge value={r.stage} />
                      {!isOpenBelow(r.id) && (
                        <button type="button" onClick={() => onOpen('report', r)}>
                          Open
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        );
      }}
    </RecordWindow>
  );
}
