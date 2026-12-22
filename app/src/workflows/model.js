// Prompt Workflows: a workflow is the reusable recipe; a run is one time you did it.
// Starting a run copies the steps, so editing the recipe later never changes a run in progress.
import { GENERAL_CATEGORY, TOOLS } from '../prompts/model.js';

/** Who or what does a step: the AI tools, plus the ones that aren't AI. */
export const STEP_TOOLS = [...TOOLS.filter((tool) => tool !== 'Custom'), 'Apollo', 'Gmail', 'Local scripts', 'Local OS', 'Isabelle', 'Custom'];

export const newStep = (patch = {}) => ({ id: crypto.randomUUID(), title: '', tool: 'ChatGPT', promptId: '', instructions: '', inputs: '', outputs: '', ...patch });

export const newWorkflow = (patch = {}, now = new Date()) => ({
  id: crypto.randomUUID(),
  title: '',
  description: '',
  categoryId: GENERAL_CATEGORY,
  estimatedMinutes: '',
  instructions: '',
  notes: '',
  steps: [],
  archived: false,
  createdAt: now.toISOString(),
  updatedAt: now.toISOString(),
  ...patch,
});

/** Returns a problem with a workflow, or null. */
export function checkWorkflow(workflow) {
  if (!workflow.title.trim()) return 'Give the workflow a title.';
  if (!workflow.steps.length) return 'Add at least one step.';
  const untitled = workflow.steps.findIndex((step) => !step.title.trim());
  if (untitled >= 0) return `Step ${untitled + 1} needs a title.`;
  const minutes = workflow.estimatedMinutes;
  if (minutes !== '' && (!Number.isFinite(Number(minutes)) || Number(minutes) < 0)) return 'Estimated time must be a number of minutes.';
  return null;
}

export const duplicateWorkflow = (workflow, now = new Date()) => {
  const { id, source, ...rest } = structuredClone(workflow);
  return newWorkflow(
    { ...rest, title: `${workflow.title} (copy)`, archived: false, steps: rest.steps.map((step) => ({ ...step, id: crypto.randomUUID() })), createdAt: now.toISOString(), updatedAt: now.toISOString() },
    now,
  );
};

/** Moves an item to another place in a list. */
export function moveItem(list, from, to) {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export const startRun = (workflow, { title, links = {} } = {}, now = new Date()) => ({
  id: crypto.randomUUID(),
  workflowId: workflow.id,
  title: title?.trim() || workflow.title,
  workflowTitle: workflow.title,
  instructions: workflow.instructions,
  status: 'active',
  archived: false,
  startedAt: now.toISOString(),
  updatedAt: now.toISOString(),
  completedAt: '',
  notes: '',
  links: { creatorId: '', brandName: '', ...links },
  steps: workflow.steps.map((step) => ({ ...structuredClone(step), stepId: step.id, id: crypto.randomUUID(), done: false, doneAt: '', notes: '', output: '' })),
});

export const progressOf = (run) => {
  const done = run.steps.filter((step) => step.done).length;
  return { done, total: run.steps.length, percent: run.steps.length ? Math.round((done / run.steps.length) * 100) : 0 };
};
/** The first step that isn't done: where to pick up again. */
export const nextStep = (run) => run.steps.find((step) => !step.done) || null;

/** Changes one step of a run. The run completes when its last step is done, and reopens if one is unticked. */
export function updateStep(run, stepId, patch, now = new Date()) {
  const at = now.toISOString();
  const steps = run.steps.map((step) =>
    step.id !== stepId ? step : { ...step, ...patch, ...('done' in patch ? { doneAt: patch.done ? at : '' } : {}) },
  );
  const complete = steps.length > 0 && steps.every((step) => step.done);
  return { ...run, steps, updatedAt: at, status: complete ? 'completed' : 'active', completedAt: complete ? run.completedAt || at : '' };
}

/** "https://…" in an output becomes a link; anything else is shown as text. */
export const isLink = (text) => /^https?:\/\/\S+$/i.test(String(text).trim());
