// Weekly trend reports and the research behind them. Plain data in, plain data out; saving is in store.js.
// A report points to the research it uses (`researchIds`), so one finding can serve several creators without being copied.
import { addDays, isDate } from '../calendar.js';
import { cleanUrl, plain } from '../crm/model.js';
import { today } from '../data.js';
import { fullName } from '../talent/model.js';

export const REPORT_STAGES = ['Planned', 'Researching', 'Research completed', 'Writing', 'Fact-checking', 'YAML prepared', 'Preview ready', 'Approved', 'Published', 'Delivered', 'Archived'];
export const stageRank = (stage) => REPORT_STAGES.indexOf(stage);
/** Stages that say something really happened: asked about first. */
export const CONFIRM_REPORT = {
  Approved: 'Have you reviewed the final version and approved it?',
  Published: 'Is the report live?',
  Delivered: 'Did you send it to the creator?',
};
export const EVIDENCE = ['Not checked', 'Partly verified', 'Verified', 'Couldn’t verify'];
export const DEPARTMENTS = ['Orvane Talent', 'Orvane Campaigns', 'Orvane Academy', 'Orvane Events', 'Other'];

/** What every issue needs, from the master prompt. */
export const REQUIREMENTS = [
  ['trends', 'Five trends or insights, each with its evidence'],
  ['conversations', 'What the audience is talking about'],
  ['ideas', 'Twelve ideas they can film'],
  ['sounds', 'Sounds and opportunities'],
  ['challenge', 'A weekly challenge'],
  ['sources', 'Sources, and how far to trust them'],
  ['limits', 'What the research couldn’t confirm'],
];

export const EMPTY_REPORT = {
  id: '',
  title: '',
  creatorId: '',
  creatorName: '',
  department: 'Orvane Talent',
  niche: '',
  audience: '',
  issueNumber: '',
  start: '',
  end: '',
  stage: 'Planned',
  due: '', // when the creator should have it
  researchDate: '',
  evidence: 'Not checked',
  notes: '',
  sources: '',
  checks: {}, // { [REQUIREMENTS id]: true }
  researchIds: [],
  yaml: '', // where the issue's file is
  previewUrl: '',
  publishedUrl: '',
  pdf: '',
  publishedOn: '',
  deliveredOn: '',
  feedback: '',
  history: [],
};

export const reportTitle = (r) => r.title.trim() || [r.creatorName || r.niche || 'Trend report', r.issueNumber && `issue ${r.issueNumber}`].filter(Boolean).join(', ');
export const isFinished = (r) => stageRank(r.stage) >= stageRank('Delivered');
export const reportLate = (r, day = today()) => !isFinished(r) && !!r.due && r.due < day;
export const missingChecks = (r) => REQUIREMENTS.filter(([id]) => !r.checks?.[id]);

/** The report at another stage, with the dates that stage stands for. Going back never erases a date. */
export function atReportStage(r, stage, day = today()) {
  const next = { ...r, stage };
  const at = stageRank(stage);
  if (stage === 'Archived') return next;
  if (at >= stageRank('Research completed')) next.researchDate ||= day;
  if (stage === 'Published') next.publishedOn ||= day;
  if (stage === 'Delivered') next.deliveredOn ||= day;
  return next;
}

/** The next issue for the same creator: the week after, with the next number and nothing else carried over. */
export function nextIssue(r, reports = []) {
  const numbers = reports.filter((x) => x.creatorId === r.creatorId && Number(x.issueNumber)).map((x) => Number(x.issueNumber));
  const week = (date) => (isDate(date) ? addDays(date, 7) : '');
  return {
    creatorId: r.creatorId,
    creatorName: r.creatorName,
    department: r.department,
    niche: r.niche,
    audience: r.audience,
    issueNumber: numbers.length ? String(Math.max(...numbers) + 1) : '',
    start: week(r.start),
    end: week(r.end),
    due: week(r.due),
  };
}

/** Values for the {{variables}} of prompts and emails. */
export const reportValues = (r) =>
  Object.fromEntries(
    Object.entries({ issueNumber: r.issueNumber, reportStartDate: r.start, reportEndDate: r.end, niche: r.niche, reportAudience: r.audience, reportLink: r.publishedUrl }).filter(([, value]) => String(value || '').trim()),
  );

/** Reports with a delivery date, for My calendar and My Day. */
export const reportDates = (reports = []) => reports.filter((r) => !isFinished(r) && isDate(r.due)).map((r) => ({ report: r, date: r.due, title: `Send report: ${reportTitle(r)}` }));

// ---- the Trend Research Library ----

export const RESEARCH_KINDS = ['Trend', 'Audience conversation', 'Idea', 'Sound', 'Opportunity', 'Platform change', 'Statistic', 'Other'];
export const EMPTY_RESEARCH = {
  id: '',
  title: '',
  kind: 'Trend',
  summary: '',
  platform: '',
  niche: '',
  region: '',
  seenOn: '',
  evidence: 'Not checked',
  checkedOn: '',
  sources: '', // one per line
  limits: '',
  creatorIds: [],
  archived: false,
};

/** "Article name https://…" per line → [{ label, url }]. Lines without a link keep their text. */
export const sourcesOf = (text) =>
  String(text || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const found = line.match(/https?:\/\/[^\s)>\]]+/i)?.[0] || '';
      const url = found.replace(/[.,;]+$/, '');
      const label = line.replace(found, '').replace(/[\s:([<-]+$/, '').replace(/^[-*•\s]+/, '').trim();
      return { label: label || hostOf(url) || line, url: cleanUrl(url) || '' };
    });
const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};
const linkKey = (url) => url.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/+$/, '');

/** Something already saved that looks like the same finding: the same title, or a source page in common. { record, why } or null. */
export function researchTwin(record, list) {
  const others = list.filter((x) => x.id !== record.id);
  const same = record.title.trim() && others.find((x) => plain(x.title) === plain(record.title));
  if (same) return { record: same, why: 'the same title' };
  const keys = new Set(sourcesOf(record.sources).map((s) => linkKey(s.url)).filter((key) => key.includes('/'))); // a page, not just a website
  const shared = others.find((x) => sourcesOf(x.sources).some((s) => keys.has(linkKey(s.url))));
  return shared ? { record: shared, why: 'the same source' } : null;
}

export const usedIn = (research, reports) => reports.filter((r) => r.researchIds.includes(research.id));
/** Creators it was saved for, and the ones whose reports use it. */
export function creatorsOf(research, { reports = [], creators = [] }) {
  const ids = new Set([...research.creatorIds, ...usedIn(research, reports).map((r) => r.creatorId)]);
  return creators.filter((c) => ids.has(c.id)).map(fullName);
}

export const reportText = (r) => plain([reportTitle(r), r.creatorName, r.department, r.niche, r.audience, r.stage, r.notes, r.feedback].join(' '));
export const researchText = (x) => plain([x.title, x.kind, x.summary, x.platform, x.niche, x.region, x.sources, x.limits].join(' '));
