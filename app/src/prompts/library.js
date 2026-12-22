// Saving for the Prompt Library and workflows. Every function makes one complete change through storage.js, always
// starting from the latest saved data, so two windows can't undo each other. `useLibrary` is what the app uses.
import { today } from '../data.js';
import { useRecords } from '../records.js';
import { putRecords } from '../storage.js';
import { duplicateWorkflow, startRun, updateStep } from '../workflows/model.js';
import { GENERAL_CATEGORY, allCategories, applyEdit, contentOf, duplicatePrompt, newPrompt, withUse } from './model.js';

const PARTS = ['prompts', 'promptVersions', 'promptCategories', 'promptVariables', 'workflows', 'workflowRuns'];
const now = () => new Date().toISOString();

const GONE = 'This was deleted in another window.';
const find = (data, name, id) => {
  const item = data[name].find((one) => one.id === id);
  if (!item) throw new Error(GONE);
  return item;
};

/** Starters that were never installed here. Ones that were deleted or archived since stay that way. */
export function startersToInstall(settings, { prompts, workflows }) {
  const done = settings?.starters || {};
  return {
    prompts: prompts.filter((item) => !(done.prompts || []).includes(item.id)),
    workflows: workflows.filter((item) => !(done.workflows || []).includes(item.id)),
  };
}

// ---- changes: each takes the workspace data and edits it ----

export const changes = {
  installStarters(data, starters) {
    const todo = startersToInstall(data.settings, starters);
    if (!todo.prompts.length && !todo.workflows.length) return false;
    const at = new Date();
    const fresh = (name, items, make) => items.filter((item) => !data[name].some((one) => one.id === item.id)).map(make);
    putRecords(data, 'prompts', fresh('prompts', todo.prompts, (item) => newPrompt({ ...item, source: 'starter' }, at)));
    putRecords(data, 'workflows', fresh('workflows', todo.workflows, (item) => ({ ...item, archived: false, createdAt: at.toISOString(), updatedAt: at.toISOString(), source: 'starter' })));
    const before = data.settings.starters || {};
    data.settings = {
      ...data.settings,
      starters: {
        ...before,
        prompts: [...(before.prompts || []), ...todo.prompts.map((item) => item.id)],
        workflows: [...(before.workflows || []), ...todo.workflows.map((item) => item.id)],
      },
    };
    return true;
  },

  /** Saves the editor. `opened` is the prompt as it was when editing began (null for a new one). */
  savePrompt(data, { id, content, opened, asNewVersion, note }) {
    if (!content.title.trim()) throw new Error('Give the prompt a title.');
    if (!content.body.trim()) throw new Error('The prompt is empty. Write or paste it first.');
    if (!opened) {
      const made = newPrompt({ ...contentOf(content), id });
      putRecords(data, 'prompts', [made]);
      return made;
    }
    const current = find(data, 'prompts', id);
    if (current.updatedAt !== opened.updatedAt)
      throw new Error('This prompt was changed in another window since you opened it. Copy your text, close this and open it again to see the latest version.');
    const { prompt, kept } = applyEdit(current, content, { asNewVersion, note });
    putRecords(data, 'prompts', [prompt]);
    if (kept) putRecords(data, 'promptVersions', [kept]);
    return prompt;
  },
  restoreVersion(data, versionId) {
    const version = find(data, 'promptVersions', versionId);
    const current = find(data, 'prompts', version.promptId);
    const { prompt, kept } = applyEdit(current, version.content, { asNewVersion: true, note: `Restored from version ${version.version}` });
    putRecords(data, 'prompts', [prompt]);
    putRecords(data, 'promptVersions', [kept]);
    return prompt;
  },
  /** Favorite, pin, archive: not part of the wording, so no version is made. */
  patchPrompt(data, id, patch) {
    const next = { ...find(data, 'prompts', id), ...patch };
    putRecords(data, 'prompts', [next]);
    return next;
  },
  recordUse(data, ids, day = today()) {
    const used = data.prompts.filter((p) => ids.includes(p.id));
    if (!used.length) return false;
    putRecords(data, 'prompts', used.map((p) => withUse(p, day)));
    return true;
  },
  duplicatePrompt(data, id) {
    const copy = duplicatePrompt(find(data, 'prompts', id));
    putRecords(data, 'prompts', [copy]);
    return copy;
  },
  deletePrompt(data, id) {
    data.prompts = data.prompts.filter((p) => p.id !== id);
    data.promptVersions = data.promptVersions.filter((item) => item.promptId !== id);
    return true;
  },

  /** items from planPromptImport, each with choice: 'copy' | 'update' | 'skip'. Returns { added, updated }. */
  importPrompts(data, items) {
    const result = { added: 0, updated: 0 };
    const categoryId = (name) => {
      if (!name) return GENERAL_CATEGORY;
      const known = allCategories(data.promptCategories).find((c) => c.name.toLowerCase() === name.toLowerCase());
      return (known || changes.addCategory(data, name)).id;
    };
    for (const { content, choice, match, versions, id } of items) {
      if (choice === 'skip') continue;
      const { category, ...rest } = content;
      const current = match && data.prompts.find((p) => p.id === match.id);
      if (choice === 'update' && current) {
        const next = { ...rest, categoryId: category ? categoryId(category) : current.categoryId };
        const { prompt, kept } = applyEdit(current, next, { asNewVersion: true, note: 'Updated by an import' });
        putRecords(data, 'prompts', [prompt]);
        putRecords(data, 'promptVersions', [kept]);
        result.updated++;
        continue;
      }
      const free = id && !data.prompts.some((p) => p.id === id) && !(data.settings.starters?.prompts || []).includes(id);
      const lastVersion = Math.max(0, ...versions.map((item) => Number(item.version) || 0));
      const made = newPrompt({ ...rest, categoryId: categoryId(category), version: lastVersion + 1, ...(free ? { id } : {}) });
      putRecords(data, 'prompts', [made]);
      putRecords(
        data,
        'promptVersions',
        versions.map((item) => ({
          id: crypto.randomUUID(),
          promptId: made.id,
          version: Number(item.version) || 1,
          isVersion: item.isVersion !== false,
          note: typeof item.note === 'string' ? item.note : '',
          savedAt: typeof item.savedAt === 'string' ? item.savedAt : '',
          replacedAt: typeof item.replacedAt === 'string' ? item.replacedAt : '',
          content: contentOf({ ...item.content, title: String(item.content.title || made.title) }),
        })),
      );
      result.added++;
    }
    return result;
  },

  addCategory(data, name) {
    const clean = name.trim().slice(0, 80);
    if (!clean) throw new Error('Give the category a name.');
    const same = allCategories(data.promptCategories).find((c) => c.name.toLowerCase() === clean.toLowerCase());
    if (same) return same;
    const made = { id: crypto.randomUUID(), name: clean, createdAt: now() };
    putRecords(data, 'promptCategories', [made]);
    return made;
  },
  renameCategory(data, id, name) {
    const clean = name.trim().slice(0, 80);
    if (!clean) throw new Error('Give the category a name.');
    if (allCategories(data.promptCategories).some((c) => c.id !== id && c.name.toLowerCase() === clean.toLowerCase())) throw new Error('There’s already a category with that name.');
    putRecords(data, 'promptCategories', [{ ...find(data, 'promptCategories', id), name: clean }]);
    return true;
  },
  /** Its prompts and workflows move to General Prompts. */
  deleteCategory(data, id) {
    data.promptCategories = data.promptCategories.filter((c) => c.id !== id);
    for (const name of ['prompts', 'workflows']) data[name] = data[name].map((item) => (item.categoryId === id ? { ...item, categoryId: GENERAL_CATEGORY } : item));
    return true;
  },

  saveVariable(data, variable) {
    const before = data.promptVariables.find((item) => item.name === variable.name && item.id !== variable.id);
    if (before) throw new Error(`There’s already a saved variable called {{${variable.name}}}.`);
    putRecords(data, 'promptVariables', [{ ...variable, updatedAt: now() }]);
    return true;
  },
  deleteVariable(data, id) {
    data.promptVariables = data.promptVariables.filter((item) => item.id !== id);
    return true;
  },

  saveWorkflow(data, workflow, opened) {
    const current = data.workflows.find((item) => item.id === workflow.id);
    if (opened && !current) throw new Error(GONE);
    if (opened && current.updatedAt !== opened.updatedAt) throw new Error('This workflow was changed in another window since you opened it. Close it and open it again to see the latest version.');
    const next = { ...workflow, updatedAt: now() };
    putRecords(data, 'workflows', [next]);
    return next;
  },
  patchWorkflow(data, id, patch) {
    putRecords(data, 'workflows', [{ ...find(data, 'workflows', id), ...patch }]);
    return true;
  },
  duplicateWorkflow(data, id) {
    const copy = duplicateWorkflow(find(data, 'workflows', id));
    putRecords(data, 'workflows', [copy]);
    return copy;
  },
  /** Runs stay: they have their own copy of the steps. */
  deleteWorkflow(data, id) {
    data.workflows = data.workflows.filter((item) => item.id !== id);
    return true;
  },
  startRun(data, workflowId, options) {
    const run = startRun(find(data, 'workflows', workflowId), options);
    putRecords(data, 'workflowRuns', [run]);
    return run;
  },
  patchRun(data, id, patch) {
    const run = { ...find(data, 'workflowRuns', id), ...patch, updatedAt: now() };
    putRecords(data, 'workflowRuns', [run]);
    return run;
  },
  patchStep(data, runId, stepId, patch) {
    const run = updateStep(find(data, 'workflowRuns', runId), stepId, patch);
    putRecords(data, 'workflowRuns', [run]);
    return run;
  },
  deleteRun(data, id) {
    data.workflowRuns = data.workflowRuns.filter((item) => item.id !== id);
    return true;
  },
};

/** The library for React: its records, plus one function per change above (without the `data` argument). */
export const useLibrary = () => useRecords(PARTS, changes);
