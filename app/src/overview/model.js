// The figures of the Overview and Performance Insights. Nothing is saved here and nothing is estimated: every figure is
// a list of saved records, so what a card says and what opens behind it can't disagree.
import { withoutMonths } from '../talent/added.js';
import { isDate } from '../calendar.js';
import { EARLY_STAGES, FINISHED_STAGES, plural, shortDay, stageOf } from '../data.js';
import { creatorLabel, dealTitle, isLost, isNegotiating, isOpen, isTalking, onTheTable, reached } from '../crm/model.js';
import { campaignTitle, isCancelled, isRunning, nextDeadline } from '../crm/campaigns.js';
import { aboutText, dayOf, daysBetween, facts, inThreadView, taskBucket, waitingList } from '../daily/model.js';
import { balanceOf, inRange, invoicedOn, isConfirmed, paymentStatus, paymentTitle, signedDate } from '../finance/model.js';
import { fullName, isActive, money } from '../talent/model.js';

const cents = (n) => Math.round(n * 100) / 100;
/** Adds amounts by currency: never two currencies together. rows: [{ currency, amount }]. */
export const totalOf = (rows) =>
  rows.reduce((sum, r) => {
    if (r.amount) sum[r.currency] = cents((sum[r.currency] || 0) + r.amount);
    return sum;
  }, {});

/** Being recruited: written to, and no answer yet about working together. */
export const inRecruitment = (c) => !isActive(c) && !EARLY_STAGES.includes(stageOf(c)) && !FINISHED_STAGES.includes(stageOf(c)) && stageOf(c) !== 'Review later';

// ---- figures ----

/**
 * Every figure: [{ id, group, label, rows, totals?, period, page }]. rows: [{ key, title, sub, open: [kind, record, tab] }],
 * and totals for money, by currency. period = it follows the dates chosen; the others are how things stand now.
 * report: financeReport() for the same range. plan: dayPlan(). hiddenMonths: the ones hidden in the Recruitment Pipeline.
 */
export function figures(data, { report, plan, range, day, hiddenMonths = [] }) {
  const { creators = [], threads = [], tasks = [], brands = [], outreach = [], deals = [], campaigns = [], deliverables = [] } = data;
  const person = (c, tab = '') => ({ key: c.id, title: fullName(c), sub: facts(c.niche, stageOf(c)), open: ['creator', c, tab] });
  const pitch = (o, sub) => ({ key: o.id, title: facts(o.brandName, creatorLabel(o, creators)), sub, open: ['outreach', o] });
  const bargain = (d, sub) => ({ key: d.id, title: facts(dealTitle(d), creatorLabel(d, creators)), sub, open: ['deal', d] });
  const amount = (f, value, sub, tab = 'money') => ({ key: f.deal.id, title: facts(dealTitle(f.deal), creatorLabel(f.deal, creators)), sub: facts(money(value, f.currency), sub), currency: f.currency, amount: value, open: ['deal', f.deal, tab] });
  const list = [];
  const add = (group, id, label, rows, page, more = {}) => list.push({ group, id, label, rows, page, period: false, ...more });
  const sums = (group, id, label, rows, page, more) => add(group, id, label, rows, page, { totals: totalOf(rows), ...more });

  add('talent', 'signed', 'Active signed creators', creators.filter((c) => isActive(c) && c.relationship === 'Signed Creator').map((c) => person(c)), 'My Roster');
  add('talent', 'partnered', 'Active partnered creators', creators.filter((c) => isActive(c) && c.relationship === 'Partnered Creator').map((c) => person(c)), 'My Roster');
  add('talent', 'recruiting', 'Creators in recruitment', withoutMonths(creators.filter(inRecruitment), hiddenMonths).map((c) => person(c, 'recruitment')), 'Recruitment Pipeline');
  add('talent', 'discovered', 'New creators discovered', creators.filter((c) => isDate(c.discoveryDate) && inRange(c.discoveryDate, range)).map((c) => ({ ...person(c, 'recruitment'), sub: facts(c.niche, shortDay(c.discoveryDate)) })), 'Creator Discovery', { period: true });

  add('work', 'approvals', 'Waiting for management', waitingList(data, day).filter((w) => w.kind === 'Manager').map((w) => ({ key: w.id, title: w.what, sub: facts(w.about, w.who, w.since && `since ${shortDay(w.since)}`), open: w.open })), 'Waiting For');
  // Follow-ups are dated by the record they belong to; tasks and deadlines have their own figures.
  const due = [...plan.overdue, ...plan.today].filter((x) => x.item?.type === 'follow-up' || x.id.startsWith('log:'));
  add('work', 'followUps', 'Follow-ups due', due.map((x) => ({ key: x.id, title: x.title, sub: facts(x.about, x.date < day ? `${plural(daysBetween(x.date, day), 'day')} late` : 'today'), plan: x })), 'My Day');
  add('work', 'overdue', 'Overdue tasks', tasks.filter((t) => taskBucket(t, day) === 'overdue').map((t) => ({ key: t.id, title: t.title, sub: facts(aboutText(t, data), `due ${shortDay(t.due)}`), open: ['task', t] })), 'Tasks');
  add('work', 'drafts', 'Email drafts to send', threads.filter((t) => inThreadView(t, 'draft')).map((t) => ({ key: t.id, title: t.subject || 'No subject', sub: facts(t.recipient || t.sender, aboutText(t, data)), open: ['thread', t] })), 'Inbox');

  add('brands', 'researched', 'Brands added', brands.filter((b) => b.createdAt && inRange(dayOf(b.createdAt), range)).map((b) => ({ key: b.id, title: b.name, sub: facts(b.industry, b.status), open: ['brand', b] })), 'Brand Database', { period: true });
  add('brands', 'prepared', 'Pitches prepared', outreach.filter((o) => o.preparedOn && inRange(o.preparedOn, range)).map((o) => pitch(o, facts(shortDay(o.preparedOn), o.stage))), 'Brand Outreach', { period: true });
  add('brands', 'sent', 'Pitches sent', pitchesSent(outreach, range).map((o) => pitch(o, facts(shortDay(o.sentOn), o.stage))), 'Brand Outreach', { period: true });
  add('brands', 'negotiating', 'Active negotiations', deals.filter(isNegotiating).map((d) => bargain(d, facts(d.stage, d.nextAction))), 'Deal Pipeline');
  const running = campaigns.filter(isRunning);
  add('brands', 'campaigns', 'Campaigns running', running.map((c) => ({ key: c.id, title: facts(campaignTitle(c), creatorLabel(c, creators)), sub: c.status, open: ['campaign', c] })), 'Campaigns');
  const own = new Map(running.map((c) => [c.id, c]));
  const coming = deliverables.filter((p) => own.has(p.campaignId) && !isCancelled(p)).map((p) => [p, nextDeadline([p])]).filter(([, next]) => next).sort((a, b) => a[1].date.localeCompare(b[1].date));
  add('brands', 'deliverables', 'Deliverables to come', coming.map(([p, next]) => ({ key: p.id, title: facts(campaignTitle(own.get(p.campaignId)), p.item), sub: `${next.label}: ${shortDay(next.date)}`, open: ['piece', p] })), 'Deliverables');

  const all = report.all;
  sums('money', 'outstanding', 'Waiting for payment', all.flatMap((f) => f.payments.filter((p) => !p.cancelled && invoicedOn(p) && balanceOf(p)).map((p) => ({ ...amount(f, balanceOf(p), facts(paymentTitle(p), paymentStatus(p, day), p.dueDate && `due ${shortDay(p.dueDate)}`)), key: p.id, open: ['payment', p] }))), 'Payments');
  sums('money', 'pipeline', 'Open pipeline', deals.filter((d) => isOpen(d) && !isConfirmed(d) && onTheTable(d)).map((d) => ((o) => ({ ...bargain(d, facts(money(o.amount, o.currency), d.stage)), currency: o.currency, amount: o.amount }))(onTheTable(d))), 'Deal Pipeline', { help: 'Offers not signed yet' });
  sums('money', 'confirmed', 'Confirmed revenue', signedIn(all, range).map((f) => amount(f, f.value, `signed ${shortDay(signedDate(f.deal))}`)), 'Revenue', { period: true });
  sums('money', 'expected', 'Commission expected', all.filter((f) => f.expected).map((f) => amount(f, f.expected, f.deal.stage)), 'Commissions', { help: 'On signed deals, not earned yet' });
  sums('money', 'received', 'Commission received', all.flatMap((f) => (f.record?.receipts || []).filter((r) => Number(r.amount) && (!(range[0] || range[1]) || inRange(r.date, range))).map((r, i) => ({ ...amount(f, Number(r.amount), shortDay(r.date)), key: `${f.deal.id}:${i}` }))), 'Commissions', { period: true });
  return list;
}

/** Signed deals with an amount, by signing date. Without dates to go by, all of them. */
export const signedIn = (all, range) => all.filter((f) => isConfirmed(f.deal) && f.value !== null && inRange(signedDate(f.deal), range));
/** What Isabelle sent first. Brands that wrote to us aren't pitches. */
export const pitchesSent = (outreach, range) => outreach.filter((o) => o.direction !== 'Inbound' && o.sentOn && inRange(o.sentOn, range));

// ---- business performance ----

const answered = (o) => !!o.lastResponse || isTalking(o) || o.stage === 'Converted to deal' || o.stage === 'Declined';
const positive = (o) => ['Interested', 'Negotiating', 'Converted to deal'].includes(o.stage) || !!o.dealId;

/** "3 of 12" and 25, or null when there's nothing to divide by. */
const share = (part, whole) => ({ part, whole, percent: whole ? Math.round((part / whole) * 100) : null });

/**
 * How the pitches sent in a period have turned out so far: { sent, replied, positive, signed } as lists, with a share for
 * each, and how many days a reply takes. A pitch from yesterday counts too, so recent periods look lower at first.
 */
export function outreachResults({ outreach = [], deals = [] }, range) {
  const sent = pitchesSent(outreach, range);
  const replied = sent.filter(answered);
  const good = sent.filter(positive);
  const dealOf = (o) => deals.find((d) => d.id === o.dealId || d.outreachId === o.id);
  const signed = sent.filter((o) => dealOf(o) && reached(dealOf(o), 'Contract signed'));
  const waits = replied.filter((o) => isDate(o.lastResponse) && o.lastResponse >= o.sentOn).map((o) => daysBetween(o.sentOn, o.lastResponse)).sort((a, b) => a - b);
  const middle = waits.length ? (waits[Math.floor((waits.length - 1) / 2)] + waits[Math.ceil((waits.length - 1) / 2)]) / 2 : null;
  return {
    sent,
    replied,
    positive: good,
    signed,
    waiting: sent.filter((o) => !answered(o) && !['No response', 'Do not contact'].includes(o.stage)).length,
    replyRate: share(replied.length, sent.length),
    positiveRate: share(good.length, sent.length),
    signedRate: share(signed.length, sent.length),
    daysToReply: middle,
  };
}

/** The average signed deal, one per currency: [{ currency, average, deals }]. */
export function averageDeal(all, range) {
  const groups = new Map();
  for (const f of signedIn(all, range)) groups.set(f.currency, [...(groups.get(f.currency) || []), f.value]);
  return [...groups].map(([currency, values]) => ({ currency, deals: values.length, average: cents(values.reduce((a, b) => a + b, 0) / values.length) })).sort((a, b) => b.deals - a.deals || a.currency.localeCompare(b.currency));
}

/** Deals that ended, signed or lost: { won, lost, percent }. */
export function dealsDecided(deals) {
  const won = deals.filter((d) => reached(d, 'Contract signed')).length;
  const lost = deals.filter(isLost).length;
  return { won, lost, ...share(won, won + lost) };
}

/** Her commission on every signed deal, by currency: [{ currency, total, received, collect, expected }]. */
export function commissionProgress(all) {
  const rows = new Map();
  for (const f of all.filter((x) => isConfirmed(x.deal) && x.manager !== null)) {
    const r = rows.get(f.currency) || { currency: f.currency, received: 0, collect: 0, expected: 0 };
    r.received = cents(r.received + Math.min(f.received, f.manager));
    r.collect = cents(r.collect + f.pending);
    r.expected = cents(r.expected + f.expected);
    rows.set(f.currency, r);
  }
  return [...rows.values()].map((r) => ({ ...r, total: cents(r.received + r.collect + r.expected) })).filter((r) => r.total > 0).sort((a, b) => b.total - a.total);
}

/** Pitches by who they were for or what they were about: [{ key, label, sent, replied, percent }]. by: 'creator' | 'industry' | 'month'. */
export function pitchesBy(by, { sent, replied }, { creators = [], brands = [] }) {
  const rows = new Map();
  const said = new Set(replied.map((o) => o.id));
  for (const o of sent) {
    const label = by === 'creator' ? creatorLabel(o, creators) || 'No creator' : by === 'month' ? o.sentOn.slice(0, 7) : brands.find((b) => b.id === o.brandId)?.industry?.trim() || 'Industry not added';
    const r = rows.get(label) || { key: label, label, sent: 0, replied: 0 };
    r.sent += 1;
    if (said.has(o.id)) r.replied += 1;
    rows.set(label, r);
  }
  const list = [...rows.values()].map((r) => ({ ...r, percent: Math.round((r.replied / r.sent) * 100) }));
  return by === 'month' ? list.sort((a, b) => a.key.localeCompare(b.key)) : list.sort((a, b) => b.sent - a.sent || b.percent - a.percent || a.label.localeCompare(b.label));
}

// ---- recent activity ----

const SOURCES = [
  // list, kind, what it's called, its title
  ['creators', 'creator', ['creator', 'creators'], fullName],
  ['deals', 'deal', ['deal', 'deals'], (r) => facts(dealTitle(r), r.creatorName)],
  ['outreach', 'outreach', ['pitch', 'pitches'], (r) => facts(r.brandName, r.creatorName)],
  ['campaigns', 'campaign', ['campaign', 'campaigns'], (r) => facts(campaignTitle(r), r.creatorName)],
  ['deliverables', 'piece', ['deliverable', 'deliverables'], (r, data) => facts((data.campaigns || []).find((c) => c.id === r.campaignId)?.brandName, r.item)],
  ['payments', 'payment', ['payment', 'payments'], (r, data) => facts((data.deals || []).find((d) => d.id === r.dealId)?.brandName, paymentTitle(r))],
  ['tasks', 'task', ['task', 'tasks'], (r) => r.title],
  ['threads', 'thread', ['email', 'emails'], (r) => r.subject || 'No subject'],
  ['approvals', 'approval', ['approval', 'approvals'], (r) => r.title],
  ['reports', 'report', ['report', 'reports'], (r) => r.title || facts(r.creatorName || r.niche, r.issueNumber && `issue ${r.issueNumber}`)],
  ['brands', 'brand', ['brand', 'brands'], (r) => r.name],
  ['contacts', 'contact', ['contact', 'contacts'], (r) => [r.firstName, r.lastName].filter(Boolean).join(' ') || r.email],
  ['documents', 'document', ['document', 'documents'], (r) => r.title || r.type],
  ['knowledge', 'entry', ['knowledge entry', 'knowledge entries'], (r) => r.title],
  ['research', 'research', ['finding', 'findings'], (r) => r.title],
];
const FIELD_NAMES = { approval: 'Approval', outreach: 'Stage', followUp: 'Follow-up', owner: 'Owner', fit: 'Fit', bookingStatus: 'Booking', engagementRate: 'Engagement', handoffStatus: 'Handoff', partnerStatus: 'Partner link', representation: 'Representation', priority: 'Priority', contractRenewal: 'Contract renewal', nextAction: 'Next action' };
/** "outreach: Contacted → Replied" → "Stage: Contacted → Replied", with dates people can read. */
export const changeText = (text) =>
  text
    .split(' · ')
    .map((part) => part.replace(/^(\w+)(?=: )/, (key) => FIELD_NAMES[key] || key))
    .join(' · ')
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, (d) => (isDate(d) ? shortDay(d) : d));

/**
 * The latest changes, the newest first: [{ key, at, title, text, kind, open | count }]. Many of the same kind saved together
 * (an import) are one line. Commission records are left out: their changes mention percentages.
 */
export function recentActivity(data, limit = 8) {
  const all = [];
  for (const [name, kind, names, title] of SOURCES)
    for (const r of data[name] || []) {
      const said = (r.history || []).slice(0, limit).flatMap((entry) => {
        const at = entry.indexOf(' | ');
        return at > 0 && !Number.isNaN(Date.parse(entry.slice(0, at))) ? [[new Date(entry.slice(0, at)).toISOString(), changeText(entry.slice(at + 3))]] : [];
      });
      // Records without a history of changes still say when they were added and last changed.
      if (!said.length && r.createdAt) said.push([r.updatedAt || r.createdAt, r.updatedAt && r.updatedAt !== r.createdAt ? 'Updated' : 'Added']);
      for (const [at, text] of said) all.push({ key: `${r.id}:${at}:${text}`, at, title: title(r, data), text, kind, names, open: [kind, r] });
    }
  all.sort((a, b) => b.at.localeCompare(a.at));
  const rows = [];
  for (const x of all) {
    const last = rows.at(-1);
    if (last && last.kind === x.kind && last.text === x.text && Date.parse(last.until) - Date.parse(x.at) < 60_000) {
      last.until = x.at;
      last.items.push(x);
    } else {
      if (rows.length === limit) break;
      rows.push({ ...x, until: x.at, items: [x] });
    }
  }
  return rows.map(({ names, until, ...x }) => (x.items.length > 2 ? { ...x, title: plural(x.items.length, ...names), open: null } : x));
}
/** "just now", "3 hours ago", "yesterday", or the date. */
export function ago(iso, now = new Date()) {
  const minutes = Math.round((now - new Date(iso)) / 60_000);
  if (minutes < 2) return 'just now';
  if (minutes < 60) return `${minutes} minutes ago`;
  const days = daysBetween(dayOf(iso), dayOf(now));
  if (days < 1) return `${plural(Math.max(1, Math.round(minutes / 60)), 'hour')} ago`;
  return days === 1 ? 'yesterday' : days < 7 ? `${days} days ago` : shortDay(dayOf(iso));
}

/** The creators as books on a shelf: those of the same niche together, the biggest niche first. `gate`, `name` and `size` read a creator. */
export function shelfBooks(creators, gate, name, size) {
  const niche = (c) => c.niche?.trim() || 'No niche yet';
  const many = creators.reduce((all, c) => ({ ...all, [niche(c)]: (all[niche(c)] || 0) + 1 }), {});
  const log = (n) => Math.log10(Math.max(1_000, Math.min(n || 1_000, 10_000_000)));
  return creators
    .map((c) => {
      const g = gate(c);
      const followers = Number(size(c)) || 0;
      return { id: c.id, creator: c, name: name(c), niche: niche(c), followers, state: g.exempt ? 'together' : g.level === 'ok' ? 'clear' : g.level, why: g.title, tall: Math.round(52 + ((log(followers) - 3) / 4) * 48) };
    })
    .sort((a, b) => many[b.niche] - many[a.niche] || a.niche.localeCompare(b.niche) || a.name.localeCompare(b.name));
}
