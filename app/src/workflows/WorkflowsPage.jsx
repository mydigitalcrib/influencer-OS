import { useEffect, useState } from 'react';
import { Archive, ArchiveRestore, ArrowLeft, Check, Clock3, CopyPlus, ExternalLink, ListChecks, Pencil, Play, Trash2, WandSparkles } from 'lucide-react';
import { gateFor, isRecruitment } from '../corporate/model.js';
import { GateNotice } from '../corporate/parts.jsx';
import { plural } from '../data.js';
import { categoryName } from '../prompts/model.js';
import { ActionMenu, AutoSaveField, Window, ask, shortDate } from '../ui.jsx';
import WorkflowEditor from './WorkflowEditor.jsx';
import { isLink, nextStep, progressOf } from './model.js';

const fullName = (c) => [c.firstName, c.lastName].filter(Boolean).join(' ');
const TABS = [
  ['workflows', 'Workflows'],
  ['active', 'In progress'],
  ['finished', 'Finished'],
  ['archive', 'Archive'],
];

/**
 * Prompt Workflows: the recipes, and the runs (each time you use one).
 * onUsePrompt(prompt, { creatorId, brandName }) opens Personalize. `asked` is { tab, runId, edit } set by the app.
 */
export default function WorkflowsPage({ lib, loading, creators, brands, notify, onUsePrompt, onOpenCreator, onCheck, settings, asked, onAsk }) {
  const { tab = 'workflows', runId = '', editing } = asked;
  const run = lib.workflowRuns.find((item) => item.id === runId);
  const act = (work, message) => async () => {
    try {
      const result = await work();
      if (message) notify(message);
      return result;
    } catch (err) {
      notify(err.message);
      return null;
    }
  };

  if (run)
    return (
      <RunView key={run.id} run={run} lib={lib} creators={creators} brands={brands} act={act} settings={settings} onCheck={onCheck} onUsePrompt={onUsePrompt} onOpenCreator={onOpenCreator} onBack={() => onAsk({ tab: run.archived ? 'archive' : run.status === 'completed' ? 'finished' : 'active' })} />
    );

  const runs = [...lib.workflowRuns].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  const lists = {
    workflows: lib.workflows.filter((item) => !item.archived),
    active: runs.filter((item) => !item.archived && item.status === 'active'),
    finished: runs.filter((item) => !item.archived && item.status === 'completed'),
    archive: [...lib.workflows.filter((item) => item.archived), ...runs.filter((item) => item.archived)],
  };
  const shown = lists[tab];

  const removeWorkflow = async (item) => {
    const answer = await ask({
      title: `Delete “${item.title}” for good?`,
      body: <p>Its runs stay, because each one has its own copy of the steps. This can’t be undone, except by restoring a backup.</p>,
      actions: [{ value: 'yes', label: 'Delete for good', tone: 'danger' }],
    });
    if (answer) act(() => lib.deleteWorkflow(item.id), 'Workflow deleted')();
  };

  const workflowCard = (item) => (
    <article key={item.id} className="panel promptCard">
      <div className="promptTop">
        <span className="toolBadge">{categoryName(item.categoryId, lib.promptCategories)}</span>
      </div>
      <h2>
        <button type="button" onClick={() => onAsk({ tab, editing: item })}>
          {item.title}
        </button>
      </h2>
      <p>{item.description || 'No description yet.'}</p>
      <small className="promptDates">
        {plural(item.steps.length, 'step')}
        {item.estimatedMinutes ? ` · about ${item.estimatedMinutes} min` : ''}
      </small>
      <div className="promptActions">
        {item.archived ? (
          <button type="button" onClick={act(() => lib.patchWorkflow(item.id, { archived: false }), 'Workflow restored')}>
            <ArchiveRestore size={14} />
            Restore
          </button>
        ) : (
          <>
            <button type="button" className="strong" onClick={() => onAsk({ tab, starting: item })}>
              <Play size={14} />
              Start
            </button>
            <button type="button" onClick={() => onAsk({ tab, editing: item })}>
              <Pencil size={14} />
              Edit
            </button>
          </>
        )}
        <ActionMenu
          label={`More actions for ${item.title}`}
          items={[
            { label: 'Duplicate', icon: CopyPlus, onSelect: act(() => lib.duplicateWorkflow(item.id), 'Workflow duplicated') },
            !item.archived && { label: 'Archive', icon: Archive, onSelect: act(() => lib.patchWorkflow(item.id, { archived: true }), 'Workflow archived') },
            item.archived && { label: 'Delete for good', icon: Trash2, danger: true, onSelect: () => removeWorkflow(item) },
          ]}
        />
      </div>
    </article>
  );

  const runCard = (item) => {
    const { done, total, percent } = progressOf(item);
    const linked = [creators.find((c) => c.id === item.links.creatorId), item.links.brandName].filter(Boolean).map((link) => (typeof link === 'string' ? link : fullName(link)));
    return (
      <article key={item.id} className="panel promptCard">
        <div className="promptTop">
          <span className="toolBadge">{item.workflowTitle}</span>
        </div>
        <h2>
          <button type="button" onClick={() => onAsk({ tab, runId: item.id })}>
            {item.title}
          </button>
        </h2>
        <p>{item.status === 'completed' ? `Finished ${shortDate(item.completedAt)}` : `Next: ${nextStep(item)?.title || 'nothing left'}`}</p>
        <div className="progress" role="img" aria-label={`${done} of ${total} steps done`}>
          <i style={{ width: `${percent}%` }} />
        </div>
        <small className="promptDates">
          {done} of {total} steps · Started {shortDate(item.startedAt)}
          {linked.length ? ` · ${linked.join(', ')}` : ''}
        </small>
        <div className="promptActions">
          <button type="button" className="strong" onClick={() => onAsk({ tab, runId: item.id })}>
            <Play size={14} />
            {item.status === 'completed' || item.archived ? 'Open' : 'Continue'}
          </button>
          <RunMenu run={item} lib={lib} act={act} />
        </div>
      </article>
    );
  };

  return (
    <>
      <div className="filters pageTabs">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" className={tab === id ? 'chosen' : ''} aria-pressed={tab === id} onClick={() => onAsk({ tab: id })}>
            {label}
            {id !== 'workflows' && lists[id].length > 0 && ` (${lists[id].length})`}
          </button>
        ))}
      </div>
      {shown.length > 0 && <div className="promptGrid">{shown.map((item) => (item.workflowTitle !== undefined ? runCard(item) : workflowCard(item)))}</div>}
      {!shown.length && !loading && (
        <section className="panel empty">
          <ListChecks size={28} />
          <h3>{{ workflows: 'No workflows yet', active: 'Nothing in progress', finished: 'Nothing finished yet', archive: 'The archive is empty' }[tab]}</h3>
          <p>
            {
              {
                workflows: 'Put the steps you repeat in order, each with its prompt and tool.',
                active: 'Start a workflow and it stays here until you finish it. You can stop and come back any time.',
                finished: 'Runs appear here when every step is done.',
                archive: 'Archived workflows and runs can be restored any time.',
              }[tab]
            }
          </p>
          {tab === 'workflows' ? (
            <button type="button" onClick={() => onAsk({ tab, editing: 'new' })}>
              + New workflow
            </button>
          ) : (
            <button type="button" onClick={() => onAsk({ tab: 'workflows' })}>
              See workflows
            </button>
          )}
        </section>
      )}
      {editing && <WorkflowEditor workflow={editing === 'new' ? null : editing} lib={lib} notify={notify} onClose={() => onAsk({ tab })} />}
      {asked.starting && (
        <StartRun
          workflow={asked.starting}
          creators={creators}
          brands={brands}
          links={asked.links}
          onClose={() => onAsk({ tab })}
          onStart={async (options) => {
            const started = await act(() => lib.startRun(asked.starting.id, options), 'Workflow started')();
            if (started) onAsk({ tab: 'active', runId: started.id });
          }}
        />
      )}
    </>
  );
}

function RunMenu({ run, lib, act, onGone }) {
  return (
    <ActionMenu
      label={`More actions for ${run.title}`}
      items={[
        run.archived
          ? { label: 'Restore from archive', icon: ArchiveRestore, onSelect: act(() => lib.patchRun(run.id, { archived: false }), 'Run restored') }
          : { label: 'Archive', icon: Archive, onSelect: act(() => lib.patchRun(run.id, { archived: true }), 'Run archived') },
        {
          label: 'Delete this run',
          icon: Trash2,
          danger: true,
          onSelect: async () => {
            const answer = await ask({
              title: `Delete “${run.title}”?`,
              body: <p>Its progress, notes and results will be deleted. The workflow itself stays.</p>,
              actions: [{ value: 'yes', label: 'Delete run', tone: 'danger' }],
            });
            if (!answer) return;
            onGone?.();
            act(() => lib.deleteRun(run.id), 'Run deleted')();
          },
        },
      ]}
    />
  );
}

function LinkFields({ links, creators, brands, onChange }) {
  return (
    <>
      <label>
        Creator
        <select value={links.creatorId} onChange={(e) => onChange({ ...links, creatorId: e.target.value })}>
          <option value="">No creator</option>
          {[...creators]
            .sort((a, b) => fullName(a).localeCompare(fullName(b)))
            .map((c) => (
              <option key={c.id} value={c.id}>
                {fullName(c) || 'Unnamed creator'}
              </option>
            ))}
        </select>
      </label>
      <label>
        Brand
        <input list="workflow-brands" value={links.brandName} placeholder="Optional" onChange={(e) => onChange({ ...links, brandName: e.target.value })} />
        <datalist id="workflow-brands">
          {brands.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </label>
    </>
  );
}

function StartRun({ workflow, creators, brands, links: given, onStart, onClose }) {
  const [links, setLinks] = useState({ creatorId: '', brandName: '', ...given });
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const creator = creators.find((c) => c.id === links.creatorId);
  const suggested = [workflow.title, creator && fullName(creator), links.brandName.trim()].filter(Boolean).join(' · ');
  return (
    <Window eyebrow="START A WORKFLOW" title={workflow.title} onClose={onClose}>
      <form
        className="stackForm"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          await onStart({ title: title.trim() || suggested, links: { creatorId: links.creatorId, brandName: links.brandName.trim() } });
          setBusy(false);
        }}
      >
        {workflow.instructions && <p className="help">{workflow.instructions}</p>}
        <LinkFields links={links} creators={creators} brands={brands} onChange={setLinks} />
        <label>
          Name of this run
          <input value={title} placeholder={suggested} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <div className="questionActions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            <Play size={15} />
            Start
          </button>
        </div>
      </form>
    </Window>
  );
}

/** One run, step by step. Everything you tick or write is saved as you go. */
function RunView({ run, lib, creators, brands, act, settings, onCheck, onUsePrompt, onOpenCreator, onBack }) {
  const [openId, setOpenId] = useState(() => nextStep(run)?.id || '');
  const [links, setLinks] = useState(run.links);
  const { done, total, percent } = progressOf(run);
  const creator = creators.find((c) => c.id === run.links.creatorId);

  // In a recruitment workflow, writing to someone (and what comes after) waits for their check in the company's Orvane OS.
  const promptOf = (step) => lib.prompts.find((p) => p.id === step.promptId);
  const firstWriting = run.steps.findIndex((step) => step.tool === 'Gmail' || (promptOf(step) && isRecruitment(promptOf(step))));
  const recruiting = isRecruitment({ title: run.workflowTitle }) || run.steps.some((step) => promptOf(step) && isRecruitment(promptOf(step)));
  const held = recruiting && creator && firstWriting >= 0 && !gateFor(creator, settings).open;
  const isHeld = (step, i) => held && i >= firstWriting && !step.done;

  // The linked brand saves shortly after you stop typing; the creator right away.
  useEffect(() => {
    if (JSON.stringify(links) === JSON.stringify(run.links)) return undefined;
    const timer = setTimeout(act(() => lib.patchRun(run.id, { links })), links.creatorId !== run.links.creatorId ? 0 : 600);
    return () => clearTimeout(timer);
  }, [links]);

  const tick = async (step) => {
    const after = await act(() => lib.patchStep(run.id, step.id, { done: !step.done }), !step.done && done + 1 === total ? 'All steps done. Nice work.' : '')();
    if (after && !step.done) setOpenId(nextStep(after)?.id || '');
  };

  return (
    <>
      <div className="runTop">
        <button type="button" onClick={onBack}>
          <ArrowLeft size={15} />
          All runs
        </button>
        <RunMenu run={run} lib={lib} act={act} onGone={onBack} />
      </div>
      <section className="panel runHead">
        <span className="toolBadge">{run.archived ? 'Archived' : run.status === 'completed' ? 'Finished' : 'In progress'}</span>
        <h2>{run.title}</h2>
        {run.instructions && <p>{run.instructions}</p>}
        <div className="progress" role="img" aria-label={`${done} of ${total} steps done`}>
          <i style={{ width: `${percent}%` }} />
        </div>
        <small>
          {done} of {total} steps done · Started {shortDate(run.startedAt)}
          {run.completedAt ? ` · Finished ${shortDate(run.completedAt)}` : ''}
        </small>
        <div className="formgrid">
          <LinkFields links={links} creators={creators} brands={brands} onChange={setLinks} />
        </div>
        {creator && (
          <button type="button" className="textButton" onClick={() => onOpenCreator(creator)}>
            Open {fullName(creator)}’s profile
          </button>
        )}
        {recruiting && creator && <GateNotice creator={creator} settings={settings} onCheck={() => onCheck(creator)} />}
        <AutoSaveField label="Notes" value={run.notes} rows={2} placeholder="Anything to remember about this run" onSave={(notes) => act(() => lib.patchRun(run.id, { notes }))()} />
      </section>
      <ol className="stepList">
        {run.steps.map((step, i) => {
          const prompt = lib.prompts.find((p) => p.id === step.promptId);
          const isOpen = openId === step.id;
          return (
            <li key={step.id} className={`panel stepCard runStep${step.done ? ' done' : ''}`}>
              <div className="stepHead">
                <button type="button" className="stepTick" role="checkbox" aria-checked={step.done} aria-label={`Step ${i + 1}: ${step.title}`} disabled={isHeld(step, i)} title={isHeld(step, i) ? 'Check them in Orvane OS first' : undefined} onClick={() => tick(step)}>
                  {step.done ? <Check size={15} /> : i + 1}
                </button>
                <button type="button" className="stepTitle" aria-expanded={isOpen} onClick={() => setOpenId(isOpen ? '' : step.id)}>
                  <span>{step.title}</span>
                  <small>
                    {step.tool}
                    {step.done ? ` · Done ${shortDate(step.doneAt)}` : ''}
                    {step.output && !isOpen ? ' · Has a result' : ''}
                  </small>
                </button>
                {prompt && (
                  <button type="button" onClick={() => onUsePrompt(prompt, links)}>
                    <WandSparkles size={14} />
                    <span className="hideOnPhone">Personalize prompt</span>
                  </button>
                )}
              </div>
              {isOpen && (
                <div className="stepBody">
                  {step.instructions && <p>{step.instructions}</p>}
                  {(step.inputs || step.outputs) && (
                    <small>
                      {step.inputs && <>Needs: {step.inputs}</>}
                      {step.inputs && step.outputs && ' · '}
                      {step.outputs && <>Result: {step.outputs}</>}
                    </small>
                  )}
                  {step.promptId && !prompt && <p className="help">The prompt for this step was deleted from the library.</p>}
                  <div className="formgrid">
                    <AutoSaveField label="Result: a link, file name or summary" value={step.output} onSave={(output) => act(() => lib.patchStep(run.id, step.id, { output }))()} />
                    <AutoSaveField label="Notes" value={step.notes} onSave={(notes) => act(() => lib.patchStep(run.id, step.id, { notes }))()} />
                  </div>
                  {isLink(step.output) && (
                    <a className="guideLink" href={step.output.trim()} target="_blank" rel="noreferrer">
                      Open result <ExternalLink size={13} />
                    </a>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {run.status === 'completed' && !run.archived && (
        <div className="runDone">
          <Clock3 size={15} />
          All done. Archive this run to keep your list short.
          <button type="button" onClick={act(() => lib.patchRun(run.id, { archived: true }), 'Run archived')}>
            Archive
          </button>
        </div>
      )}
    </>
  );
}
