// The {{variables}} a prompt can use: what each one means, what kind of box it gets, whether it's private,
// and how it fills in from saved records. Nothing is ever guessed: no saved value means it stays missing.
import { today } from '../data.js';
import { chooseDeck } from '../decks.js';
import { talentValues, toList } from '../talent/model.js';

/** The kinds of box a variable can have. Contacts and deals are chosen as records, in PersonalizePrompt.jsx. */
export const INPUT_TYPES = [
  ['text', 'Text'],
  ['longtext', 'Long text'],
  ['number', 'Number'],
  ['date', 'Date'],
  ['url', 'Link'],
  ['select', 'Choose one'],
  ['multiselect', 'Choose several'],
  ['creator', 'Creator'],
  ['brand', 'Brand'],
];

const v = (name, label, group, extra = {}) => ({ name, label, group, type: 'text', ...extra });
const sensitive = true;

export const BUILT_IN_VARIABLES = [
  v('creatorName', 'Creator name', 'Creator', { type: 'creator' }),
  v('firstName', 'First name', 'Creator'),
  v('lastName', 'Last name', 'Creator'),
  v('creatorEmail', 'Creator email', 'Creator', { sensitive }),
  v('instagramHandle', 'Instagram handle', 'Creator'),
  v('instagramURL', 'Instagram link', 'Creator', { type: 'url' }),
  v('tiktokHandle', 'TikTok handle', 'Creator'),
  v('tiktokURL', 'TikTok link', 'Creator', { type: 'url' }),
  v('youtubeURL', 'YouTube link', 'Creator', { type: 'url' }),
  v('primaryPlatform', 'Main platform', 'Creator', { type: 'select', options: ['Instagram', 'TikTok', 'YouTube', 'Facebook', 'Pinterest', 'Snapchat'] }),
  v('niche', 'Niche', 'Creator'),
  v('subNiche', 'Sub-niche', 'Creator'),
  v('country', 'Country', 'Creator'),
  v('language', 'Language', 'Creator'),
  v('followers', 'Followers', 'Creator'),
  v('instagramFollowers', 'Instagram followers', 'Creator'),
  v('tiktokFollowers', 'TikTok followers', 'Creator'),
  v('youtubeSubscribers', 'YouTube subscribers', 'Creator'),
  v('engagementRate', 'Engagement rate', 'Creator'),
  v('averageViews', 'Average views', 'Creator'),
  v('audienceDemographics', 'Audience demographics', 'Creator', { type: 'longtext' }),
  v('topCountries', 'Top countries', 'Creator'),
  v('mediaKit', 'Media kit', 'Creator', { type: 'url' }),
  v('creatorWebsite', 'Creator website', 'Creator', { type: 'url' }),
  v('preferredBrands', 'Preferred brands', 'Creator', { type: 'longtext' }),
  v('excludedBrands', 'Brands to avoid', 'Creator', { type: 'longtext' }),
  v('previousCollaborations', 'Previous collaborations', 'Creator', { type: 'longtext' }),
  v('creatorNotes', 'Private notes on the creator', 'Creator', { type: 'longtext', sensitive }),
  v('deckLink', 'Signing deck', 'Creator', { type: 'url' }),
  v('brandName', 'Brand', 'Brand', { type: 'brand' }),
  v('brandWebsite', 'Brand website', 'Brand', { type: 'url' }),
  v('brandIndustry', 'Brand industry', 'Brand'),
  v('contactName', 'Contact name', 'Brand'),
  v('contactEmail', 'Contact email', 'Brand', { sensitive }),
  v('contactJobTitle', 'Contact job title', 'Brand'),
  v('campaignName', 'Campaign name', 'Deal'),
  v('campaignBrief', 'Campaign brief', 'Deal', { type: 'longtext' }),
  v('deliverables', 'Deliverables', 'Deal', { type: 'longtext' }),
  v('campaignGoals', 'Campaign goals', 'Deal', { type: 'longtext' }),
  v('keyMessages', 'Key messages', 'Deal', { type: 'longtext' }),
  v('contentRules', 'Content rules', 'Deal', { type: 'longtext' }),
  v('disclosure', 'Advertising disclosure', 'Deal'),
  v('contentLinks', 'Links to the content', 'Deal', { type: 'longtext' }),
  v('campaignResults', 'Campaign results', 'Deal', { type: 'longtext' }),
  v('initialOffer', 'Initial offer', 'Deal'),
  v('askingRate', 'Asking rate', 'Deal'),
  v('approvedRate', 'Approved rate', 'Deal', { sensitive }),
  v('minimumRate', 'Minimum acceptable rate', 'Deal', { sensitive }),
  v('commissionRate', 'Commission', 'Deal', { sensitive }),
  v('contractDetails', 'Contract details', 'Deal', { type: 'longtext', sensitive }),
  v('usageRights', 'Usage rights', 'Deal', { type: 'longtext' }),
  v('exclusivity', 'Exclusivity', 'Deal', { type: 'longtext' }),
  v('postingWindow', 'Posting window', 'Deal'),
  v('paymentTerms', 'Payment terms', 'Deal'),
  v('currency', 'Currency', 'Deal', { type: 'select', options: ['USD', 'GBP', 'EUR', 'CAD', 'ARS'] }),
  v('gmailThread', 'Gmail thread', 'Deal', { type: 'url' }),
  v('relevantKnowledge', 'Company guidance', 'Knowledge', { type: 'longtext' }),
  v('companyGuidelines', 'Company instructions', 'Knowledge', { type: 'longtext' }),
  v('approvalRequirements', 'What needs approval', 'Knowledge', { type: 'longtext' }),
  v('recommendedProcedure', 'Steps to follow', 'Knowledge', { type: 'longtext' }),
  v('communicationGuidelines', 'How to write', 'Knowledge', { type: 'longtext' }),
  v('pricingGuidelines', 'Pricing guidance', 'Knowledge', { type: 'longtext' }),
  v('recruitmentGuidelines', 'Recruitment guidance', 'Knowledge', { type: 'longtext' }),
  v('negotiationGuidelines', 'Negotiation guidance', 'Knowledge', { type: 'longtext' }),
  v('relevantResources', 'Resources that help', 'Knowledge', { type: 'longtext' }),
  v('referenceSources', 'Sources', 'Knowledge', { type: 'longtext' }),
  v('corporateVerificationStatus', 'Check in Orvane OS', 'Orvane OS'),
  v('corporateCreatorStatus', 'Status in Orvane OS', 'Orvane OS'),
  v('assignedTalentManager', 'Assigned Talent Manager', 'Orvane OS'),
  v('inTalksStatus', 'In Talks', 'Orvane OS'),
  v('lastCorporateVerification', 'Last checked in Orvane OS', 'Orvane OS'),
  v('corporateUpdateRequired', 'Update needed in Orvane OS', 'Orvane OS'),
  v('recruitmentEligibility', 'Can they be contacted?', 'Orvane OS'),
  v('ownershipConflict', 'Ownership conflict', 'Orvane OS'),
  v('corporateApprovalRequirements', 'Approval needed in Orvane OS', 'Orvane OS'),
  v('managerName', 'Your name', 'You'),
  v('managerEmail', 'Your work email', 'You'),
  v('targetMarket', 'Target market', 'Research'),
  v('currentDate', 'Today’s date', 'Research', { type: 'date' }),
  v('reportStartDate', 'Report start date', 'Research', { type: 'date' }),
  v('reportEndDate', 'Report end date', 'Research', { type: 'date' }),
  v('issueNumber', 'Issue number', 'Research', { type: 'number' }),
];
const BUILT_IN = new Map(BUILT_IN_VARIABLES.map((item) => [item.name, item]));

/** "minimumFollowers" → "Minimum followers" */
export const labelFor = (name) => {
  const words = name.replace(/[_.-]+/g, ' ').replace(/([a-z\d])([A-Z])/g, '$1 $2').trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const VARIABLE_NAME = /^[A-Za-z][\w.-]*$/;
const PLACEHOLDER = /\{\{\s*([A-Za-z][\w.-]*)\s*\}\}/g;

/** The variable names in a text, in order, each once. */
export const detectVariables = (text) => [...new Set([...String(text || '').matchAll(PLACEHOLDER)].map((match) => match[1]))];

/**
 * What's known about a variable. The prompt's own settings win over saved (custom) ones, then the built-in ones.
 * A variable that any of them marks as private stays private.
 */
export function describeVariable(name, { prompt, saved = [] } = {}) {
  const builtIn = BUILT_IN.get(name);
  const custom = saved.find((item) => item.name === name);
  const own = prompt?.variables?.[name];
  return {
    name,
    label: labelFor(name),
    group: 'Other',
    type: 'text',
    options: [],
    ...builtIn,
    ...clean(custom),
    ...clean(own),
    sensitive: !!(builtIn?.sensitive || custom?.sensitive || own?.sensitive),
  };
}
const clean = (item) => Object.fromEntries(Object.entries(item || {}).filter(([key, value]) => ['label', 'type', 'options', 'help'].includes(key) && value?.length));

const handleFrom = (link) => {
  try {
    const part = new URL(link).pathname.split('/').filter(Boolean)[0] || '';
    return part ? `@${part.replace(/^@/, '')}` : '';
  } catch {
    return '';
  }
};
const number = (value) => (value !== '' && value != null && Number.isFinite(Number(value)) ? Number(value).toLocaleString('en-US') : '');

/** Values from a creator's saved profile. Details the profile doesn't have are left out. */
export function creatorValues(c) {
  if (!c) return {};
  const more = talentValues(c);
  const views = [
    ['Instagram', c.viewsInstagram],
    ['TikTok', c.viewsTiktok],
    ['YouTube', c.viewsYoutube],
  ].filter(([, value]) => number(value));
  return {
    creatorName: [c.firstName, c.lastName].filter(Boolean).join(' '),
    firstName: c.firstName,
    lastName: c.lastName,
    creatorEmail: c.email,
    instagramURL: c.instagram,
    instagramHandle: handleFrom(c.instagram),
    tiktokURL: c.tiktok,
    tiktokHandle: handleFrom(c.tiktok),
    niche: c.niche,
    followers: number(c.followers),
    engagementRate: c.engagementRate !== '' && c.engagementRate != null ? `${c.engagementRate}%` : '',
    ...more,
    averageViews: more.averageViews || views.map(([platform, value]) => `${platform} ${number(value)}`).join(' · '),
    previousCollaborations: [...new Set([c.brand ? `${c.brand}${c.collabDate ? ` (${c.collabDate})` : ''}` : '', more.previousCollaborations, toList(c.previousPartnerships).join(', ')])].filter(Boolean).join(', '),
    creatorNotes: c.notes,
    gmailThread: c.gmailUrl,
    owner: c.owner,
    deckLink: chooseDeck(c).deck.url,
  };
}

/** Brands already in the calendar's brand requests, each once, with the latest request. */
export function knownBrands(events) {
  const brands = new Map();
  [...events]
    .filter((e) => e.type === 'brand-outreach' && e.brand?.trim())
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .forEach((e) => brands.set(e.brand.trim().toLowerCase(), { name: e.brand.trim(), event: e }));
  return [...brands.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * A value for each name, with where it came from: { name: { value, source } }. Missing ones are left out.
 * Order: the chosen records, then the prompt's own defaults, then saved defaults.
 */
export function resolveVariables(names, { prompt, creator, brandName, saved = [], extra = {} } = {}) {
  const fromCreator = creatorValues(creator);
  const result = {};
  for (const name of names) {
    const own = prompt?.variables?.[name]?.defaultValue;
    const custom = saved.find((item) => item.name === name)?.defaultValue;
    const options = [
      [extra[name], 'This record'],
      [name === 'brandName' ? brandName : '', 'Brand'],
      [fromCreator[name], 'Creator profile'],
      [name === 'currentDate' ? today() : '', 'Today'],
      [own, 'Prompt default'],
      [custom, 'Your saved value'],
      [['managerName', 'owner'].includes(name) ? creator?.owner || 'Isabelle' : '', 'Workspace'],
    ];
    const found = options.find(([value]) => String(value ?? '').trim());
    if (found) result[name] = { value: String(found[0]), source: found[1] };
  }
  return result;
}

/**
 * Splits a text into plain pieces and placeholders: [{ text }, { name, value? }].
 * Only names in `values` with something in them are filled in; a filled-in value is never read again for placeholders.
 */
export function splitTemplate(text, values = {}) {
  const pieces = [];
  let last = 0;
  for (const match of String(text || '').matchAll(PLACEHOLDER)) {
    if (match.index > last) pieces.push({ text: text.slice(last, match.index) });
    const value = values[match[1]];
    pieces.push(String(value ?? '').trim() ? { name: match[1], value: String(value) } : { name: match[1], raw: match[0] });
    last = match.index + match[0].length;
  }
  if (last < String(text || '').length) pieces.push({ text: text.slice(last) });
  return pieces;
}

/** The completed text. Anything without a value keeps its {{placeholder}}. Never changes the original. */
export const fillTemplate = (text, values) => splitTemplate(text, values).map((piece) => piece.text ?? piece.value ?? piece.raw).join('');
export const missingVariables = (text, values = {}) => detectVariables(text).filter((name) => !String(values[name] ?? '').trim());
