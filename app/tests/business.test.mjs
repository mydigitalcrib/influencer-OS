// Brands, contacts, outreach and deals: the rules, the contact import and the saving.
import { check, fakeStorage, finish } from './helpers.mjs';
fakeStorage();
const m = await import('../src/crm/model.js');
const imp = await import('../src/crm/contactImport.js');
const { changes } = await import('../src/crm/store.js');
const { emptyWorkspace, openWorkspace, SCHEMA_VERSION } = await import('../src/schema.js');
const { addDays } = await import('../src/calendar.js');
const { today } = await import('../src/data.js');
const fails = (work) => {
  try {
    work();
    return '';
  } catch (err) {
    return err.message;
  }
};
const D = '2026-12-16'; // a Wednesday

// ---- the update from version 3 ----
const old = { schemaVersion: 3, creators: [{ id: 'c1', firstName: 'Ana' }], events: [{ id: 'e1', type: 'brand-outreach', brand: 'Brixo' }], settings: { discovery: { a: 1 } } };
const opened = openWorkspace(old);
check('version 3 gains four empty lists and keeps the rest', [opened.migrated, opened.data.schemaVersion, opened.data.creators, opened.data.events, opened.data.settings, ['brands', 'contacts', 'outreach', 'deals'].map((n) => opened.data[n].length)], [true, SCHEMA_VERSION, old.creators, old.events, old.settings, [0, 0, 0, 0]]);

// ---- websites and duplicates ----
check('domains', ['https://www.brixo.example/en', 'shop.brand.co.uk', 'instagram.com/brand', 'nothing', ''].map(m.domainOf), ['brixo.example', 'brand.co.uk', '', '', '']);
check('a free mailbox says nothing about the brand', [m.emailDomain('a@gmail.com'), m.emailDomain('a@uk.brixo.example')], ['', 'brixo.example']);
check('web addresses', [m.cleanUrl('brixo.example'), m.cleanUrl('http://brixo.example'), m.cleanUrl('not a site'), m.cleanUrl('javascript:alert(1)'), m.cleanUrl('')], ['https://brixo.example', 'https://brixo.example', null, null, '']);
const brand = (id, name, website = '', more = {}) => ({ ...m.EMPTY_BRAND, id, name, website, ...more });
const saved = [brand('b1', 'Velure', 'https://velure.example'), brand('b2', 'Finn & Otto’s', 'https://norhaven.example')];
check('same brand twice', m.brandDuplicates(brand('x', 'VELURE', 'www.velure.example/us'), saved).map((d) => [d.brand.id, d.certain]), [['b1', true]]);
check('sister brands share a site without merging', m.brandDuplicates(brand('x', 'Marlow’s', 'norhaven.example'), saved).map((d) => [d.brand.id, d.certain]), [['b2', false]]);
check('same name, another company', m.brandDuplicates(brand('x', 'Velure', 'velurechocolate.com'), saved).map((d) => d.certain), [false]);

// ---- outreach dates and follow-ups ----
check('business days skip the weekend', [m.addBusinessDays(D, 5), m.addBusinessDays('2026-12-18', 1)], ['2026-12-23', '2026-12-21']);
const o = { ...m.EMPTY_OUTREACH, id: 'o1', brandId: 'b1', creatorId: 'c1' };
const sent = m.atStage(o, 'Sent', {}, D);
check('sending plans the first follow-up', [sent.sentOn, sent.nextFollowUp], [D, '2026-12-23']);
const first = m.atStage(sent, 'First follow-up', {}, '2026-12-23');
check('then the second', [first.firstFollowUpOn, first.nextFollowUp], ['2026-12-23', '2026-12-30']);
check('and then it stops', m.atStage(first, 'Second follow-up', {}, '2026-12-30').nextFollowUp, '');
check('the wait can be changed', m.atStage(o, 'Sent', { outreach: { firstAfter: 2 } }, D).nextFollowUp, '2026-12-18');
check('a draft isn’t sent', [m.atStage(o, 'Draft prepared', {}, D).sentOn, m.atStage(o, 'Draft prepared', {}, D).preparedOn], ['', D]);
check('a reply clears the follow-up', [m.atStage(sent, 'Replied', {}, D).nextFollowUp, m.atStage(sent, 'Replied', {}, D).lastResponse], ['', D]);
check('paused: no follow-up suggested', m.atStage({ ...o, followUpsPaused: true }, 'Sent', {}, D).nextFollowUp, '');
const deal = (more = {}) => ({ ...m.EMPTY_DEAL, id: 'd1', creatorId: 'c1', brandId: 'b1', brandName: 'Velure', ...more });
check('when to stop following up', [
  m.followUpStop(sent, {}),
  m.followUpStop({ ...sent, stage: 'Declined' }),
  m.followUpStop({ ...sent, followUpsPaused: true }),
  !!m.followUpStop(sent, { brands: [brand('b1', 'Velure', '', { doNotContact: true })] }),
  !!m.followUpStop(sent, { deals: [deal({ stage: 'Negotiating' })] }),
  !!m.followUpStop(sent, { deals: [deal({ stage: 'Lost' })] }),
], ['', 'Declined', 'Paused by you', true, true, false]);
check('targets count only what was sent', m.sentCounts([sent, o, { ...sent, sentOn: '2026-12-14' }, { ...sent, sentOn: '2026-12-01' }, { ...sent, sentOn: '2026-11-30' }, { ...sent, direction: 'Inbound' }], D), { day: 1, week: 2, month: 3 });

// ---- negotiation ----
const offer = (id, direction, amount, more = {}) => ({ ...m.EMPTY_OFFER, id, direction, amount, at: `2026-12-1${id}T10:00`, ...more });
let talk = m.withOffer(deal({ stage: 'Negotiating' }), offer('1', m.FROM_BRAND, '1000', { deliverables: '1 Reel' }));
talk = m.withOffer(talk, offer('2', m.FROM_US, '2000'));
talk = m.withOffer(talk, offer('3', m.FROM_BRAND, '1500', { deliverables: '1 reel' }));
talk = m.withOffer(talk, offer('4', m.FROM_US, '1800'));
check('amounts follow the conversation', [talk.initialOffer, talk.asking, talk.counter, talk.agreed], ['1000', '2000', '1800', '']);
check('what’s on the table is their latest', m.onTheTable(talk), { amount: 1500, currency: 'USD', what: 'The brand’s latest offer' });
check('improvement, like for like', [m.improvement(talk).amount, m.improvement(talk).percent, m.improvement(talk).caution], [500, 50, '']);
check('not like for like', m.improvement(m.withOffer(talk, offer('5', m.FROM_BRAND, '1900', { deliverables: '3 Reels' }))).caution.includes('changed'), true);
check('two currencies are never compared', Object.keys(m.improvement(m.withOffer(talk, offer('5', m.FROM_BRAND, '1900', { currency: 'GBP' })))), ['caution']);
check('another currency doesn’t touch the deal’s amounts', m.withOffer(deal(), offer('1', m.FROM_BRAND, '900', { currency: 'GBP' })).initialOffer, '');
check('one offer is no improvement', m.improvement(deal({ initialOffer: '500' })), null);
check('zero is a real amount, blank isn’t', [m.onTheTable(deal({ initialOffer: '0' })).amount, m.onTheTable(deal())], [0, null]);

// ---- rate card ----
const rate = (item, more) => ({ id: item, creatorId: 'c1', item, detail: '', currency: 'USD', asking: '1000', minimum: '700', status: 'Approved by creator', effectiveDate: '', createdAt: '1', ...more });
const items = [{ id: 'i1', item: 'Instagram Reel', qty: '2', detail: '' }];
check('minimum from the rate card', m.fromRateCard(deal({ items }), [rate('Instagram Reel')], 'minimum', D).total, 1400);
check('drafts don’t count', m.fromRateCard(deal({ items }), [rate('Instagram Reel', { status: 'Draft' })], 'minimum', D), { total: null, currency: 'USD', missing: ['Instagram Reel'] });

// ---- warnings ----
const creator = { id: 'c1', firstName: 'Ana', lastName: 'Ruiz', preferences: { avoid: 'Velure' }, exclusivities: [] };
const warn = (more, data = {}) => m.dealWarnings(deal(more), data, D).join(' | ');
check('below the minimum', [warn({ initialOffer: '500', minimum: '700' }).includes('USD 200 below'), warn({ initialOffer: '700', minimum: '700' }).includes('below')], [true, false]);
check('brand to avoid', warn({}, { creators: [creator] }).includes('brands to avoid'), true);
check('negotiating with blanks', ['Payment terms', 'How long', 'Exclusivity'].map((t) => warn({ stage: 'Negotiating' }).includes(t)), [true, true, true]);
check('an early lead isn’t nagged', warn({}), '');
check('perpetual rights', [warn({ usageRights: 'Paid usage in perpetuity' }), warn({ usageRights: 'No perpetual usage. 90 days' })].map((t) => t.includes('perpetual')), [true, false]);
check('unlimited revisions', [warn({ revisions: 'Unlimited' }), warn({ revisions: '2' })].map((t) => t.includes('Revisions')), [true, false]);
check('approvals', [warn({ stage: 'Contract pending' }), warn({ stage: 'Contract pending', creatorApproval: 'Approved', managementApproval: 'Approved', items, itemsConfirmed: true })].map((t) => /hasn’t approved|aren’t confirmed/.test(t)), [true, false]);
check('contract to review', warn({ contractReview: 'Waiting for review' }).includes('waiting for review'), true);
check('deadlines', [warn({ contentDue: '2026-12-18' }).includes('in 2 days'), warn({ contentDue: '2026-12-15' }).includes('passed'), warn({ contentDue: '2027-02-01' }), warn({ contentDue: '2026-12-15', stage: 'Published' }).includes('passed')], [true, true, '', false]);
const other = deal({ id: 'd2', brandId: 'b9', brandName: 'Ondae', stage: 'Confirmed', exclusivity: 'Yes', exclusivityCategory: 'Skincare', exclusivityFrom: '2026-12-01', exclusivityUntil: '2027-03-01' });
const brands = [brand('b1', 'Velure', '', { industry: 'Skincare' })];
check('overlapping exclusivity', [
  warn({ postingFrom: '2027-01-10' }, { brands, deals: [other] }).includes('overlaps with the Skincare'),
  warn({ postingFrom: '2027-04-10' }, { brands, deals: [other] }),
  warn({ postingFrom: '2027-01-10' }, { brands, deals: [{ ...other, stage: 'Lost' }] }),
], [true, '', '']);
check('a finished deal has no warnings', warn({ stage: 'Lost', initialOffer: '1', minimum: '9' }), '');
check('warnings change nothing', (() => {
  const d = Object.freeze(deal({ stage: 'Negotiating', negotiations: Object.freeze([]) }));
  m.dealWarnings(d, {}, D);
  return d.stage;
})(), 'Negotiating');
check('totals are kept per currency', m.openTotals([deal({ initialOffer: '100' }), deal({ agreed: '50' }), deal({ currency: 'GBP', agreed: '80' }), deal({ agreed: '900', stage: 'Paid' })]), ['USD 150', 'GBP 80']);

// ---- contact file ----
const csv = `\uFEFFFirst Name,Last Name,Title,Company Name,Email,Email Status,Person Linkedin Url,Website,Apollo Contact Id,Country
Sam,Lee,Influencer Marketing Manager,Velure,sam@velure.example,Verified,http://www.linkedin.com/in/samlee,https://www.velure.example,a1,US
Sam,Lee,Influencer Marketing Manager,Velure,SAM@velure.example,Verified,,,,US
Kim,Roe,PR Director,"Glow, Inc",kim(at)glow.com,,,https://glow.io,a2,
,,,Nobody,,,,,,
Pat,Doe,Buyer,Norhaven,pat@norhaven.example,Unavailable,,https://norhaven.example,a3,UK`;
const table = imp.readTable(csv);
const mapping = imp.guessMapping(table.headers);
check('columns recognised', Object.keys(mapping).sort(), ['apolloId', 'company', 'country', 'email', 'emailStatus', 'firstName', 'jobTitle', 'lastName', 'linkedin', 'website']);
const plan = imp.planContacts(table.rows, mapping, { contacts: [], brands: saved, outreach: [] });
check('what the file does', plan.map((p) => p.kind), ['new', 'skip', 'new', 'skip', 'new']);
check('brand by website', [plan[0].match.brandId, plan[0].match.sure], ['b1', true]);
check('a bad email is left out, not fixed', [plan[2].contact.email, plan[2].notes.length, plan[2].contact.company], ['', 1, 'Glow, Inc']);
check('a parent company is asked about', [plan[4].match.sure, plan[4].match.options.map((b) => b.id)], [false, ['b2']]);
const result = imp.applyContacts(plan, {});
check('records to save', [result.contacts.length, result.contacts[0].brandId, result.brands.map((b) => b.name), result.contacts[2].brandId], [3, 'b1', ['Glow, Inc'], '']);
check('unknown status stays unknown', result.contacts[2].emailStatus, 'Unknown');
check('semicolons work too', imp.readTable('First Name;Email\nAna;a@b.com').rows, [['Ana', 'a@b.com']]);
check('a file with one column', !!imp.readTable('hello').error, true);

const mine = { ...m.EMPTY_CONTACT, id: 'k1', firstName: 'Sam', lastName: 'Lee', email: 'sam@velure.example', jobTitle: 'Coordinator', brandId: 'b1', notes: 'Met in March' };
const again = (contact, choice = {}) => {
  const p = imp.planContacts([table.rows[0]], mapping, { contacts: [contact], brands: saved });
  return [p[0], imp.applyContacts(p, choice).contacts[0]];
};
check('blanks are filled, the rest is kept', [again(mine)[0].kind, again(mine)[1].jobTitle, again(mine)[1].country, again(mine)[1].notes, again(mine)[1].id], ['update', 'Coordinator', 'US', 'Met in March', 'k1']);
check('replaced only when chosen', again(mine, { replace: true })[1].jobTitle, 'Influencer Marketing Manager');
check('do not contact is never touched', [again({ ...mine, doNotContact: true })[0].kind, again({ ...mine, doNotContact: true })[1]], ['skip', undefined]);
check('same name needs a yes', (() => {
  const p = imp.planContacts([table.rows[0]], mapping, { contacts: [{ ...mine, email: 'old@x.com' }], brands: saved });
  return [p[0].kind, imp.applyContacts(p, {}).contacts.length, imp.applyContacts(p, { include: { 2: true } }).contacts.length];
})(), ['review', 0, 1]);
check('who to write to first', ['Influencer Marketing Manager', 'Director of Partnerships', 'PR Manager', 'Social Media Marketing', 'Product Buyer'].map(m.roleFit), [3, 2, 2, 1, 0]);

// ---- saving ----
const data = emptyWorkspace();
data.creators = [creator];
data.events = [{ id: 'e1', type: 'brand-outreach', brand: 'Brixo', creatorId: 'c1', creatorName: 'Ana Ruiz', status: 'Contacted', date: addDays(today(), -1), notes: 'Holiday set' }];
const brixo = changes.saveBrand(data, brand('b5', 'Brixo', 'brixo.example'));
check('a saved brand', [brixo.website, !!brixo.updatedAt], ['https://brixo.example', true]);
check('no second one', fails(() => changes.saveBrand(data, brand('b6', 'BRIXO', 'https://www.brixo.example'))).includes('already have Brixo'), true);
const out = changes.outreachFromEvent(data, 'e1');
check('a calendar request is linked, not copied over', [out.brandId, out.stage, out.eventId, data.events.length, data.events[0].status], ['b5', 'Sent', 'e1', 1, 'Contacted']);
data.events.push({ ...data.events[0], id: 'e9', creatorId: '', creatorName: 'ana ruiz', brand: 'Brixo' });
check('a typed creator name is linked', changes.outreachFromEvent(data, 'e9').creatorId, 'c1');
changes.deleteOutreach(data, data.outreach.find((o) => o.eventId === 'e9').id);
data.events.pop();
check('asking again finds the same one', changes.outreachFromEvent(data, 'e1').id === out.id && data.outreach.length === 1, true);
const fresh = changes.saveOutreach(data, { ...m.EMPTY_OUTREACH, id: 'o2', creatorId: 'c1', brandName: 'Glasswing', stage: 'Draft prepared' });
check('a new brand name becomes a brand', [data.brands.map((b) => b.name), fresh.creatorName, fresh.sentOn], [['Brixo', 'Glasswing'], 'Ana Ruiz', '']);
check('a draft can’t have a sent date', fails(() => changes.saveOutreach(data, { ...fresh, sentOn: today() }, fresh)).includes('draft'), true);
check('an old copy can’t overwrite a newer one', fails(() => changes.saveOutreach(data, fresh, { ...fresh, updatedAt: 'earlier' })).includes('another window'), true);
changes.saveBrand(data, { ...data.brands[1], doNotContact: true }, data.brands[1]);
check('do not contact blocks sending', fails(() => changes.moveOutreach(data, 'o2', 'Sent')).includes('do not contact'), true);
changes.saveBrand(data, { ...data.brands[1], doNotContact: false }, data.brands[1]);
changes.saveBrand(data, { ...data.brands[1], name: 'Glasswing UK' }, data.brands[1]);
check('renaming a brand reaches its outreach', data.outreach[1].brandName, 'Glasswing UK');
const moved = changes.moveOutreach(data, 'o2', 'Sent');
check('sending is written down', [moved.sentOn, moved.history[0].split(' | ')[1]], [today(), 'Stage: Draft prepared → Sent']);
const d1 = changes.dealFromOutreach(data, 'o2');
check('the calendar says a deal is agreed only once it’s signed', ['Interested', 'Contract signed', 'Lost'].map((stage) => m.calendarStatus({ stage: 'Converted to deal', dealId: 'x' }, [{ ...m.EMPTY_DEAL, id: 'x', stage }])).concat(m.calendarStatus({ stage: 'Sent', dealId: '' }, [])), ['Replied', 'Deal agreed', 'Declined', 'Contacted']);
check('becomes one deal', [changes.dealFromOutreach(data, 'o2').id === d1.id, data.deals.length, data.outreach[1].stage, d1.stage], [true, 1, 'Converted to deal', 'Interested']);
const edited = changes.saveDeal(data, { ...d1, agreed: '1500', items: [{ id: 'i', item: '', qty: '1', detail: '' }] }, d1);
check('a change of amount is in the history', [edited.history[0].includes('Agreed amount: — → USD 1,500'), edited.items], [true, []]);
check('amounts must be numbers', fails(() => changes.saveDeal(data, { ...edited, asking: 'a lot' }, edited)).includes('number'), true);
check('two deals for the same creator and brand', (() => {
  changes.saveDeal(data, { ...m.EMPTY_DEAL, id: 'd9', creatorId: 'c1', brandId: edited.brandId, brandName: edited.brandName });
  return data.deals.length;
})(), 2);
check('a brand with history stays', fails(() => changes.deleteBrand(data, edited.brandId)).includes('kept'), true);
changes.deleteDeal(data, edited.id);
check('deleting a deal reopens its outreach', [data.outreach[1].dealId, data.outreach[1].stage], ['', 'Interested']);
const person = changes.saveContact(data, { ...m.EMPTY_CONTACT, id: 'k5', firstName: 'Jo', email: 'Jo@Brixo.example', brandName: 'Brixo' });
check('a contact joins its brand', [person.email, person.brandId, person.company], ['jo@brixo.example', 'b5', 'Brixo']);
check('no contact twice', fails(() => changes.saveContact(data, { ...m.EMPTY_CONTACT, id: 'k6', firstName: 'J', email: 'jo@brixo.example' })).includes('same email'), true);
changes.moveOutreach(data, out.id, 'Do not contact', { block: 'brand' });
check('do not contact marks the brand', data.brands.find((b) => b.id === 'b5').doNotContact, true);

// ---- calendar and prompts ----
check('dates on the calendar', m.businessItems({ outreach: [sent], deals: [deal({ stage: 'Confirmed', nextFollowUp: D, contentDue: D, postingTo: D }), deal({ id: 'z', stage: 'Paid', contentDue: D })] }).map((i) => [i.id, !!i.locked]), [['outreach:o1', false], ['deal:d1:follow-up', false], ['deal:d1:content', true], ['deal:d1:posting', true]]);
check('prompt values leave out blanks', m.dealValues(deal({ initialOffer: '900', items })), { deliverables: '2 × Instagram Reel', initialOffer: 'USD 900', currency: 'USD' });
check('do-not-contact brands only show in their own view', m.BRAND_VIEWS.filter(([v]) => m.inBrandView(brand('q', 'Q', '', { doNotContact: true, priority: 'High' }), v, m.brandStory(brand('q', 'Q'), {}), [])).map(([v]) => v), ['all', 'never']);
finish();
