// Saving for campaigns and deliverables: each function makes one complete change to the latest saved data.
import { today } from '../data.js';
import { known } from '../talent/model.js';
import { putRecords } from '../storage.js';
import { CAMPAIGN_STATUS, METRICS, PIECE_STAGES, atPieceStage, campaignFromDeal, followsDeal, pieceAt, piecesOf } from './campaigns.js';
import { cleanUrl, isLost, reached } from './model.js';
import { checkFresh, dates, find, links, note, put } from './saving.js';

const PIECE_DATES = [
  ['draftDue', 'draft deadline'],
  ['submitDue', 'date to send it to the brand'],
  ['revisionDue', 'changes deadline'],
  ['publishOn', 'publish-by date'],
  ['approvedOn', 'approval date'],
  ['publishedOn', 'publication date'],
  ['usageUntil', 'end of the usage rights'],
  ['adCodeUntil', 'ad code expiry'],
  ['analyticsDue', 'results deadline'],
];
const DATE_NAMES = { ...Object.fromEntries(PIECE_DATES) };
const MOVABLE = ['draftDue', 'submitDue', 'revisionDue', 'publishOn', 'analyticsDue'];

export const campaignChanges = {
  /** Starts the campaign of a signed deal. Asking again returns the same one. */
  startCampaign(data, dealId) {
    const deal = find(data, 'deals', dealId);
    const existing = data.campaigns.find((c) => c.dealId === dealId);
    if (existing) return existing;
    if (isLost(deal) || !reached(deal, 'Contract signed')) throw new Error('A campaign starts once the contract is signed or the deal is confirmed. Change the deal’s stage first.');
    const { campaign, pieces } = campaignFromDeal(deal);
    for (const piece of pieces) put(data, 'deliverables', note(piece, 'Added from the deal'));
    return put(data, 'campaigns', note(campaign, 'Started from the deal'));
  },
  saveCampaign(data, record, opened) {
    checkFresh(data, 'campaigns', record, opened);
    if (!CAMPAIGN_STATUS.includes(record.status)) throw new Error('Choose a status.');
    dates(record, [['startDate', 'start date'], ['endDate', 'end date']]);
    if (record.startDate && record.endDate && record.startDate > record.endDate) throw new Error('The campaign ends before it starts.');
    const deal = data.deals.find((d) => d.id === record.dealId);
    const next = links({ ...record, ...(deal && followsDeal(deal)) }, [['briefUrl', 'brief link'], ['gmailUrl', 'Gmail link']]);
    const changed = [opened.status !== next.status && `Status: ${opened.status} → ${next.status}`, opened.brief !== next.brief && 'Brief updated'].filter(Boolean).join(' · ');
    return put(data, 'campaigns', changed ? note(next, changed) : next);
  },
  /** Its deliverables go with it. The deal stays. */
  deleteCampaign(data, id) {
    data.deliverables = data.deliverables.filter((p) => p.campaignId !== id);
    data.campaigns = data.campaigns.filter((c) => c.id !== id);
    return true;
  },

  savePiece(data, record, opened) {
    find(data, 'campaigns', record.campaignId);
    checkFresh(data, 'deliverables', record, opened);
    if (!record.item) throw new Error('Choose what it is.');
    if (!PIECE_STAGES.includes(record.stage)) throw new Error('Choose a stage.');
    if (!(Number(record.quantity) >= 1)) throw new Error('The quantity must be 1 or more.');
    dates(record, PIECE_DATES);
    if (record.publishedOn > today()) throw new Error('The publication date is in the future. Use “Publish by” for the plan.');
    for (const [key, label] of METRICS) if (record.metrics[key] && (!known(record.metrics[key]) || Number(record.metrics[key]) < 0)) throw new Error(`${label} must be a number.`);
    let next = links({ ...record, quantity: String(Math.round(Number(record.quantity))) }, [['url', 'published link']]);
    next.rounds = next.rounds.map((round, i) => {
      dates(round, [['sentOn', `date version ${i + 1} was sent`], ['answeredOn', `date of the answer to version ${i + 1}`]]);
      const link = cleanUrl(round.link);
      if (link === null) throw new Error(`The link to version ${i + 1} isn’t a web address.`);
      return { ...round, link };
    });
    const before = opened?.stage || PIECE_STAGES[0];
    if (next.stage !== before) {
      const typed = { approvedOn: next.approvedOn, publishedOn: next.publishedOn };
      next = atPieceStage({ ...next, stage: before }, next.stage);
      for (const [key, stage] of [['approvedOn', 'Approved'], ['publishedOn', 'Published']]) if (typed[key] && pieceAt(next, stage)) next[key] = typed[key];
    }
    if (next.publishedOn && !pieceAt(next, 'Published') && next.stage !== 'Cancelled') throw new Error('There’s a publication date, so change the stage to “Published” (or clear the date).');
    if (next.approvedOn && !pieceAt(next, 'Approved') && next.stage !== 'Cancelled') throw new Error('There’s an approval date, so change the stage to “Approved” (or clear the date).');
    const changed = [
      opened && before !== next.stage && `Stage: ${before} → ${next.stage}`,
      ...(opened ? PIECE_DATES.slice(0, 4).filter(([key]) => opened[key] !== next[key]).map(([key, label]) => `${label.charAt(0).toUpperCase()}${label.slice(1)}: ${opened[key] || '—'} → ${next[key] || '—'}`) : []),
    ].filter(Boolean);
    return put(data, 'deliverables', opened ? (changed.length ? note(next, changed.join(' · ')) : next) : note(next, 'Added'));
  },
  movePiece(data, id, stage) {
    const current = find(data, 'deliverables', id);
    if (!PIECE_STAGES.includes(stage)) throw new Error('Choose a stage.');
    return stage === current.stage ? current : put(data, 'deliverables', note(atPieceStage(current, stage), `Stage: ${current.stage} → ${stage}`));
  },
  /** Moves one deadline of one or more deliverables (dragging on My calendar). */
  movePieceDates(data, ids, field, date) {
    if (!MOVABLE.includes(field)) throw new Error('That date can’t be moved from the calendar.');
    dates({ date }, [['date', 'new date']]);
    for (const id of ids) {
      const piece = find(data, 'deliverables', id);
      const name = DATE_NAMES[field];
      put(data, 'deliverables', note({ ...piece, [field]: date }, `${name.charAt(0).toUpperCase()}${name.slice(1)}: ${piece[field] || '—'} → ${date}`));
    }
    return true;
  },
  deletePiece(data, id) {
    data.deliverables = data.deliverables.filter((p) => p.id !== id);
    return true;
  },
};

/**
 * Keeps a campaign in step when its deal changes: who it's for, and the deadlines that were copied from the deal and
 * nobody changed since. Finished steps stay as they were.
 */
export function campaignFollows(data, before, deal) {
  const campaign = data.campaigns.find((c) => c.dealId === deal.id);
  if (!campaign) return;
  const who = followsDeal(deal);
  if (Object.keys(who).some((key) => who[key] !== campaign[key])) putRecords(data, 'campaigns', [{ ...campaign, ...who }]);
  if (!before) return;
  for (const piece of piecesOf(campaign, data.deliverables)) {
    const patch = {};
    if (before.contentDue !== deal.contentDue && piece.submitDue === before.contentDue && !piece.rounds.length && !pieceAt(piece, 'Sent to brand')) patch.submitDue = deal.contentDue;
    if (before.postingTo !== deal.postingTo && piece.publishOn === before.postingTo && !pieceAt(piece, 'Published')) patch.publishOn = deal.postingTo;
    if (Object.keys(patch).length) put(data, 'deliverables', note({ ...piece, ...patch }, 'New dates from the deal'));
  }
}
