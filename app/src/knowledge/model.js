// The Knowledge Base and Documents & Links. Plain data in, plain data out; saving is in store.js.
import { plain } from '../crm/model.js';
import { campaignTitle } from '../crm/campaigns.js';
import { dealTitle } from '../crm/model.js';
import { MIN_FOLLOWERS_LABEL, PARTNERED_LINK, today } from '../data.js';
import { NO_LINKS, aboutText } from '../daily/model.js';
import { SIGNING_DECKS_PAGE } from '../decks.js';
import { reportTitle } from '../reports/model.js';
import { DOCUMENT_TYPES, REPORT_TYPES, fullName } from '../talent/model.js';

// ---- Knowledge Base ----

export const KNOWLEDGE_CATEGORIES = ['Company procedures', 'Recruitment rules', 'Minimum requirements', 'Manager instructions', 'Approval processes', 'Pricing guidelines', 'Commission rules', 'Negotiation strategies', 'Contract terminology', 'Usage rights', 'Creator onboarding', 'Creator offboarding', 'Brand outreach', 'Frequently asked questions', 'My workflows', 'Important links', 'Meeting notes', 'Lessons learned',
  'Company knowledge', 'Talent management fundamentals', 'Creator discovery', 'Creator recruitment', 'Creator calls', 'Brand discovery', 'Finding brand contacts', 'Negotiations and pricing', 'Campaign management', 'Finance and commissions', 'Tools and platforms', 'Safety and scam prevention', 'Internal approvals', 'Best practices', 'Corporate Crib HQ'];
/** Whose word it is. Only something the company says itself is official. */
export const OFFICIAL = 'Official policy';
/** Two sources that don't say the same: nothing changes until she decides. */
export const CONFLICT = 'To decide';
export const ENTRY_KINDS = [OFFICIAL, 'My notes', 'Recommendation', CONFLICT];
/** How sure something from the training is. An instructor's advice is never a company rule. */
export const MANAGEMENT = 'Requires management confirmation';
export const BASIS = ['', 'Explicit company instruction', 'Training recommendation', 'Instructor example', 'AI-generated suggestion', MANAGEMENT, 'Potentially outdated'];
export const isInstruction = (e) => e.basis === 'Explicit company instruction' || (!e.basis && e.kind === OFFICIAL);
export const ENTRY_STATUS = ['Not checked', 'Verified', 'Out of date'];
export const EMPTY_ENTRY = {
  id: '',
  title: '',
  category: 'Company procedures',
  kind: 'My notes',
  tags: '', // "rates, usage"
  content: '', // Markdown
  source: '',
  sourceUrl: '',
  status: 'Not checked',
  checkedOn: '',
  reviewOn: '',
  basis: '', // one of BASIS
  episode: '', // "Episode 2"; `source` says the module and lesson
  timestamp: '', // where in the video
  internal: false, // only for inside My Digital Crib: left out of anything others may read
  quick: false, // a Quick Reference: the answer in under a minute
  related: [], // [{ kind: 'entry' | 'document' | 'template' | 'prompt' | 'workflow', id }]
  references: '', // files and links that go with it, one per line
  favorite: false,
  ...NO_LINKS,
};
export const tagsOf = (entry) => [...new Set(entry.tags.split(',').map((t) => t.trim()).filter(Boolean))];
export const needsReview = (e, day = today()) => e.status === 'Out of date' || (!!e.reviewOn && e.reviewOn <= day);
export const entryText = (e, data) => plain([e.title, e.category, e.kind, e.tags, e.content, e.source, e.basis, e.references, data && aboutText(e, data)].join(' '));
/** The first lines as plain text, without Markdown signs. */
export const snippet = (text, size = 190) => {
  const flat = text.replace(/[#>*_`|]/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^\s*-\s+/gm, '').replace(/\s+/g, ' ').trim();
  return flat.length > size ? `${flat.slice(0, size).replace(/\s\S*$/, '')}…` : flat;
};

/** Rules this workspace already works with. Added only if she asks, as her notes, to be checked. */
export const starterEntries = () =>
  [
    ['minimum', 'Minimum followers', 'Minimum requirements', `Talent starts at ${MIN_FOLLOWERS_LABEL} followers.\n\nBelow that, keep the connection through Crib Partners: ${PARTNERED_LINK}`],
    ['decks', 'Which signing deck to send', 'Important links', `All the signing decks: ${SIGNING_DECKS_PAGE}\n\nEach creator’s profile suggests one from their niche and language.`],
    ['proposals', 'An open proposal isn’t income', 'My workflows', 'Open proposals show the commission they could bring, and stay out of every total until the deal is signed.\n\nNo answer is never a yes: write down who approved, and when.'],
  ].map(([slug, title, category, content]) => ({ ...EMPTY_ENTRY, id: `starter-entry-${slug}`, title, category, content, source: 'The rules already in this workspace' }));

// ---- Documents & Links ----

/** Creator files from phase 2 are these same records; they just always have a creator. */
export const EMPTY_DOCUMENT = { id: '', type: 'Agreement', title: '', date: '', link: '', place: '', notes: '', content: '', favorite: false, area: '', purpose: '', howTo: '', access: '', marks: [], verifiedOn: '', linkStatus: '', related: [], ...NO_LINKS };
/** area: a Knowledge Base category. Action-sensitive links do something by themselves (join, book, submit), so they aren't opened with one click. */
export const ACTION = 'Action-sensitive';
export const MARKS = ['Frequently used', 'Internal', 'External', 'Requires login', 'Reference only', ACTION];
export const LINK_STATUS = ['', 'Works', 'Not opened', 'Moved or broken'];
export const ALL_TYPES = [...DOCUMENT_TYPES, ...REPORT_TYPES];
export const documentText = (d, data) => plain([d.title, d.type, d.area, d.purpose, d.howTo, d.place, d.notes, d.link, (d.marks || []).join(' '), aboutText(d, data)].join(' '));

const isLink = (text) => /^https?:\/\/\S+$/i.test(String(text || '').trim());
/** Links that other records already hold, so they're found here without being copied. */
export function linksElsewhere({ creators = [], deals = [], campaigns = [], reports = [] }) {
  const of = (kind, record, type, title, link) => (isLink(link) ? [{ key: `${kind}:${record.id}:${type}`, type, title, link: link.trim(), open: [kind, record] }] : []);
  return [
    ...creators.flatMap((c) => [...of('creator', c, 'Media kit', fullName(c), c.mediaKitUrl), ...of('creator', c, 'Portfolio', fullName(c), c.portfolio), ...of('creator', c, 'Creator website', fullName(c), c.website)]),
    ...deals.flatMap((d) => of('deal', d, 'Contract', [dealTitle(d), d.creatorName].filter(Boolean).join(' · '), d.contractRef)),
    ...campaigns.flatMap((c) => of('campaign', c, 'Campaign brief', [campaignTitle(c), c.creatorName].filter(Boolean).join(' · '), c.briefUrl)),
    ...reports.flatMap((r) => of('report', r, 'Weekly trend report', reportTitle(r), r.publishedUrl)),
  ].sort((a, b) => a.type.localeCompare(b.type) || a.title.localeCompare(b.title));
}
