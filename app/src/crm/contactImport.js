// Reads a contact file exported by hand from Apollo (or any CSV), and works out what it would change. Nothing is saved here.
import { parseCsv } from '../csv.js';
import { EMPTY_CONTACT, EMPTY_BRAND, WAITING, cleanUrl, contactName, domainOf, emailDomain, isEmail, linkedinKey, plain } from './model.js';

/** Our field → its label and the column names it's known by (letters and numbers only). Order matters: best first. */
export const FIELDS = {
  firstName: ['First name', ['firstname', 'first', 'givenname']],
  lastName: ['Last name', ['lastname', 'last', 'surname', 'familyname']],
  fullName: ['Full name', ['fullname', 'name', 'contactname', 'contact']],
  jobTitle: ['Job title', ['jobtitle', 'title', 'position', 'role', 'contactjobtitle']],
  company: ['Company', ['companyname', 'company', 'organization', 'organizationname', 'accountname', 'account', 'brand', 'brandname', 'companynameforemails']],
  website: ['Website', ['website', 'companywebsite', 'companydomain', 'domain', 'companyurl']],
  email: ['Email', ['email', 'workemail', 'professionalemail', 'businessemail', 'emailaddress', 'contactemail', 'primaryemail']],
  emailStatus: ['Email status', ['emailstatus', 'emailverificationstatus', 'primaryemailstatus', 'emailconfidence', 'verificationstatus', 'verified']],
  linkedin: ['LinkedIn', ['personlinkedinurl', 'linkedinurl', 'linkedin', 'contactlinkedinurl', 'linkedinprofile', 'personallinkedinurl']],
  country: ['Country', ['country', 'contactcountry', 'personcountry', 'companycountry']],
  department: ['Department', ['department', 'departments', 'subdepartments', 'function']],
  seniority: ['Seniority', ['seniority', 'senioritylevel']],
  source: ['Source', ['contactsource', 'source', 'primaryemailsource', 'listname', 'lists']],
  apolloId: ['Apollo ID', ['apollocontactid', 'apolloid', 'contactid', 'apollopersonid']],
};
const squash = (text) => String(text).toLowerCase().replace(/[^a-z0-9]/g, '');
const MAX_ROWS = 5000;

/** { headers, rows, error }. Understands commas, semicolons (Excel in Spanish) and tabs. */
export function readTable(text) {
  const firstLine = String(text).split(/\r?\n/, 1)[0];
  const count = (mark) => firstLine.split(mark).length;
  const delimiter = [',', ';', '\t'].sort((a, b) => count(b) - count(a))[0];
  const [headers = [], ...rows] = parseCsv(String(text).replace(/^\uFEFF/, ''), delimiter);
  if (headers.length < 2 || !rows.length) return { headers: [], rows: [], error: 'That file has no contacts in it. Export it from Apollo as CSV and try again.' };
  if (rows.length > MAX_ROWS) return { headers: [], rows: [], error: `That file has ${rows.length.toLocaleString('en-US')} rows. Import up to ${MAX_ROWS.toLocaleString('en-US')} at a time.` };
  return { headers: headers.map((h) => h.trim()), rows, error: '' };
}

/** Which column holds each field: { email: 4, … }. Columns it doesn't recognise are left out. */
export function guessMapping(headers) {
  const names = headers.map(squash);
  const used = new Set();
  const mapping = {};
  for (const [field, [, aliases]] of Object.entries(FIELDS)) {
    const at = aliases.map((alias) => names.indexOf(alias)).find((i) => i >= 0 && !used.has(i));
    if (at === undefined) continue;
    used.add(at);
    mapping[field] = at;
  }
  return mapping;
}

const statusOf = (text) => {
  const s = squash(text);
  if (!s || s === 'unknown') return 'Unknown';
  if (/invalid|bounce|undeliverable|spam|donotmail/.test(s)) return 'Invalid';
  if (/unverified|notverified|false/.test(s)) return 'Unknown';
  if (/^(verified|valid|true|yes|deliverable)/.test(s)) return 'Verified';
  if (/extrapolat|guess|likely|catchall|acceptall/.test(s)) return 'Guessed';
  return 'Unknown';
};

/** One row as a contact, with the problems found. Missing details stay blank: nothing is made up. */
export function readRow(row, mapping) {
  const cell = (field) => (mapping[field] === undefined ? '' : String(row[mapping[field]] ?? '').trim());
  const notes = [];
  let [firstName, lastName] = [cell('firstName'), cell('lastName')];
  if (!firstName && !lastName && cell('fullName')) [firstName, lastName] = [cell('fullName').split(/\s+/)[0], cell('fullName').split(/\s+/).slice(1).join(' ')];
  let email = cell('email').toLowerCase().replace(/^mailto:/, '');
  if (email && !isEmail(email)) {
    notes.push(`“${email}” isn’t a valid email, so it’s left out`);
    email = '';
  }
  const url = (field, label) => {
    const clean = cleanUrl(cell(field));
    if (clean === null) notes.push(`The ${label} wasn’t a web address, so it’s left out`);
    return clean || '';
  };
  const contact = {
    firstName,
    lastName,
    jobTitle: cell('jobTitle'),
    company: cell('company'),
    website: url('website', 'website'),
    email,
    emailStatus: email ? statusOf(cell('emailStatus')) : 'Unknown',
    linkedin: url('linkedin', 'LinkedIn link'),
    country: cell('country'),
    department: cell('department'),
    seniority: cell('seniority'),
    source: cell('source'),
    apolloId: cell('apolloId').replace(/^id:/i, ''),
  };
  if (contact.emailStatus === 'Invalid') notes.push('The file says this email is invalid');
  return { contact, notes };
}

/**
 * The brand a contact works for: { brandId, sure, options }. `sure` only when the website or the exact name points to one
 * brand; anything else comes back in `options` for Isabelle to decide.
 */
export function matchBrand(contact, brands) {
  const domains = [...new Set([domainOf(contact.website), emailDomain(contact.email)].filter(Boolean))];
  const name = plain(contact.company);
  const onSite = brands.filter((b) => domains.includes(domainOf(b.website)));
  const named = name ? brands.filter((b) => plain(b.name) === name) : [];
  const both = onSite.filter((b) => named.includes(b));
  if (both.length === 1) return { brandId: both[0].id, sure: true, options: [] };
  // On the company's website, and nothing says it's a sister brand.
  if (onSite.length === 1 && !named.length && (!name || plain(onSite[0].name).split(' ')[0] === name.split(' ')[0] || plain(onSite[0].parentCompany) === name)) return { brandId: onSite[0].id, sure: true, options: [] };
  if (named.length === 1 && !onSite.length && (!domainOf(named[0].website) || !domains.length)) return { brandId: named[0].id, sure: true, options: [] };
  const similar = name.length > 3 ? brands.filter((b) => plain(b.name).length > 3 && (` ${plain(b.name)} `.includes(` ${name} `) || ` ${name} `.includes(` ${plain(b.name)} `))) : [];
  return { brandId: '', sure: false, options: [...new Set([...onSite, ...named, ...similar])].slice(0, 6) };
}

const sameField = (key, a, b) => (key === 'linkedin' ? linkedinKey(a) && linkedinKey(a) === linkedinKey(b) : key === 'website' ? domainOf(a) === domainOf(b) : String(a).trim().toLowerCase() === String(b).trim().toLowerCase());
const keysOf = (c) => [c.apolloId && `apollo:${c.apolloId.toLowerCase()}`, c.email && `email:${c.email.toLowerCase()}`, linkedinKey(c.linkedin) && `linkedin:${linkedinKey(c.linkedin)}`].filter(Boolean);
const WHY = { apollo: 'same Apollo ID', email: 'same email', linkedin: 'same LinkedIn' };

/**
 * What the file would do, one item per person:
 *   kind: 'new' | 'update' | 'same' | 'review' | 'skip',
 *   existing, why, blanks: [keys that fill a blank], differs: [{ key, from, to }], match (see matchBrand), notes, contacted.
 */
export function planContacts(rows, mapping, { contacts = [], brands = [], outreach = [] } = {}) {
  const index = new Map();
  for (const contact of contacts) for (const key of keysOf(contact)) if (!index.has(key)) index.set(key, contact);
  const contactedIds = new Set(outreach.filter((o) => o.sentOn || WAITING.includes(o.stage)).map((o) => o.contactId));
  const seen = new Set();
  return rows.map((row, i) => {
    const { contact, notes } = readRow(row, mapping);
    const base = { row: i + 2, contact, notes, existing: null, why: '', blanks: [], differs: [], match: { brandId: '', sure: false, options: [] }, contacted: false };
    if (!contact.firstName && !contact.lastName && !contact.email) return { ...base, kind: 'skip', why: 'No name and no valid email' };
    const keys = keysOf(contact);
    if (keys.some((key) => seen.has(key))) return { ...base, kind: 'skip', why: 'Repeated in this file' };
    keys.forEach((key) => seen.add(key));

    const hits = keys.map((key) => [key.split(':')[0], index.get(key)]).filter(([, found]) => found);
    const people = [...new Set(hits.map(([, found]) => found))];
    if (people.length > 1) return { ...base, kind: 'skip', why: `Matches two saved contacts: ${people.map(contactName).join(' and ')}. Check them first` };
    const existing = people[0];
    if (existing) {
      const found = { ...base, existing, why: WHY[hits[0][0]], contacted: contactedIds.has(existing.id) };
      if (existing.doNotContact) return { ...found, kind: 'skip', why: 'Marked do not contact, so nothing changes' };
      const changed = Object.keys(contact).filter((key) => contact[key] && !(key === 'emailStatus' && contact[key] === 'Unknown'));
      const isBlank = (key) => !String(existing[key] ?? '').trim() || (key === 'emailStatus' && existing[key] === 'Unknown');
      found.blanks = changed.filter(isBlank);
      // A status belongs to its own email address.
      if (existing.email && contact.email && !sameField('email', existing.email, contact.email)) found.blanks = found.blanks.filter((key) => key !== 'emailStatus');
      found.differs = changed.filter((key) => !isBlank(key) && !sameField(key, existing[key], contact[key])).map((key) => ({ key, from: existing[key], to: contact[key] }));
      if (!existing.brandId) found.match = matchBrand({ ...contact, company: contact.company || existing.company }, brands);
      return { ...found, kind: found.blanks.length || found.differs.length || found.match.brandId ? 'update' : 'same' };
    }
    const match = matchBrand(contact, brands);
    const name = plain(`${contact.firstName} ${contact.lastName}`);
    const twin = name.includes(' ') && contacts.find((c) => plain(`${c.firstName} ${c.lastName}`) === name && (!contact.company || !c.company || plain(c.company) === plain(contact.company)));
    if (twin) return { ...base, kind: 'review', existing: twin, why: twin.doNotContact ? 'Same name as someone marked do not contact' : 'Same name as someone you have', match };
    return { ...base, kind: 'new', match };
  });
}

/**
 * Turns the plan into records to save: { contacts, brands, skipped }.
 * choices: { include: { row: true|false } (review items are left out unless true), brandFor: { row: brandId | 'new' | 'none' },
 *            createBrands, replace (also change details that differ) }.
 */
export function applyContacts(plan, { include = {}, brandFor = {}, createBrands = true, replace = false } = {}, now = new Date()) {
  const at = now.toISOString();
  const brands = [];
  const contacts = [];
  const newBrand = (contact) => {
    const name = contact.company.trim();
    if (!name) return '';
    const website = contact.website || (emailDomain(contact.email) ? `https://${emailDomain(contact.email)}` : '');
    const same = brands.find((b) => plain(b.name) === plain(name) && (!domainOf(b.website) || !domainOf(website) || domainOf(b.website) === domainOf(website)));
    if (same) return same.id;
    const brand = { ...EMPTY_BRAND, id: crypto.randomUUID(), name, website, createdAt: at, updatedAt: at };
    brands.push(brand);
    return brand.id;
  };
  for (const item of plan) {
    const wanted = item.kind === 'review' ? include[item.row] === true : ['new', 'update'].includes(item.kind) && include[item.row] !== false;
    if (!wanted) continue;
    const choice = brandFor[item.row];
    const unsure = !item.match.sure && item.match.options.length > 0;
    const linked = item.kind === 'update' ? item.existing.brandId : '';
    const brandId = linked || (choice === 'none' ? '' : choice === 'new' ? newBrand(item.contact) : choice || item.match.brandId || (!unsure && createBrands ? newBrand(item.contact) : ''));
    if (item.kind === 'update') {
      const keys = [...item.blanks, ...(replace ? item.differs.map((d) => d.key) : [])];
      if (replace && item.differs.some((d) => d.key === 'email') && !keys.includes('emailStatus')) keys.push('emailStatus');
      if (!keys.length && brandId === (item.existing.brandId || '')) continue;
      contacts.push({ ...item.existing, ...Object.fromEntries(keys.map((key) => [key, item.contact[key]])), brandId, updatedAt: at });
    } else contacts.push({ ...EMPTY_CONTACT, ...item.contact, id: crypto.randomUUID(), brandId, source: item.contact.source || 'Apollo export', createdAt: at, updatedAt: at });
  }
  return { contacts, brands };
}
