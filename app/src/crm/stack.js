// What a new record of each kind starts with, and the entry that opens its window (see CrmWindows.jsx).
import { EMPTY_APPROVAL, EMPTY_COMPANY, EMPTY_TASK, EMPTY_THREAD } from '../daily/model.js';
import { EMPTY_COMMISSION, EMPTY_PAYMENT } from '../finance/model.js';
import { EMPTY_CAMPAIGN, EMPTY_PIECE } from './campaigns.js';
import { EMPTY_DOCUMENT, EMPTY_ENTRY } from '../knowledge/model.js';
import { EMPTY_REPORT, EMPTY_RESEARCH } from '../reports/model.js';
import { EMPTY_UPDATE } from '../corporate/updates.js';
import { EMPTY_BRAND, EMPTY_CONTACT, EMPTY_DEAL, EMPTY_OUTREACH } from './model.js';

const EMPTY = {
  brand: EMPTY_BRAND,
  contact: EMPTY_CONTACT,
  outreach: EMPTY_OUTREACH,
  deal: EMPTY_DEAL,
  campaign: EMPTY_CAMPAIGN,
  piece: EMPTY_PIECE,
  payment: EMPTY_PAYMENT,
  commission: EMPTY_COMMISSION,
  task: EMPTY_TASK,
  thread: EMPTY_THREAD,
  approval: EMPTY_APPROVAL,
  company: EMPTY_COMPANY,
  report: EMPTY_REPORT,
  research: EMPTY_RESEARCH,
  entry: EMPTY_ENTRY,
  document: EMPTY_DOCUMENT,
  update: EMPTY_UPDATE,
  verify: {},
  prepare: {},
  guidance: {},
  respond: {},
};

/** A window to open: an existing record, or a new one with `start` filled in. */
export function crmWindow(kind, record, start = {}, tab = '') {
  const empty = EMPTY[kind];
  return { key: crypto.randomUUID(), kind, tab, isNew: !record, record: record ? { ...empty, ...record } : { ...empty, ...start, id: crypto.randomUUID() } };
}
