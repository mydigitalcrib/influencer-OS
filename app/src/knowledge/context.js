// Turns the Knowledge Base into text for a prompt: which entries fit, how much of each, and what must stay out.
// Everything is worked out here from what's saved, with fixed rules: no AI, nothing sent anywhere.
import { plain } from '../crm/model.js';
import { shortDay } from '../data.js';
import { CONFLICT, MANAGEMENT, isInstruction, tagsOf } from './model.js';

/** What she may be doing → the tags and categories that help with it. */
export const TOPICS = {
  discovery: ['Finding creators', ['discovery', 'qualification'], ['Creator discovery']],
  recruitment: ['Writing to a creator', ['recruitment', 'outreach to creators', 'verification'], ['Creator recruitment', 'Recruitment rules']],
  call: ['Signing call', ['signing call', 'agreement'], ['Creator calls']],
  onboarding: ['Onboarding', ['onboarding'], ['Creator onboarding']],
  brands: ['Finding brands and contacts', ['brand contacts', 'apollo'], ['Brand discovery', 'Finding brand contacts']],
  outreach: ['Writing to a brand', ['pitch', 'brand outreach', 'follow-up'], ['Brand outreach']],
  inbound: ['An offer from a brand', ['inbound', 'pricing', 'usage rights', 'approval'], ['Negotiations and pricing', 'Internal approvals']],
  negotiation: ['Negotiating', ['negotiation', 'pricing', 'usage rights', 'approval'], ['Negotiations and pricing', 'Negotiation strategies', 'Pricing guidelines', 'Usage rights']],
  scam: ['An email that looks odd', ['scam', 'safety'], ['Safety and scam prevention']],
  campaign: ['Running a campaign', ['campaign', 'deliverables', 'payment'], ['Campaign management', 'Finance and commissions']],
  approvals: ['Asking for approval', ['approval'], ['Internal approvals', 'Approval processes']],
  corporate: ['Corporate Crib HQ', ['crib hq'], ['Corporate Crib HQ']],
};
export const SIZES = [
  ['compact', 'Compact', 'Only rules, limits and approvals'],
  ['standard', 'Standard', 'The summary, rules and good practice'],
  ['detailed', 'Detailed', 'Everything, with steps, examples and sources'],
];

const RULES = 'Important rules';
const APPROVALS = 'Approval requirements';
const STEPS = 'Step-by-step procedure';
/** { intro, [heading]: text } from "## Heading" parts. */
export function sectionsOf(content) {
  const parts = String(content || '').split(/^##\s+(.+)$/m);
  const sections = { intro: parts[0].trim() };
  for (let i = 1; i < parts.length; i += 2) sections[parts[i].trim()] = parts[i + 1].trim();
  return sections;
}
export const usable = (e) => e.kind !== CONFLICT && e.status !== 'Out of date' && !e.archived;

/** The entries that fit, best first. text: what it's about (a title, an email), to find more by words. */
export function suggest(entries, { topics = [], text = '', limit = 6 } = {}) {
  const wanted = topics.map((t) => TOPICS[t]).filter(Boolean);
  const tags = new Set(wanted.flatMap(([, t]) => t));
  const categories = new Set(wanted.flatMap(([, , c]) => c));
  const words = [...new Set(plain(text).split(/\s+/).filter((w) => w.length > 4))].slice(0, 60);
  return entries
    .filter(usable)
    .map((entry) => {
      const own = tagsOf(entry).map((t) => t.toLowerCase());
      const name = plain(entry.title);
      const points = own.filter((t) => tags.has(t)).length * 3 + (categories.has(entry.category) ? 2 : 0) + Math.min(3, words.filter((w) => name.includes(w) || own.includes(w)).length) + (points0(entry) && 1);
      const fits = own.some((t) => tags.has(t)) || categories.has(entry.category) || words.some((w) => name.includes(w));
      return { entry, points: fits ? points : 0 };
    })
    .filter((x) => x.points > 0 && !(x.entry.quick && !topics.length))
    .sort((a, b) => b.points - a.points || Number(isInstruction(b.entry)) - Number(isInstruction(a.entry)) || a.entry.title.localeCompare(b.entry.title))
    .slice(0, limit)
    .map((x) => x.entry);
}
const points0 = (e) => isInstruction(e) || e.favorite;

/** How sure it is, said next to each entry so an AI tool doesn't turn advice into a rule. */
const weight = (e) => (e.basis ? e.basis : e.kind === 'Official policy' ? 'Explicit company instruction' : e.kind === 'Recommendation' ? 'Recommendation' : 'My own note');
export const sourceOf = (e) => [e.source, e.episode, e.timestamp && `at ${e.timestamp}`, e.checkedOn && `reviewed ${shortDay(e.checkedOn)}`].filter(Boolean).join(', ');
const pick = (s, names) => names.filter((n) => s[n]).map((n) => `${n}:\n${s[n]}`).join('\n');

export function entryContext(e, size) {
  const s = sectionsOf(e.content);
  const head = `### ${e.title} [${weight(e)}]`;
  if (size === 'detailed') return [head, e.content.trim(), sourceOf(e) && `Source: ${sourceOf(e)}`].filter(Boolean).join('\n');
  const body = size === 'compact' ? pick(s, [RULES, APPROVALS]) || s.Summary || s.intro : [s.intro, pick(s, ['Summary', RULES, 'Recommended practices', APPROVALS])].filter(Boolean).join('\n');
  return [head, body].join('\n').trim();
}

/**
 * The text for each knowledge variable. external: the result is meant to be read outside My Digital Crib, so entries marked as
 * internal are left out. { values, used, left: entries left out because they're internal }
 */
export function buildContext(entries, { size = 'standard', internal = false, documents = [] } = {}) {
  const left = internal ? [] : entries.filter((e) => e.internal);
  const used = entries.filter((e) => internal || !e.internal);
  const text = (list) => list.map((e) => entryContext(e, size)).join('\n\n');
  const of = (...topics) => {
    const tags = new Set(topics.flatMap((t) => TOPICS[t][1]));
    const categories = new Set(topics.flatMap((t) => TOPICS[t][2]));
    return text(used.filter((e) => categories.has(e.category) || tagsOf(e).some((t) => tags.has(t.toLowerCase()))));
  };
  const section = (name) => used.map((e) => [e, sectionsOf(e.content)[name]]).filter(([, t]) => t).map(([e, t]) => `${e.title} [${weight(e)}]:\n${t}`).join('\n\n');
  const linked = new Set(used.flatMap((e) => (e.related || []).filter((r) => r.kind === 'document').map((r) => r.id)));
  const ifAny = (t, e) => t || e;
  return {
    used,
    left,
    values: {
      relevantKnowledge: text(used),
      companyGuidelines: used.filter(isInstruction).map((e) => `${e.title}:\n${sectionsOf(e.content)[RULES] || sectionsOf(e.content).Summary || sectionsOf(e.content).intro}`).join('\n\n'),
      approvalRequirements: ifAny(section(APPROVALS), used.length ? 'Nothing specific was chosen. When in doubt, ask for approval before committing to anything.' : ''),
      recommendedProcedure: section(STEPS),
      communicationGuidelines: of('outreach', 'recruitment'),
      pricingGuidelines: of('inbound'),
      recruitmentGuidelines: of('recruitment', 'discovery'),
      negotiationGuidelines: of('negotiation'),
      relevantResources: documents.filter((d) => linked.has(d.id) && !(d.marks || []).includes('Action-sensitive')).map((d) => `- ${d.title}${d.link ? `: ${d.link}` : ''}${d.purpose ? ` (${d.purpose})` : ''}`).join('\n'),
      referenceSources: used.filter(sourceOf).map((e) => `- ${e.title}: ${sourceOf(e)}`).join('\n'),
    },
  };
}
export const KNOWLEDGE_VARIABLES = ['relevantKnowledge', 'companyGuidelines', 'approvalRequirements', 'recommendedProcedure', 'communicationGuidelines', 'pricingGuidelines', 'recruitmentGuidelines', 'negotiationGuidelines', 'relevantResources', 'referenceSources'];

/** Which topics a prompt or workflow is about, from its category and title. */
export function topicsOf(item) {
  const text = plain([item.title, item.category, (item.tags || []).join?.(' ')].filter(Boolean).join(' '));
  const found = [
    [/recruit|introduc/, 'recruitment'],
    [/discover.*creator|creator discover|qualif|commercial fit/, 'discovery'],
    [/signing call|call prep/, 'call'],
    [/onboard/, 'onboarding'],
    [/contact|apollo|brand discover/, 'brands'],
    [/pitch|brand outreach|follow/, 'outreach'],
    [/inbound|deal|offer|brief/, 'inbound'],
    [/negotiat|rate|pric|usage|exclusiv/, 'negotiation'],
    [/scam|legit|suspicious/, 'scam'],
    [/campaign|payment|deliverable|content approval/, 'campaign'],
    [/approval/, 'approvals'],
    [/gmail|inbox|reply/, 'inbound'],
    [/daily|briefing/, 'corporate'],
  ].filter(([test]) => test.test(text)).map(([, topic]) => topic);
  const byCategory = { 'cat-recruitment': 'recruitment', 'cat-creator-discovery': 'discovery', 'cat-creator-research': 'discovery', 'cat-brand-discovery': 'brands', 'cat-apollo': 'brands', 'cat-brand-outreach': 'outreach', 'cat-pitch': 'outreach', 'cat-negotiations': 'negotiation', 'cat-usage-rights': 'negotiation', 'cat-campaigns': 'campaign', 'cat-gmail': 'inbound' }[item.categoryId];
  return [...new Set([...found, ...(byCategory ? [byCategory] : [])])];
}
/** Something a person outside My Digital Crib will read, or a prompt that writes it. Internal details stay out unless she says so. */
export const isExternal = (item) => !!item.email || !(item.tags || []).some((t) => /^internal$/i.test(t));
export const needsConfirmation = (entries) => entries.filter((e) => e.basis === MANAGEMENT || e.basis === 'Potentially outdated');
