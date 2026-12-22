// What Isabelle has checked in the company's own Crib HQ about a creator, and what that lets her do here.
// This app isn't connected to that system: everything below is what she saw there and wrote down. These are LOCAL states;
// the company's own statuses are in OFFICIAL_STATUS. Nothing here is a company rule unless the handbook says so.
import { EARLY_STAGES, STAGES, shortDay, stageOf, today } from '../data.js';
import { addDays, isDate } from '../calendar.js';
import { onRoster } from '../talent/model.js';

export const NOT_CHECKED = 'Not checked';
export const PENDING = 'Verification pending';
export const CLEAR = 'No conflict found';
export const MINE = 'In Talks — Isabelle';
export const OTHER = 'In Talks — Another Manager';
export const SIGNED = 'Already signed';
export const PARTNERED = 'Existing partnered relationship';
export const UNCLEAR = 'Ownership unclear';
export const APPROVAL = 'Requires management approval';
export const OUTDATED = 'Verification outdated';
export const NO_CONTACT = 'Do not contact';
export const REVIEW = 'Needs manual review';
/** What she can record. "Verification outdated" comes from the date and "Needs manual review" from details that contradict each other, so they aren't chosen. */
export const LOCAL_STATES = [NOT_CHECKED, PENDING, CLEAR, MINE, OTHER, SIGNED, PARTNERED, UNCLEAR, APPROVAL, NO_CONTACT];

/** The statuses the company's Creator Database uses, in this made-up example. */
export const OFFICIAL_STATUS = ['In conversation', 'Represented', 'Partnered', 'Closed'];
export const PIPELINE_STEPS = ['First reply', 'Chat opened', 'Thinking it over', 'Agreement out', 'Agreement back', 'Getting started', 'Fully set up', 'Partnered'];
/** The official status each local state usually goes with. A suggestion for the form, never filled in by itself. */
export const USUAL_STATUS = { [MINE]: 'In conversation', [OTHER]: 'In conversation', [SIGNED]: 'Represented', [PARTNERED]: 'Partnered' };

export const CHECKS = [
  ['searched', 'Creator searched in corporate Crib HQ.'],
  ['handles', 'Relevant social handles checked.'],
  ['representation', 'Existing representation checked.'],
  ['inTalks', 'Existing In Talks status checked.'],
  ['manager', 'Assigned Talent Manager checked.'],
  ['approvals', 'Required internal approvals confirmed.'],
  ['eligible', 'Eligibility for outreach confirmed.'],
];
export const OWNERSHIP = ['', 'Nobody has them', 'Isabelle', 'Another manager', 'Unclear'];

export const EMPTY_CORPORATE = {
  state: NOT_CHECKED,
  status: '', // the company's own status, as seen there
  recordId: '',
  manager: '', // assigned Talent Manager
  ownership: '',
  inTalksManager: '',
  inTalksSince: '', // when the In Talks was registered
  checks: {},
  verifiedOn: '',
  verifiedAt: '', // date and time it was recorded here
  verifiedBy: '',
  source: '',
  notes: '', // internal: never in prompts, searches or files
  restriction: '', // why this person shouldn't be contacted
  clarification: false, // management has to clear something up first
  nextAction: '',
  stageBefore: '', // where an archived prospect was
  log: [], // every check: [{ at, on, state, status, manager, source, notes }]
};
export const corporateOf = (c) => ({ ...EMPTY_CORPORATE, ...c?.corporate });

export const CORPORATE_URL = 'https://os.mydigitalcrib.example/';
/** freshDays is Isabelle's own reminder, not a company rule: the handbook doesn't give an expiry. 0 turns it off. */
export const corporateSettings = (settings) => ({ freshDays: 30, remindAfter: 2, osUrl: CORPORATE_URL, triggers: {}, fields: {}, dailyGoal: 20, ...settings?.corporate });
/** The creator's own page there when it's saved, or the company's home page. Addresses are never made up. */
export const recordUrl = (c, settings) => c?.cribProfileUrl || c?.handoffUrl || corporateSettings(settings).osUrl;

export function isStale(c, settings, day = today()) {
  const x = corporateOf(c);
  const { freshDays } = corporateSettings(settings);
  return !!freshDays && x.state === CLEAR && isDate(x.verifiedOn) && addDays(x.verifiedOn, freshDays) < day;
}

// ---- details that contradict each other ----

const NOBODY = /^(none|nobody|no one|no|n\/?a|unassigned|not assigned|-+|—)$/i;
/** The name in a manager box when it's someone else's. "Unknown" counts: somebody has them, and it isn't known who. */
const someoneElse = (text) => {
  const name = String(text || '').trim();
  return !name || NOBODY.test(name) || /^isabelle\b/i.test(name) ? '' : name;
};
export const otherManager = (c) => someoneElse(corporateOf(c).inTalksManager) || someoneElse(corporateOf(c).manager);

/**
 * What she wrote down that doesn't agree with "nobody has them" or "I have them", in words. Empty when it all fits.
 * The states that already stop outreach (another manager, signed, unclear…) have nothing to contradict.
 */
export function conflictsOf(c) {
  const x = corporateOf(c);
  if (![NOT_CHECKED, PENDING, CLEAR, MINE].includes(x.state)) return [];
  const talks = someoneElse(x.inTalksManager);
  const manager = someoneElse(x.manager);
  const hers = x.state === MINE || x.ownership === 'Isabelle' || [x.manager, x.inTalksManager].some((name) => /^isabelle\b/i.test(name.trim()));
  return [
    talks && `In talks with: ${talks}`,
    manager && `Assigned Talent Manager: ${manager}`,
    ['Another manager', 'Unclear'].includes(x.ownership) && `Who has them: ${x.ownership}`,
    x.state === MINE && x.ownership === 'Nobody has them' && 'Who has them: Nobody has them',
    ['Represented', 'Partnered'].includes(x.status) && `Status in Crib HQ: ${x.status}`,
    x.status === 'In conversation' && (x.state === CLEAR || !hers) && 'Status in Crib HQ: In conversation',
  ].filter(Boolean);
}
/** Someone to look at by hand before any recruitment message. Creators who already work with My Digital Crib are never held by this. */
export const needsReview = (c) => !isExempt(c) && conflictsOf(c).length > 0;

/** The state to show: what she recorded, unless its details contradict it or it's older than her own limit. */
export const stateOf = (c, settings, day) => (needsReview(c) ? REVIEW : isStale(c, settings, day) ? OUTDATED : corporateOf(c).state);

const STOP = {
  [OTHER]: ['In talks with another Talent Manager', 'This creator is currently recorded as being in talks with another Talent Manager. Do not initiate recruitment outreach until eligibility has been confirmed.'],
  [SIGNED]: ['Already signed at My Digital Crib', 'They’re recorded as signed. For a brand campaign, message their Talent Manager on Slack first.'],
  [PARTNERED]: ['Already a partnered creator', 'They already have a relationship with My Digital Crib, so there’s nobody to recruit. You can still offer them campaigns.'],
  [UNCLEAR]: ['Ownership unclear', 'It isn’t clear who has this creator. Ask management before writing to them.'],
  [APPROVAL]: ['Waiting for management approval', 'Management has to say yes before any recruitment message.'],
  [NO_CONTACT]: ['Do not contact', 'Recruitment messages are off for this creator.'],
};
/** People she already works with are never held back by this, and neither is brand work for them. */
export const isExempt = (c) => onRoster(c) || ['Signed', 'Partnered', 'Agreement signed'].includes(stageOf(c));

/**
 * Whether recruitment messages can be prepared for someone.
 * { open, level: 'ok' | 'check' | 'stop', title, text, missing: [checks still to do], review: details contradict each other }
 */
export function gateFor(c, settings, day = today()) {
  if (isExempt(c)) return { open: true, level: 'ok', exempt: true, title: 'You already work together', text: '', missing: [] };
  const x = corporateOf(c);
  const stop = STOP[x.state];
  if (stop) return { open: false, level: 'stop', title: stop[0], text: stop[1], missing: [] };
  if (x.restriction.trim()) return { open: false, level: 'stop', title: 'Outreach restricted', text: x.restriction.trim(), missing: [] };
  if (x.clarification) return { open: false, level: 'stop', title: 'Management has to clarify something', text: 'Requires management confirmation before any recruitment message.', missing: [] };
  const conflicts = conflictsOf(c);
  if (conflicts.length) {
    const said = x.state === NOT_CHECKED || x.state === PENDING ? 'The check isn’t finished, and their record already shows' : `You recorded “${x.state}”, but their record also says`;
    return { open: false, level: 'stop', review: true, title: 'These details contradict each other', text: `${said}: ${conflicts.join('; ')}. Look at their record again and correct what’s wrong before any recruitment message.`, missing: [] };
  }
  if (x.state === MINE) return { open: true, level: 'ok', title: 'In talks with you', text: '', missing: [] };
  const missing = CHECKS.filter(([key]) => !x.checks[key]).map(([, label]) => label);
  if (x.state === CLEAR && !missing.length && isDate(x.verifiedOn)) {
    if (isStale(c, settings, day)) return { open: false, level: 'check', title: 'Check them again', text: `Last checked ${shortDay(x.verifiedOn)}. Someone else may have started talking to them since.`, missing: [] };
    return { open: true, level: 'ok', title: 'No conflict found', text: `Checked ${shortDay(x.verifiedOn)}.`, missing: [] };
  }
  return { open: false, level: 'check', title: 'Not verified in corporate Crib HQ', text: 'Look them up in the company’s Crib HQ and record what you see before writing to them.', missing };
}

// ---- moving along the pipeline ----

const OUTREACH_STAGES = STAGES.slice(STAGES.indexOf('Approved for outreach'), STAGES.indexOf('Agreement signed'));
/**
 * Why a stage can't be recorded yet, or ''. Someone who hasn't been contacted needs the check first. Someone already in a
 * conversation can still have what happens written down, unless there's a conflict. Declining or closing is always possible.
 */
export function stageProblem(creator, stage, settings) {
  if (!OUTREACH_STAGES.includes(stage)) return '';
  const now = creator ? stageOf(creator) : '';
  if (now === stage) return '';
  const gate = gateFor(creator || {}, settings);
  if (gate.open) return '';
  const inConversation = OUTREACH_STAGES.includes(now) && !EARLY_STAGES.includes(now);
  if (inConversation && gate.level === 'check') return '';
  return `${gate.title}. ${gate.text}`;
}
/** Imported people can't skip the check: a stage past it waits. Returns { records, held: how many }. */
export function holdStages(records, existing, settings) {
  let held = 0;
  const next = records.map((r) => {
    const before = existing.find((c) => c.id === r.id) || { ...r, outreach: STAGES[0] };
    if (!stageProblem(before, stageOf(r), settings)) return r;
    held++;
    return { ...r, outreach: before.outreach, history: [`${new Date().toISOString()} | The file said “${r.outreach}”. Kept as “${before.outreach}” until they’re checked in corporate Crib HQ`, ...(r.history || [])].slice(0, 100) };
  });
  return { records: next, held };
}

// ---- the review queue ----

const archived = (c) => ['Declined', 'Closed'].includes(stageOf(c));
export const QUEUE_VIEWS = [
  ['pending', 'Pending corporate verification', (s) => [NOT_CHECKED, PENDING].includes(s)],
  ['new', 'Newly discovered', (s, c, day) => [NOT_CHECKED, PENDING].includes(s) && isDate(c.discoveryDate) && c.discoveryDate >= addDays(day, -7)],
  ['approval', 'Pending management approval', (s) => s === APPROVAL],
  ['available', 'Available for recruitment', (s, c, day, settings) => s === CLEAR && gateFor(c, settings, day).open],
  ['mine', 'In Talks with Isabelle', (s) => s === MINE],
  ['other', 'In Talks with another manager', (s) => s === OTHER],
  ['crib', 'Existing My Digital Crib relationship', (s) => [SIGNED, PARTNERED].includes(s)],
  ['unclear', 'Requires clarification', (s, c) => [REVIEW, UNCLEAR, NO_CONTACT].includes(s) || corporateOf(c).clarification || !!corporateOf(c).restriction.trim()],
  ['outdated', 'Verification outdated', (s) => s === OUTDATED],
  ['archived', 'Archived prospects', () => true],
];
/** { view id: creators }, newest finds first. */
export function queue(creators, settings, day = today()) {
  const people = creators.filter((c) => !isExempt(c));
  const of = (id, test) => people.filter((c) => (id === 'archived') === archived(c) && test(stateOf(c, settings, day), c, day, settings));
  return Object.fromEntries(QUEUE_VIEWS.map(([id, , test]) => [id, of(id, test).sort((a, b) => String(b.discoveryDate).localeCompare(String(a.discoveryDate)) || Number(b.followers || 0) - Number(a.followers || 0))]));
}
export const checkedToday = (creators, day = today()) => creators.filter((c) => corporateOf(c).log.some((x) => x.on === day && x.state !== PENDING)).length;

// ---- messages to the team ----

/** A question for the team, to copy into Slack. She sends it. */
export function clarificationText(c) {
  const x = corporateOf(c);
  const name = [c.firstName, c.lastName].filter(Boolean).join(' ');
  const links = [c.instagram, c.tiktok, c.youtube].filter(Boolean);
  const review = needsReview(c);
  const who = review ? otherManager(c) : x.inTalksManager || x.manager;
  const ask =
    x.state === OTHER || (review && someoneElse(x.inTalksManager))
      ? `I saw in Crib HQ that ${name} is in talks with ${who || 'another Talent Manager'}. Before I do anything, could you confirm whether the conversation is still active?`
      : x.state === SIGNED
        ? `I saw that ${name} is signed${who ? ` with ${who}` : ''}. Could you confirm who I should speak to about them?`
        : review && who
          ? `I saw in Crib HQ that ${name} has ${who} as their Talent Manager. Could you confirm whether I can reach out?`
          : x.state === APPROVAL
            ? `I’d like to reach out to ${name} about joining My Digital Crib. Could you let me know if I can go ahead?`
            : `I’m looking at ${name} for My Digital Crib and it isn’t clear to me who is handling them. Could you confirm whether I can reach out?`;
  return ['Hi,', '', ask, ...(links.length ? ['', ...links] : []), '', 'I haven’t contacted them and will wait for your reply.', '', 'Thank you,', 'Isabelle'].join('\n');
}

// ---- for prompts ----

export function corporateValues(c, settings) {
  if (!c) return {};
  const x = corporateOf(c);
  const gate = gateFor(c, settings);
  const state = stateOf(c, settings);
  const unchecked = !gate.exempt && !gate.open;
  return {
    corporateVerificationStatus: unchecked && gate.level === 'check' ? `${state}. Do not write any recruitment message yet: this creator has to be checked in the company’s Crib HQ first.` : state === NOT_CHECKED ? 'Already works with us' : state,
    corporateCreatorStatus: x.status,
    assignedTalentManager: x.manager,
    inTalksStatus: gate.review ? 'Contradictory information. Prepare an internal clarification message instead of a pitch.' : x.state === MINE ? 'In talks with Isabelle' : x.state === OTHER ? `In talks with ${x.inTalksManager || 'another Talent Manager'}. Prepare an internal clarification message instead of a pitch.` : x.checks.inTalks ? 'No In Talks found' : 'Not checked',
    lastCorporateVerification: x.verifiedOn ? shortDay(x.verifiedOn) : 'Never',
    recruitmentEligibility: gate.open ? 'Can be contacted' : `Cannot be contacted yet: ${gate.title}`,
    ownershipConflict: gate.review || [OTHER, SIGNED, UNCLEAR].includes(x.state) ? gate.title : x.verifiedOn ? 'None found' : 'Not checked',
    corporateApprovalRequirements: gate.review || x.state === APPROVAL || x.clarification ? 'Requires management confirmation' : x.checks.approvals ? 'Confirmed' : 'Not confirmed',
  };
}
const RECRUITING_EMAILS = ['Creator recruitment', 'Introductory messages', 'Follow-ups', 'Meeting confirmations'];
/** Emails and prompts that start or continue a recruitment conversation, as opposed to brand work or work with signed creators. */
export const isRecruitment = (item) =>
  item.email || item.recipient ? RECRUITING_EMAILS.includes(item.category) && ['Creator', 'Anyone'].includes(item.recipient) : /\brecruit/i.test(item.title || '') || (item.tags || []).some((t) => /^recruitment$/i.test(t.trim()));
