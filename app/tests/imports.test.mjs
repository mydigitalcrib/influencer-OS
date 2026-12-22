// Import Center: reading files, the preview, saving with the app's own rules, undo, and the import folders.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { check, fakeStorage, finish } from './helpers.mjs';
fakeStorage();
const { readFile, asCsv, hashOf } = await import('../src/imports/read.js');
const t = await import('../src/imports/types.js');
const { checkTable, picksFrom, planFile } = await import('../src/imports/plan.js');
const { KEEP_UNDO, importChanges, importedBefore } = await import('../src/imports/store.js');
const { changes } = await import('../src/crm/store.js');
const { campaignChanges } = await import('../src/crm/campaignStore.js');
const { dailyChanges } = await import('../src/daily/store.js');
const { EMPTY_BRAND, EMPTY_DEAL, dealRef } = await import('../src/crm/model.js');
const { EMPTY_CAMPAIGN, EMPTY_PIECE } = await import('../src/crm/campaigns.js');
const { EMPTY_THREAD } = await import('../src/daily/model.js');
const { today, withDefaults } = await import('../src/data.js');
const { emptyWorkspace, openWorkspace, SCHEMA_VERSION } = await import('../src/schema.js');
const { importFolder } = await import('../server/importFolder.js');
const fails = (work) => {
  try {
    work();
    return '';
  } catch (err) {
    return err.message;
  }
};
const rowsOf = (name, text) => readFile(name, text).rows.map((r) => Object.fromEntries(r.values));
const brandType = t.typeById('brand-research');
const dealType = t.typeById('deal-updates');
const mailType = t.typeById('gmail-updates');
const pieceType = t.typeById('campaign-updates');
const numbersType = t.typeById('analytics');
const creatorType = t.typeById('creator-discovery');

// ---- the update to version 8 ----
const old = { schemaVersion: 7, creators: [{ id: 'c1' }], tasks: [{ id: 't1' }], settings: { starters: { prompts: ['p'] } } };
const moved = openWorkspace(old);
check('version 7 gains three empty lists and keeps the rest', [moved.data.schemaVersion, moved.data.creators, moved.data.tasks, moved.data.settings, ['automations', 'automationRuns', 'imports'].map((n) => moved.data[n].length)], [SCHEMA_VERSION, old.creators, old.tasks, old.settings, [0, 0, 0]]);

// ---- reading files ----
check('CSV with quotes and commas', rowsOf('a.csv', '\uFEFFBrand,Notes\r\nToy,"a, ""b""\nc"\r\n,\r\n'), [{ Brand: 'Toy', Notes: 'a, "b"\nc' }]);
check('semicolons and tabs', [rowsOf('a.csv', 'Brand;Website\nToy;toy.com'), rowsOf('a.txt', 'Brand\tWebsite\nToy\ttoy.com')], [[{ Brand: 'Toy', Website: 'toy.com' }], [{ Brand: 'Toy', Website: 'toy.com' }]]);
check('JSON list, or records with a type', [rowsOf('a.json', '[{"Brand":"Toy","Markets":["US","UK"],"Deep":{"a":1},"N":null}]'), readFile('a.json', '{"type":"deal-updates","records":[{"Brand":"Toy"}]}').type], [[{ Brand: 'Toy', Markets: 'US, UK', Deep: '', N: '' }], 'deal-updates']);
check('Markdown table', rowsOf('a.md', 'Hello\n\n| Brand | Website |\n|---|:--:|\n| **Toy** | [site](https://toy.com) |\n| A \\| B | x |\n\nBye'), [{ Brand: 'Toy', Website: 'https://toy.com' }, { Brand: 'A | B', Website: 'x' }]);
check('Markdown header', [readFile('a.md', '---\ntype: deal-updates\nBrand: Toy\n---\nText').type, rowsOf('a.md', '---\ntype: x\nBrand: Toy\n---\nText')[0].Brand], ['deal-updates', 'Toy']);
check('text blocks', rowsOf('a.txt', 'Brand: Toy\nNotes: one\ntwo\n\nBrand: Glow\n'), [{ Brand: 'Toy', Notes: 'one\ntwo' }, { Brand: 'Glow' }]);
const yaml = 'type: brand-research\nrecords:\n  - name: Toy # the first\n    website: "https://toy.com"\n    markets:\n      - US\n      - UK\n    description: |\n      one\n      two\n  - name: \'O\'\'Neil\'\n    categories: [a, "b"]\n';
check('YAML records', [readFile('a.yaml', yaml).type, rowsOf('a.yaml', yaml)], ['brand-research', [{ name: 'Toy', website: 'https://toy.com', markets: 'US, UK', description: 'one\ntwo' }, { name: "O'Neil", categories: 'a, b' }]]);
check('YAML that could hide something is refused', [readFile('a.yml', '- a: !!js/function x').error, readFile('a.yml', '- a: *b').error].map((e) => /only simple values/.test(e)), [true, true]);
check('files that can’t be read say why', ['a.exe', 'a.json', 'a.csv', 'b.json'].map((n, i) => readFile(n, ['x', '{', '', '{"schemaVersion":7}'][i]).error.slice(0, 22)), ['This kind of file can’', 'This isn’t valid JSON.', 'No records found in th', 'This is a workspace ba']);
check('an Excel file, and letters that were lost', [readFile('a.csv', 'PK\0\0').error.slice(0, 18), /UTF-8/.test(readFile('a.csv', 'Brand\nNi\uFFFDo').warning)], ['This doesn’t look ', true]);
check('back to CSV, safely quoted', rowsOf('b.csv', asCsv(readFile('a.json', '[{"a":"x, \\"y\\"","b":"2"}]'))), [{ a: 'x, "y"', b: '2' }]);
check('same text, same fingerprint', [hashOf('abc') === hashOf('abc'), hashOf('abc') === hashOf('abd')], [true, false]);

// ---- what a file is ----
const guess = (headers, folder) => t.guessType({ type: '', headers }, folder).type;
check('guessed from the columns', [guess(['Public creator name', 'Instagram handle', 'Niche']), guess(['Brand name', 'Website', 'Industry']), guess(['Subject', 'From', 'Last email']), guess(['Deal ID', 'Stage', 'Initial offer']), guess(['Deal ID', 'Deliverable', 'Views']), guess(['Creator', 'Platform', 'Date', 'Followers']), guess(['First name', 'Last name', 'Job title', 'Company', 'Email'])], ['creator-discovery', 'brand-research', 'gmail-updates', 'deal-updates', 'campaign-updates', 'analytics', 'apollo-contacts']);
check('what the file says wins, then its folder', [t.guessType({ type: 'analytics', headers: ['Brand name', 'Website'] }, 'deal-updates').type, guess(['x'], 'deal-updates'), guess(['x'])], ['analytics', 'deal-updates', '']);
for (const type of t.TYPES) {
  const csv = readFile('x.csv', `\uFEFF${t.templateCsv(type)}`);
  check(`the ${type.id} template is recognised and valid`, [t.guessType(csv).type, checkTable(type, csv).problems, checkTable(type, csv).ignored, t.guessType(readFile('x.json', t.templateJson(type))).type], [type.id, [], [], type.id]);
}
check('instructions name every column', t.TYPES.every((type) => type.columns.every((c) => t.instructionsFor(type).includes(`- ${c.label}`))), true);

// ---- reading values ----
const read = (kind, text, options) => {
  const { value, problem } = t.readValue({ kind, options }, text);
  return problem ? '✗' : value;
};
check('amounts', ['$2,500', '2.500,50', 'USD 900', '1200.5', '-5', 'ten', '2,5'].map((x) => read('amount', x)), ['2500', '2500.50', '900', '1200.5', '✗', '✗', '✗']);
check('dates', ['2026-12-19', '2026-12-19T10:00:00Z', '19/12/2026', '2026-02-30'].map((x) => read('date', x)), ['2026-12-19', '2026-12-19', '✗', '✗']);
check('choices ignore capitals; links must be links', [read('choice', 'needs REPLY', ['Needs reply']), read('choice', 'x', ['Needs reply']), read('link', 'toy.com'), read('link', 'javascript:alert(1)')], ['Needs reply', '✗', 'https://toy.com', '✗']);
check('deliverables', t.readItems('2 x Instagram Reel; TikTok videos (60s), 1 Podcast').map((i) => [i.qty, i.item, i.detail]), [['2', 'Instagram Reel', ''], ['1', 'TikTok video', '60s'], ['1', 'Custom package', 'Podcast']]);

// ---- a workspace to import into ----
function world() {
  const data = emptyWorkspace();
  data.creators = [
    { id: 'c1', firstName: 'Ana', lastName: 'Lopez', instagram: 'https://www.instagram.com/ana', email: 'ana@x.com', niche: 'Food' },
    { id: 'c2', firstName: 'Bea', lastName: 'Ruiz', instagram: 'https://instagram.com/bea', followers: '1000', followersInstagram: '1000' },
  ];
  const toy = changes.saveBrand(data, { ...EMPTY_BRAND, id: 'b1', name: 'Tobblo', website: 'https://tobblo.example', notes: 'Mine' });
  changes.saveBrand(data, { ...EMPTY_BRAND, id: 'b2', name: 'Glowlab' });
  data.brands = data.brands.map((b) => (b.id === 'b2' ? { ...b, doNotContact: true } : b));
  changes.saveDeal(data, { ...EMPTY_DEAL, id: 'd1aaaaaa', creatorId: 'c1', brandId: toy.id, brandName: toy.name, campaign: 'Spring', stage: 'Negotiating', currency: 'USD', initialOffer: '1000', notes: 'Private' });
  return data;
}
const table = (name, text) => readFile(name, text);
const plan = (type, text, data, name = 'x.csv') => planFile(type, table(name, text), data);
const save = (type, p, data, answers, name = 'x.csv') => importChanges.importFile(data, { type: type.id, file: { name, hash: hashOf(name) }, picks: picksFrom(p.items, answers) });
const brief = (p) => p.items.map((i) => [i.kind, i.title, i.fields.filter((f) => f.on).map((f) => f.key)]);

// ---- brands ----
let data = world();
let p = plan(brandType, 'Brand name,Website,Industry,Notes,Status,Color\nTOBBLO,www.tobblo.example/us,Toys,Theirs,,red\nTobblo,tobblo.example,Again,,,\nGlowlab,,Beauty,,,\nTobblo,tobblocakes.com,Cakes,,,\nNewco,newco.com,Home,Hello,In contact,\n,x.com,,,,', data);
check('brands: what each row means', brief(p), [['update', 'TOBBLO', ['industry']], ['skip', 'Tobblo', []], ['skip', 'Glowlab', []], ['review', 'Tobblo', ['name', 'website', 'industry']], ['new', 'Newco', ['name', 'website', 'industry', 'notes']], ['error', 'Line 7', []]]);
check('unknown columns are named, and her notes are safe', [p.ignored, p.items[0].notes, p.items[0].fields.some((f) => f.key === 'notes')], [['Color'], ['Your own notes stay as they are'], false]);
check('a careful detail starts without a tick', p.items[4].fields.filter((f) => f.careful).map((f) => [f.key, f.on]), [['status', false]]);
check('the preview saves nothing', [data.brands.length, data.brands.find((b) => b.id === 'b1').industry], [2, '']);
const beforeBrands = JSON.stringify(data.brands);
let done = save(brandType, p, data);
check('only the safe ones are saved', [done.added, done.updated, data.brands.length, data.brands.find((b) => b.id === 'b1').industry, data.brands.find((b) => b.id === 'b1').notes], [1, 1, 3, 'Toys', 'Mine']);
p = plan(brandType, 'Brand name,Website,Industry\nTobblo,tobblo.example,Toys\nNewco,newco.com,Home', data);
check('the same file again changes nothing', [p.items.map((i) => i.kind), fails(() => save(brandType, p, data))], [['same', 'same'], 'Nothing is ticked, so there’s nothing to import.']);
check('blank cells never erase', planFile(brandType, table('x.csv', 'Brand name,Industry,Website\nTobblo,,'), data).items[0].kind, 'same');
const undone = importChanges.undoImport(data, done.id);
const clean = (json) => JSON.parse(json).map(({ updatedAt, history, ...b }) => b);
check('undo puts everything back', [undone.removed, undone.restored, undone.kept, JSON.stringify(clean(JSON.stringify(data.brands))) === JSON.stringify(clean(beforeBrands))], [1, 1, [], true]);
check('an undone import can’t be undone twice, and can be imported again', [fails(() => importChanges.undoImport(data, done.id)), importedBefore(hashOf('x.csv'), data.imports)], ['This import can’t be undone any more.', undefined]);

// ---- deals ----
data = world();
const ref = dealRef(data.deals[0]);
p = plan(dealType, `Deal ID,Brand,Creator,Campaign,Stage,Currency,Counteroffer,Agreed amount,Deliverables,Notes\n${ref},,,,Signed contract,USD,1500,1400,2 x Instagram Reel,New note\nD-ZZZZZZ,,,,,,,,,\n,Nobody Inc,Ana Lopez,Fall,Interested,GBP,,,,\n,Tobblo,Bea Ruiz,Fall,Offer received,,,,,\n,Tobblo,Somebody,X,,,,,,\n,Newish,,,,,900,,,`, data);
check('deals: found by ID, brand and creator, or new', p.items.map((i) => [i.kind, i.why]), [['update', 'same deal ID'], ['error', 'There’s no deal with the ID D-ZZZZZZ'], ['new', ''], ['new', ''], ['review', 'You already have an open deal: Tobblo · Spring'], ['new', '']].map((x, i) => [x[0], i === 4 ? p.items[4].why : x[1]]));
const ticked = Object.fromEntries(p.items[0].fields.map((f) => [f.key, f.on]));
check('agreed amounts wait for her tick; notes aren’t offered', [ticked.counter, ticked.agreed, 'notes' in ticked, p.items[0].notes.some((n) => n.startsWith('Stage: “Signed contract”'))], [true, false, false, true]);
check('a currency travels with a new deal; an amount without one is left out', [p.items[2].tied?.set, p.items[5].fields.map((f) => f.key), p.items[5].notes], [{ currency: 'GBP' }, ['brandName'], ['The file doesn’t say the currency, so the amounts are left out']]);
p = plan(dealType, `Deal ID,Currency,Counteroffer\n${ref},GBP,700`, data);
check('two currencies are never mixed', [p.items[0].kind, p.items[0].notes], ['same', ['The file is in GBP and the deal is in USD, so the amounts are left out']]);
p = plan(dealType, `Deal ID,Stage\n${ref},Contract signed`, data);
check('a signature is never ticked by itself', [p.items[0].fields.map((f) => [f.careful, f.on]), picksFrom(p.items).length], [[[true, false]], 0]);
done = save(dealType, p, data, { 0: { ticks: { stage: true } } });
check('when she ticks it, the signing date comes with it', [data.deals[0].stage, data.deals[0].signedOn, done.undo.changed[0].fields.map((f) => f.key)], ['Contract signed', today(), ['stage', 'signedOn']]);
importChanges.undoImport(data, done.id);
check('and undoing takes it all back', [data.deals[0].stage, data.deals[0].signedOn], ['Negotiating', '']);
p = plan(dealType, `Deal ID,Next action\n${ref},Call them`, data);
data.deals[0] = { ...data.deals[0], nextAction: 'Mine, typed just now' };
check('something she typed meanwhile wins', [/changed since you opened/.test(fails(() => save(dealType, p, data))), data.deals[0].nextAction], [true, 'Mine, typed just now']);
check('someone she doesn’t have never lands on another creator’s deal', plan(dealType, 'Brand,Creator,Next action\nTobblo,Who Knows,x', world()).items.map((i) => i.kind), ['review']);
check('a deal ID with another brand is a mistake', plan(dealType, `Deal ID,Brand,Next action\n${ref},Other,x`, world()).items[0].why, `${ref} is a deal with Tobblo, and the file says Other`);
check('two open deals that fit need the ID', (() => {
  const two = world();
  changes.saveDeal(two, { ...EMPTY_DEAL, id: 'd2bbbbbb', creatorId: 'c1', brandId: 'b1', brandName: 'Tobblo', campaign: 'Fall' });
  return plan(dealType, 'Brand,Creator,Next action\nTobblo,Ana Lopez,x', two).items[0].why;
})(), '2 open deals match. Add the deal ID (it’s at the top of each deal)');

// ---- emails ----
data = world();
const link = 'https://mail.google.com/mail/u/0/#inbox/FMfcgzQabcdefgh';
dailyChanges.saveThread(data, { ...EMPTY_THREAD, id: 't1', subject: 'Rates', sender: 'Dana', gmailUrl: link, lastEmail: '2026-12-10', stage: 'Waiting for response' });
dailyChanges.patchThread(data, 't1', { archived: true });
p = plan(mailType, `Subject,From,Gmail link,Last email,Where it is,Summary\nRe: Rates,Dana,${link},2026-12-15,Needs reply,They said yes\nOld,Dana,${link}x1,2026-12-01,Needs reply,\nFuture,Eve,,2999-01-01,Needs reply,`, data);
check('emails: same conversation, new one, impossible date', p.items.map((i) => [i.kind, i.why]), [['update', 'same conversation'], ['new', ''], ['error', 'The date of the last email is in the future.']]);
check('archived stays archived', [p.items[0].notes, p.items[0].fields.map((f) => [f.key, f.on])], [['You archived this one. It stays archived'], [['lastEmail', true], ['stage', true], ['summary', true]]]);
p = plan(mailType, `Subject,Gmail link,Last email,Where it is\nRates,${link},2026-12-01,Needs reply`, data);
check('an older file never ticks anything', p.items[0].fields.map((f) => f.on), [false, false]);

// ---- content and numbers ----
data = world();
const campaign = { ...EMPTY_CAMPAIGN, id: 'k1', dealId: data.deals[0].id, creatorId: 'c1', creatorName: 'Ana Lopez', brandId: 'b1', brandName: 'Tobblo', name: 'Spring', status: 'Active' };
data.campaigns = [campaign];
campaignChanges.savePiece(data, { ...EMPTY_PIECE, id: 'x1', campaignId: campaign.id, item: 'Instagram Reel', description: '1 of 2' });
p = plan(pieceType, `Brand,Creator,Deliverable,Description,Views,Published on,Stage\nTobblo,Ana Lopez,Instagram Reel,1 of 2,"41,000",,\nTobblo,@ana,TikTok video,,,,\nTobblo,Who Knows,TikTok video,,,,\nGlowlab,,Instagram Reel,,,,\nTobblo,Ana Lopez,Instagram Reel,2 of 2,,,`, data);
check('content finds its campaign', p.items.map((i) => [i.kind, i.why]), [['update', 'same campaign and deliverable'], ['new', ''], ['error', '“Who Knows” isn’t one of your creators'], ['error', 'No campaign matches. Start it from its deal first'], ['review', 'The campaign already has one of these, with another description']]);
save(pieceType, p, data, { 4: { as: 'new' } });
check('and its results', [data.deliverables.length, data.deliverables.find((x) => x.id === 'x1').metrics.views, data.deliverables.find((x) => x.item === 'TikTok video').platform], [3, '41000', 'TikTok']);
p = plan(numbersType, 'Creator,Platform,Date,Followers\nBea Ruiz,Instagram,2026-12-01,"2,000"\nNobody,Instagram,2026-12-01,5\nAna Lopez,Myspace,2026-12-01,5\nana@x.com,TikTok,2999-01-01,5', data);
check('numbers need a creator you have, a platform and a real date', p.items.map((i) => [i.kind, i.why]), [['new', ''], ['error', '“Nobody” isn’t one of your creators'], ['error', p.items[2].why], ['error', 'The date is in the future']]);
done = save(numbersType, p, data);
check('they also update the profile, and undo puts it back', [data.creators[1].followers, importChanges.undoImport(data, done.id).removed, data.creators[1].followers, data.analytics.length], ['2000', 1, '1000', 0]);

// ---- creators ----
data = world();
const seen = { ...data, creators: data.creators.map(withDefaults) };
p = plan(creatorType, 'Public creator name,Instagram handle,Instagram followers,Niche,Last publication date\nAna Lopez,@ana,700000,Beauty,2026-12-01\nCara Vega,@cara,650000,Lifestyle,\nBea Ruiz,@otherbea,500000,,\nDup,@cara,1,,', seen);
check('creators: known, new, same name, repeated', p.items.map((i) => [i.kind, i.title]), [['new', 'Cara Vega'], ['review', 'Bea Ruiz'], ['update', 'Ana Lopez'], ['skip', '1 repeated in this file']]);
check('new numbers are ticked, her niche isn’t', Object.fromEntries(p.items[2].fields.map((f) => [f.key, f.on])).niche, false);
done = save(creatorType, p, data);
check('saved, with what she had kept', [done.added, done.updated, data.creators.find((c) => c.id === 'c1').niche, Number(data.creators.find((c) => c.id === 'c1').followersInstagram), data.creators.length], [1, 1, 'Food', 700000, 3]);

const lookalike = { ...world(), creators: world().creators.map(withDefaults) };
p = plan(creatorType, 'publicName,tiktokURL,primaryPlatform,followers,niche\nAna Other,https://www.tiktok.com/@ana,TikTok,700000,Beauty', lookalike);
check('the same username on another platform is a decision, never an update', [p.items.map((i) => [i.kind, i.likeTitle]), /another platform/.test(p.items[0].why), picksFrom(p.items).length], [[['review', 'Ana Lopez']], true, 0]);
const asNew = structuredClone(lookalike);
save(creatorType, p, asNew, { 0: { as: 'new' } });
check('“a new one”: both stay, and it isn’t asked again', [asNew.creators.length, asNew.creators.find((c) => c.publicName === 'Ana Other').differentFrom, asNew.creators.find((c) => c.id === 'c1').tiktok || ''], [3, ['c1'], '']);
const asSame = structuredClone(lookalike);
save(creatorType, p, asSame, { 0: { as: 'same' } });
check('“it’s the same”: only blank details and numbers change', [asSame.creators.length, asSame.creators.find((c) => c.id === 'c1').tiktok, asSame.creators.find((c) => c.id === 'c1').niche, asSame.creators.find((c) => c.id === 'c1').firstName], [2, 'https://www.tiktok.com/@ana', 'Food', 'Ana']);
check('a profile link finds a creator only on its own platform', [t.findCreator('https://www.instagram.com/ana', lookalike.creators).creator?.id, !!t.findCreator('https://www.tiktok.com/@ana', lookalike.creators).creator, t.findCreator('@ana', lookalike.creators).creator?.id], ['c1', false, 'c1']);

// ---- undo never takes what’s in use, or what changed ----
const cara = data.creators.find((c) => c.publicName === 'Cara Vega' || c.firstName === 'Cara');
changes.saveDeal(data, { ...EMPTY_DEAL, id: 'd9', creatorId: cara.id, brandId: 'b1', brandName: 'Tobblo' });
data.creators = data.creators.map((c) => (c.id === 'c1' ? { ...c, followersInstagram: '800000' } : c));
const back = importChanges.undoImport(data, done.id);
check('undo keeps what’s used or changed since, and says so', [back.removed, back.kept.length, data.creators.some((c) => c.id === cara.id), data.creators.find((c) => c.id === 'c1').followersInstagram], [0, 2, true, '800000']);

// ---- every prompt that gives a file, against the import that reads it ----
const { starterPrompts } = await import('../src/prompts/starters.js');
const promptText = (id) => starterPrompts({ trendReport: '' }).find((x) => x.id === `starter-${id}`).body;
/** The column list written in a prompt: the line that starts with this column, whatever comes before it. */
const columnsIn = (id, first) => promptText(id).match(new RegExp(`(?:^|[ :])(${first}(?:, ?[A-Za-z]+)+)$`, 'm'))[1].split(/, ?/);
const unused = (kind, columns) => columns.filter((h) => !t.usesHeader(t.typeById(kind), h));
const PROMPT_FILES = [
  // prompt, first column, kind, and the columns that aren't imported on purpose (see docs/IMPORT_SCHEMAS.md)
  ['daily-creator-discovery', 'firstName', 'creator-discovery', []],
  ['daily-brand-discovery', 'brandName', 'brand-research', []],
  ['apollo-csv', 'firstName', 'apollo-contacts', []],
  ['contact-organization', 'brandName', 'apollo-contacts', ['contactOrder', 'roleGroup', 'reasonChosen']],
  ['deal-normalization', 'dealId', 'deal-updates', []],
];
for (const [id, first, kind, left] of PROMPT_FILES) {
  const columns = columnsIn(id, first);
  check(`${id}: the import uses its columns`, [columns.length > 8, unused(kind, columns), t.guessType({ type: '', headers: columns }).type], [true, left, kind]);
}
check('every prompt with a list of columns is in this test', starterPrompts({ trendReport: '' }).filter((x) => /(^|[ :])[a-z]+[A-Z][A-Za-z]*(, ?[a-zA-Z]+){6,}$/m.test(x.body)).map((x) => x.id.replace('starter-', '')).sort(), [...PROMPT_FILES.map(([id]) => id), 'outreach-csv'].sort());
check('the bulk file’s extra columns: the date is kept, the file name is said to be unused', ['creator-discovery', 'brand-research', 'trend-reports'].map((kind) => unused(kind, ['sourceFile', 'verifiedOn'])), [['sourceFile'], ['sourceFile'], ['sourceFile']]);
check('a file of pitches isn’t taken for deals', t.guessType({ type: '', headers: columnsIn('outreach-csv', 'creatorName') }), { type: '', sure: false });
{
  const at = world();
  const columns = columnsIn('daily-creator-discovery', 'firstName');
  const row = { firstName: 'Nova', publicName: 'Nova Example', instagramURL: 'https://www.instagram.com/nova.example', primaryPlatform: 'Instagram', followers: '620000', averageViews: '85000', engagementRate: '3.4', country: 'United States', language: 'English', niche: 'Lifestyle', representationStatus: 'Not publicly listed', lastPostDate: today(), sources: 'https://example.com/nova', verifiedOn: today() };
  const q = plan(creatorType, `${columns.join(',')}\n${columns.map((c) => row[c] || '').join(',')}`, at);
  check('the discovery prompt’s file loses nothing', [q.ignored, q.items.map((i) => [i.kind, i.ready.verifiedDate, i.ready.lastPost, i.ready.researchSources, i.ready.languages, i.ready.viewsInstagram, i.ready.representation])], [[], [['new', today(), today(), 'https://example.com/nova', 'English', '85000', 'No agency listed publicly']]]);
  const { checkCriteria, DEFAULT_CRITERIA } = await import('../src/talent/discovery.js');
  check('and counts towards the day', checkCriteria(q.items[0].ready, DEFAULT_CRITERIA).result, 'yes');
  check('a column nobody reads is said in creator files too', plan(creatorType, 'publicName,shoeSize\nX,38', at).ignored, ['shoeSize']);
  const b = plan(brandType, 'brandName, website, industry, whyItFits, recentCreatorCampaign, campaignLink, campaignDate, market, possibleConflict, priority\nNewco,newco.com,Home,Good fit,Reel with a home creator,https://example.com/ad,2026-12-01,United States,Tobblo,High'.replace(/, /g, ','), at);
  const to = Object.fromEntries(b.items[0].fields.map((f) => [f.key, f.to]));
  check('the brand prompt’s file keeps the campaign, its link and date, and the possible conflict', [b.ignored, to.campaigns, to.sources, to.notes], [[], 'Reel with a home creator\nCampaign date: 2026-12-01', 'https://example.com/ad', 'Good fit\nPossible conflict: Tobblo']);
  const two = plan(brandType, 'Brand name,Sources,campaignLink\nNewco,https://example.com/a,https://example.com/ad', at).items[0].fields.find((f) => f.key === 'sources').to;
  check('two columns for one detail are joined, not dropped', two, 'https://example.com/a\nCampaign: https://example.com/ad');
  const d = plan(dealType, 'dealId,creatorName,brandName,campaignName,currency,initialOffer,postingWindow,stage,notes\nana-tobblo-fall-1,Ana Lopez,Tobblo,Spring,USD,1200,,Negotiating,\nana-tobblo-fall-2,Bea Ruiz,Newish,Fall,USD,500,January,Interested,Hi', at);
  check('another tool’s own deal IDs don’t stop a file', d.items.map((i) => [i.kind, /isn’t a deal ID from here/.test(i.notes.join())]), [['update', true], ['new', true]]);
  check('and the posting window goes to the notes', d.items[1].fields.find((f) => f.key === 'notes').to, 'Hi\nPosting window: January');
}

// ---- one bad row, contacts, and the history ----
data = world();
done = importChanges.importFile(data, { type: 'brand-research', file: { name: 'a', hash: '1' }, picks: [{ title: 'Bad', id: '', start: {}, fields: [{ key: 'name', label: 'Brand', before: '', value: ' ' }] }, { title: 'Good', id: '', start: {}, fields: [{ key: 'name', label: 'Brand', before: '', value: 'Good' }] }] });
check('one bad row doesn’t stop the others', [done.added, done.failed, data.brands.length], [1, [{ title: 'Bad', why: 'Add the brand’s name.' }], 3]);
importChanges.importContactsFile(data, { contacts: [{ id: 'k1', firstName: 'Dana', brandId: 'b9' }], brands: [{ ...EMPTY_BRAND, id: 'b9', name: 'Nine' }] }, { file: { name: 'apollo.csv', hash: '2' } });
check('contacts are in the history too', [data.imports[0].type, data.imports[0].added, data.imports[0].brands, importChanges.undoImport(data, data.imports[0].id).removed], ['apollo-contacts', 1, 1, 2]);
for (let i = 0; i < KEEP_UNDO + 2; i++) importChanges.importFile(data, { type: 'brand-research', file: { name: `n${i}`, hash: `n${i}` }, picks: [{ title: 'x', id: '', start: {}, fields: [{ key: 'name', label: 'Brand', before: '', value: `Brand ${i}` }] }] });
check('only the newest imports keep their undo', [data.imports.filter((i) => i.undo).length, data.imports[0].file], [KEEP_UNDO, `n${KEEP_UNDO + 1}`]);

// ---- the folders ----
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'orvane-imports-'));
const folder = importFolder(base);
check('nothing is created by looking', [folder.list().ready, fs.readdirSync(base)], [false, []]);
folder.create();
const inbox = path.join(base, 'automation-inbox');
fs.writeFileSync(path.join(inbox, 'deal-updates', 'deals.csv'), 'Deal ID\nD-1');
fs.writeFileSync(path.join(inbox, 'deal-updates', 'run.exe'), 'x');
fs.writeFileSync(path.join(inbox, 'deal-updates', '.hidden.csv'), 'x');
fs.writeFileSync(path.join(base, 'secret.csv'), 'x');
const listed = folder.list();
check('only files of the right kind are listed', [listed.files.map((f) => `${f.folder}/${f.name}`), listed.other], [['deal-updates/deals.csv'], 1]);
check('nothing outside can be read', [['deal-updates', '../../secret.csv'], ['deal-updates', '..\\..\\secret.csv'], ['..', 'secret.csv'], ['deal-updates', 'run.exe'], ['deal-updates', '.hidden.csv'], ['nope', 'x.csv'], ['deal-updates', null]].map(([f, n]) => fails(() => folder.read(f, n))).every((e) => e === 'That file isn’t in the import folders.'), true);
const file = folder.read('deal-updates', 'deals.csv');
check('a file that changed stays', fails(() => folder.finish({ ...file, modified: file.modified - 5 })), 'The file changed since it was opened, so it stays in the folder.');
const { movedTo } = folder.finish({ ...file, added: 2, updated: 1, left: 'x' });
fs.writeFileSync(path.join(inbox, 'deal-updates', 'deals.csv'), 'again');
const second = folder.finish(folder.read('deal-updates', 'deals.csv'));
check('imported files are moved, never replaced', [path.relative(base, movedTo).split(path.sep).slice(0, 2), fs.readFileSync(movedTo, 'utf8'), movedTo === second.movedTo, folder.list().files.length], [['processed', 'deal-updates'], 'Deal ID\nD-1', false, 0]);
check('the log has counts only', fs.readFileSync(path.join(base, 'automation-logs', 'imports.log'), 'utf8').split('\n')[0].split(' | ').slice(1), ['deal-updates', '2 added, 1 updated, 0 not imported']);
fs.rmSync(base, { recursive: true, force: true });

finish();
