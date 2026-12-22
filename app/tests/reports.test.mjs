// Trend Report Center, research library, performance reports, and the update to version 9.
import { check, fakeStorage, finish } from './helpers.mjs';
fakeStorage();
const m = await import('../src/reports/model.js');
const { reportChanges: c } = await import('../src/reports/store.js');
const { readIssue } = await import('../src/reports/issue.js');
const { performance, performanceText } = await import('../src/reports/performance.js');
const { dailyItems } = await import('../src/daily/model.js');
const { EMPTY_CAMPAIGN, EMPTY_PIECE } = await import('../src/crm/campaigns.js');
const { planFile, picksFrom } = await import('../src/imports/plan.js');
const { readFile } = await import('../src/imports/read.js');
const { guessType, typeById } = await import('../src/imports/types.js');
const { importChanges } = await import('../src/imports/store.js');
const { emptyWorkspace, openWorkspace, SCHEMA_VERSION } = await import('../src/schema.js');
const { withDefaults } = await import('../src/data.js');
const fails = (work) => {
  try {
    work();
    return '';
  } catch (err) {
    return err.message;
  }
};

// ---- the update to version 9 ----
const old = { schemaVersion: 8, creators: [{ id: 'c1' }], templates: [{ id: 't1', title: 'Mine', body: 'Hi' }], documents: [{ id: 'd1' }], settings: { a: 1 } };
const moved = openWorkspace(old).data;
check('version 8 gains three empty lists and keeps the rest', [moved.schemaVersion, moved.creators, moved.templates, moved.documents, moved.settings, moved.reports, moved.research, moved.knowledge], [SCHEMA_VERSION, old.creators, old.templates, old.documents, old.settings, [], [], []]);

// ---- reports ----
const data = { ...emptyWorkspace(), creators: [withDefaults({ id: 'c1', firstName: 'Ana', lastName: 'Sol' }), withDefaults({ id: 'c2', firstName: 'Bea', lastName: 'Luz' })] };
const base = { ...m.EMPTY_REPORT, id: 'r1', creatorId: 'c1', issueNumber: '3', niche: 'Motherhood', start: '2026-12-04', end: '2026-12-10', due: '2026-12-11' };
const r = c.saveReport(data, base);
check('named after the creator and issue', m.reportTitle(r), 'Ana Sol, issue 3');
check('what can’t be saved', [{ creatorId: '', niche: '' }, { issueNumber: '1.5', id: 'x' }, { start: '2026-12-11' }, { id: 'r2' }, { publishedUrl: 'nope' }, { stage: 'Published' }, { stage: 'Delivered' }].map((p) => fails(() => c.saveReport(data, { ...base, ...p }))), [
  'Choose a creator, or write a title.',
  'The issue number has to be a whole number.',
  'The last day is before the first one.',
  'Ana Sol already has an issue 3: “Ana Sol, issue 3”.',
  'The published link isn’t a web address.',
  'Add the published link first, so it’s clear the report is live.',
  'Add the published link or where the PDF is first.',
]);
check('another creator can have the same number', fails(() => c.saveReport(data, { ...base, id: 'r9', creatorId: 'c2' })), '');
check('a preview on this computer is a fine link', c.saveReport(data, { ...r, previewUrl: 'http://localhost:4430/issues/3' }).previewUrl, 'http://localhost:4430/issues/3');
const next = m.nextIssue(base, data.reports);
check('the next issue', [next.issueNumber, next.start, next.end, next.due, next.notes], ['4', '2026-12-11', '2026-12-17', '2026-12-18', undefined]);
check('late only while it’s open', [m.reportLate(base, '2026-12-12'), m.reportLate(base, '2026-12-11'), m.reportLate({ ...base, stage: 'Delivered' }, '2026-12-12')], [true, false, false]);
const back = m.atReportStage(m.atReportStage(base, 'Delivered', '2026-12-11'), 'Writing', '2026-12-13');
check('going back keeps the dates', [back.deliveredOn, back.researchDate], ['2026-12-11', '2026-12-11']);
check('its date shows in the calendar', dailyItems(data).filter((i) => i.source === 'report' && i.recordId === 'r1').map((i) => [i.date, i.title]), [['2026-12-11', 'Send report: Ana Sol, issue 3']]);

// ---- research ----
const find = (patch) => ({ ...m.EMPTY_RESEARCH, id: 'x1', title: 'Small habits', sources: 'Article https://www.example.com/a/?utm=1\nExample home https://example.com', ...patch });
const x = c.saveResearch(data, find({ creatorIds: ['c2'] }));
check('verified needs a source', [fails(() => c.saveResearch(data, find({ id: 'x2', sources: '', evidence: 'Verified' }))), fails(() => c.saveResearch(data, find({ id: 'x2', title: ' ' })))], ['Add the source before marking it as verified.', 'Give it a title.']);
check('twins: same title or same page, not just the same website', [m.researchTwin(find({ id: 'n', title: 'small HABITS ', sources: '' }), data.research)?.why, m.researchTwin(find({ id: 'n', title: 'Other', sources: 'http://example.com/a' }), data.research)?.why, m.researchTwin(find({ id: 'n', title: 'Other', sources: 'https://example.com' }), data.research)], ['the same title', 'the same source', null]);
check('sources read line by line', m.sourcesOf('Article: https://example.com/a.\n- https://www.b.org/x\nA call with Ana'), [{ label: 'Article', url: 'https://example.com/a' }, { label: 'b.org', url: 'https://www.b.org/x' }, { label: 'A call with Ana', url: '' }]);
c.patchReport(data, 'r1', { researchIds: [x.id] });
check('one finding, several creators', [m.usedIn(x, data.reports).map((i) => i.id), m.creatorsOf(x, data)], [['r1'], ['Ana Sol', 'Bea Luz']]);
c.deleteResearch(data, x.id);
check('deleted research leaves its reports', [data.research.length, data.reports.find((i) => i.id === 'r1').researchIds], [0, []]);

// ---- an issue file ----
const items = (n) => Array.from({ length: n }, (_, i) => `    - title: Item ${i}\n      tags:\n        - a\n        - b`).join('\n');
const issue = readIssue(`# note\nnumber: 003\ntopic: "Motherhood & Family"\nstart: 2026-11-20\nend: 2026-11-26\ndraft: false\naudience: Just for Ana # hi\nfive:\n  kicker: Five\n  items:\n${items(5)}\nideas:\n  items:\n${items(11)}\nchallenge:\n  title: x\n`);
check('reads the details and counts', [issue.details, issue.checks, issue.draft], [{ issueNumber: '3', niche: 'Motherhood & Family', audience: 'Just for Ana', start: '2026-11-20', end: '2026-11-26' }, { trends: true, challenge: true }, false]);
check('another file is refused', /doesn’t look like an issue/.test(fails(() => readIssue('title: x'))), true);

// ---- performance ----
const shot = (date, patch) => ({ id: date, creatorId: 'c1', platform: 'Instagram', date, followers: '', createdAt: date, ...patch });
const numbers = {
  analytics: [shot('2026-11-01', { followers: 1000 }), shot('2026-12-10', { followers: 1100, views: 50 }), shot('2026-12-30', { followers: 9 })],
  campaigns: [{ ...EMPTY_CAMPAIGN, id: 'k1', creatorId: 'c1', name: 'Toy launch', notes: 'SECRET' }, { ...EMPTY_CAMPAIGN, id: 'k2', creatorId: 'c2', name: 'Other' }],
  deliverables: [{ ...EMPTY_PIECE, id: 'p1', campaignId: 'k1', publishedOn: '2026-12-05', metrics: { views: 500, reach: 400 } }, { ...EMPTY_PIECE, id: 'p2', campaignId: 'k1', publishedOn: '2026-12-06', metrics: {} }, { ...EMPTY_PIECE, id: 'p3', campaignId: 'k2', publishedOn: '2026-12-06', metrics: { views: 7 } }],
};
const ana = data.creators[0];
const perf = performance(ana, numbers, '2026-11-15', '2026-12-15');
const text = performanceText(ana, perf, '2026-11-15', '2026-12-15', 'Good month.');
check('growth from where the period began', [perf.platforms[0].first, perf.platforms[0].rows.find((i) => i.key === 'followers').change], ['2026-11-01', { amount: 100, percent: 10 }]);
check('only their content; reach isn’t added up; gaps are said', [perf.pieces.map((p) => p.id), perf.results.map((i) => [i.label.toLowerCase(), i.total, i.from]), perf.gaps], [['p1', 'p2'], [['views', 500, 1]], ['1 published piece without results yet.']]);
check('the text has her words and no private notes', [text.includes('Good month.'), text.includes('SECRET'), text.includes('+100 (+10%)')], [true, false, true]);
check('nothing saved is said as nothing', performance(ana, { analytics: [], campaigns: [], deliverables: [] }, '2026-11-15', '2026-12-15').empty, true);

// ---- importing research ----
const type = typeById('trend-reports');
const csv = 'Finding,Kind,What is happening,Sources,Evidence,Useful for\nQuiet mornings,Trend,Slow starts,One https://a.com/1; Two https://b.com/2,Verified,Ana Sol\n,Trend,,x,,\n';
const table = readFile('r.csv', csv);
check('recognized from its columns', guessType(table).type, 'trend-reports');
const plan = planFile(type, table, data);
check('a new one, and one without a title', plan.items.map((i) => i.kind), ['new', 'error']);
importChanges.importFile(data, { type: type.id, file: { name: 'r.csv', hash: 'r' }, picks: picksFrom(plan.items, {}) });
const got = data.research[0];
check('saved with its sources on their own lines and its creator', got && [got.title, got.sources, got.creatorIds, got.evidence], ['Quiet mornings', 'One https://a.com/1\nTwo https://b.com/2', ['c1'], 'Verified']);
check('the same file again changes nothing', planFile(type, table, data).items[0].kind, 'same');
check('the same source under another name is asked about', planFile(type, readFile('r.csv', 'Finding,Sources\nSlow starts,https://a.com/1'), data).items[0].kind, 'review');
finish();
