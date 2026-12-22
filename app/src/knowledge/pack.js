// Adds a prepared set of knowledge (a JSON file on this computer) to the workspace: entries, links, email templates, prompts
// and workflows, all linked to each other. It only ever adds: what's already saved, or was deleted before, stays as it is.
// The file's content belongs in the workspace data, never in this repository.
import { put } from '../crm/saving.js';
import { applyEdit, newPrompt } from '../prompts/model.js';
import { EMPTY_TEMPLATE } from '../templates/model.js';
import { newWorkflow } from '../workflows/model.js';
import { BASIS, EMPTY_DOCUMENT, EMPTY_ENTRY, ENTRY_KINDS, KNOWLEDGE_CATEGORIES } from './model.js';

export const PACK = 'orvane-knowledge-pack';
const LISTS = [
  ['entries', 'knowledge', (x) => ({ ...EMPTY_ENTRY, ...x })],
  ['documents', 'documents', (x) => ({ ...EMPTY_DOCUMENT, type: 'Company link', ...x })],
  ['templates', 'templates', (x) => ({ ...EMPTY_TEMPLATE, ...x })],
  ['prompts', 'prompts', (x) => newPrompt({ source: 'training', ...x })],
  ['workflows', 'workflows', (x) => newWorkflow({ source: 'training', ...x })],
];
/** Passwords, bank details and sign-in links have no place here, whoever made the file. */
const SECRET = /\b(password|contraseña)\s*[:=]\s*\S+|\b(iban|sort code|swift|routing number|account (no|number))\b\s*[:=]?\s*[A-Z0-9]{2,}|[?&](token|access_token|auth|sig|key)=\S+/i;

/** A problem with the file, or ''. */
export function packProblem(file) {
  if (file?.format !== PACK || !file.id) return 'This isn’t a knowledge file.';
  const ids = new Set();
  for (const [name] of LISTS)
    for (const x of file[name] || []) {
      if (!x?.id || !String(x.title || '').trim()) return `Something in “${name}” has no id or title.`;
      if (ids.has(x.id)) return `“${x.id}” is there twice.`;
      ids.add(x.id);
      if (SECRET.test(JSON.stringify(x))) return `“${x.title}” looks like it holds a password, bank detail or sign-in link. Take it out first.`;
    }
  for (const e of file.entries || []) {
    if (!KNOWLEDGE_CATEGORIES.includes(e.category)) return `“${e.title}” has an unknown category.`;
    if (!ENTRY_KINDS.includes(e.kind) || !BASIS.includes(e.basis || '')) return `“${e.title}” doesn’t say clearly whose word it is.`;
    if (e.kind === 'Official policy' && (e.basis !== BASIS[1] || !e.source)) return `“${e.title}” can’t be official without an explicit instruction and its source.`;
  }
  return '';
}

/** Adds what's new. Returns how many of each, plus the prompts that got a new version. */
export function pack(data, file) {
  const problem = packProblem(file);
  if (problem) throw new Error(problem);
  const before = data.settings?.packs?.[file.id] || { ids: [] };
  const done = new Set(before.ids);
  const result = {};
  for (const [name, list, make] of LISTS) {
    const fresh = (file[name] || []).filter((x) => !done.has(x.id) && !data[list].some((y) => y.id === x.id));
    for (const x of fresh) put(data, list, make(x));
    result[name] = fresh.length;
  }
  // Prompts she already has: the wording stays in the history, and one she has changed herself isn't touched.
  result.versions = 0;
  for (const { id, add, note } of file.promptVersions || []) {
    const key = `version:${id}`;
    const now = data.prompts.find((p) => p.id === id);
    if (!now || done.has(key) || now.body.includes(add.trim())) continue;
    const content = { body: `${now.body.trim()}\n\n${add.trim()}` };
    const edited = now.version > 1 || data.promptVersions.some((v) => v.promptId === id) || now.source !== 'starter';
    if (edited) put(data, 'prompts', newPrompt({ ...now, ...content, id: `training-${id}`, title: `${now.title} (with training)`, createdAt: undefined, version: 1, versionNote: note, favorite: false, pinned: false, useCount: 0, usageByDay: {}, lastUsedAt: '', source: 'training' }));
    else {
      const { prompt, kept } = applyEdit(now, content, { asNewVersion: true, note });
      put(data, 'prompts', prompt);
      put(data, 'promptVersions', kept);
    }
    done.add(key);
    result.versions++;
  }
  for (const [name] of LISTS) for (const x of file[name] || []) done.add(x.id);
  data.settings = { ...data.settings, packs: { ...data.settings?.packs, [file.id]: { addedOn: new Date().toISOString(), ids: [...done] } } };
  return result;
}
