// "Prepare for Crib HQ": which field of the company's forms each of Isabelle's details goes in, in the order of
// the form. Nothing is sent: she copies and types. Private notes, minimum rates and commissions can't be chosen here.
import { contactName, dealTitle } from '../crm/model.js';
import { handlesOf } from '../csv.js';
import { fullName } from '../talent/model.js';
import { corporateOf } from './model.js';

const find = (list, id) => (list || []).find((x) => x.id === id);
const items = (d) => (d.items || []).filter((i) => i.item).map((i) => `${i.qty || 1} x ${i.item}${i.detail ? ` (${i.detail})` : ''}`).join(', ');
const amount = (value, currency) => (value === '' || value == null ? '' : `${value} ${currency || ''}`.trim());
const username = (c) => handlesOf(c)[0]?.handle || '';
const dealCreator = (d, data) => find(data.creators, d.creatorId);
/** Who pays: the agency when there is one. */
const payer = (d, data) => find(data.brands, d.agencyId || d.brandId);
const UK = /\b(uk|u\.k\.|gb|united kingdom|great britain|england|scotland|wales|northern ireland|london|manchester)\b/i;

/** Where a value can come from: id → [label, how to read it]. */
export const SOURCES = {
  creator: {
    username: ['Main username', username],
    name: ['Full name', fullName],
    publicName: ['Public name', (c) => c.publicName],
    email: ['Email', (c) => c.email],
    country: ['Country', (c) => c.country],
    city: ['City', (c) => c.city],
    handles: ['All usernames', (c) => handlesOf(c).map((h) => `${h.platform}: ${h.handle}`).join('\n')],
    links: ['Profile links', (c) => [c.instagram, c.tiktok, c.youtube].filter(Boolean).join('\n')],
    niche: ['Niche', (c) => [c.niche, c.subNiche].filter(Boolean).join(', ')],
    followers: ['Followers', (c) => c.followers],
    language: ['Languages', (c) => c.languages],
    mediaKit: ['Media kit', (c) => c.mediaKitUrl],
    owner: ['Your name', (c) => c.owner],
    status: ['Status seen there', (c) => corporateOf(c).status],
  },
  deal: {
    label: ['Creator x Company', (d) => [d.creatorName, d.agencyName || d.brandName].filter(Boolean).join(' x ')],
    title: ['Deal name here', dealTitle],
    creator: ['Creator', (d) => d.creatorName],
    contact: ['Contact name', (d, data) => { const c = find(data.contacts, d.contactId); return c ? contactName(c) : ''; }],
    contactEmail: ['Contact email', (d, data) => find(data.contacts, d.contactId)?.email],
    contactTitle: ['Contact position', (d, data) => find(data.contacts, d.contactId)?.jobTitle],
    company: ['Agency, or the brand', (d) => d.agencyName || d.brandName],
    brand: ['Brand', (d) => d.brandName],
    website: ['Website', (d, data) => payer(d, data)?.website],
    country: ['Country', (d, data) => payer(d, data)?.headquarters],
    vertical: ['Industry', (d, data) => find(data.brands, d.brandId)?.industry],
    entity: ['My Digital Crib office', (d, data) => { const place = payer(d, data)?.headquarters || ''; return place.trim() ? (UK.test(place) ? 'UK office' : 'International office') : ''; }],
    summary: ['Summary', (d) => [items(d), d.postingFrom && `Posting from ${d.postingFrom}${d.postingTo ? ` to ${d.postingTo}` : ''}`].filter(Boolean).join('. ')],
    currency: ['Currency', (d) => d.currency],
    revenue: ['Agreed rate', (d) => amount(d.agreed, d.currency)],
    asking: ['Asking rate', (d) => amount(d.asking, d.currency)],
    terms: ['Payment terms', (d) => d.paymentTerms],
    deliverables: ['Deliverables', items],
    usage: ['Usage rights', (d) => [d.usageRights, d.usageDuration].filter(Boolean).join(', ')],
    exclusivity: ['Exclusivity', (d) => [d.exclusivity, d.exclusivityCategory].filter((x) => x && x !== 'Not discussed').join(', ')],
    contract: ['Contract', (d) => d.contractRef],
    creatorEmail: ['Creator email', (d, data) => dealCreator(d, data)?.email],
  },
};
export const NEEDS = { yes: 'Required', no: 'Optional', unknown: 'Not confirmed' };

const CREATOR_SOURCE = 'Crib Academy · Handbook, “Adding a creator”';
const DEAL_SOURCE = 'Crib Academy · Handbook, “Opening a deal”';
const row = (field, from, needs, section, source, help = '') => ({ key: field.toLowerCase().replace(/[^a-z]+/g, '-'), field, from, needs, section, source, help, options: '', verifiedOn: '2026-12-19' });
const c = (...x) => row(x[0], x[1], x[2], 'Talent → New profile', CREATOR_SOURCE, x[3]);
const d = (section, ...x) => row(x[0], x[1], x[2], section, DEAL_SOURCE, x[3]);
/**
 * An example form for a made-up company system, in form order. "Required" only where the rest of the process needs it.
 * "Not confirmed" = nobody has said whether it's compulsory. Every field can be changed in the app.
 */
export const DEFAULT_FIELDS = {
  creator: [
    c('Profile name', 'username', 'unknown', 'Their main username.'),
    c('Legal name', 'name', 'unknown'),
    c('Contact email', 'email', 'yes', 'The one they answer from.'),
    c('Telephone', '', 'unknown', 'With the country code.'),
    c('Postal address', '', 'unknown'),
    c('Based in', 'country', 'unknown'),
    c('Talent manager', 'owner', 'unknown', 'Your own name.'),
    c('Record status', 'status', 'unknown', 'Where the conversation is.'),
    c('Social accounts', 'handles', 'unknown', 'One per line.'),
    c('Guide rates', '', 'no'),
    c('Best way to reach them', '', 'unknown', 'Email, phone or message.'),
    c('Content niches', 'niche', 'no'),
  ],
  deal: [
    d('Deal basics', 'Deal title', 'label', 'unknown', 'Creator x Company.'),
    d('Deal basics', 'Client contact', 'contact', 'yes'),
    d('Deal basics', 'Client email', 'contactEmail', 'yes'),
    d('Deal basics', 'Client phone', '', 'unknown'),
    d('Deal basics', 'Client role', 'contactTitle', 'unknown'),
    d('Deal basics', 'Client company', 'company', 'yes', 'Whoever pays: the agency when there is one.'),
    d('Deal basics', 'Brand', 'brand', 'unknown', 'When the client is an agency.'),
    d('Deal basics', 'Client website', 'website', 'unknown'),
    d('Deal basics', 'Client country', 'country', 'unknown'),
    d('Deal basics', 'Client type', '', 'unknown'),
    d('Deal basics', 'Sector', 'vertical', 'unknown'),
    d('Deal basics', 'How you talk', '', 'unknown'),
    d('Deal basics', 'Kind of work', '', 'unknown', 'For example, sponsored content.'),
    d('Deal basics', 'My Digital Crib office', 'entity', 'yes', 'UK clients: UK office. Everywhere else: international office.'),
    d('Deal basics', 'Short description', 'summary', 'unknown'),
    d('Money', 'Currency', 'currency', 'yes'),
    d('Money', 'Payment terms', 'terms', 'yes'),
    d('Money', 'Agreed fee', 'revenue', 'yes'),
    d('Money', 'Payment dates', '', 'unknown', 'When it’s paid in parts.'),
    d('Talent', 'Creator', 'creator', 'unknown'),
    d('Content', 'Deliverables', 'deliverables', 'yes'),
    d('Paperwork', 'Contract', 'contract', 'unknown', 'The file or its link.'),
    d('Paperwork', 'Usage rights', 'usage', 'yes'),
  ],
};
/** The fields in use: hers if she changed them. */
export const fieldsFor = (kind, settings) => settings?.corporate?.fields?.[kind] || DEFAULT_FIELDS[kind] || [];

/** [{ ...field, value, missing }] */
export const prepare = (kind, record, data) =>
  fieldsFor(kind, data.settings).map((f) => {
    const value = String(SOURCES[kind][f.from]?.[1](record, data) ?? '').trim();
    return { ...f, value, missing: !value && f.needs === 'yes' };
  });
export const asNotes = (rows) => {
  const sections = [...new Set(rows.map((r) => r.section))];
  return sections.map((s) => `${s}\n${rows.filter((r) => r.section === s && r.value).map((r) => `${r.field}: ${r.value.replaceAll('\n', ', ')}`).join('\n')}`).filter((t) => t.includes('\n')).join('\n\n');
};
