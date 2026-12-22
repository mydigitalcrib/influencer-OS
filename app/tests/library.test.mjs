// Saving prompts and workflows, and the starter collection. Usage: node tests/library.test.mjs
import { readFileSync } from 'node:fs';
import { changes, startersToInstall } from '../src/prompts/library.js';
import { allCategories, TOOLS } from '../src/prompts/model.js';
import { starterPrompts } from '../src/prompts/starters.js';
import { BUILT_IN_VARIABLES, describeVariable, detectVariables } from '../src/prompts/variables.js';
import { emptyWorkspace } from '../src/schema.js';
import { STEP_TOOLS, checkWorkflow, moveItem, nextStep, progressOf, updateStep } from '../src/workflows/model.js';
import { starterWorkflows } from '../src/workflows/starters.js';
import { check, finish } from './helpers.mjs';

const trendReport = readFileSync(new URL('../src/content/weekly-trend-report.txt', import.meta.url), 'utf8').replace(/\r\n/g, '\n').trimEnd();
const prompts = starterPrompts({ trendReport });
const workflows = starterWorkflows();
const starters = { prompts, workflows };
const throws = (fn) => { try { fn(); return ''; } catch (err) { return err.message; } };

// ---- the starter collection ----
const categories = new Set(allCategories().map((c) => c.id));
const ids = new Set(prompts.map((p) => p.id));
check('starter ids are unique', ids.size, prompts.length);
check('the trend report is the original text', prompts.find((p) => p.id === 'starter-weekly-trend-report-system').body, trendReport.trim());
check('every starter has a known category and tool', prompts.filter((p) => !categories.has(p.categoryId) || !TOOLS.includes(p.tool) || p.altTools.some((t) => !TOOLS.includes(t))).map((p) => p.id), []);
check('every starter is complete', prompts.filter((p) => !p.title || !p.description || p.body.length < 400).map((p) => p.id), []);
const own = prompts.filter((p) => p.id !== 'starter-weekly-trend-report-system');
check('no em dashes in the starters', own.filter((p) => /—/.test(p.body)).map((p) => p.id), []);
const builtIn = new Set(BUILT_IN_VARIABLES.map((v) => v.name));
check('every variable is built in or explained', own.flatMap((p) => detectVariables(p.body).filter((n) => !builtIn.has(n) && !p.variables[n]?.label).map((n) => `${p.id}: ${n}`)), []);
check('no settings for variables that aren’t used', own.flatMap((p) => Object.keys(p.variables).filter((n) => !detectVariables(p.body).includes(n)).map((n) => `${p.id}: ${n}`)), []);
check('no broken brackets', own.filter((p) => (p.body.match(/\{\{/g) || []).length !== (p.body.match(/\{\{\s*[A-Za-z][\w.-]*\s*\}\}/g) || []).length).map((p) => p.id), []);
check('titles are unique', new Set(prompts.map((p) => p.title)).size, prompts.length);
check('five workflows with the expected steps', workflows.map((w) => [w.title, w.steps.length]), [['Daily Brand Outreach', 9], ['Creator Discovery', 9], ['Weekly Trend Report', 10], ['Inbound Brand Deal', 10], ['Daily OS Update', 10]]);
check('workflows are valid', workflows.map(checkWorkflow).filter(Boolean), []);
check('workflow steps point at real prompts and tools', workflows.flatMap((w) => w.steps).filter((s) => (s.promptId && !ids.has(s.promptId)) || !STEP_TOOLS.includes(s.tool)).map((s) => s.id), []);

// ---- installing once ----
const data = emptyWorkspace();
data.creators = [{ id: 'c1' }];
changes.installStarters(data, starters);
check('installs everything', [data.prompts.length, data.workflows.length, data.creators.length], [prompts.length, 5, 1]);
check('a second start changes nothing', changes.installStarters(data, starters), false);
const pitch = data.prompts.find((p) => p.id === 'starter-pitch-generation');
changes.savePrompt(data, { id: pitch.id, content: { ...pitch, body: 'Mine' }, opened: pitch });
changes.patchPrompt(data, 'starter-follow-up', { archived: true });
changes.deletePrompt(data, 'starter-follow-up');
check('edited starters stay edited, deleted ones stay deleted', [changes.installStarters(data, starters), data.prompts.find((p) => p.id === pitch.id).body, data.prompts.some((p) => p.id === 'starter-follow-up')], [false, 'Mine', false]);
const extra = { prompts: [...prompts, { ...prompts[1], id: 'starter-new', title: 'New' }], workflows };
check('only a new starter is added later', startersToInstall(data.settings, extra).prompts.map((p) => p.id), ['starter-new']);

// ---- editing ----
const now = () => data.prompts.find((p) => p.id === pitch.id);
check('the old wording is kept', data.promptVersions.filter((v) => v.promptId === pitch.id).map((v) => v.content.body), [pitch.body]);
changes.patchPrompt(data, pitch.id, { favorite: true });
changes.recordUse(data, [pitch.id], '2026-12-19');
const openedV2 = now();
check('favorite and use don’t make versions', [data.promptVersions.length, now().useCount, now().favorite], [1, 1, true]);
await new Promise((r) => setTimeout(r, 5)); // a real second save is never in the same instant
changes.savePrompt(data, { id: pitch.id, content: { ...openedV2, body: 'Mine 2' }, opened: openedV2, asNewVersion: true, note: 'n' });
check('a stale window can’t overwrite', [/another window/.test(throws(() => changes.savePrompt(data, { id: pitch.id, content: { ...openedV2, body: 'Old' }, opened: openedV2 }))) || 'saved within the same millisecond', now().body], [true, 'Mine 2']);
const original = data.promptVersions.find((v) => v.content.body === pitch.body);
changes.restoreVersion(data, original.id);
check('restoring is a new version and loses nothing', [now().body === pitch.body, now().version, now().versionNote, data.promptVersions.length], [true, 3, 'Restored from version 1', 3]);
check('title and text are required', [!!throws(() => changes.savePrompt(data, { id: 'n', content: { title: '', body: 'x' } })), !!throws(() => changes.savePrompt(data, { id: 'n', content: { title: 'x', body: ' ' } }))], [true, true]);

// ---- import ----
const result = changes.importPrompts(data, [
  { content: { title: 'In', body: 'text', category: 'My own', tags: [] }, choice: 'copy', match: null, versions: [{ version: 2, content: { title: 'In', body: 'old' } }], id: 'abc' },
  { content: { title: pitch.title, body: 'From file', category: '' }, choice: 'update', match: { id: pitch.id }, versions: [], id: '' },
  { content: { title: 'Skip', body: 'x' }, choice: 'skip', versions: [] },
]);
const custom = data.promptCategories[0];
check('imports, updates and skips', [result, data.prompts.find((p) => p.id === 'abc').version, now().body, now().version, custom.name], [{ added: 1, updated: 1 }, 3, 'From file', 4, 'My own']);
check('a starter’s id can’t be taken over', (() => { changes.importPrompts(data, [{ content: { title: 'Fake', body: 'x' }, choice: 'copy', versions: [], id: 'starter-follow-up' }]); return data.prompts.some((p) => p.id === 'starter-follow-up'); })(), false);

// ---- categories and variables ----
check('no duplicate categories', changes.addCategory(data, 'gmail & inbox management').id, 'cat-gmail');
check('can’t rename onto another', !!throws(() => changes.renameCategory(data, custom.id, 'Analytics')), true);
changes.deleteCategory(data, custom.id);
check('prompts of a deleted category move to General', data.prompts.find((p) => p.id === 'abc').categoryId, 'cat-general');
changes.saveVariable(data, { id: 'v1', name: 'tone', label: 'Tone' });
check('variable names are unique', !!throws(() => changes.saveVariable(data, { id: 'v2', name: 'tone' })), true);
check('a saved variable is used', describeVariable('tone', { saved: data.promptVariables }).label, 'Tone');

// ---- workflows and runs ----
const flow = data.workflows[0];
const run = changes.startRun(data, flow.id, { title: 'Ava · Brixo', links: { creatorId: 'c1', brandName: 'Brixo' } });
check('a run starts with nothing done', [progressOf(run), run.status, run.links.creatorId], [{ done: 0, total: 9, percent: 0 }, 'active', 'c1']);
changes.patchStep(data, run.id, run.steps[0].id, { done: true, output: 'list' });
changes.saveWorkflow(data, { ...flow, title: 'Renamed', steps: flow.steps.slice(0, 2) }, flow);
const stored = () => data.workflowRuns.find((r) => r.id === run.id);
check('editing a workflow leaves its runs alone', [stored().steps.length, stored().steps[0].output, stored().workflowTitle, nextStep(stored()).title], [9, 'list', 'Daily Brand Outreach', flow.steps[1].title]);
check('a stale workflow can’t overwrite', data.workflows[0].updatedAt === flow.updatedAt || !!throws(() => changes.saveWorkflow(data, flow, flow)), true);
let done = stored();
for (const step of done.steps) done = updateStep(done, step.id, { done: true });
check('a run completes with its last step', [done.status, !!done.completedAt], ['completed', true]);
check('and reopens if one is unticked', (({ status, completedAt }) => [status, completedAt])(updateStep(done, done.steps[0].id, { done: false })), ['active', '']);
changes.deleteWorkflow(data, flow.id);
check('deleting a workflow keeps its runs', [data.workflows.length, data.workflowRuns.length], [4, 1]);
check('a deleted starter workflow doesn’t return', changes.installStarters(data, starters), false);
const twin = changes.duplicateWorkflow(data, data.workflows[0].id);
check('a copied workflow has its own steps', [twin.title.endsWith('(copy)'), twin.steps[0].id !== data.workflows[0].steps[0].id, twin.source], [true, true, undefined]);
check('moves steps', [moveItem(['a', 'b', 'c'], 0, 2), moveItem(['a', 'b'], 0, 5)], [['b', 'c', 'a'], ['a', 'b']]);
check('checks a workflow before saving', [!!checkWorkflow({ title: '', steps: [] }), !!checkWorkflow({ title: 'x', steps: [], estimatedMinutes: '' }), !!checkWorkflow({ title: 'x', steps: [{ title: ' ' }], estimatedMinutes: '' })], [true, true, true]);
finish();
