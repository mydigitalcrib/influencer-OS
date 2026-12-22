// Campaigns and deliverables: starting one from a deal, stages, versions, dates, rights, warnings and saving.
import { check, finish, fakeStorage } from './helpers.mjs';

fakeStorage();
const g = await import('../src/crm/campaigns.js');
const m = await import('../src/crm/model.js');
const { changes } = await import('../src/crm/store.js');
const { campaignChanges: c } = await import('../src/crm/campaignStore.js');
const { emptyWorkspace } = await import('../src/schema.js');
const { addDays, reminderAt } = await import('../src/calendar.js');
const { today } = await import('../src/data.js');
const fails = (fn) => {
  try {
    fn();
  } catch (err) {
    return err.message;
  }
  return '';
};
const D = '2026-12-19';
let n = 0;
const newId = () => `x${++n}`;
const item = (name, qty, detail = '') => ({ id: newId(), item: name, qty, detail });
const deal = (extra) => ({ ...m.EMPTY_DEAL, id: 'd1', brandId: 'b1', brandName: 'Brixo', creatorId: 'c1', creatorName: 'Ana Ruiz', stage: 'Confirmed', contentDue: '2026-12-22', postingFrom: '2026-12-26', postingTo: '2026-12-30', contractRef: 'C-1', ...extra });

// ---- from a deal ----
const { campaign, pieces } = g.campaignFromDeal(deal({ campaign: 'Spring', brief: 'Build a farm', items: [item('TikTok video', '2', 'with voice'), item('Instagram Story', '3'), item('', '1')] }), newId);
check('the campaign takes the deal’s details', [campaign.dealId, campaign.name, campaign.brief, campaign.brandName, campaign.creatorName, campaign.endDate], ['d1', 'Spring', 'Build a farm', 'Brixo', 'Ana Ruiz', '2026-12-30']);
check('videos are split, Stories stay together', pieces.map(g.pieceTitle), ['TikTok video · with voice, 1 of 2', 'TikTok video · with voice, 2 of 2', '3 × Instagram Story']);
check('with platform and dates', [pieces[0].platform, pieces[2].platform, pieces[0].submitDue, pieces[0].publishOn], ['TikTok', 'Instagram', '2026-12-22', '2026-12-30']);
check('deals ready for a campaign', g.readyDeals([deal(), deal({ id: 'd2' }), deal({ id: 'd3', stage: 'Negotiating' }), deal({ id: 'd4', stage: 'Cancelled' })], [campaign]).map((d) => d.id), ['d2']);

// ---- stages ----
const piece = (extra) => ({ ...g.EMPTY_PIECE, id: 'p1', campaignId: 'k', item: 'Instagram Reel', submitDue: '2026-12-22', publishOn: '2026-12-30', ...extra });
const at = (p, stage, day = D) => g.atPieceStage(p, stage, day, newId);
const sent = at(piece(), 'Sent to brand');
check('sending adds version 1', [sent.rounds.length, sent.rounds[0].sentOn, sent.rounds[0].outcome], [1, D, '']);
const changesAsked = at(sent, 'Changes requested', '2026-12-20');
check('the answer is kept with the version', [changesAsked.rounds[0].outcome, changesAsked.rounds[0].answeredOn], ['Changes requested', '2026-12-20']);
const again = at(changesAsked, 'Sent to brand', '2026-12-21');
check('sending again adds version 2', again.rounds.map((r) => r.sentOn), [D, '2026-12-21']);
const approved = at(again, 'Approved', '2026-12-22');
check('approval', [approved.approvedOn, approved.rounds.map((r) => r.outcome)], ['2026-12-22', ['Changes requested', 'Approved']]);
check('undoing an approval clears it', [at(approved, 'Sent to brand').approvedOn, at(approved, 'Sent to brand').rounds.map((r) => r.outcome)], ['', ['Changes requested', '']]);
const live = at(approved, 'Published', '2026-12-28');
check('publishing writes the date, and moving back clears it', [live.publishedOn, at(live, 'Scheduled').publishedOn, at(live, 'Scheduled').approvedOn], ['2026-12-28', '', '2026-12-22']);
check('cancelling keeps everything', at(live, 'Cancelled').publishedOn, '2026-12-28');
check('the original isn’t changed', [sent.rounds[0].outcome, sent.rounds.length], ['', 1]);

// ---- dates ----
check('what’s still to do', [g.nextDeadline([piece()]).key, g.nextDeadline([again]).key, g.nextDeadline([live]), g.nextDeadline([at(live, 'Cancelled')])], ['submitDue', 'publishOn', null, null]);
check('changes only count while they’re pending', [g.nextDeadline([{ ...changesAsked, revisionDue: '2026-12-23' }]).key, g.nextDeadline([{ ...again, revisionDue: '2026-12-23' }]).key], ['revisionDue', 'publishOn']);
check('due', [g.pieceDue(piece(), '2026-12-22'), g.pieceDue(piece(), '2026-12-21')], [true, false]);
check('end of the usage rights', ['90 days from posting', '6 months', '1 year', '2 weeks', 'in perpetuity', ''].map((text) => g.usageEnd(text, '2026-08-31')), ['2026-11-29', '2027-02-28', '2027-08-31', '2026-09-14', '', '']);

// ---- things to check ----
const about = (p, d = deal(), k = { status: 'Active', disclosure: '#ad' }) => g.pieceWarnings(p, { campaign: k, deal: d }, D).join(' ');
check('nothing to check', about(piece({ submitDue: '2026-12-27' })), '');
check('a deadline close by', about(piece()).includes('Send to brand: in 3 days'), true);
check('too many rounds', about({ ...changesAsked, rounds: [changesAsked.rounds[0], changesAsked.rounds[0], changesAsked.rounds[0]] }, deal({ revisions: '2 rounds' })).includes('3 times, and the deal includes 2'), true);
check('outside the posting window', about(piece({ submitDue: '', publishOn: '2027-01-05' })).includes('after the posting window'), true);
check('published without an approval, a link or an end date', ['no approval', 'Add the link', '“90 days”'].map((t) => about(at(piece(), 'Published'), deal({ usageDuration: '90 days' })).includes(t)), [true, true, true]);
check('missing disclosure', [about(approved, deal(), { status: 'Active', disclosure: '' }).includes('disclosure'), about(approved).includes('disclosure')], [true, false]);
check('rights ending soon', about({ ...live, url: 'https://x.com', usageUntil: '2026-12-29' }).includes('usage rights end in 10 days'), true);
check('a finished campaign is quiet', about(piece(), deal(), { status: 'Completed' }), '');
const kw = (k, list, d = deal()) => g.campaignWarnings({ ...campaign, ...k }, { deals: [d], deliverables: list }, D).join(' ');
check('a campaign that has started', [kw({}, [{ ...pieces[0], stage: 'In production' }]).includes('still says Planning'), kw({ status: 'Active' }, [{ ...pieces[0], stage: 'In production' }]).includes('Planning')], [true, false]);
check('campaign warnings', [kw({}, []).includes('No deliverables'), kw({}, pieces, deal({ contractRef: '' })).includes('no contract'), kw({}, pieces, deal({ stage: 'Cancelled' })).includes('cancelled'), kw({ status: 'Cancelled' }, [])], [true, true, true, '']);

// ---- the deal's stage is only suggested ----
const stageFor = (stages, dealStage = 'Confirmed') => g.dealStageFor(deal({ stage: dealStage }), stages.map((stage) => piece({ stage })));
check('what the content says about the deal', [stageFor(['Not started']), stageFor(['In production', 'Not started']), stageFor(['Sent to brand', 'Approved']), stageFor(['Changes requested', 'Approved']), stageFor(['Published', 'Scheduled']), stageFor(['Published', 'Cancelled']), stageFor(['Published'], 'Published'), stageFor(['Published'], 'Invoiced')], ['', 'In production', 'Content submitted', 'Revision requested', 'Scheduled', 'Published', '', '']);

// ---- rights ----
const creators = [{ id: 'c1', firstName: 'Ana', lastName: 'Ruiz', exclusivities: [{ id: 'e1', brand: 'BRIXO', until: '2027-01-31' }, { id: 'e2', brand: 'Cuddlo', category: 'Nappies', until: '2027-03-01' }] }];
const exclusive = deal({ exclusivity: 'Yes', exclusivityCategory: 'Toys', exclusivityUntil: '2027-01-31' });
const mine = { ...live, campaignId: campaign.id, usageUntil: '2027-01-10', adCode: 'ABC', adCodeUntil: '' };
const rights = g.rightsList({ campaigns: [campaign], deliverables: [mine], deals: [exclusive], creators });
check('rights and exclusivities, each once', rights.map((r) => [r.kind, r.brandName, r.ends]), [['Usage rights', 'Brixo', '2027-01-10'], ['Exclusivity', 'Brixo', '2027-01-31'], ['Exclusivity', 'Cuddlo', '2027-03-01'], ['Ad code', 'Brixo', '']]);
check('how close', rights.map((r) => g.rightState(r, D)), ['soon', 'active', 'active', 'open']);
check('an unsigned deal has no exclusivity yet', g.rightsList({ deals: [{ ...exclusive, stage: 'Negotiating' }] }), []);

// ---- calendar ----
const items = g.campaignItems({ campaigns: [campaign], deliverables: pieces, deals: [exclusive] });
check('one item for the same step on the same day', items.map((i) => [i.title, i.date, i.locked, i.pieceIds?.length]), [['Send to brand: 3 deliverables (Brixo)', '2026-12-22', false, 3], ['Publish by: 3 deliverables (Brixo)', '2026-12-30', false, 3], ['Exclusivity ends: Brixo', '2027-01-31', true, undefined]]);
check('no repeated ids', new Set(items.map((i) => i.id)).size, items.length);
check('the deal’s own dates step aside', [m.businessItems({ deals: [deal()] }).length, m.businessItems({ deals: [deal()], campaigns: [campaign], deliverables: pieces }).length, m.businessItems({ deals: [deal()], campaigns: [campaign] }).length], [2, 0, 2]);
check('…in its warnings too', [m.dealWarnings(deal(), {}, D).some((t) => t.includes('Content is due')), m.dealWarnings(deal(), { campaigns: [campaign], deliverables: pieces }, D).some((t) => t.includes('Content is due'))], [true, false]);

check('reminders: the day before, or two weeks before a right ends', items.map((i) => reminderAt({ ...i, reminder: i.reminder }).toISOString().slice(0, 10)), ['2026-12-21', '2026-12-29', '2027-01-17']);
check('a cancelled campaign leaves only the rights of what was published', g.campaignItems({ campaigns: [{ ...campaign, status: 'Cancelled' }], deliverables: [...pieces, mine, { ...pieces[0], usageUntil: '2027-02-01' }] }).map((i) => i.title), ['Usage rights end: Instagram Reel (Brixo)']);
check('what a creator’s profile says', g.contentNeeds('c1', { campaigns: [campaign], deliverables: [...pieces, { ...mine, usageUntil: '2026-12-30' }] }, '2026-12-22'), ['3 deliverables due', 'Usage rights with Brixo end 2026-12-30']);

// ---- results and prompts ----
check('totals say where they come from', g.totals([piece({ metrics: { views: '1000', likes: '0' } }), piece({ metrics: { views: '500' } }), piece()]), { views: { total: 1500, from: 2 }, likes: { total: 0, from: 1 } });
const values = g.campaignValues({ ...campaign, requirements: 'Show the box', hashtags: '#brixo' }, [{ ...live, metrics: { views: '1000' }, url: 'https://tiktok.com/1' }]);
check('prompt values', [values.contentRules, values.campaignResults], ['Must include: Show the box\nHashtags and tags: #brixo', '- Instagram Reel, published 2026-12-28: views 1,000 https://tiktok.com/1']);
check('blanks are left out', ['campaignGoals', 'disclosure'].map((key) => key in values), [false, false]);

// ---- saving ----
const data = emptyWorkspace();
data.creators = [{ id: 'c1', firstName: 'Ana', lastName: 'Ruiz' }];
let d = changes.saveDeal(data, { ...deal({ stage: 'Negotiating', items: [item('TikTok video', '2')] }), brandId: '' });
check('not before it’s signed', fails(() => c.startCampaign(data, 'd1')).includes('once the contract is signed'), true);
changes.moveDeal(data, 'd1', 'Contract signed');
const k = c.startCampaign(data, 'd1');
check('one campaign per deal', [c.startCampaign(data, 'd1').id === k.id, data.campaigns.length, data.deliverables.length], [true, 1, 2]);
d = data.deals[0];
changes.saveDeal(data, { ...d, contentDue: '2027-01-05', brandName: 'Brixo', creatorId: '', creatorName: '' }, d);
check('new dates reach the content', data.deliverables.map((p) => p.submitDue), ['2027-01-05', '2027-01-05']);
check('and who it’s for', data.campaigns[0].creatorName, '');
c.movePieceDates(data, [data.deliverables[0].id], 'submitDue', '2027-01-03');
d = data.deals[0];
changes.saveDeal(data, { ...d, contentDue: '2027-01-08' }, d);
check('a date she changed herself stays', data.deliverables.map((p) => p.submitDue), ['2027-01-03', '2027-01-08']);
check('rights dates can’t be dragged', fails(() => c.movePieceDates(data, [data.deliverables[0].id], 'usageUntil', D)).includes('can’t be moved'), true);
check('a deal with a campaign stays', fails(() => changes.deleteDeal(data, 'd1')).includes('has a campaign'), true);
const p0 = data.deliverables[0];
check('no publication date in the future', fails(() => c.savePiece(data, { ...p0, publishedOn: addDays(today(), 1) }, p0)).includes('future'), true);
check('a publication date means published', fails(() => c.savePiece(data, { ...p0, publishedOn: today() }, p0)).includes('“Published”'), true);
check('only real links', fails(() => c.savePiece(data, { ...p0, url: 'nope nope' }, p0)).includes('web address'), true);
const done = c.savePiece(data, { ...p0, stage: 'Published', publishedOn: addDays(today(), -2) }, p0);
check('the date she typed is kept', [done.publishedOn, done.history[0].includes('Not started → Published')], [addDays(today(), -2), true]);
check('an old copy can’t overwrite a newer one', fails(() => c.savePiece(data, p0, { ...p0, updatedAt: 'earlier' })).includes('another window'), true);
check('numbers must be numbers', fails(() => c.savePiece(data, { ...done, metrics: { views: 'many' } }, done)).includes('Views'), true);
check('a campaign can’t end before it starts', fails(() => c.saveCampaign(data, { ...data.campaigns[0], startDate: '2027-02-01', endDate: '2027-01-01' }, data.campaigns[0])).includes('ends before'), true);
const b = data.brands[0];
changes.saveBrand(data, { ...b, name: 'Brixo Group' }, b);
check('renaming a brand reaches its campaigns', data.campaigns[0].brandName, 'Brixo Group');
c.deleteCampaign(data, k.id);
check('deleting a campaign leaves the deal', [data.campaigns.length, data.deliverables.length, data.deals.length], [0, 0, 1]);
finish();
