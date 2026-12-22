// Notices: what Isabelle should look at, worked out from what's saved. Always the same rules, no AI, nothing sent anywhere.
// Each one has a permanent id made of the rule, the record and what's wrong, so hiding it lasts until that changes.
import { missingDetails, plural, shortDay } from '../data.js';
import { addDays, isDate } from '../calendar.js';
import { dealTitle, creatorLabel, isNegotiating, isOpen, isPreparing, outreachDue, reached } from '../crm/model.js';
import { campaignTitle, daysLeft, deadlines, inDays, isCancelled, isRunning, pieceTitle, piecesOf, rightsList } from '../crm/campaigns.js';
import { aboutText, approver, companyName, companyPending, companyRecord, dayOf, daysBetween, facts, isWaiting } from '../daily/model.js';
import { balanceOf, paymentStatus, paymentTitle } from '../finance/model.js';
import { missingChecks, isFinished, reportTitle } from '../reports/model.js';
import { brandConflicts, fullName, isActive, lastContact, latestByPlatform, money } from '../talent/model.js';

/** [id, title, how many days (or null when days don't matter), what the number means] */
export const RULES = [
  ['invoice', 'Invoice overdue', 1, 'days late'],
  ['content', 'Content due soon', 3, 'days before'],
  ['unanswered', 'Email without an answer', 2, 'days without a reply'],
  ['outreach', 'Brand follow-up overdue', 1, 'days late'],
  ['quiet', 'Negotiation gone quiet', 7, 'days without changes'],
  ['nextStep', 'Deal without a next step', null],
  ['approval', 'Approval still pending', 5, 'days waiting'],
  ['contract', 'Signed deal without a contract', null],
  ['deliverables', 'Deliverables missing', null],
  ['conflict', 'Brand conflicts with a creator', null],
  ['contacted', 'Brand already contacted', 90, 'days back'],
  ['exclusivity', 'Exclusivity ending', 30, 'days before'],
  ['rights', 'Usage rights ending', 14, 'days before'],
  ['report', 'Weekly report incomplete', 1, 'days before'],
  ['update', 'Creator without an update', 14, 'days without contact'],
  ['analytics', 'Analytics out of date', 30, 'days old'],
  ['profile', 'Creator details missing', null],
  ['company', 'Orvane OS update pending', null],
  ['imports', 'File waiting to be imported', null],
];
const DEFAULT_DAYS = Object.fromEntries(RULES.map(([id, , days]) => [id, days]));
export const ruleTitle = (id) => RULES.find(([rule]) => rule === id)?.[1] || id;
export const noticeSettings = (settings) => {
  const own = settings?.notices || {};
  return { off: own.off || [], days: { ...DEFAULT_DAYS, ...own.days }, hidden: own.hidden || {} };
};

/**
 * Everything worth a look: [{ id, rule, title, text, about: record id, open: [kind, record, tab] } or { page }].
 * files: how many are waiting in the import folder. Hidden ones are left out unless `all`.
 */
export function notices(data, { files = 0, day, all = false }) {
  const { creators = [], deals = [], outreach = [], threads = [], approvals = [], campaigns = [], deliverables = [], payments = [], reports = [], analytics = [], communications = [], settings } = data;
  const { off, days, hidden } = noticeSettings(settings);
  const list = [];
  const on = (rule) => !off.includes(rule);
  const add = (rule, record, title, text, open, sign = '') => list.push({ id: [rule, record.id, sign].filter(Boolean).join(':'), rule, title, text, about: record.id, open });
  const since = (date) => daysBetween(date, day);
  const deal = new Map(deals.map((d) => [d.id, d]));
  const named = (d) => facts(dealTitle(d), creatorLabel(d, creators));

  if (on('invoice'))
    for (const p of payments.filter((x) => deal.has(x.dealId) && paymentStatus(x, day) === 'Overdue' && since(x.dueDate) >= days.invoice))
      add('invoice', p, named(deal.get(p.dealId)), `${paymentTitle(p)}: ${money(balanceOf(p), p.currency)}, ${plural(since(p.dueDate), 'day')} late`, ['payment', p], p.dueDate);

  const running = campaigns.filter(isRunning);
  if (on('content'))
    for (const c of running)
      for (const p of piecesOf(c, deliverables)) {
        const next = deadlines(p).filter((d) => !d.done).sort((a, b) => a.date.localeCompare(b.date))[0];
        if (next && daysLeft(next.date, day) <= days.content) add('content', p, facts(campaignTitle(c), creatorLabel(c, creators)), `${pieceTitle(p)}. ${next.label}: ${inDays(daysLeft(next.date, day))}`, ['piece', p], `${next.key}:${next.date}`);
      }

  if (on('unanswered')) {
    for (const t of threads.filter((x) => !x.archived && x.stage === 'Needs reply' && isDate(x.lastEmail) && since(x.lastEmail) >= days.unanswered))
      add('unanswered', t, t.subject || 'No subject', `${t.sender || 'They'} wrote ${plural(since(t.lastEmail), 'day')} ago`, ['thread', t], t.lastEmail);
  }

  if (on('outreach'))
    for (const o of outreach.filter((x) => outreachDue(x, data, day) && since(x.nextFollowUp) >= days.outreach)) add('outreach', o, facts(o.brandName, creatorLabel(o, creators)), `The follow-up was for ${shortDay(o.nextFollowUp)}`, ['outreach', o], o.nextFollowUp);

  for (const d of deals.filter(isNegotiating)) {
    const noStep = !d.nextAction.trim() && !d.nextFollowUp;
    if (on('nextStep') && noStep) add('nextStep', d, named(d), 'Write the next action or choose a follow-up date', ['deal', d]);
    const last = [dayOf(d.updatedAt), ...(d.negotiations || []).map((n) => String(n.at).slice(0, 10)), ...threads.filter((t) => t.dealId === d.id).map((t) => t.lastEmail)].filter((x) => isDate(x) && x <= day).sort().at(-1);
    if (on('quiet') && last && since(last) >= days.quiet && !(d.nextFollowUp > day)) add('quiet', d, named(d), `Nothing new for ${plural(since(last), 'day')}`, ['deal', d], last);
  }

  if (on('approval'))
    for (const a of approvals.filter((x) => isWaiting(x) && x.from !== 'Me')) {
      const late = [a.deadline, a.nextFollowUp].filter((x) => isDate(x) && x < day).sort()[0];
      const waiting = isDate(a.requestedOn) ? since(a.requestedOn) : 0;
      if (a.nextFollowUp > day || (!late && waiting < days.approval)) continue;
      add('approval', a, facts(a.title, aboutText(a, data)), `${approver(a, creators)} hasn’t answered${waiting ? ` in ${plural(waiting, 'day')}` : ''}. No answer isn’t a yes`, ['approval', a], a.nextFollowUp || a.deadline || a.requestedOn);
    }

  for (const d of deals.filter((x) => isOpen(x) && reached(x, 'Contract signed'))) {
    if (on('contract') && !d.contractRef.trim()) add('contract', d, named(d), 'Add the link or say where the contract is', ['deal', d]);
    if (on('deliverables') && !(d.items || []).some((i) => i.item) && !campaigns.some((c) => c.dealId === d.id)) add('deliverables', d, named(d), 'The deal doesn’t say what the creator has to deliver', ['deal', d]);
  }
  if (on('deliverables'))
    for (const c of running) if (!piecesOf(c, deliverables).some((p) => !isCancelled(p))) add('deliverables', c, facts(campaignTitle(c), creatorLabel(c, creators)), 'The campaign has no deliverables', ['campaign', c]);

  // A brand that a creator said no to, or that clashes with an exclusivity, before going any further with it.
  if (on('conflict'))
    for (const [kind, x] of [...outreach.filter(isPreparing).map((o) => ['outreach', o]), ...deals.filter((d) => isOpen(d) && !reached(d, 'Contract signed')).map((d) => ['deal', d])]) {
      const creator = creators.find((c) => c.id === x.creatorId);
      const said = creator && x.brandName ? brandConflicts(creator, x.brandName, day).warnings.filter((text) => !/under negotiation|already works with/.test(text)) : [];
      if (said.length) add('conflict', x, facts(x.brandName, fullName(creator)), said[0], [kind, x], said.join('|').length);
    }
  if (on('contacted'))
    for (const o of outreach.filter((x) => isPreparing(x) && x.brandId)) {
      const before = outreach.filter((x) => x.id !== o.id && x.brandId === o.brandId && x.sentOn && x.sentOn <= day && since(x.sentOn) <= days.contacted).sort((a, b) => b.sentOn.localeCompare(a.sentOn))[0];
      if (before) add('contacted', o, facts(o.brandName, creatorLabel(o, creators)), `You wrote to them on ${shortDay(before.sentOn)}${creatorLabel(before, creators) ? ` for ${creatorLabel(before, creators)}` : ''}`, ['outreach', o], before.id);
    }

  for (const r of rightsList(data)) {
    const rule = r.kind === 'Exclusivity' ? 'exclusivity' : 'rights';
    if (!on(rule) || !isDate(r.ends) || daysLeft(r.ends, day) < 0 || daysLeft(r.ends, day) > days[rule]) continue;
    add(rule, { id: r.id }, facts(r.brandName, r.creatorName), `${r.kind === 'Exclusivity' ? `${r.what}: it` : `${r.what}: ${r.kind === 'Ad code' ? 'the ad code' : 'the rights'}`} end${r.kind === 'Usage rights' ? '' : 's'} ${inDays(daysLeft(r.ends, day))}`, r.open || ['creator', creators.find((c) => c.id === r.creatorId), 'brands'], r.ends);
  }

  if (on('report'))
    for (const r of reports.filter((x) => !isFinished(x) && isDate(x.due) && x.due <= addDays(day, days.report))) {
      const left = missingChecks(r).length;
      const late = since(r.due);
      add('report', r, reportTitle(r), facts(late > 0 ? `${plural(late, 'day')} late` : `Due ${inDays(-late)}`, r.stage, left > 0 && `${plural(left, 'check')} left`), ['report', r], r.due);
    }

  for (const c of creators.filter(isActive)) {
    const told = [lastContact(communications, c.id), ...reports.filter((r) => r.creatorId === c.id).map((r) => r.deliveredOn), c.relationshipStart].filter((x) => isDate(x) && x <= day).sort().at(-1);
    if (on('update') && told && since(told) >= days.update) add('update', c, fullName(c), `Last contact or report: ${shortDay(told)}`, ['creator', c, 'contact'], told);
    const newest = latestByPlatform(analytics, c.id).map((s) => s.date).sort().at(-1);
    if (on('analytics') && newest && since(newest) >= days.analytics) add('analytics', c, fullName(c), `The newest figures are from ${shortDay(newest)}`, ['creator', c, 'social'], newest);
    const gaps = missingDetails(c);
    if (on('profile') && gaps.length) add('profile', c, fullName(c), `Missing: ${gaps.join(', ')}`, ['creator', c, 'profile'], gaps.length);
  }

  if (on('company'))
    for (const x of companyPending(data)) {
      const r = companyRecord(x, data);
      add('company', x, (r && companyName(x.kind, r)) || x.name, x.pending?.trim() || x.status, ['company', x], x.status);
    }
  if (on('imports') && files) list.push({ id: `imports:${files}`, rule: 'imports', title: `${plural(files, 'file')} in your import folder`, text: 'Check what would change before saving anything', about: 'imports', page: 'Import Center' });

  return all ? list : list.filter((n) => !isHidden(n, hidden, day));
}
/** Hidden for good (until what it says changes), or until a day. */
export const isHidden = (n, hidden, day) => n.id in hidden && (!hidden[n.id] || hidden[n.id] > day);

/** One entry per rule, in the order of RULES: [{ rule, title, items }]. */
export const byRule = (list) => RULES.map(([rule, title]) => ({ rule, title, items: list.filter((n) => n.rule === rule) })).filter((g) => g.items.length);

export const noticeChanges = {
  /** Hides one, until a day or until it changes. `current` are the ids that exist now: hiding forgets the ones that are over. */
  hideNotice(data, id, until = '', current = []) {
    const own = data.settings?.notices || {};
    const kept = Object.fromEntries(Object.entries(own.hidden || {}).filter(([key]) => current.includes(key)));
    data.settings = { ...data.settings, notices: { ...own, hidden: { ...kept, [id]: until } } };
  },
  showNotices(data) {
    data.settings = { ...data.settings, notices: { ...data.settings?.notices, hidden: {} } };
  },
  saveNoticeSettings(data, { off, days }) {
    const clean = {};
    for (const [id, title, normal] of RULES) {
      if (normal === null) continue;
      const n = Number(days[id]);
      if (String(days[id] ?? '').trim() === '' || !Number.isInteger(n) || n < 0 || n > 365) throw new Error(`“${title}” needs a whole number of days, from 0 to 365.`);
      if (n !== normal) clean[id] = n;
    }
    data.settings = { ...data.settings, notices: { ...data.settings?.notices, off: RULES.map(([id]) => id).filter((id) => off.includes(id)), days: clean } };
  },
};
