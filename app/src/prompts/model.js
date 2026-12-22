// Prompt Library rules: what a prompt holds, versions, search and sorting, usage, import and export.
// Everything here is plain data in, plain data out; saving is in library.js.
export const DEFAULT_CATEGORIES = [
  ['cat-gmail', 'Gmail & Inbox Management'],
  ['cat-creator-discovery', 'Creator Discovery'],
  ['cat-creator-research', 'Creator Research'],
  ['cat-recruitment', 'Talent Recruitment'],
  ['cat-brand-discovery', 'Brand Discovery'],
  ['cat-apollo', 'Apollo Contact Processing'],
  ['cat-brand-outreach', 'Brand Outreach'],
  ['cat-pitch', 'Pitch Personalization'],
  ['cat-negotiations', 'Negotiations'],
  ['cat-usage-rights', 'Usage Rights'],
  ['cat-contracts', 'Contracts'],
  ['cat-campaigns', 'Campaign Management'],
  ['cat-creator-comms', 'Creator Communications'],
  ['cat-trend-reports', 'Weekly Trend Reports'],
  ['cat-analytics', 'Analytics'],
  ['cat-finance', 'Financial Management'],
  ['cat-websites', 'Creator Websites'],
  ['cat-os-development', 'OS Development'],
  ['cat-automation', 'Automation'],
  ['cat-research', 'General Research'],
  ['cat-general', 'General Prompts'],
].map(([id, name]) => ({ id, name }));
export const GENERAL_CATEGORY = 'cat-general';

export const TOOLS = ['ChatGPT', 'Claude', 'Claude Code', 'Codex', 'Gemini', 'Universal', 'Custom'];

export const allCategories = (custom = []) => [...DEFAULT_CATEGORIES, ...[...custom].sort((a, b) => a.name.localeCompare(b.name))];
export const categoryName = (id, custom = []) => allCategories(custom).find((c) => c.id === id)?.name || 'General Prompts';

/** The parts a version keeps. The rest (favorite, uses…) isn't part of the prompt's wording. */
export const CONTENT_FIELDS = [
  'title', 'description', 'body', 'categoryId', 'tags', 'tool', 'altTools',
  'instructions', 'inputs', 'outputs', 'outputFormat', 'notes', 'variables',
];
/** Names shown when comparing versions. */
export const FIELD_LABELS = {
  title: 'Title', description: 'Description', body: 'Prompt', categoryId: 'Category', tags: 'Tags', tool: 'Main tool', altTools: 'Other tools',
  instructions: 'How to use it', inputs: 'What you need', outputs: 'What you get', outputFormat: 'Output format', notes: 'Notes', variables: 'Variable settings',
};

const EMPTY_CONTENT = {
  title: '', description: '', body: '', categoryId: GENERAL_CATEGORY, tags: [], tool: 'ChatGPT', altTools: [],
  instructions: '', inputs: '', outputs: '', outputFormat: '', notes: '', variables: {},
};

export const newPrompt = (patch = {}, now = new Date()) => ({
  ...EMPTY_CONTENT,
  id: crypto.randomUUID(),
  favorite: false,
  pinned: false,
  archived: false,
  createdAt: now.toISOString(),
  updatedAt: now.toISOString(),
  lastUsedAt: '',
  useCount: 0,
  usageByDay: {},
  version: 1,
  versionNote: '',
  ...patch,
});

export const contentOf = (prompt) => Object.fromEntries(CONTENT_FIELDS.map((key) => [key, structuredClone(prompt[key] ?? EMPTY_CONTENT[key])]));
export const sameContent = (a, b) => JSON.stringify(contentOf(a)) === JSON.stringify(contentOf(b));

/**
 * Applies an edit. The wording before the edit is always kept as a history entry, so nothing is lost:
 * a normal save keeps the version number; "Save as new version" moves it up and can carry a note.
 * Returns { prompt, kept } (kept is null when the wording didn't change).
 */
export function applyEdit(current, content, { asNewVersion = false, note = '', now = new Date() } = {}) {
  const next = { ...current, ...contentOf({ ...current, ...content }) };
  if (sameContent(current, next) && !asNewVersion) return { prompt: current, kept: null };
  const at = now.toISOString();
  const kept = {
    id: crypto.randomUUID(),
    promptId: current.id,
    version: current.version || 1,
    isVersion: asNewVersion, // false: an in-between save of the same version
    note: current.versionNote || '',
    savedAt: current.updatedAt,
    replacedAt: at,
    content: contentOf(current),
  };
  const prompt = { ...next, updatedAt: at };
  if (asNewVersion) {
    prompt.version = (current.version || 1) + 1;
    prompt.versionNote = note.trim();
  }
  return { prompt, kept };
}

export const versionsOf = (versions, promptId) =>
  versions.filter((item) => item.promptId === promptId).sort((a, b) => String(b.replacedAt).localeCompare(String(a.replacedAt)));

export const duplicatePrompt = (prompt, now = new Date()) => newPrompt({ ...contentOf(prompt), title: `${prompt.title} (copy)` }, now);

// ---- usage ----

const USAGE_DAYS = 120;
export function withUse(prompt, day, now = new Date()) {
  const days = { ...(prompt.usageByDay || {}), [day]: (prompt.usageByDay?.[day] || 0) + 1 };
  const recent = Object.fromEntries(Object.entries(days).sort(([a], [b]) => b.localeCompare(a)).slice(0, USAGE_DAYS));
  return { ...prompt, useCount: (prompt.useCount || 0) + 1, usageByDay: recent, lastUsedAt: now.toISOString() };
}

/** { total, week, month, top } counted from recorded copies, up to and including `day` (YYYY-MM-DD). */
export function usageStats(prompts, day) {
  const since = (days) => {
    const date = new Date(`${day}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - days + 1);
    return date.toISOString().slice(0, 10);
  };
  const countFrom = (start) =>
    prompts.reduce((sum, p) => sum + Object.entries(p.usageByDay || {}).reduce((n, [d, uses]) => n + (d >= start && d <= day ? uses : 0), 0), 0);
  return {
    total: prompts.reduce((sum, p) => sum + (p.useCount || 0), 0),
    week: countFrom(since(7)),
    month: countFrom(since(30)),
    top: prompts.filter((p) => p.useCount > 0).sort((a, b) => b.useCount - a.useCount || a.title.localeCompare(b.title)).slice(0, 5),
  };
}

// ---- finding ----

export const SORTS = [
  ['recent', 'Recently used'],
  ['edited', 'Recently edited'],
  ['title', 'Title A to Z'],
  ['used', 'Most used'],
  ['created', 'Newest first'],
];

export function findPrompts(prompts, { query = '', scope = 'all', categoryId = '', tag = '', tool = '', sort = 'recent', categories = [] } = {}) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const text = (p) =>
    [p.title, p.description, p.body, ...(p.tags || []), p.tool, ...(p.altTools || []), categoryName(p.categoryId, categories), p.notes, p.instructions].join(' ').toLowerCase();
  const byTitle = (a, b) => a.title.localeCompare(b.title);
  const newest = (key) => (a, b) => String(b[key] || '').localeCompare(String(a[key] || '')) || byTitle(a, b);
  const order = { recent: newest('lastUsedAt'), edited: newest('updatedAt'), created: newest('createdAt'), title: byTitle, used: (a, b) => (b.useCount || 0) - (a.useCount || 0) || byTitle(a, b) }[sort];
  return prompts
    .filter(
      (p) =>
        (scope === 'archive' ? p.archived : !p.archived) &&
        (scope !== 'favorites' || p.favorite) &&
        (scope !== 'pinned' || p.pinned) &&
        (scope !== 'recent' || p.lastUsedAt) &&
        (!categoryId || p.categoryId === categoryId) &&
        (!tag || (p.tags || []).includes(tag)) &&
        (!tool || p.tool === tool || (p.altTools || []).includes(tool)) &&
        (!words.length || words.every((word) => text(p).includes(word))),
    )
    .sort(scope === 'recent' ? newest('lastUsedAt') : order);
}

export const allTags = (prompts) => [...new Set(prompts.filter((p) => !p.archived).flatMap((p) => p.tags || []))].sort((a, b) => a.localeCompare(b));
export const parseTags = (text) => [...new Set(String(text).split(',').map((tag) => tag.trim().replace(/^#/, '')).filter(Boolean))];
export const countWords = (text) => (String(text).match(/\S+/g) || []).length;

// ---- comparing ----

/** Line by line: [{ type: 'same' | 'added' | 'removed', text }]. */
export function diffLines(before, after) {
  const a = String(before).split('\n');
  const b = String(after).split('\n');
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  const [x, y] = [a.slice(start, a.length - end), b.slice(start, b.length - end)];
  const lines = (type, list) => list.map((text) => ({ type, text }));
  let middle;
  if (x.length * y.length > 4_000_000) middle = [...lines('removed', x), ...lines('added', y)]; // very long and very different
  else {
    const width = y.length + 1;
    const common = new Uint32Array((x.length + 1) * width);
    for (let i = x.length - 1; i >= 0; i--)
      for (let j = y.length - 1; j >= 0; j--)
        common[i * width + j] = x[i] === y[j] ? common[(i + 1) * width + j + 1] + 1 : Math.max(common[(i + 1) * width + j], common[i * width + j + 1]);
    middle = [];
    let [i, j] = [0, 0];
    while (i < x.length || j < y.length) {
      if (i < x.length && j < y.length && x[i] === y[j]) {
        middle.push({ type: 'same', text: x[i++] });
        j++;
      } else if (i < x.length && (j >= y.length || common[(i + 1) * width + j] >= common[i * width + j + 1])) middle.push({ type: 'removed', text: x[i++] });
      else middle.push({ type: 'added', text: y[j++] });
    }
  }
  return [...lines('same', a.slice(0, start)), ...middle, ...lines('same', a.slice(a.length - end))];
}

// ---- export ----

export const EXPORT_FORMAT = 'prompt-library';
export const fileNameFor = (title) =>
  String(title).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'prompt';

/** Text to paste anywhere: exactly the prompt, nothing added. */
export const toTxt = (prompt) => prompt.body;

const oneLine = (text) => JSON.stringify(String(text || '').replace(/\s*\n\s*/g, ' '));
export const toMarkdown = (prompt, categories = []) =>
  `---
title: ${oneLine(prompt.title)}
description: ${oneLine(prompt.description)}
category: ${oneLine(categoryName(prompt.categoryId, categories))}
tool: ${oneLine(prompt.tool)}
tags: ${JSON.stringify(prompt.tags || [])}
---

${prompt.body}`;

export const toJson = (prompts, { versions = [], categories = [], now = new Date() } = {}) =>
  JSON.stringify(
    {
      app: 'influencer-os',
      format: EXPORT_FORMAT,
      version: 1,
      exportedAt: now.toISOString(),
      prompts: prompts.map(({ categoryId, ...p }) => ({
        ...p,
        category: categoryName(categoryId, categories),
        versions: versionsOf(versions, p.id).map(({ promptId, ...item }) => item),
      })),
    },
    null,
    2,
  );

// ---- import ----

const MAX_PROMPT = 400_000;
const text = (value, max = 4000) => (typeof value === 'string' ? value.replace(/\r\n?/g, '\n').slice(0, max) : '');
const texts = (value) => (Array.isArray(value) ? [...new Set(value.filter((item) => typeof item === 'string' && item.trim()).map((item) => item.trim().slice(0, 60)))] : []);
const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);

function readVariables(value) {
  if (!isObject(value)) return {};
  const result = {};
  for (const [name, item] of Object.entries(value)) {
    if (!/^[A-Za-z][\w.-]*$/.test(name) || !isObject(item)) continue;
    result[name] = {};
    for (const key of ['label', 'type', 'help', 'defaultValue']) if (typeof item[key] === 'string') result[name][key] = item[key].slice(0, 2000);
    if (Array.isArray(item.options)) result[name].options = texts(item.options);
    if (item.sensitive === true) result[name].sensitive = true;
  }
  return result;
}

const readContent = (item) => ({
  title: text(item.title, 200).trim(),
  description: text(item.description, 600),
  body: text(item.body ?? item.content ?? item.prompt, MAX_PROMPT + 1),
  category: text(item.category, 80).trim(),
  tags: texts(item.tags),
  tool: text(item.tool, 40).trim() || 'Universal',
  altTools: texts(item.altTools),
  instructions: text(item.instructions, 20_000),
  inputs: text(item.inputs, 20_000),
  outputs: text(item.outputs, 20_000),
  outputFormat: text(item.outputFormat, 20_000),
  notes: text(item.notes, 20_000),
  variables: readVariables(item.variables),
});

/** A text or Markdown file is one prompt. A header like the one in "Export as Markdown" fills in its details. */
function readTextFile(name, raw) {
  const source = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const header = /\.(md|markdown)$/i.test(name) && source.match(/^---\n([\s\S]*?)\n---\n\n?/);
  const details = {};
  if (header) {
    for (const line of header[1].split('\n')) {
      const [, key, value] = line.match(/^(\w+):\s*(.*)$/) || [];
      if (!key) continue;
      try {
        details[key] = JSON.parse(value);
      } catch {
        details[key] = value;
      }
    }
  }
  const known = header && typeof details.title === 'string';
  const body = known ? source.slice(header[0].length) : source;
  const title = known ? details.title : name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
  return [{ ...(known ? details : {}), title, body }];
}

/**
 * Reads files chosen for import and compares them with what's saved. Nothing is changed here.
 * files: [{ name, text }] → { items: [{ key, content, versions, status: 'new' | 'same' | 'changed', match }], errors }
 */
export function planPromptImport(files, existing, categories = []) {
  const items = [];
  const errors = [];
  for (const file of files) {
    let list;
    if (/\.json$/i.test(file.name)) {
      try {
        const raw = JSON.parse(file.text.replace(/^\uFEFF/, ''));
        if (raw?.format === EXPORT_FORMAT && Number(raw.version) > 1) throw new Error('newer');
        list = Array.isArray(raw) ? raw : Array.isArray(raw?.prompts) ? raw.prompts : isObject(raw) && (raw.body || raw.content || raw.prompt) ? [raw] : null;
      } catch (err) {
        errors.push(`${file.name}: ${err.message === 'newer' ? 'made by a newer version of the workspace.' : 'isn’t valid JSON.'}`);
        continue;
      }
      if (!list) {
        errors.push(`${file.name}: no prompts found. Each one needs a “title” and a “body”.`);
        continue;
      }
    } else if (/\.(txt|md|markdown)$/i.test(file.name)) list = readTextFile(file.name, file.text);
    else {
      errors.push(`${file.name}: only JSON, Markdown and TXT files can be imported.`);
      continue;
    }
    list.forEach((raw, i) => {
      const content = isObject(raw) ? readContent(raw) : null;
      const where = list.length > 1 ? `${file.name}, prompt ${i + 1}` : file.name;
      if (!content?.title) return errors.push(`${where}: the title is missing.`);
      if (!content.body.trim()) return errors.push(`${where}: the prompt is empty.`);
      if (content.body.length > MAX_PROMPT) return errors.push(`${where}: the prompt is too long.`);
      if (items.some((item) => item.content.title === content.title && item.content.body === content.body)) return undefined; // twice in the same import
      const match =
        existing.find((p) => typeof raw.id === 'string' && p.id === raw.id) || existing.find((p) => p.title.trim().toLowerCase() === content.title.toLowerCase());
      const identical = existing.find((p) => p.body === content.body && p.title.trim().toLowerCase() === content.title.toLowerCase());
      items.push({
        key: `${file.name}#${i}`,
        id: typeof raw.id === 'string' && /^[\w-]{1,80}$/.test(raw.id) ? raw.id : '',
        content,
        versions: Array.isArray(raw.versions) ? raw.versions.filter((item) => isObject(item) && isObject(item.content) && typeof item.content.body === 'string').slice(0, 200) : [],
        status: identical ? 'same' : match ? 'changed' : 'new',
        match: identical || match || null,
        newCategory: content.category && !allCategories(categories).some((c) => c.name.toLowerCase() === content.category.toLowerCase()) ? content.category : '',
      });
      return undefined;
    });
  }
  return { items, errors };
}
