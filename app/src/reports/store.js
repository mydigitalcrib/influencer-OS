// Saves trend reports and research. Used inside updateWorkspace (see ../records.js).
import { checkFresh, dates, find, links, note, put } from '../crm/saving.js';
import { today } from '../data.js';
import { fullName } from '../talent/model.js';
import { EVIDENCE, REPORT_STAGES, RESEARCH_KINDS, atReportStage, reportTitle, sourcesOf } from './model.js';

/** A preview can run on this computer (http://localhost:4430). */
const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/\S*)?$/i;

function checkReport(data, record) {
  let next = links({ ...record, title: record.title.trim(), issueNumber: String(record.issueNumber).trim() }, [!LOCAL.test(record.previewUrl.trim()) && ['previewUrl', 'preview link'], ['publishedUrl', 'published link']].filter(Boolean));
  dates(next, [['start', 'first day'], ['end', 'last day'], ['due', 'delivery date'], ['researchDate', 'research date'], ['publishedOn', 'publishing date'], ['deliveredOn', 'delivery date']]);
  if (!REPORT_STAGES.includes(next.stage)) throw new Error('Choose a stage.');
  if (!next.creatorId && !next.title && !next.niche) throw new Error('Choose a creator, or write a title.');
  if (next.issueNumber && !/^[1-9]\d{0,4}$/.test(next.issueNumber)) throw new Error('The issue number has to be a whole number.');
  if (next.start && next.end && next.end < next.start) throw new Error('The last day is before the first one.');
  const creator = next.creatorId && data.creators.find((c) => c.id === next.creatorId);
  if (creator) next = { ...next, creatorName: fullName(creator) };
  const twin = next.issueNumber && next.creatorId && data.reports.find((r) => r.id !== next.id && r.creatorId === next.creatorId && r.issueNumber === next.issueNumber);
  if (twin) throw new Error(`${next.creatorName} already has an issue ${next.issueNumber}: “${reportTitle(twin)}”.`);
  next = atReportStage(next, next.stage);
  if (next.stage === 'Published' && !next.publishedUrl) throw new Error('Add the published link first, so it’s clear the report is live.');
  if (next.stage === 'Delivered' && !next.publishedUrl && !next.pdf.trim()) throw new Error('Add the published link or where the PDF is first.');
  return next;
}

export const reportChanges = {
  saveReport(data, record, opened) {
    checkFresh(data, 'reports', record, opened);
    const next = checkReport(data, record);
    return put(data, 'reports', opened ? (opened.stage === next.stage ? next : note(next, `${opened.stage} → ${next.stage}`)) : note(next, `Added as ${next.stage.toLowerCase()}`));
  },
  patchReport: (data, id, patch) => {
    const now = find(data, 'reports', id);
    return reportChanges.saveReport(data, { ...now, ...patch }, now);
  },
  /** The research it used stays in the library. */
  deleteReport(data, id) {
    data.reports = data.reports.filter((r) => r.id !== id);
    return true;
  },

  saveResearch(data, record, opened) {
    checkFresh(data, 'research', record, opened);
    const next = { ...record, title: record.title.trim() };
    if (!next.title) throw new Error('Give it a title.');
    if (!RESEARCH_KINDS.includes(next.kind)) throw new Error('Choose what it is.');
    if (!EVIDENCE.includes(next.evidence)) throw new Error('Choose how far it’s been checked.');
    dates(next, [['seenOn', 'date'], ['checkedOn', 'date it was checked']]);
    if (next.evidence === 'Verified' && !sourcesOf(next.sources).length) throw new Error('Add the source before marking it as verified.');
    if (next.evidence !== 'Not checked') next.checkedOn ||= today();
    return put(data, 'research', next);
  },
  /** Also taken out of the reports that used it. */
  deleteResearch(data, id) {
    data.research = data.research.filter((x) => x.id !== id);
    for (const r of data.reports.filter((x) => x.researchIds.includes(id))) put(data, 'reports', { ...r, researchIds: r.researchIds.filter((x) => x !== id) });
    return true;
  },
};
