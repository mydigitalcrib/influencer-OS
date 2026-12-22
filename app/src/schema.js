// The shape of the saved workspace, its version, and how older versions are brought up to date.
//
// The workspace is one object: { schemaVersion, creators: [...], prompts: [...], …, settings: {}, meta: {} }.
// Every list is a "collection" of records with a permanent `id`. To add a module:
//   1. add its collection(s) to COLLECTIONS,
//   2. raise SCHEMA_VERSION and add a step to MIGRATIONS,
//   3. describe it in docs/DATA_SCHEMA.md.
// Saving, encryption, file sync, conflict merging, backup and restore then carry it without more changes.

export const SCHEMA_VERSION = 10;

/** collection name → { kind (used by saveRecord), since (schema version), newestFirst, label } */
export const COLLECTIONS = {
  creators: { kind: 'creator', since: 1, newestFirst: true, label: ['creator', 'creators'] },
  templates: { kind: 'template', since: 1, label: ['saved template', 'saved templates'] },
  events: { kind: 'event', since: 1, label: ['calendar item', 'calendar items'] },
  prompts: { kind: 'prompt', since: 2, label: ['prompt', 'prompts'] },
  promptVersions: { kind: 'promptVersion', since: 2, label: ['earlier prompt version', 'earlier prompt versions'] },
  promptCategories: { kind: 'promptCategory', since: 2, label: ['prompt category', 'prompt categories'] },
  promptVariables: { kind: 'promptVariable', since: 2, label: ['saved variable', 'saved variables'] },
  workflows: { kind: 'workflow', since: 2, label: ['workflow', 'workflows'] },
  workflowRuns: { kind: 'workflowRun', since: 2, label: ['workflow run', 'workflow runs'] },
  // These belong to a creator, through `creatorId`.
  analytics: { kind: 'analytics', since: 3, label: ['analytics snapshot', 'analytics snapshots'] },
  rates: { kind: 'rate', since: 3, label: ['rate', 'rates'] },
  communications: { kind: 'communication', since: 3, label: ['contact log entry', 'contact log entries'] },
  documents: { kind: 'document', since: 3, label: ['document link', 'document links'] },
  checklists: { kind: 'checklist', since: 3, label: ['checklist', 'checklists'] },
  // Business. Outreach and deals point to a creator (`creatorId`), a brand (`brandId`) and a contact (`contactId`).
  brands: { kind: 'brand', since: 4, label: ['brand', 'brands'] },
  contacts: { kind: 'contact', since: 4, label: ['brand contact', 'brand contacts'] },
  outreach: { kind: 'outreach', since: 4, label: ['brand outreach record', 'brand outreach records'] },
  deals: { kind: 'deal', since: 4, label: ['deal', 'deals'] },
  // A campaign comes from a deal (`dealId`); each deliverable belongs to a campaign (`campaignId`).
  campaigns: { kind: 'campaign', since: 5, label: ['campaign', 'campaigns'] },
  deliverables: { kind: 'deliverable', since: 5, label: ['deliverable', 'deliverables'] },
  // Both point to a deal (`dealId`): its invoices, and at most one commission record.
  payments: { kind: 'payment', since: 6, label: ['payment', 'payments'] },
  commissions: { kind: 'commission', since: 6, label: ['commission', 'commissions'] },
  // Daily work. The first three can point to a creator, brand, deal or campaign; `company` is one note per record.
  tasks: { kind: 'task', since: 7, label: ['task', 'tasks'] },
  threads: { kind: 'thread', since: 7, label: ['inbox email', 'inbox emails'] },
  approvals: { kind: 'approval', since: 7, label: ['approval', 'approvals'] },
  company: { kind: 'company', since: 7, label: ['company record note', 'company record notes'] },
  // Work done by tools outside the app, as Isabelle reports it, and the files she imported (with how to undo them).
  automations: { kind: 'automation', since: 8, label: ['automation', 'automations'] },
  automationRuns: { kind: 'automationRun', since: 8, label: ['automation run', 'automation runs'] },
  imports: { kind: 'import', since: 8, newestFirst: true, label: ['import', 'imports'] },
  // A report points to the findings it uses (`researchIds`), so research is never copied.
  reports: { kind: 'report', since: 9, label: ['trend report', 'trend reports'] },
  research: { kind: 'research', since: 9, label: ['research finding', 'research findings'] },
  knowledge: { kind: 'entry', since: 9, label: ['knowledge entry', 'knowledge entries'] },
  // What Isabelle has to type, or has typed, into the company's own Orvane OS (see corporate/updates.js).
  companyUpdates: { kind: 'companyUpdate', since: 10, label: ['Orvane OS update', 'Orvane OS updates'] },
};
export const COLLECTION_NAMES = Object.keys(COLLECTIONS);
export const collectionFor = (kind) => COLLECTION_NAMES.find((name) => COLLECTIONS[name].kind === kind);

const addLists = (data, since) => Object.fromEntries(COLLECTION_NAMES.filter((n) => COLLECTIONS[n].since === since).map((n) => [n, data[n] ?? []]));

/**
 * One step per version, each taking the data from the version before. Steps only add or reshape; they never
 * throw records away, and a copy of the file is kept before the result is first saved (see storage.js).
 */
export const MIGRATIONS = [
  {
    to: 2,
    name: 'Prompt Library and workflows',
    up: (data) => ({ ...data, ...addLists(data, 2), settings: data.settings ?? {} }),
  },
  {
    // Creators aren't rewritten: the new details are optional, and older stage names are understood (see data.js).
    to: 3,
    name: 'Talent management',
    up: (data) => ({ ...data, ...addLists(data, 3) }),
  },
  {
    // Only new, empty lists. Brand requests in My calendar stay where they are.
    to: 4,
    name: 'Brands, contacts, outreach and deals',
    up: (data) => ({ ...data, ...addLists(data, 4) }),
  },
  {
    to: 5,
    name: 'Campaigns and deliverables',
    up: (data) => ({ ...data, ...addLists(data, 5) }),
  },
  {
    to: 6,
    name: 'Payments and commissions',
    up: (data) => ({ ...data, ...addLists(data, 6) }),
  },
  {
    to: 7,
    name: 'Tasks, inbox, approvals and company notes',
    up: (data) => ({ ...data, ...addLists(data, 7) }),
  },
  {
    to: 8,
    name: 'Automations and import history',
    up: (data) => ({ ...data, ...addLists(data, 8) }),
  },
  {
    // Email templates and creator files keep their lists; their new details are optional.
    to: 9,
    name: 'Trend reports, research and knowledge base',
    up: (data) => ({ ...data, ...addLists(data, 9) }),
  },
  {
    // What was checked in the company's system is an optional detail of each creator, so they aren't rewritten.
    to: 10,
    name: 'Corporate Orvane OS updates',
    up: (data) => ({ ...data, ...addLists(data, 10) }),
  },
];

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
export const versionOf = (data) => (Number.isInteger(data?.schemaVersion) ? data.schemaVersion : 1);

export const emptyWorkspace = () => ({
  schemaVersion: SCHEMA_VERSION,
  ...Object.fromEntries(COLLECTION_NAMES.map((name) => [name, []])),
  settings: {},
  meta: { migrations: [] },
});

/**
 * Checks saved data and brings it to the current version, without changing the original.
 * Anything it doesn't recognise is kept as it is. Returns { data, from, migrated }.
 * Throws when the data is damaged or was saved by a newer version, so it's never overwritten by mistake.
 */
export function openWorkspace(raw, now = new Date()) {
  if (raw == null) return { data: emptyWorkspace(), from: SCHEMA_VERSION, migrated: false };
  if (!isObject(raw)) throw new Error('The saved workspace is damaged, so nothing was loaded or changed. Restore a backup or an earlier copy.');
  const from = versionOf(raw);
  if (from > SCHEMA_VERSION)
    throw new Error('This workspace was saved by a newer version of the app. Update this copy first; nothing was changed.');
  for (const name of COLLECTION_NAMES) {
    if (raw[name] != null && !Array.isArray(raw[name]))
      throw new Error(`The saved ${COLLECTIONS[name].label[1]} are damaged, so nothing was loaded or changed. Restore a backup or an earlier copy.`);
  }
  let data = { ...raw };
  const steps = MIGRATIONS.filter((step) => step.to > from);
  for (const step of steps) data = step.up(data);
  if (steps.length) {
    data.meta = {
      ...(data.meta || {}),
      migrations: [...(data.meta?.migrations || []), { from, to: SCHEMA_VERSION, at: now.toISOString() }],
    };
  }
  data.schemaVersion = SCHEMA_VERSION;
  for (const name of COLLECTION_NAMES) data[name] ??= [];
  data.settings ??= {};
  data.meta ??= { migrations: [] };
  return { data, from, migrated: steps.length > 0 };
}
