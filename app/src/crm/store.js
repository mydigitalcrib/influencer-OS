// Saving for brands, contacts, outreach and deals (campaigns are in campaignStore.js, money in ../finance/store.js): each function makes one complete change to the latest saved data.
import { today } from '../data.js';
import { putRecords } from '../storage.js';
import { fullName, known, money } from '../talent/model.js';
import {
  BRAND_STATUS,
  DEAL_STAGES,
  EMPTY_BRAND,
  EMPTY_DEAL,
  EMPTY_OUTREACH,
  OUTREACH_STAGES,
  STAGE_FROM_STATUS,
  WAITING,
  atStage,
  brandDuplicates,
  contactName,
  findBrand,
  isEmail,
  linkedinKey,
} from './model.js';
import { campaignFollows } from './campaignStore.js';
import { checkDealMoney, checkDealUnused, withSigned } from '../finance/store.js';
import { checkFresh, dates, find, links, note, put } from './saving.js';

export const CRM = ['brands', 'contacts', 'outreach', 'deals', 'campaigns', 'deliverables', 'payments', 'commissions'];

/** The linked brand, or the saved one with this name, or a new one. Forms clear the id when another name is typed. */
function brandFor(data, name, id, type) {
  if (!name?.trim()) return { id: '', name: '' };
  const brand = data.brands.find((b) => b.id === id) || findBrand(name, data.brands) || put(data, 'brands', { ...EMPTY_BRAND, id: crypto.randomUUID(), type, name: name.trim() });
  return { id: brand.id, name: brand.name };
}
/** Links what was typed or chosen in a deal or outreach form to real records, and remembers the names. */
function linked(data, record) {
  const brand = brandFor(data, record.brandName, record.brandId, 'Brand');
  if (!brand.id) throw new Error('Add the brand.');
  const agency = brandFor(data, record.agencyName, record.agencyId, 'Agency');
  const creator = data.creators.find((c) => c.id === record.creatorId);
  const contact = data.contacts.find((c) => c.id === record.contactId);
  return { ...record, brandId: brand.id, brandName: brand.name, agencyId: agency.id, agencyName: agency.name, creatorName: creator ? fullName(creator) : record.creatorName || '', contactId: contact ? contact.id : '' };
}
const mayContact = (data, o) => {
  const blocked = data.brands.find((b) => b.id === o.brandId && b.doNotContact)?.name || (data.contacts.some((c) => c.id === o.contactId && c.doNotContact) && contactName(data.contacts.find((c) => c.id === o.contactId)));
  if (blocked) throw new Error(`${blocked} is marked do not contact. If that’s a mistake, change it on their own page first.`);
};

/** block: who asked not to be contacted, 'contact' or 'brand'. */
function markBlocked(data, o, block) {
  const name = { contact: 'contacts', brand: 'brands' }[block];
  const record = name && data[name].find((x) => x.id === o[`${block}Id`]);
  if (record) put(data, name, { ...record, doNotContact: true, doNotContactReason: record.doNotContactReason || `Asked on ${today()}` });
}

const DEAL_TRACKED = { stage: 'Stage', agreed: 'Agreed amount', counter: 'Counteroffer', asking: 'Asking rate', minimum: 'Minimum', creatorApproval: 'Creator approval', managementApproval: 'Management approval', contractReview: 'Contract', nextFollowUp: 'Next follow-up' };
const DEAL_AMOUNTS = [['initialOffer', 'initial offer'], ['asking', 'asking rate'], ['counter', 'counteroffer'], ['agreed', 'agreed amount'], ['minimum', 'minimum']];

export const changes = {
  // ---- brands ----
  saveBrand(data, record, opened) {
    if (!record.name.trim()) throw new Error('Add the brand’s name.');
    if (!BRAND_STATUS.includes(record.status)) throw new Error('Choose a status.');
    checkFresh(data, 'brands', record, opened);
    const next = links({ ...record, name: record.name.trim() }, [['website', 'website'], ['instagram', 'Instagram link'], ['tiktok', 'TikTok link'], ['linkedin', 'LinkedIn link']]);
    const twin = brandDuplicates(next, data.brands).find((d) => d.certain);
    if (twin) throw new Error(`You already have ${twin.brand.name} (${twin.why}). If it’s a different company, add both websites so they can be told apart.`);
    if (opened && opened.name !== next.name)
      for (const name of ['outreach', 'deals', 'campaigns']) {
        const renamed = data[name].filter((x) => x.brandId === next.id || x.agencyId === next.id).map((x) => ({ ...x, ...(x.brandId === next.id ? { brandName: next.name } : {}), ...(x.agencyId === next.id ? { agencyName: next.name } : {}) }));
        putRecords(data, name, renamed);
      }
    return put(data, 'brands', next);
  },
  /** Only a brand without outreach or deals can go; its contacts stay, unlinked. */
  deleteBrand(data, id) {
    const used = ['outreach', 'deals'].reduce((sum, name) => sum + data[name].filter((x) => x.brandId === id || x.agencyId === id).length, 0);
    if (used) throw new Error('This brand has outreach or deals, so it’s kept to protect their history. You can mark it as “Not a fit” or do not contact instead.');
    data.brands = data.brands.filter((b) => b.id !== id);
    data.contacts = data.contacts.map((c) => (c.brandId === id ? { ...c, brandId: '' } : c));
    data.communications = data.communications.filter((x) => x.brandId !== id || x.creatorId).map((x) => (x.brandId === id ? { ...x, brandId: '' } : x));
    return true;
  },
  /** A brand's contact history lives in the same log as the creators'. It can belong to a brand, a creator, or both. */
  saveBrandLog(data, record, opened) {
    find(data, 'brands', record.brandId);
    checkFresh(data, 'communications', record, opened);
    if (!record.title.trim() && !record.summary.trim()) throw new Error('Add a subject or a short summary.');
    return put(data, 'communications', links(record, [['link', 'link']]));
  },
  deleteBrandLog(data, id) {
    data.communications = data.communications.filter((x) => x.id !== id);
    return true;
  },

  // ---- contacts ----
  saveContact(data, record, opened) {
    checkFresh(data, 'contacts', record, opened);
    const { brandName, ...typed } = record;
    const next = links({ ...typed, email: typed.email.trim().toLowerCase() }, [['website', 'website'], ['linkedin', 'LinkedIn link']]);
    if (!next.firstName.trim() && !next.lastName.trim() && !next.email) throw new Error('Add a name or an email.');
    if (next.email && !isEmail(next.email)) throw new Error('That email doesn’t look right.');
    const key = linkedinKey(next.linkedin);
    const twin = data.contacts.find((c) => c.id !== next.id && ((next.email && c.email === next.email) || (key && linkedinKey(c.linkedin) === key) || (next.apolloId && c.apolloId === next.apolloId)));
    if (twin) throw new Error(`${contactName(twin)} is already saved with the same ${next.email && twin.email === next.email ? 'email' : key && linkedinKey(twin.linkedin) === key ? 'LinkedIn' : 'Apollo ID'}.`);
    if (brandName !== undefined) {
      const brand = brandFor(data, brandName, next.brandId, 'Brand');
      next.brandId = brand.id;
      next.company = brand.name || next.company;
    }
    return put(data, 'contacts', next);
  },
  deleteContact(data, id) {
    if (['outreach', 'deals', 'campaigns'].some((name) => data[name].some((x) => x.contactId === id))) throw new Error('This contact is part of your outreach, deals or campaigns, so it’s kept. You can mark them do not contact instead.');
    data.contacts = data.contacts.filter((c) => c.id !== id);
    return true;
  },
  /** Saves what the import window confirmed. Anyone marked do not contact since the preview is left as they are. */
  importContacts(data, { contacts, brands }) {
    putRecords(data, 'brands', brands);
    const blocked = new Set(data.contacts.filter((c) => c.doNotContact).map((c) => c.id));
    const ready = contacts.filter((c) => !blocked.has(c.id));
    const known = new Set(data.contacts.map((c) => c.id));
    putRecords(data, 'contacts', ready);
    return { added: ready.filter((c) => !known.has(c.id)).length, updated: ready.filter((c) => known.has(c.id)).length, brands: brands.length };
  },

  // ---- outreach ----
  saveOutreach(data, record, opened, { block = '' } = {}) {
    checkFresh(data, 'outreach', record, opened);
    if (!OUTREACH_STAGES.includes(record.stage)) throw new Error('Choose a stage.');
    let next = links(linked(data, record), [['gmailUrl', 'Gmail link']]);
    dates(next, [['sentOn', 'sent date'], ['preparedOn', 'prepared date'], ['lastResponse', 'last response'], ['nextFollowUp', 'next follow-up']]);
    const before = opened ? opened.stage : '';
    if (next.stage !== before) {
      const stage = next.stage;
      if (WAITING.includes(stage) && next.direction === 'Outbound') mayContact(data, next);
      const typedFollowUp = next.nextFollowUp && next.nextFollowUp !== (opened?.nextFollowUp || '') ? next.nextFollowUp : '';
      next = atStage({ ...next, stage: before || OUTREACH_STAGES[0] }, stage, data.settings);
      if (typedFollowUp) next.nextFollowUp = typedFollowUp;
      next = note(next, before ? `Stage: ${before} → ${stage}` : `Added at ${stage}`);
    }
    if (next.direction === 'Outbound' && next.sentOn && OUTREACH_STAGES.indexOf(next.stage) < OUTREACH_STAGES.indexOf('Sent')) throw new Error('There’s a sent date, so change the stage to “Sent” (or clear the date). A draft isn’t counted as sent.');
    if (next.direction === 'Outbound' && WAITING.includes(next.stage) && !next.sentOn) throw new Error('Add the date it was sent.');
    if (next.sentOn > today()) throw new Error('The sent date is in the future.');
    if (next.followUpsPaused && !opened?.followUpsPaused) next.nextFollowUp = '';
    markBlocked(data, next, block);
    return put(data, 'outreach', next);
  },
  /** Moves to another stage. `block`: who asked not to be contacted, 'contact' or 'brand'. */
  moveOutreach(data, id, stage, { block = '' } = {}) {
    const current = find(data, 'outreach', id);
    if (stage === current.stage) return current;
    if (WAITING.includes(stage) && current.direction === 'Outbound') mayContact(data, current);
    markBlocked(data, current, block);
    return put(data, 'outreach', note(atStage(current, stage, data.settings), `Stage: ${current.stage} → ${stage}`));
  },
  patchOutreach(data, id, patch) {
    dates(patch, [['nextFollowUp', 'next follow-up']]);
    return put(data, 'outreach', { ...find(data, 'outreach', id), ...patch });
  },
  deleteOutreach(data, id) {
    data.outreach = data.outreach.filter((o) => o.id !== id);
    return true;
  },
  /** Follows up a brand request from My calendar here. The calendar item stays, and shows this record's progress. */
  outreachFromEvent(data, eventId) {
    const existing = data.outreach.find((o) => o.eventId === eventId);
    if (existing) return existing;
    const event = find(data, 'events', eventId);
    const stage = STAGE_FROM_STATUS[event.status] || 'Researching';
    // Calendar items can hold a typed name: link it when exactly one creator has it.
    const named = data.creators.filter((c) => event.creatorName?.trim() && fullName(c).toLowerCase() === event.creatorName.trim().toLowerCase());
    const creatorId = event.creatorId || (named.length === 1 ? named[0].id : '');
    const sent = !['Requested', 'Declined'].includes(event.status);
    const base = linked(data, { ...EMPTY_OUTREACH, id: crypto.randomUUID(), eventId, creatorId, creatorName: event.creatorName, brandName: event.brand, source: 'Creator request', notes: event.notes || '' });
    if (stage === 'Converted to deal') return put(data, 'outreach', note({ ...base, stage: 'Interested', sentOn: event.date > today() ? today() : event.date }, 'Added from My calendar'));
    const day = event.date > today() ? today() : event.date;
    const record = stage === 'Researching' ? base : atStage({ ...base, ...(sent ? { sentOn: day } : {}) }, stage, data.settings, day);
    return put(data, 'outreach', note(record, 'Added from My calendar'));
  },
  /** Turns a conversation into a deal, keeping both linked. Returns the deal (the same one if it already exists). */
  dealFromOutreach(data, id) {
    const o = find(data, 'outreach', id);
    const existing = data.deals.find((d) => d.id === o.dealId);
    if (existing) return existing;
    const deal = put(data, 'deals', note({ ...EMPTY_DEAL, id: crypto.randomUUID(), creatorId: o.creatorId, creatorName: o.creatorName, brandId: o.brandId, brandName: o.brandName, agencyId: o.agencyId, agencyName: o.agencyName, contactId: o.contactId, campaign: o.concept.length <= 80 ? o.concept : '', brief: o.concept.length > 80 ? o.concept : '', direction: o.direction, source: o.source, gmailUrl: o.gmailUrl, stage: o.stage === 'Negotiating' ? 'Negotiating' : 'Interested', outreachId: o.id }, 'Started from Brand Outreach'));
    put(data, 'outreach', note({ ...atStage(o, 'Converted to deal', data.settings), dealId: deal.id }, `Stage: ${o.stage} → Converted to deal`));
    return deal;
  },

  // ---- deals ----
  saveDeal(data, record, opened) {
    checkFresh(data, 'deals', record, opened);
    if (!DEAL_STAGES.includes(record.stage)) throw new Error('Choose a stage.');
    for (const [key, label] of DEAL_AMOUNTS) if (record[key] !== '' && (!known(record[key]) || Number(record[key]) < 0)) throw new Error(`The ${label} must be a number.`);
    dates(record, [['signedOn', 'signing date'], ['postingFrom', 'start of the posting window'], ['postingTo', 'end of the posting window'], ['contentDue', 'content deadline'], ['nextFollowUp', 'next follow-up'], ['exclusivityFrom', 'start of the exclusivity'], ['exclusivityUntil', 'end of the exclusivity']]);
    if (record.postingFrom && record.postingTo && record.postingFrom > record.postingTo) throw new Error('The posting window ends before it starts.');
    if (record.exclusivityFrom && record.exclusivityUntil && record.exclusivityFrom > record.exclusivityUntil) throw new Error('The exclusivity ends before it starts.');
    let next = links(linked(data, record), [['gmailUrl', 'Gmail link']]);
    next.items = next.items.filter((i) => i.item);
    next = withSigned(next, opened);
    if (opened) checkDealMoney(data, next);
    if (opened) {
      const show = (key, value) => (DEAL_AMOUNTS.some(([k]) => k === key) ? money(value, next.currency) : value) || '—';
      const changed = Object.keys(DEAL_TRACKED).filter((key) => String(opened[key] ?? '') !== String(next[key] ?? ''));
      const offers = next.negotiations.length - (opened.negotiations || []).length;
      const text = [...changed.map((key) => `${DEAL_TRACKED[key]}: ${show(key, opened[key])} → ${show(key, next[key])}`), offers > 0 && 'Negotiation updated'].filter(Boolean).join(' · ');
      if (text) next = note(next, text);
    } else next = note(next, `Added at ${next.stage}`);
    campaignFollows(data, opened, next);
    return put(data, 'deals', next);
  },
  moveDeal(data, id, stage) {
    const current = find(data, 'deals', id);
    if (!DEAL_STAGES.includes(stage)) throw new Error('Choose a stage.');
    return stage === current.stage ? current : put(data, 'deals', note(withSigned({ ...current, stage }, current), `Stage: ${current.stage} → ${stage}`));
  },
  patchDeal(data, id, patch) {
    dates(patch, [['nextFollowUp', 'next follow-up']]);
    return put(data, 'deals', { ...find(data, 'deals', id), ...patch });
  },
  /** The conversation it came from goes back to "Interested". */
  deleteDeal(data, id) {
    if (data.campaigns.some((c) => c.dealId === id)) throw new Error('This deal has a campaign. Delete the campaign first, or mark the deal as Cancelled to keep its history.');
    checkDealUnused(data, id);
    data.deals = data.deals.filter((d) => d.id !== id);
    data.commissions = data.commissions.filter((c) => c.dealId !== id);
    for (const o of data.outreach.filter((x) => x.dealId === id)) put(data, 'outreach', note({ ...o, dealId: '', stage: 'Interested' }, 'The deal was deleted'));
    return true;
  },

  /** 'outreach': follow-up days, targets and outreach day. 'dealFilters': the saved filters, as a list. */
  saveCrmSettings(data, name, value) {
    if (!['outreach', 'dealFilters'].includes(name)) throw new Error('Unknown setting.');
    data.settings = { ...data.settings, [name]: Array.isArray(value) ? value : { ...data.settings?.[name], ...value } };
    return true;
  },
};

