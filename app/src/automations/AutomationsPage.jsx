// Automation Center: what Isabelle's other tools do for her, when, and what she's confirmed. Nothing is run from here.
import { useState } from 'react';
import { Bot, Check, Copy, History, Pencil, Play, TriangleAlert } from 'lucide-react';
import { HistoryList } from '../crm/parts.jsx';
import { Chips, attempt } from '../daily/parts.jsx';
import { today } from '../data.js';
import { countsText } from '../imports/store.js';
import { TYPES, typeById } from '../imports/types.js';
import { Badge, Empty, Field, OutLink, RecordWindow } from '../talent/parts.jsx';
import { ActionMenu, Window, ask, shortDay } from '../ui.jsx';
import { AUTO_STATUS, EMPTY_AUTOMATION, EMPTY_RUN, RESULTS, TOOLS, WEEK, scheduleText, stateOf } from './model.js';

const about = (run) => (run.kind !== 'import' ? run.note : run.import.undoneAt ? `“${run.import.file}”, import undone` : `${countsText(run.import)} from “${run.import.file}”`);

function AutomationWindow({ record, isNew, crm, lib, notify, onClose }) {
  return (
    <RecordWindow
      eyebrow={isNew ? 'NEW AUTOMATION' : 'AUTOMATION'}
      title={isNew ? 'Add an automation' : record.name}
      className="crmWindow"
      noValidate
      value={record}
      isNew={isNew}
      deleteText="The runs you wrote down for it go too. This doesn’t stop the task in its tool: do that there."
      onSave={async (value) => {
        await crm.saveAutomation(value, isNew ? null : record);
        notify('Automation saved');
      }}
      onDelete={() => crm.deleteAutomation(record.id).then(() => notify('Automation deleted here'))}
      onClose={onClose}
    >
      {(value, change) => {
        const box = (f) => <Field key={f.key} field={f} value={value[f.key]} onChange={change} />;
        const toggle = (id) => change({ days: value.days.includes(id) ? value.days.filter((d) => d !== id) : [...value.days, id] });
        const choices = (list, now) => [['', 'None'], ...list.filter((x) => !x.archived || x.id === now).map((x) => [x.id, x.title])];
        return (
          <>
            <div className="formgrid">
              {box({ key: 'name', label: 'Name', full: true })}
              {box({ key: 'description', label: 'What it does', type: 'textarea', rows: 2 })}
              {box({ key: 'tool', label: 'Tool', type: 'select', options: TOOLS })}
              {box({ key: 'responsible', label: 'Who looks after it' })}
              {box({ key: 'status', label: 'Status', type: 'select', options: AUTO_STATUS })}
              {box({ key: 'time', label: 'Time (São Paulo)', type: 'time' })}
            </div>
            <div className="weekDays" role="group" aria-label="Days it runs">
              {WEEK.map(([id, label]) => (
                <button type="button" key={id} aria-pressed={value.days.includes(id)} onClick={() => toggle(id)}>
                  {label}
                </button>
              ))}
            </div>
            <p className="help">“Reported active” means you know it’s running. The workspace can’t see, start or stop it: changing this doesn’t change the task in its tool.</p>
            <h3>How it works</h3>
            <div className="formgrid">
              {box({ key: 'promptId', label: 'Prompt', type: 'select', options: choices(lib.prompts, value.promptId) })}
              {box({ key: 'workflowId', label: 'Workflow', type: 'select', options: choices(lib.workflows, value.workflowId) })}
              {box({ key: 'importType', label: 'Kind of file it makes', type: 'select', options: [['', 'None'], ...TYPES.map((t) => [t.id, t.label])] })}
              {box({ key: 'link', label: 'Link to the task', type: 'url' })}
              {box({ key: 'inputs', label: 'What it needs', type: 'textarea', rows: 2 })}
              {box({ key: 'output', label: 'What it should give you', type: 'textarea', rows: 2 })}
              {box({ key: 'files', label: 'Files it uses', type: 'textarea', rows: 2 })}
              {box({ key: 'instructions', label: 'Instructions', type: 'textarea', rows: 3 })}
            </div>
            {!isNew && (
              <>
                <h3>Changes</h3>
                <HistoryList history={record.history} />
              </>
            )}
          </>
        );
      }}
    </RecordWindow>
  );
}

function RunsWindow({ automation, runs, crm, notify, onClose }) {
  async function remove(run) {
    if (await ask({ title: 'Delete this run?', body: <p>Only this note goes away.</p>, actions: [{ value: 'yes', label: 'Delete', tone: 'danger' }] })) attempt(crm.deleteAutomationRun(run.id), notify, 'Run deleted');
  }
  return (
    <Window title={automation.name} eyebrow="RUNS YOU’VE CONFIRMED" onClose={onClose}>
      {runs.length ? (
        <ul className="recordList wrapList">
          {runs.map((run) => (
            <li key={run.id}>
              <div>
                <b>{shortDay(run.on)}</b>
                {about(run) && <small>{about(run)}</small>}
              </div>
              <Badge value={run.kind === 'import' ? 'Imported' : run.result} />
              {run.kind === 'run' && (
                <button type="button" onClick={() => remove(run)}>
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="help">Nothing written down yet. Add a run, or import a file it made.</p>
      )}
    </Window>
  );
}

const VIEWS = [
  ['all', 'All', () => true],
  ['current', 'In use', (a) => a.status === 'Reported active'],
  ['planned', 'Planned', (a) => a.status === 'Planned'],
  ['off', 'Paused or stopped', (a) => ['Paused', 'Stopped'].includes(a.status)],
];

export default function AutomationsPage({ crm, lib, editing, onEdit, notify, onPrompt, onWorkflow, onImport }) {
  const [view, setView] = useState('all');
  const [run, setRun] = useState(null);
  const [openId, setOpenId] = useState('');
  const shown = crm.automations.filter(VIEWS.find(([id]) => id === view)[2]).sort((a, b) => AUTO_STATUS.indexOf(a.status) - AUTO_STATUS.indexOf(b.status));
  const opened = crm.automations.find((a) => a.id === openId);
  const record = (a, result) => setRun({ ...EMPTY_RUN, id: crypto.randomUUID(), automationId: a.id, on: today(), result });

  return (
    <>
      <p className="autoNote">These run in ChatGPT, Claude or Codex, not here. The workspace can’t see them, so each one shows only what you’ve confirmed.</p>
      <Chips label="Which automations" value={view} options={VIEWS.map(([id, label, test]) => [id, label, crm.automations.filter(test).length])} onChange={setView} />
      {!shown.length ? (
        <section className="panel">
          <Empty icon={Bot} title={crm.automations.length ? 'Nothing here' : 'No automations yet'}>
            <p>{crm.automations.length ? 'Try another view.' : 'Add the tasks your other tools do for you.'}</p>
          </Empty>
        </section>
      ) : (
        <div className="autoGrid">
          {shown.map((a) => {
            const { confirmed, problem, next, unconfirmed } = stateOf(a, crm);
            const prompt = lib.prompts.find((p) => p.id === a.promptId);
            const workflow = lib.workflows.find((w) => w.id === a.workflowId);
            const facts = [
              ['Should give you', a.output],
              ['Last confirmed run', confirmed ? [shortDay(confirmed.on), about(confirmed)].filter(Boolean).join(' · ') : 'None yet'],
              ['Next, by its schedule', next && shortDay(next)],
              ['Good to know', a.instructions],
            ].filter(([, text]) => text);
            return (
              <article className="panel autoCard" key={a.id}>
                <div className="autoTop">
                  <div>
                    <h2>{a.name}</h2>
                    <small>{[a.tool, scheduleText(a)].join(' · ')}</small>
                  </div>
                  <Badge value={a.status} />
                </div>
                {a.description && <p>{a.description}</p>}
                <dl>
                  {facts.map(([label, text]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{text}</dd>
                    </div>
                  ))}
                </dl>
                {problem && (
                  <p className="stopText">
                    <TriangleAlert size={14} /> {shortDay(problem.on)}: {problem.note}
                  </p>
                )}
                {!problem && unconfirmed && <p className="help">You haven’t confirmed the run of {shortDay(unconfirmed)}.</p>}
                <OutLink href={a.link}>Open the task</OutLink>
                <footer>
                  {prompt && (
                    <button type="button" onClick={() => onPrompt(prompt)}>
                      <Copy size={14} /> Prompt
                    </button>
                  )}
                  {a.importType && (
                    <button type="button" title={`It makes a file of ${typeById(a.importType)?.label.toLowerCase()}`} onClick={() => onImport(a)}>
                      Import results
                    </button>
                  )}
                  <button type="button" onClick={() => record(a, 'Worked')}>
                    <Check size={14} /> It ran
                  </button>
                  <ActionMenu
                    label={`More for ${a.name}`}
                    items={[
                      { label: 'Change it', icon: Pencil, onSelect: () => onEdit({ record: { ...EMPTY_AUTOMATION, ...a }, isNew: false }) },
                      { label: 'It had a problem', icon: TriangleAlert, onSelect: () => record(a, 'Had a problem') },
                      { label: 'See its runs', icon: History, onSelect: () => setOpenId(a.id) },
                      workflow && { label: 'Start the workflow', icon: Play, onSelect: () => onWorkflow(workflow) },
                    ]}
                  />
                </footer>
              </article>
            );
          })}
        </div>
      )}
      {editing && <AutomationWindow key={editing.record.id} {...editing} crm={crm} lib={lib} notify={notify} onClose={() => onEdit(null)} />}
      {run && (
        <RecordWindow
          title={crm.automations.find((a) => a.id === run.automationId)?.name || 'Run'}
          eyebrow="WRITE DOWN A RUN"
          value={run}
          isNew
          noValidate
          fields={(value) => [
            { key: 'on', label: 'Day', type: 'date', max: today() },
            { key: 'result', label: 'How it went', type: 'select', options: RESULTS },
            { key: 'note', label: value.result === 'Worked' ? 'What it gave you' : 'What went wrong', type: 'textarea', rows: 3 },
          ]}
          onSave={async (value) => {
            await crm.saveAutomationRun(value);
            notify('Written down');
          }}
          onClose={() => setRun(null)}
        />
      )}
      {opened && <RunsWindow automation={opened} runs={stateOf(opened, crm).runs} crm={crm} notify={notify} onClose={() => setOpenId('')} />}
    </>
  );
}
