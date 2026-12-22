// Saving for talent management: each function makes one complete change to the latest saved data.
import { stageOf } from '../data.js';
import { putRecords } from '../storage.js';
import { RELATIONSHIPS, checklistItems, known, fullName, newChecklist, newItem, openChecklist, updateItem, withItems } from './model.js';

/** Lists whose records belong to a creator (through creatorId). */
export const LINKED = ['analytics', 'rates', 'communications', 'documents', 'checklists'];
const EDITABLE = LINKED.filter((name) => name !== 'checklists');
const stamp = () => new Date().toISOString();
/** A file that's also about a brand, deal or campaign stays when its creator is deleted, like the deal itself. */
const goesWith = (item, creatorId) => item.creatorId === creatorId && !item.brandId && !item.dealId && !item.campaignId;
const withHistory = (creator, text) => ({ ...creator, history: [`${stamp()} | ${text}`, ...(creator.history || [])].slice(0, 100) });

const find = (data, name, id) => {
  const item = data[name].find((one) => one.id === id);
  if (!item) throw new Error('This was deleted in another window.');
  return item;
};
const isDay = (text) => /^\d{4}-\d{2}-\d{2}$/.test(String(text)) && !Number.isNaN(Date.parse(text));
const put = (data, name, record) => {
  putRecords(data, name, [record]);
  return record;
};

export const changes = {
  /** Adds or updates a snapshot, rate, contact or document. `opened` is the record as it was when editing began. */
  saveLinked(data, name, record, opened) {
    if (!EDITABLE.includes(name)) throw new Error('Unknown kind of record.');
    find(data, 'creators', record.creatorId);
    if (opened && find(data, name, record.id).updatedAt !== opened.updatedAt)
      throw new Error('This was changed in another window since you opened it. Close it and open it again to see the latest version.');
    return put(data, name, { ...record, createdAt: record.createdAt || stamp(), updatedAt: stamp() });
  },
  /**
   * Saves an analytics snapshot. With updateProfile, the profile's own followers, views and (for the main platform)
   * engagement follow the numbers that are known. Returns { snapshot, creator } (creator only when it changed).
   */
  saveSnapshot(data, record, { opened, updateProfile = false } = {}) {
    const snapshot = changes.saveLinked(data, 'analytics', record, opened);
    const suffix = { Instagram: 'Instagram', TikTok: 'Tiktok', YouTube: 'Youtube' }[record.platform];
    const newer = data.analytics.some((s) => s.creatorId === record.creatorId && s.platform === record.platform && s.date > record.date);
    if (!updateProfile || !suffix || newer) return { snapshot, creator: null }; // old numbers never replace newer ones
    const creator = find(data, 'creators', record.creatorId);
    const isMain = record.platform === (creator.primaryPlatform || 'Instagram');
    const next = {};
    if (known(record.followers)) Object.assign(next, { [`followers${suffix}`]: String(record.followers) }, isMain && { followers: String(record.followers) });
    if (known(record.avgViews)) next[`views${suffix}`] = String(record.avgViews);
    if (isMain && known(record.engagementRate)) Object.assign(next, { engagementRate: String(record.engagementRate), engagementSource: record.method || record.source || `${record.platform} analytics`, engagementDate: record.date });
    if (Object.keys(next).every((key) => String(creator[key] ?? '') === next[key])) return { snapshot, creator: null };
    return { snapshot, creator: put(data, 'creators', withHistory({ ...creator, ...next }, `Numbers updated from ${record.platform} (${record.date})`)) };
  },
  deleteLinked(data, name, id) {
    if (!LINKED.includes(name)) throw new Error('Unknown kind of record.');
    data[name] = data[name].filter((item) => item.id !== id);
    return true;
  },

  /**
   * Sets how Isabelle works with a creator, and can move their stage and start a checklist. The creator, their history and everything
   * linked to them stay. Returns the updated creator.
   */
  setRelationship(data, creatorId, { relationship, start = '', reason = '', stage = '', checklist = '' }) {
    const creator = find(data, 'creators', creatorId);
    if (relationship && !RELATIONSHIPS.includes(relationship)) throw new Error('Choose a relationship.');
    if (start && !isDay(start)) throw new Error('That start date isn’t valid.');
    const said = `Relationship: ${creator.relationship || 'none'} → ${relationship || 'none'}${reason.trim() ? ` (${reason.trim()})` : ''}`;
    const next = put(data, 'creators', withHistory({ ...creator, relationship, relationshipStart: start, ...(stage ? { outreach: stage } : {}) }, stage && stage !== stageOf(creator) ? `${said} · outreach: ${stageOf(creator)} → ${stage}` : said));
    if (checklist) changes.startChecklist(data, creatorId, checklist);
    return next;
  },

  /** Starts a checklist, or returns the one already under way. */
  startChecklist(data, creatorId, kind) {
    find(data, 'creators', creatorId);
    return openChecklist(data.checklists, creatorId, kind) || put(data, 'checklists', newChecklist(creatorId, kind, checklistItems(kind, data.settings)));
  },
  patchItem: (data, checklistId, itemId, patch) => put(data, 'checklists', updateItem(find(data, 'checklists', checklistId), itemId, patch)),
  addItem(data, checklistId, text) {
    if (!text.trim()) throw new Error('Write the step first.');
    const list = find(data, 'checklists', checklistId);
    return put(data, 'checklists', withItems(list, [...list.items, newItem(text)]));
  },
  removeItem(data, checklistId, itemId) {
    const list = find(data, 'checklists', checklistId);
    return put(data, 'checklists', withItems(list, list.items.filter((item) => item.id !== itemId)));
  },

  /** 'discovery': { criteria, weights }. 'checklists': { onboarding, offboarding }, the standard steps for new ones. */
  saveSettings(data, name, value) {
    if (!['discovery', 'checklists'].includes(name)) throw new Error('Unknown setting.');
    data.settings = { ...data.settings, [name]: { ...data.settings?.[name], ...value } };
    return true;
  },

  /** Removes a creator and everything that belongs only to them. Calendar items and workflow runs stay. */
  deleteCreator(data, id) {
    const creator = data.creators.find((c) => c.id === id);
    data.creators = data.creators.filter((c) => c.id !== id);
    for (const name of LINKED) data[name] = data[name].filter((item) => !goesWith(item, id));
    return creator ? fullName(creator) : true;
  },
};

export const linkedCount = (talent, creatorId) => LINKED.reduce((sum, name) => sum + talent[name].filter((item) => goesWith(item, creatorId)).length, 0);
