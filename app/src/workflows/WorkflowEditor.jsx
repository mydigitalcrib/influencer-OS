import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2 } from 'lucide-react';
import { allCategories } from '../prompts/model.js';
import { Window, ask } from '../ui.jsx';
import { STEP_TOOLS, checkWorkflow, moveItem, newStep, newWorkflow } from './model.js';

/** Build or change a workflow: its details and its steps, in order. Runs already started keep their own steps. */
export default function WorkflowEditor({ workflow, lib, notify, onClose }) {
  const [draft, setDraft] = useState(() => structuredClone(workflow) || newWorkflow({ steps: [newStep()] }));
  const [start] = useState(() => JSON.stringify(draft));
  const [openStep, setOpenStep] = useState(workflow ? '' : draft.steps[0].id);
  const [dragging, setDragging] = useState(null); // step id being dragged
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(draft) !== start;
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const setStep = (id, patch) => setDraft((d) => ({ ...d, steps: d.steps.map((step) => (step.id === id ? { ...step, ...patch } : step)) }));
  const move = (from, to) => setDraft((d) => ({ ...d, steps: moveItem(d.steps, from, to) }));
  const prompts = lib.prompts.filter((p) => !p.archived || draft.steps.some((step) => step.promptId === p.id)).sort((a, b) => a.title.localeCompare(b.title));

  useEffect(() => {
    if (!dirty) return undefined;
    const onLeave = (e) => e.preventDefault();
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [dirty]);

  async function save() {
    const problem = checkWorkflow(draft);
    setError(problem || '');
    if (problem) return false;
    setBusy(true);
    try {
      await lib.saveWorkflow({ ...draft, title: draft.title.trim() }, workflow || null);
      notify('Workflow saved');
      onClose();
      return true;
    } catch (err) {
      setError(err.message);
      setBusy(false);
      return false;
    }
  }
  const closing = useRef(false);
  async function close() {
    if (closing.current || busy) return;
    if (!dirty) {
      onClose();
      return;
    }
    closing.current = true;
    const answer = await ask({
      title: 'Save your changes?',
      body: <p>You have changes in “{draft.title.trim() || 'New workflow'}” that aren’t saved yet.</p>,
      cancel: 'Keep editing',
      actions: [
        { value: 'discard', label: 'Discard', tone: 'danger' },
        { value: 'save', label: 'Save', tone: 'primary' },
      ],
    });
    closing.current = false;
    if (answer === 'save') save();
    if (answer === 'discard') onClose();
  }
  function addStep() {
    const step = newStep();
    set({ steps: [...draft.steps, step] });
    setOpenStep(step.id);
  }

  return (
    <Window
      className="workflowEditor"
      eyebrow={workflow ? 'EDIT WORKFLOW' : 'NEW WORKFLOW'}
      title={draft.title.trim() || 'New workflow'}
      onClose={close}
      footer={
        <>
          {error ? (
            <span className="saveError" role="alert">
              {error}
            </span>
          ) : (
            <span className={`copyStatus${dirty ? ' warn' : ''}`}>{dirty ? 'Unsaved changes' : ''}</span>
          )}
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button type="button" className="primary" disabled={busy || !dirty} onClick={save}>
            {busy ? 'Saving…' : 'Save workflow'}
          </button>
        </>
      }
    >
      <div className="formgrid">
        <label className="full">
          Title
          <input autoFocus={!workflow} maxLength={200} value={draft.title} onChange={(e) => set({ title: e.target.value })} />
        </label>
        <label className="full">
          Description
          <input maxLength={400} value={draft.description} onChange={(e) => set({ description: e.target.value })} />
        </label>
        <label>
          Category
          <select value={draft.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
            {allCategories(lib.promptCategories).map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Estimated time in minutes (optional)
          <input inputMode="numeric" value={draft.estimatedMinutes} onChange={(e) => set({ estimatedMinutes: e.target.value.replace(/\D/g, '') })} />
        </label>
        <label className="full">
          Instructions
          <textarea rows={2} value={draft.instructions} onChange={(e) => set({ instructions: e.target.value })} />
        </label>
        <label className="full">
          Notes
          <textarea rows={2} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} />
        </label>
      </div>

      <h3 className="listHeading">Steps</h3>
      <ol className="stepList">
        {draft.steps.map((step, i) => (
          <li
            key={step.id}
            className={`stepCard${dragging === step.id ? ' dragging' : ''}`}
            onDragOver={(e) => {
              if (!dragging) return;
              e.preventDefault();
              if (dragging !== step.id) move(draft.steps.findIndex((item) => item.id === dragging), i);
            }}
            onDrop={(e) => e.preventDefault()}
          >
            <div className="stepHead">
              <span
                className="grip"
                title="Drag to reorder"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', step.title);
                  e.dataTransfer.setDragImage(e.currentTarget.closest('li'), 12, 18);
                  setDragging(step.id);
                }}
                onDragEnd={() => setDragging(null)}
              >
                <GripVertical size={16} />
              </span>
              <b className="stepNumber">{i + 1}</b>
              <button type="button" className="stepTitle" aria-expanded={openStep === step.id} onClick={() => setOpenStep(openStep === step.id ? '' : step.id)}>
                <span>{step.title || 'Untitled step'}</span>
                <small>{step.tool}</small>
              </button>
              <button type="button" className="icon" aria-label={`Move step ${i + 1} up`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                <ArrowUp size={15} />
              </button>
              <button type="button" className="icon" aria-label={`Move step ${i + 1} down`} disabled={i === draft.steps.length - 1} onClick={() => move(i, i + 1)}>
                <ArrowDown size={15} />
              </button>
              <button type="button" className="icon" aria-label={`Remove step ${i + 1}`} onClick={() => set({ steps: draft.steps.filter((item) => item.id !== step.id) })}>
                <Trash2 size={15} />
              </button>
            </div>
            {openStep === step.id && (
              <div className="formgrid stepFields">
                <label className="full">
                  What happens in this step
                  <input autoFocus={!step.title} maxLength={200} value={step.title} onChange={(e) => setStep(step.id, { title: e.target.value })} />
                </label>
                <label>
                  Done with
                  <select value={step.tool} onChange={(e) => setStep(step.id, { tool: e.target.value })}>
                    {[...new Set([...STEP_TOOLS, step.tool])].map((tool) => (
                      <option key={tool}>{tool}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Prompt
                  <select
                    value={step.promptId}
                    onChange={(e) => {
                      const prompt = prompts.find((p) => p.id === e.target.value);
                      setStep(step.id, { promptId: e.target.value, ...(prompt && STEP_TOOLS.includes(prompt.tool) ? { tool: prompt.tool } : {}), ...(prompt && !step.title ? { title: prompt.title } : {}) });
                    }}
                  >
                    <option value="">No prompt: done by hand</option>
                    {step.promptId && !prompts.some((p) => p.id === step.promptId) && <option value={step.promptId}>A prompt that was deleted</option>}
                    {prompts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="full">
                  Instructions
                  <textarea rows={2} value={step.instructions} onChange={(e) => setStep(step.id, { instructions: e.target.value })} />
                </label>
                <label>
                  What it needs
                  <input value={step.inputs} onChange={(e) => setStep(step.id, { inputs: e.target.value })} />
                </label>
                <label>
                  What comes out
                  <input value={step.outputs} onChange={(e) => setStep(step.id, { outputs: e.target.value })} />
                </label>
              </div>
            )}
          </li>
        ))}
      </ol>
      <button type="button" onClick={addStep}>
        <Plus size={15} />
        Add step
      </button>
      {workflow && <p className="help">Runs you already started keep the steps they started with.</p>}
    </Window>
  );
}
