// Prompt Library rules: variables, versions, search, usage, import and export. Usage: node tests/prompts.test.mjs
import {
  allCategories, applyEdit, contentOf, diffLines, duplicatePrompt, fileNameFor, findPrompts, newPrompt, parseTags, planPromptImport, toJson, toMarkdown, toTxt, usageStats, versionsOf, withUse,
} from '../src/prompts/model.js';
import { creatorValues, describeVariable, detectVariables, fillTemplate, knownBrands, missingVariables, resolveVariables } from '../src/prompts/variables.js';
import { check, finish } from './helpers.mjs';

// ---- variables ----
check('finds each variable once, in order', detectVariables('Hi {{firstName}}, {{ brandName }} and {{firstName}} {{my_thing.2}}'), ['firstName', 'brandName', 'my_thing.2']);
check('ignores things that aren’t variables', detectVariables('{firstName} {{}} {{ two words }} {{1st}} ${x}'), []);
const creator = { firstName: 'Ava', lastName: 'Test', email: 'ava@example.com', followers: '250000', engagementRate: '', niche: 'Food', instagram: 'https://www.instagram.com/avatest/', tiktok: '', notes: 'private', viewsTiktok: '9000' };
const values = creatorValues(creator);
check('creator details come from the profile', [values.creatorName, values.instagramHandle, values.followers, values.averageViews], ['Ava Test', '@avatest', '250,000', 'TikTok 9,000']);
check('unknown details stay empty', [values.engagementRate, values.tiktokURL, values.tiktokHandle], ['', '', '']);
const resolved = resolveVariables(['creatorName', 'tiktokURL', 'brandName', 'tone', 'nothing'], { creator, brandName: 'Brixo', prompt: { variables: { tone: { defaultValue: 'warm' } } }, saved: [{ name: 'tone', defaultValue: 'formal' }] });
check('says where each value came from', resolved, {
  creatorName: { value: 'Ava Test', source: 'Creator profile' }, brandName: { value: 'Brixo', source: 'Brand' }, tone: { value: 'warm', source: 'Prompt default' },
});
const body = 'Dear {{firstName}}, {{brandName}} {{missing}} $& {{firstName}}';
check('fills in values exactly and keeps missing ones visible', fillTemplate(body, { firstName: 'A$1 {{brandName}}', brandName: 'Brixo' }), 'Dear A$1 {{brandName}}, Brixo {{missing}} $& A$1 {{brandName}}');
check('lists what’s missing', missingVariables(body, { firstName: 'A', brandName: ' ' }), ['brandName', 'missing']);
check('private variables are marked', ['creatorEmail', 'creatorNotes', 'minimumRate', 'niche'].map((n) => describeVariable(n).sensitive), [true, true, true, false]);
check('a prompt can’t unmark a private variable', describeVariable('minimumRate', { prompt: { variables: { minimumRate: { sensitive: false, label: 'Floor' } } } }).sensitive, true);
check('a label is made from the name', describeVariable('minimumFollowers').label, 'Minimum followers');
check('brands come from brand requests, once each', knownBrands([
  { type: 'brand-outreach', brand: 'Brixo', date: '2026-01-01', id: '1' }, { type: 'brand-outreach', brand: 'brixo ', date: '2026-02-01', id: '2' }, { type: 'task', brand: 'No', date: '2026-01-01' },
]).map((b) => [b.name, b.event.id]), [['brixo', '2']]);

// ---- versions ----
const first = newPrompt({ title: 'One', body: 'a\nb', favorite: true, useCount: 3 });
const same = applyEdit(first, contentOf(first));
check('saving without changes keeps nothing', [same.kept, same.prompt === first], [null, true]);
const saved = applyEdit(first, { body: 'a\nc' });
check('a normal save keeps the number and the old wording', [saved.prompt.version, saved.prompt.body, saved.kept.content.body, saved.kept.isVersion], [1, 'a\nc', 'a\nb', false]);
const second = applyEdit(saved.prompt, { body: 'a\nd' }, { asNewVersion: true, note: ' Shorter ' });
check('a new version goes up by one, with its note', [second.prompt.version, second.prompt.versionNote, second.kept.version], [2, 'Shorter', 1]);
check('favorite and use count survive an edit', [second.prompt.favorite, second.prompt.useCount], [true, 3]);
check('the prompt given is never changed', first.body, 'a\nb');
check('history belongs to its prompt', versionsOf([saved.kept, second.kept, { promptId: 'x' }], first.id).length, 2);
const copy = duplicatePrompt(second.prompt);
check('a copy starts fresh', [copy.title, copy.version, copy.useCount, copy.favorite, copy.id !== first.id], ['One (copy)', 1, 0, false, true]);
check('compares line by line', diffLines('a\nb\nc', 'a\nx\nc'), [{ type: 'same', text: 'a' }, { type: 'removed', text: 'b' }, { type: 'added', text: 'x' }, { type: 'same', text: 'c' }]);
const joined = (kind, lines) => lines.filter((l) => l.type !== kind).map((l) => l.text).join('\n');
const [x, y] = ['a\nb\n\nc\nd\ne', 'b\n\nz\nc\ne\nf'];
check('a comparison rebuilds both texts', [joined('added', diffLines(x, y)), joined('removed', diffLines(x, y))], [x, y]);
check('same texts have no differences', diffLines('a\na', 'a\na').every((l) => l.type === 'same'), true);

// ---- usage ----
let used = withUse(withUse(newPrompt({ title: 'U' }), '2026-12-01'), '2026-12-19');
check('counts uses by week and month', (({ total, week, month }) => [total, week, month])(usageStats([used], '2026-12-19')), [2, 1, 2]);
check('month window is 30 days', usageStats([used], '2026-12-31').month, 1);

// ---- search ----
const all = [
  newPrompt({ title: 'Brand pitch', tags: ['outreach'], tool: 'Claude', categoryId: 'cat-pitch', pinned: true }),
  newPrompt({ title: 'Apollo cleanup', body: 'csv contacts', tool: 'Codex', altTools: ['Claude'], favorite: true }),
  newPrompt({ title: 'Old one', archived: true }),
];
const titles = (options) => findPrompts(all, { sort: 'title', ...options }).map((p) => p.title);
check('hides archived prompts', titles({}), ['Apollo cleanup', 'Brand pitch']);
check('archive shows only archived', titles({ scope: 'archive' }), ['Old one']);
check('searches every word everywhere', [titles({ query: 'CONTACTS codex' }), titles({ query: 'pitch personalization' }), titles({ query: 'pitch codex' })], [['Apollo cleanup'], ['Brand pitch'], []]);
check('filters by tool, tag, category, favorite, pinned', [titles({ tool: 'Claude' }).length, titles({ tag: 'outreach' }), titles({ categoryId: 'cat-pitch' }), titles({ scope: 'favorites' }), titles({ scope: 'pinned' }), titles({ scope: 'recent' })], [2, ['Brand pitch'], ['Brand pitch'], ['Apollo cleanup'], ['Brand pitch'], []]);
check('reads tags from text', parseTags(' #one, two ,one,, '), ['one', 'two']);

// ---- export and import ----
const source = newPrompt({ title: 'Café: "pitch"', description: 'Line one', body: '---\nHello {{firstName}}\n', tags: ['a, b'], tool: 'Claude', categoryId: 'cat-pitch' });
check('TXT is exactly the prompt', toTxt(source), source.body);
check('file names are simple', [fileNameFor(source.title), fileNameFor('¿?')], ['cafe-pitch', 'prompt']);
const fromMd = planPromptImport([{ name: 'x.md', text: toMarkdown(source).replace(/\n/g, '\r\n') }], []).items[0].content;
check('Markdown comes back the same', [fromMd.title, fromMd.body, fromMd.tags, fromMd.tool, fromMd.category], [source.title, source.body, ['a, b'], 'Claude', 'Pitch Personalization']);
const json = toJson([second.prompt], { versions: [saved.kept, second.kept] });
const back = planPromptImport([{ name: 'x.json', text: json }], []);
check('JSON comes back with its history', [back.errors, back.items[0].status, back.items[0].versions.length, back.items[0].content.body], [[], 'new', 2, 'a\nd']);
const again = planPromptImport([{ name: 'x.json', text: json }], [second.prompt]);
check('recognises what you already have', again.items[0].status, 'same');
check('recognises a changed one', planPromptImport([{ name: 'one.txt', text: 'other' }], [second.prompt]).items[0].status, 'changed');
check('plain text files use the file name', planPromptImport([{ name: 'my_great-prompt.txt', text: 'Do it' }], []).items[0].content.title, 'my great prompt');
const bad = planPromptImport([{ name: 'a.json', text: '{' }, { name: 'b.json', text: '{"x":1}' }, { name: 'c.json', text: '[{"title":"T"},{"body":"B"},5]' }, { name: 'd.pdf', text: '' }, { name: 'e.txt', text: '  ' }], []);
check('explains every problem', [bad.items.length, bad.errors.length], [0, 7]);
const odd = planPromptImport([{ name: 'a.json', text: '[{"title":"T","body":"B","category":"Brand new","tags":[1,"ok"],"variables":{"__proto__":{"label":"x"},"good":{"label":"L","evil":1},"bad name":{}}}]' }], []).items[0];
check('keeps only known details', [odd.content.tags, Object.keys(odd.content.variables), odd.content.variables.good, odd.newCategory], [['ok'], ['good'], { label: 'L' }, 'Brand new']);
check('21 categories, unique', [allCategories().length, new Set(allCategories().map((c) => c.id)).size], [21, 21]);
finish();
