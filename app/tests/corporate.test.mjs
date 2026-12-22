// The check in the company's Crib HQ, the updates to make there, and the company guidance for prompts. Everyone here is made up.
import { check, fakeStorage, finish } from './helpers.mjs';
fakeStorage();
const m = await import('../src/corporate/model.js');
const u = await import('../src/corporate/updates.js');
const f = await import('../src/corporate/forms.js');
const { corporateChanges: c } = await import('../src/corporate/store.js');
const { emptyWorkspace } = await import("../src/schema.js");
const { withDefaults, today } = await import('../src/data.js');
const k = await import('../src/knowledge/model.js');
const ctx = await import('../src/knowledge/context.js');
const { pack, packProblem } = await import('../src/knowledge/pack.js');
const { responsePrompt } = await import('../src/knowledge/respond.js');
const { EMPTY_DEAL } = await import('../src/crm/model.js');
const { newPrompt } = await import('../src/prompts/model.js');
const fails = (work) => {
  try {
    work();
    return '';
  } catch (err) {
    return err.message;
  }
};
const D = today();
const person = (patch) => withDefaults({ id: 'c1', firstName: 'Ana', lastName: 'Sol', email: 'ana@example.com', instagram: 'https://instagram.com/anasol', niche: 'Food', ...patch });
const all = Object.fromEntries(m.CHECKS.map(([key]) => [key, true]));
const world = (...creators) => ({ ...emptyWorkspace(), creators });

// ---- nobody is cleared by default ----
check('a new creator starts unchecked and held', [m.stateOf(person()), m.gateFor(person()).open, m.gateFor(person()).title], ['Not checked', false, 'Not verified in corporate Crib HQ']);
check('an imported one can’t say it was already contacted', (({ records, held }) => [held, records[0].outreach, /The file said “Contacted”/.test(records[0].history[0])])(m.holdStages([person({ outreach: 'Contacted' })], [])), [1, 'Discovered', true]);
check('an update from a file can’t skip it either', (({ records, held }) => [held, records[0].outreach])(m.holdStages([person({ outreach: 'Contacted' })], [person({ outreach: 'Qualified' })])), [1, 'Qualified']);
check('research stages are free, outreach isn’t', [m.stageProblem(person(), 'Qualified'), m.stageProblem(person(), 'Approved for outreach') !== '', m.stageProblem(person(), 'Closed')], ['', true, '']);
check('a conversation already going can be written down', m.stageProblem(person({ outreach: 'Contacted' }), 'Replied'), '');
check('signed people are never held', [m.gateFor(person({ relationship: 'Signed Creator' })).open, m.gateFor(person({ outreach: 'Signed' })).exempt], [true, true]);

// ---- recording a check ----
const data = world(person());
const open = () => m.corporateOf(data.creators[0]);
check('“No conflict” needs every check', /needs every check/.test(fails(() => c.saveCheck(data, 'c1', { ...open(), state: m.CLEAR, checks: { exists: true } }, open()))), true);
const history = (data.creators[0].history || []).length;
c.saveCheck(data, 'c1', { ...open(), state: m.CLEAR, checks: all }, open());
check('cleared today, open, and in the history', [m.gateFor(data.creators[0]).open, open().verifiedOn, open().log.length, data.creators[0].history.length - history], [true, D, 1, 1]);
check('then outreach is allowed', m.stageProblem(data.creators[0], 'Approved for outreach'), '');
check('old checks go stale by her own limit, or never', [m.gateFor(data.creators[0], {}, '2030-01-01').open, m.stateOf(data.creators[0], {}, '2030-01-01'), m.gateFor(data.creators[0], { corporate: { freshDays: 0 } }, '2030-01-01').open], [false, m.OUTDATED, true]);
check('a conflict needs a name', /Write who/.test(fails(() => c.saveCheck(data, 'c1', { ...open(), state: m.OTHER }, open()))), true);
c.saveCheck(data, 'c1', { ...open(), state: m.OTHER, inTalksManager: 'Sam', notes: 'private words' }, open());
const held = m.gateFor(data.creators[0]);
check('in talks with someone else stops everything', [held.open, held.level, held.text.includes('Do not initiate recruitment outreach'), m.stageProblem(data.creators[0], 'Contacted') !== ''], [false, 'stop', true, true]);
check('the earlier check is kept', open().log.map((x) => x.state), [m.OTHER, m.CLEAR]);
check('two windows can’t overwrite each other', /another window/.test(fails(() => c.saveCheck(data, 'c1', { ...open(), state: m.CLEAR, checks: all }, m.corporateOf({})))), true);
check('a future day isn’t accepted', /future/.test(fails(() => c.saveCheck(data, 'c1', { ...open(), verifiedOn: '2999-01-01' }, open()))), true);
check('a question for the team, never a pitch', [m.clarificationText(data.creators[0]).includes('in talks with Sam'), m.clarificationText(data.creators[0]).includes('private words')], [true, false]);
const v = m.corporateValues(data.creators[0]);
check('prompts are told, without private notes', [v.inTalksStatus.startsWith('In talks with Sam'), v.recruitmentEligibility.startsWith('Cannot'), JSON.stringify(v).includes('private words')], [true, true, false]);
for (const [state, level] of [[m.SIGNED, 'stop'], [m.PARTNERED, 'stop'], [m.UNCLEAR, 'stop'], [m.APPROVAL, 'stop'], [m.NO_CONTACT, 'stop'], [m.PENDING, 'check']]) check(`${state} holds outreach`, [m.gateFor(person({ corporate: { state } })).open, m.gateFor(person({ corporate: { state } })).level], [false, level]);
check('in talks with her is fine', m.gateFor(person({ corporate: { state: m.MINE } })).open, true);

// ---- details that contradict each other ----
const checkedOk = { state: m.CLEAR, checks: all, verifiedOn: D };
const gateOf = (corporate, patch) => m.gateFor(person({ corporate, ...patch }));
const contradictions = [
  { ...checkedOk, ownership: 'Another manager' },
  { ...checkedOk, ownership: 'Unclear' },
  { ...checkedOk, inTalksManager: 'Sam' },
  { ...checkedOk, inTalksManager: 'unknown' },
  { ...checkedOk, manager: 'Sam Reed' },
  { ...checkedOk, status: 'In conversation' },
  { ...checkedOk, status: 'Represented' },
  { ...checkedOk, status: 'Partnered' },
  { state: m.MINE, ownership: 'Another manager' },
  { state: m.MINE, ownership: 'Nobody has them' },
  { state: m.MINE, manager: 'Sam' },
  { state: m.MINE, status: 'Represented' },
  { state: m.PENDING, inTalksManager: 'Sam' },
  { ownership: 'Another manager' },
];
check('contradictions always stop outreach until reviewed', contradictions.map((x) => [gateOf(x).open, gateOf(x).level, gateOf(x).review, m.stateOf(person({ corporate: x }))]).every((r) => JSON.stringify(r) === JSON.stringify([false, 'stop', true, m.REVIEW])), true);
check('and say what doesn’t agree', [gateOf(contradictions[0]).text.includes('Who has them: Another manager'), gateOf(contradictions[2]).text.includes('In talks with: Sam')], [true, true]);
check('details that agree stay open', [checkedOk, { ...checkedOk, ownership: 'Nobody has them', manager: 'None' }, { ...checkedOk, status: 'Closed' }, { ...checkedOk, manager: 'Isabelle' }, { state: m.MINE, status: 'In conversation', ownership: 'Isabelle', manager: 'Isabelle S.', inTalksManager: 'Isabelle' }].map((x) => gateOf(x).open), Array(5).fill(true));
check('no outreach stage, not from the form and not from a file', [m.stageProblem(person({ corporate: contradictions[0] }), 'Contacted') !== '', m.holdStages([person({ corporate: contradictions[0], outreach: 'Contacted' })], [person({ corporate: contradictions[0] })]).held, m.stageProblem(person({ corporate: contradictions[0] }), 'Declined')], [true, 1, '']);
check('creators who already work with My Digital Crib are never held', [gateOf(contradictions[4], { relationship: 'Signed Creator' }), gateOf(contradictions[4], { outreach: 'Signed' })].map((g) => [g.open, g.exempt]).concat([[m.needsReview(person({ corporate: contradictions[4], outreach: 'Signed' })), m.stateOf(person({ corporate: contradictions[4], outreach: 'Signed' }))]]), [[true, true], [true, true], [false, m.CLEAR]]);
check('brand work isn’t recruiting, so it isn’t held', m.isRecruitment({ email: true, category: 'Brand outreach', recipient: 'Brand' }), false);
const mixed = m.queue([person({ corporate: contradictions[0] }), person({ id: 'c2', corporate: contradictions[12] }), person({ id: 'c3', corporate: checkedOk })], {}, D);
check('they wait in “Requires clarification”, not in “Available” or “Pending”', [mixed.unclear.map((x) => x.id), mixed.available.map((x) => x.id), mixed.pending], [['c1', 'c2'], ['c3'], []]);
const reviewed = world(person());
c.saveCheck(reviewed, 'c1', { ...m.corporateOf({}), ...contradictions[2] }, m.corporateOf({}));
check('what she saw can be saved as it is, and stays held', [reviewed.creators[0].corporate.inTalksManager, m.gateFor(reviewed.creators[0]).review], ['Sam', true]);
c.saveCheck(reviewed, 'c1', { ...m.corporateOf(reviewed.creators[0]), inTalksManager: '' }, m.corporateOf(reviewed.creators[0]));
check('correcting it after looking again opens it, with both checks kept', [m.gateFor(reviewed.creators[0]).open, m.corporateOf(reviewed.creators[0]).log.map((x) => x.manager)], [true, ['', 'Sam']]);
const cv = m.corporateValues(person({ corporate: { ...contradictions[2], notes: 'private words' } }));
check('prompts are told to ask, not to pitch', [cv.recruitmentEligibility.startsWith('Cannot'), /clarification/.test(cv.inTalksStatus), cv.ownershipConflict, JSON.stringify(cv).includes('private words')], [true, true, 'These details contradict each other', false]);
const question = (i) => m.clarificationText(person({ corporate: contradictions[i] }));
check('the question for the team says only what she saw', [question(4).includes('has Sam Reed as their Talent Manager'), question(2).includes('in talks with Sam'), question(1).includes('isn’t clear to me')], [true, true, true]);

// ---- the queue ----
const many = [person(), person({ id: 'c2', outreach: 'Closed' }), person({ id: 'c3', corporate: { state: m.OTHER } }), person({ id: 'c4', corporate: { state: m.CLEAR, checks: all, verifiedOn: D } }), person({ id: 'c5', relationship: 'Signed Creator' })];
const q = m.queue(many, {}, D);
check('everyone in their list, signed ones in none', [q.pending, q.archived, q.other, q.available].map((l) => l.map((x) => x.id)).concat([Object.values(q).flat().some((x) => x.id === 'c5')]), [['c1'], ['c2'], ['c3'], ['c4'], false]);
c.archiveProspect(data, 'c1');
check('archiving keeps the checks, and can be undone', [data.creators[0].outreach, open().log.length, c.restoreProspect(data, 'c1').outreach], ['Closed', 2, 'Discovered']);

// ---- what counts as recruiting ----
check('recruitment emails and prompts, not brand ones', [{ email: true, category: 'Creator recruitment', recipient: 'Creator' }, { email: true, category: 'Follow-ups', recipient: 'Brand' }, { title: 'Recruitment Email', tags: [] }, { title: 'Brand pitch', tags: ['outreach'] }].map(m.isRecruitment), [true, false, true, false]);

// ---- updates for the company's system ----
const talks = world(person({ outreach: 'Replied' }));
const ids = (list) => list.map((x) => x.id);
const first = u.updatesList(talks);
check('a reply asks for In talks, once', [first.length, first[0].rule, first[0].isSuggestion, ids(u.updatesList(talks))], [1, 'talks', true, ids(first)]);
check('nothing is ever marked as done by itself', first.every((x) => x.status !== u.DONE), true);
check('just contacted isn’t registered: the training says only once they reply', u.updatesList(world(person({ outreach: 'Contacted' }))).length, 0);
c.saveUpdate(talks, { ...first[0], status: u.DONE, doneOn: D });
check('done by hand, kept, and not asked again', [u.updatesList(talks).filter((x) => x.open).length, talks.companyUpdates.length, /updated by hand/.test(talks.creators[0].history[0]), u.lastUpdate('creator', 'c1', talks) !== ''], [0, 1, true, true]);
c.saveUpdate(talks, { ...u.updatesList(talks)[0], notes: 'x' });
check('saving it again doesn’t duplicate it', talks.companyUpdates.length, 1);
check('a confirmation needs its day', /Add the day/.test(fails(() => c.saveUpdate(talks, { ...first[0], status: u.DONE, doneOn: '' }))), true);
const deal = { ...EMPTY_DEAL, id: 'd1', brandName: 'Tobblo', creatorId: 'c1', creatorName: 'Ana Sol', stage: 'Negotiating', minimum: 777, notes: 'secret note', updatedAt: `${D}T10:00:00Z`, createdAt: `${D}T10:00:00Z` };
const deals = { ...world(person({ relationship: 'Signed Creator' })), deals: [deal] };
check('a deal that moves asks to be moved there', u.updatesFor('deal', 'd1', deals).map((x) => x.action), ['Add the deal, or move it to Negotiating']);
check('reminders can be turned off', u.updatesFor('deal', 'd1', { ...deals, settings: { corporate: { triggers: { deal: false } } } }), []);
check('unconfirmed ones start off', u.TRIGGERS.filter((t) => !t[2]).every(([id]) => !u.triggerOn(id, {})), true);

// ---- the details to copy ----
const rows = f.prepare('creator', { ...person({ notes: 'secret note' }), corporate: { notes: 'secret too' } }, deals);
const dealRows = f.prepare('deal', deal, deals);
check('private notes and minimum rates never go in', /secret|777/.test(f.asNotes(rows) + f.asNotes(dealRows) + JSON.stringify([rows, dealRows])), false);
check('what’s missing shows', f.prepare('creator', person({ email: '' }), deals).some((r) => r.missing), true);
check('settings refuse a made-up detail', /Unknown detail/.test(fails(() => c.saveCorporateSettings(deals, { fields: { creator: [{ key: 'x', field: 'X', from: 'minimumRate' }] } }))), true);

// ---- knowledge for prompts ----
const entry = (id, patch) => ({ ...k.EMPTY_ENTRY, id, title: id, category: 'Negotiations and pricing', kind: 'Recommendation', tags: 'negotiation', content: `Intro ${id}\n\n## Summary\nSum ${id}\n\n## Step-by-step procedure\n1. Step ${id}\n\n## Important rules\nRule ${id}\n\n## Approval requirements\nAsk ${id}`, ...patch });
const list = [entry('open'), entry('inside', { internal: true }), entry('old', { status: 'Out of date' }), entry('clash', { kind: k.CONFLICT })];
check('old ones and open questions aren’t suggested', ids(ctx.suggest(list, { topics: ['negotiation'] })).sort(), ['inside', 'open']);
const built = ctx.buildContext(list.slice(0, 2), { size: 'compact' });
check('internal ones stay out unless she says so', [built.values.relevantKnowledge.includes('inside'), ids(built.left), ctx.buildContext(list.slice(0, 2), { internal: true }).values.relevantKnowledge.includes('inside')], [false, ['inside'], true]);
check('compact is rules and approvals, detailed has the steps', [/Step open/.test(built.values.relevantKnowledge), /Rule open/.test(built.values.relevantKnowledge), /Step open/.test(ctx.buildContext([list[0]], { size: 'detailed' }).values.relevantKnowledge)], [false, true, true]);
check('advice never counts as a company instruction', built.values.companyGuidelines, '');
check('the approvals variable says what it needs', built.values.approvalRequirements.includes('Ask open'), true);
const answer = responsePrompt({ scenario: 'negotiate', creator: person({ notes: 'secret note' }), deal, brandName: 'Tobblo', conversation: 'Hi', context: built });
check('the AI response prompt has its nine parts and no private data', ['A. ', 'B. ', 'C. ', 'D. ', 'E. ', 'F. ', 'G. ', 'H. ', 'I. '].every((x) => answer.text.includes(`\n${x}`)) && !/secret|777/.test(answer.text), true);
check('it says what’s missing', answer.missing.includes('Usage rights'), true);
check('her minimum goes in only when ticked, marked as private', /777/.test(responsePrompt({ scenario: 'negotiate', deal, context: built, rates: true }).text), true);

// ---- a knowledge file ----
const file = { format: 'crib-knowledge-pack', id: 'p1', entries: [entry('k1', { related: [{ kind: 'document', id: 'doc1' }] })], documents: [{ id: 'doc1', title: 'Deck', link: 'https://example.com' }], templates: [{ id: 't1', title: 'Hello', body: 'Hi {{firstName}}' }], prompts: [{ id: 'pr1', title: 'New', body: 'x' }], workflows: [{ id: 'w1', title: 'Flow', steps: [] }], promptVersions: [{ id: 'mine', add: 'More', note: 'n' }, { id: 'starter-x', add: 'More', note: 'n' }] };
const store = { ...emptyWorkspace(), prompts: [newPrompt({ id: 'mine', title: 'Mine', body: 'My words', source: undefined }), newPrompt({ id: 'starter-x', title: 'Starter', body: 'Base', source: 'starter' })] };
const counts = pack(store, file);
check('adds each list', counts, { entries: 1, documents: 1, templates: 1, prompts: 1, workflows: 1, versions: 2 });
const by = (id) => store.prompts.find((p) => p.id === id);
check('her own prompt isn’t touched: the new wording is another prompt', [by('mine').body, by('training-mine').body], ['My words', 'My words\n\nMore']);
check('an unchanged starter gets a version, with the old one kept', [by('starter-x').version, by('starter-x').body, store.promptVersions[0].content.body], [2, 'Base\n\nMore', 'Base']);
store.knowledge = [];
check('what she deletes doesn’t come back', [pack(store, file).entries, store.knowledge.length], [0, 0]);
check('a file with a password is refused', /password/.test(packProblem({ ...file, documents: [{ id: 'd', title: 'X', notes: 'Password: hunter2' }] })), true);
check('official needs an explicit instruction and a source', /official/.test(packProblem({ ...file, entries: [entry('z', { kind: k.OFFICIAL, basis: 'Training recommendation' })] })), true);

finish();
