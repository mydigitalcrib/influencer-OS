// Talent management: stages, roster, analytics, rates, brand conflicts, checklists, discovery, import and prompts.
import { EMPTY_CREATOR, FINISHED_STAGES, INTERNAL_FIELDS, PIPELINE_STAGES, STAGES, STAGE_ALIASES, isDue, searchText, stageOf, validateWorkflow, withDefaults } from '../src/data.js';
import { CSV_COLUMNS, applyImportPlan, creatorsToCsv, planImport, readRepresentation } from '../src/csv.js';
import { creatorValues, describeVariable } from '../src/prompts/variables.js';
import { emptyWorkspace, openWorkspace } from '../src/schema.js';
import { DEFAULT_CRITERIA, DEFAULT_WEIGHTS, NO_FILTERS, biggestPlatform, checkCriteria, criteriaFrom, findDuplicates, isProspect, asDifferent, doubtful, matchesFilters, scoreOf, toCompare, whyNot } from '../src/talent/discovery.js';
import { CHECKLISTS, attention, brandConflicts, checklistProgress, growth, isActive, latestByPlatform, monthly, newChecklist, numberOr, onRoster, openChecklist, rateCard, talentValues, updateItem } from '../src/talent/model.js';
import { addedOn, monthsOf, sortByAdded, withoutMonths } from '../src/talent/added.js';
import { changes, linkedCount } from '../src/talent/store.js';
import { check, finish } from './helpers.mjs';

const person = (patch) => ({ ...EMPTY_CREATOR, id: patch.firstName.toLowerCase(), history: [], ...patch });
const throws = (fn) => { try { fn(); return ''; } catch (err) { return err.message; } };
const DAY = '2026-12-19';

// ---- stages: old names keep working ----
check('18 stages, in order', [STAGES.length, STAGES[0], STAGES.at(-1)], [18, 'Discovered', 'Closed']);
check('old names read as the new ones', Object.keys(STAGE_ALIASES).map((outreach) => stageOf({ outreach })), ['Discovered', 'Call booked', 'Agreement sent', 'Agreement signed']);
check('every old name is still accepted', ['Not yet contacted', 'Contacted', 'Replied', 'Meeting booked', 'Call booked', 'Call completed', 'Contract sent', 'Contract signed', 'Signed', 'Closed', 'Follow-up needed'].every((s) => PIPELINE_STAGES.includes(s)), true);
check('finished stages have no follow-ups due', FINISHED_STAGES.map((outreach) => isDue({ followUp: '2020-01-01', outreach })).includes(true), false);
check('others do', isDue({ followUp: '2020-01-01', outreach: 'Agreement sent' }), true);

// ---- updating saved data ----
const v2 = { schemaVersion: 2, creators: [{ id: 'a', firstName: 'Ana', outreach: 'Contract signed', notes: 'x' }], templates: [], events: [], prompts: [{ id: 'p', title: 'P', body: 'b' }], settings: { starters: { prompts: ['p'] } }, meta: { migrations: [] } };
const opened = openWorkspace(v2);
check('creators are not rewritten by the update', [opened.migrated, opened.data.creators, opened.data.prompts, opened.data.settings], [true, v2.creators, v2.prompts, v2.settings]);
check('new lists start empty', ['analytics', 'rates', 'communications', 'documents', 'checklists'].map((n) => opened.data[n]), [[], [], [], [], []]);
check('a signed stage never puts anyone on the roster', onRoster(withDefaults(opened.data.creators[0])), false);

// ---- roster ----
const data = emptyWorkspace();
const ana = person({ firstName: 'Ana', lastName: 'Lopez', outreach: 'Contract sent', instagram: 'https://www.instagram.com/ana/', email: 'ana@x.example', history: ['old line'] });
data.creators = [ana, person({ firstName: 'Ben' })];
let saved = changes.setRelationship(data, 'ana', { relationship: 'Signed Creator', start: '2026-12-01', reason: 'All agreed', stage: 'Signed', checklist: 'onboarding' });
check('joins the same record', [data.creators.length, saved.relationship, saved.relationshipStart, saved.outreach], [2, 'Signed Creator', '2026-12-01', 'Signed']);
check('history is kept and says what happened', [saved.history.length, saved.history[0].split(' | ')[1], saved.history[1]], [2, 'Relationship: none → Signed Creator (All agreed) · outreach: Agreement sent → Signed', 'old line']);
check('starts one checklist', [data.checklists.length, data.checklists[0].items.length], [1, CHECKLISTS.onboarding.length]);
check('starting again returns the same one', [changes.startChecklist(data, 'ana', 'onboarding').id === data.checklists[0].id, data.checklists.length], [true, 1]);
saved = changes.setRelationship(data, 'ana', { relationship: 'Partnered Creator', start: '2026-12-01' });
check('signed → partnered keeps everything', [saved.history.length, data.checklists.length, isActive(saved)], [3, 1, true]);
check('former creators leave the active list, not the roster', [isActive({ relationship: 'Former Creator' }), onRoster({ relationship: 'Former Creator' })], [false, true]);
check('refuses an unknown relationship and a bad date', [throws(() => changes.setRelationship(data, 'ana', { relationship: 'Boss' })) !== '', throws(() => changes.setRelationship(data, 'ana', { relationship: 'Trial Period', start: 'soon' })) !== ''], [true, true]);

// ---- analytics ----
const snap = (id, date, extra) => ({ id, creatorId: 'ana', platform: 'Instagram', date, ...extra });
changes.saveSnapshot(data, snap('s2', '2026-12-10', { followers: '60000', avgViews: '9000', engagementRate: '4.2' }), { updateProfile: true });
const older = changes.saveSnapshot(data, snap('s1', '2026-11-10', { followers: '48000' }), { updateProfile: true });
changes.saveSnapshot(data, snap('s3', '2026-12-02', { followers: '59000' }));
const now = data.creators.find((c) => c.id === 'ana');
check('the profile follows the newest numbers only', [now.followers, now.followersInstagram, now.viewsInstagram, now.engagementRate, now.engagementDate, older.creator], ['60000', '60000', '9000', '4.2', '2026-12-10', null]);
check('every snapshot is kept', data.analytics.length, 3);
check('latest per platform', latestByPlatform(data.analytics, 'ana').map((s) => s.id), ['s2']);
const months = monthly(data.analytics, 'ana', 'Instagram');
check('one row a month, newest first', months.map((m) => [m.month, m.snapshot.id]), [['2026-12', 's2'], ['2026-11', 's1']]);
check('growth', months[0].change.followers, { amount: 12000, percent: 25 });
check('unknown is never zero', [growth('', 5), growth(5, undefined), months[0].change.avgViews, numberOr(''), numberOr('0')], [null, null, null, 'Unknown', '0']);
check('growth from zero has no percentage', growth(0, 10), { amount: 10, percent: null });
check('can’t save for a deleted creator', throws(() => changes.saveLinked(data, 'rates', { id: 'r', creatorId: 'gone' })) !== '', true);

// ---- rates ----
const rate = (id, extra) => ({ id, creatorId: 'ana', item: 'Instagram Reel', detail: '', currency: 'USD', effectiveDate: '2026-11-01', status: 'Approved by creator', createdAt: id, ...extra });
data.rates = [rate('r1', { asking: '2000', minimum: '1200' }), rate('r2', { asking: '2500', preferred: '2200', minimum: '1500', effectiveDate: '2026-12-01' }), rate('r3', { asking: '3000', effectiveDate: '2027-02-01' }), rate('r4', { asking: '900', currency: 'GBP' }), rate('r5', { item: 'UGC', asking: '500', status: 'Draft' })];
const card = rateCard(data.rates, 'ana', DAY);
check('rates in use, later and earlier', [card.current.map((r) => r.id), card.upcoming.map((r) => r.id), card.earlier.map((r) => r.id)], [['r2', 'r4', 'r5'], ['r3'], ['r1']]);

// ---- brand conflicts ----
const picky = person({ firstName: 'Cara', preferences: { avoid: 'Shevo, Nostlé', declined: 'Rove', personal: 'No alcohol' }, exclusivities: [{ id: '1', brand: 'Grainly', category: 'Baby food', competitors: 'Birch-Nut', until: '2027-01-05' }, { id: '2', brand: 'Oatly', competitors: 'Alvro', until: '2026-12-01' }] });
const warned = (brand) => brandConflicts(picky, brand, DAY).warnings.length;
check('warns about brands to avoid, declined, exclusive and ruled out', ['SHEVO', 'Nostle UK', 'Rove', 'Grainly', 'birch nut'].map(warned), [1, 1, 1, 1, 1]);
check('no false alarms', ['Trover', 'Strivo', 'Alvro', ''].map(warned), [0, 0, 0, 0]);
check('general restrictions are something to remember', brandConflicts(picky, 'Strivo', DAY).remember, ['Exclusive with Grainly (Baby food) until 2027-01-05', 'Personal: No alcohol']);

// ---- checklists ----
let list = newChecklist('ana', 'offboarding', ['One', 'Two']);
list = updateItem(list, list.items[0].id, { done: true });
check('progress', [checklistProgress(list), list.completedAt], [{ done: 1, total: 2 }, '']);
list = updateItem(list, list.items[1].id, { done: true });
check('finishes with the last step', !!list.completedAt, true);
check('a finished one isn’t open', openChecklist([list], 'ana', 'offboarding'), null);
check('unticking reopens it', updateItem(list, list.items[0].id, { done: false }).completedAt, '');
changes.saveSettings(data, 'checklists', { offboarding: ['Only step'] });
check('own standard steps are used for new ones', changes.startChecklist(data, 'ben', 'offboarding').items.map((i) => i.text), ['Only step']);
check('what needs attention', attention({ ...now, contractRenewal: '2026-12-29' }, { checklists: [], communications: [{ creatorId: 'ana', followUp: '2026-12-18' }, { creatorId: 'ana', followUp: '2026-12-18', resolved: true }] }, DAY), ['Contract renews in 10 days', '1 follow-up due']);

// ---- deleting ----
check('counts what belongs to a creator', linkedCount(data, 'ana'), 9);
changes.deleteCreator(data, 'ana');
check('deleting takes only their own records', [data.creators.map((c) => c.id), data.analytics.length, data.rates.length, data.checklists.map((c) => c.creatorId)], [['ben'], 0, 0, ['ben']]);

// ---- discovery ----
const proof = { researchSources: 'https://example.com/profile', lastPost: '2026-12-10', verifiedDate: '2026-12-18' };
const fits = (patch, criteria = DEFAULT_CRITERIA) => checkCriteria(person({ firstName: 'X', ...proof, ...patch }), criteria, DAY).result;
check('her search', [fits({ followersTiktok: '600000', country: 'UK', niche: 'Tech' }), fits({ followers: '200000', country: 'US', niche: 'Lifestyle' }), fits({ followers: '900000', primaryPlatform: 'TikTok', niche: 'Family food' }), fits({ followers: '900000', country: 'Spain', niche: 'Food' })], ['yes', 'no', 'unknown', 'no']);
check('the minimum must be on one platform', biggestPlatform({ followersInstagram: '300000', followersTiktok: '300000' }).followers, 300000);
const good = { followers: '600000', primaryPlatform: 'Instagram', country: 'Canada', niche: 'Travel' };
check('counts only with every requirement', fits(good), 'yes');
check('a big count without its platform isn’t enough, unless one profile says which', [fits({ ...good, primaryPlatform: '' }), fits({ ...good, primaryPlatform: '', tiktok: 'https://tiktok.com/@x' }), fits({ ...good, primaryPlatform: '', tiktok: 'https://tiktok.com/@x', instagram: 'https://instagram.com/x' })], ['unknown', 'yes', 'unknown']);
check('platforms are never added up, even when the total is written down', [fits({ ...good, followers: '600000', followersInstagram: '200000', followersTiktok: '200000' }), fits({ ...good, followers: '249999' }), fits({ ...good, followers: '250000' })], ['no', 'no', 'yes']);
check('sources have to be something to open', ['', 'Instagram search', 'instagram.com/nova', 'See https://example.com/a; https://example.com/b'].map((researchSources) => fits({ ...good, researchSources })), ['unknown', 'unknown', 'yes', 'yes']);
check('recent activity: missing, old, in the future, and counted from the day they were checked', [fits({ ...good, lastPost: '' }), fits({ ...good, lastPost: '2026-10-01' }), fits({ ...good, lastPost: '2027-01-01' }), fits({ ...good, lastPost: '2026-03-01', verifiedDate: '2026-03-10' })], ['unknown', 'no', 'unknown', 'yes']);
check('both can be turned off', fits({ ...good, lastPost: '', researchSources: '' }, { ...DEFAULT_CRITERIA, activeDays: 0, needSources: false }), 'yes');
check('searches saved before this ask for them too', [criteriaFrom({ discovery: { criteria: { dailyTarget: 5 } } })].map((x) => [x.dailyTarget, x.activeDays, x.needSources])[0], [5, 30, true]);
check('says what’s missing', [whyNot(checkCriteria(person({ firstName: 'X', ...proof, ...good, lastPost: '', researchSources: '' }), DEFAULT_CRITERIA, DAY)), whyNot(checkCriteria(person({ firstName: 'X', ...proof, ...good, country: 'Spain' }), DEFAULT_CRITERIA, DAY)), whyNot({ checks: {}, result: 'yes' })], ['Missing: public sources, a recent post', 'Doesn’t fit: country', '']);
check('saved criteria win', criteriaFrom({ discovery: { criteria: { minFollowers: 100 } } }).minFollowers, 100);
check('points add up to 100', Object.values(DEFAULT_WEIGHTS).reduce((a, b) => a + b), 100);
const score = scoreOf({ score: { engagement: { points: '18', evidence: 'Saw 12 posts' }, views: { points: '99' } } }, DEFAULT_WEIGHTS);
check('only scored parts count, within their maximum', [score.points, score.of, score.max, score.missing.length, score.confidence], [38, 40, 100, 4, 'Low']);
check('nothing is scored by itself', scoreOf({ engagementRate: '9' }, DEFAULT_WEIGHTS).scored, 0);
check('who counts as a prospect', [{ outreach: 'Not yet contacted' }, { outreach: 'Contacted' }, { outreach: 'Contacted', discoveryDate: DAY }, { outreach: 'Signed', discoveryDate: DAY, relationship: 'Signed Creator' }].map(isProspect), [true, false, true, false]);
check('people already written to aren’t new finds', [{ outreach: 'Discovered', gmailUrl: 'https://mail.google.com/mail/#all/1' }, { outreach: 'Discovered', gmailUrl: '' }, { outreach: 'Discovered', discoveryDate: DAY, gmailUrl: 'https://mail.google.com/mail/#all/1' }].map(isProspect), [false, true, true]);
const zed = person({ firstName: 'Zed', followers: '50000', country: 'USA', discoveryDate: '2026-12-15', email: 'z@x.example' });
const match = (f) => matchesFilters(zed, { ...NO_FILTERS, ...f }, DEFAULT_CRITERIA, DAY);
check('filters', [match({}), match({ country: 'United States' }), match({ min: '60000' }), match({ max: '60000' }), match({ engagement: '1' }), match({ found: '7' }), match({ found: '0' }), match({ contact: 'no' }), match({ representation: 'Unknown' })], [true, true, false, true, false, true, false, false, true]);
const others = [person({ firstName: 'Ana', lastName: 'Lopez', instagram: 'https://instagram.com/ana', tiktok: 'https://tiktok.com/@anatok', email: 'team@x.example' })];
const dup = (patch) => findDuplicates({ ...person({ firstName: 'New', ...patch }), id: 'new' }, others)[0]?.why || '';
check('finds people already saved', [dup({ instagram: 'https://www.instagram.com/ANA/?hl=en' }), dup({ youtube: 'https://youtube.com/@anatok' }), dup({ email: 'TEAM@x.example' }), dup({ firstName: 'ana', lastName: 'lopez' }), dup({ instagram: 'https://instagram.com/other' })], ['same Instagram account', 'same username, @anatok, on another platform', 'same email', 'same name', '']);

const certain = (patch) => findDuplicates({ ...person({ firstName: 'New', ...patch }), id: 'new' }, others)[0]?.certain;
check('only the same account on the same platform is certain', [certain({ instagram: 'https://instagram.com/ana' }), certain({ youtube: 'https://youtube.com/@ana' }), certain({ email: 'team@x.example' }), certain({ firstName: 'Ana', lastName: 'Lopez' })], [true, false, false, false]);
const twin = { ...person({ firstName: 'New', youtube: 'https://youtube.com/@ana' }), id: 'new' };
const decided = asDifferent(twin, findDuplicates(twin, others));
check('“different people” is remembered, from both sides', [findDuplicates(decided, others), findDuplicates(others[0], [decided]), toCompare([twin, others[0]]).length, toCompare([decided, others[0]]).length], [[], [], 2, 0]);
check('but never hides the same account', findDuplicates({ ...decided, instagram: 'https://instagram.com/ana' }, others)[0].certain, true);

// ---- research import ----
const csv = `Public name,Instagram handle,TikTok handle,Primary platform,Instagram followers,TikTok followers,Average views,Country,Language,Niche,Representation status,Commercial fit
Nova,@nova.example,,Instagram,612K,90000,45K,USA,English,Lifestyle,No agency found,Home brands
Ana Again,,@anatok,TikTok,1,700000,,UK,English,Family,Represented,
Ana Lopez,,,Instagram,,,,UK,,Family,,`;
const plan = planImport(csv, others, 'T', { research: true });
const nova = plan.newRecords[0];
check('reads a research file', [plan.errors, nova.firstName, nova.instagram, nova.followers, nova.viewsInstagram, nova.languages, nova.deckLanguage, nova.outreach, nova.notes], [[], 'Nova', 'https://www.instagram.com/nova.example', '612000', '45000', 'English', 'English', 'Discovered', 'Commercial fit: Home brands']);
check('someone already saved is updated, not added', [plan.updates.length, plan.updates[0].existing.lastName], [1, 'Lopez']);
const doubts = doubtful(plan.newRecords, others);
check('same name only: pointed out, and can be left out', [doubts.length, applyImportPlan(plan, { skip: doubts.map((d) => d.record.id) }).added.map((c) => c.firstName)], [1, ['Nova']]);
const cross = planImport('Public name,TikTok handle,YouTube channel\nOther Ana,@ana,\nThird,,@ana', others, 'T', { research: true });
check('the same username on another platform never updates or joins anyone', [cross.updates.length, cross.duplicatesInFile, cross.newRecords.map((c) => c.firstName)], [0, 0, ['Other Ana', 'Third']]);
check('both wait to be looked at, with the reason', doubtful(cross.newRecords, others).map((d) => d.matches.map((m) => [m.why, m.inFile])), [[['same username, @ana, on another platform', false]], [['same username, @ana, on another platform', false], ['same username, @ana, on another platform', true]]]);
check('a shared agency email alone isn’t asked about', doubtful(planImport('Public name,Instagram handle,Public business email\nSolo,@solo,team@x.example', others, 'T', { research: true }).newRecords, others).length, 0);
const pair = [person({ firstName: 'Ana', instagram: 'https://instagram.com/ana' }), person({ firstName: 'Bea', tiktok: 'https://tiktok.com/@bea' })].map((c, i) => ({ ...c, id: `p${i}` }));
const split = planImport('Public name,Instagram handle,TikTok handle\nWho,@ana,@bea\nBea,@ana,@bea', pair, 'T', { research: true });
check('accounts of two people: left out, unless something else says who', [split.unclear.map((x) => [x.line, x.creators.length]), split.updates.map((x) => x.existing.firstName)], [[[2, 2]], ['Bea']]);
check('a verified date is read whatever the file calls it', ['verifiedOn', 'verifiedDate', 'Verification date', 'Last verified', 'Checked on'].map((h) => planImport(`Public name,${h}\nX,2026-12-18T09:30:00Z`, [], 'T', { research: true }).newRecords[0].verifiedDate), Array(5).fill('2026-12-18'));
check('representation is never assumed', ['No agency found', 'unrepresented', 'Confirmed unrepresented', 'United Talent Agency', 'Nova Management', '?', ''].map(readRepresentation), ['No agency listed publicly', 'No agency listed publicly', 'Confirmed unrepresented', 'Represented', 'Represented', 'Unknown', '']);
check('average views need a platform', planImport('Public name,Average views\nX,100', [], 'T', { research: true }).errors.length, 1);
check('a bad date is refused', planImport('First name,Last publication date\nX,yesterday', [], 'T', { research: true }).errors.length, 1);
check('the usual import still reads Language as the deck’s', planImport('First name,Language\nX,French', []).newRecords[0].deckLanguage, 'French');

// ---- nothing private leaves ----
const secret = person({ firstName: 'Sec', privateNotes: { goals: 'PRIVATE-1' }, contractInfo: 'PRIVATE-2', preferences: { avoid: 'PRIVATE-3' }, nextAction: 'PRIVATE-4', related: { analytics: [], rates: [rate('m', { creatorId: 'sec', asking: '700', preferred: '600', minimum: '111' }), rate('d', { creatorId: 'sec', item: 'UGC', asking: '333', status: 'Draft' })] } });
check('CSV files leave out internal fields', [INTERNAL_FIELDS.some((key) => CSV_COLUMNS.includes(key)), creatorsToCsv([secret]).includes('PRIVATE')], [false, false]);
const values = creatorValues(secret);
check('prompts: approved rates only, never notes or contracts', [values.askingRate, values.minimumRate, JSON.stringify(values).match(/PRIVATE-[124]/)], ['Instagram Reel: USD 700', 'Instagram Reel: USD 111', null]);
check('minimum and preferred rates are marked private', ['minimumRate', 'approvedRate'].map((name) => describeVariable(name).sensitive), [true, true]);
check('prompts use the newest analytics', talentValues({ id: 'q', followersTiktok: '5', related: { analytics: [{ creatorId: 'q', platform: 'TikTok', date: '2026-01-01', followers: '1000', topCountries: 'UK 50%' }] } }, DAY), { tiktokFollowers: '1,000', topCountries: 'UK 50%' });
check('search reads inside notes, not pictures', [searchText({ privateNotes: { goals: 'Write a book' }, avatar: 'data:abc' })], ['write a book']);
check('new links must be https', [validateWorkflow({ website: 'http://x.example' }) !== null, validateWorkflow({ website: 'https://x.example' })], [true, null]);

// ---- the day they were added ----
const since = (firstName, ...history) => person({ firstName, history });
const early = since('Early', '2026-12-01T10:00:00.000Z | fit: A → B', '2026-11-13T10:46:52.282Z | Imported from CSV');
const late = since('Late', '2026-12-20T06:20:00.000Z | Creator added from Gmail');
const undated = since('Undated', '2026-12-05T10:00:00.000Z | fit: A → B');
check('the day added comes from the first line of the history', [early, late, undated, person({ firstName: 'Blank' })].map(addedOn), ['2026-11-13', '2026-12-20', '', '']);
check('late evening counts as that day in São Paulo', addedOn(since('Night', '2026-12-20T01:30:00.000Z | Creator added')), '2026-12-19');
check('a broken or missing history is left blank', [addedOn({}), addedOn({ history: ['2026-99-99T00 | Creator added'] })], ['', '']);
const names = (order) => sortByAdded([undated, early, late], order).map((c) => c.firstName);
check('newest, oldest or as saved; no date goes last', [names('newest'), names('oldest'), names('')], [['Late', 'Early', 'Undated'], ['Early', 'Late', 'Undated'], ['Undated', 'Early', 'Late']]);
check('imported people get their day', addedOn(planImport('First name\nX', [], '2026-12-19T15:00:00.000Z').newRecords[0]), '2026-12-19');

check('months, the newest first and unknown last', monthsOf([undated, early, late, early]), [['2026-12', 1], ['2026-11', 2], ['none', 1]]);
check('hiding a month leaves the others', [['2026-11'], ['none', '2026-12'], []].map((hidden) => withoutMonths([undated, early, late], hidden).map((c) => c.firstName)), [['Undated', 'Late'], ['Early'], ['Undated', 'Early', 'Late']]);

finish();
