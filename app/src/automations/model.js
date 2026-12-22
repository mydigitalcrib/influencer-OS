// The jobs Isabelle's other tools do for her (ChatGPT, Claude, Codex…). The app can't see or start them: their status
// and every run are what she says, or a file she imported from them. No screens here.
import { today } from '../data.js';

export const TOOLS = ['ChatGPT', 'Claude', 'Codex', 'Claude Code', 'Other'];
/** "Reported active": Isabelle says it's running. Nothing here checks it. */
export const AUTO_STATUS = ['Reported active', 'Planned', 'Paused', 'Stopped'];
export const RESULTS = ['Worked', 'Had a problem'];
export const WEEK = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];

export const EMPTY_AUTOMATION = {
  id: '',
  name: '',
  description: '',
  tool: 'ChatGPT',
  responsible: 'Isabelle',
  status: 'Planned',
  days: [],
  time: '',
  promptId: '',
  workflowId: '',
  importType: '', // the kind of file it makes (imports/types.js)
  inputs: '',
  output: '',
  files: '',
  link: '', // the task's page in its tool
  instructions: '',
  history: [],
};
export const EMPTY_RUN = { id: '', automationId: '', on: '', result: 'Worked', note: '' };

/** "Mon–Fri, 8:00 AM" */
export function scheduleText({ days, time }) {
  const on = WEEK.filter(([id]) => days.includes(id));
  const text = !on.length ? '' : on.length === 7 ? 'Every day' : on.length === 5 && !days.includes(6) && !days.includes(0) ? 'Mon–Fri' : on.length === 1 ? `Every ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][on[0][0]]}` : on.map(([, name]) => name).join(', ');
  const clock = time && new Date(`2026-01-01T${time}`).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return [text, text && clock].filter(Boolean).join(', ') || 'No schedule yet';
}

const dayAfter = (day, n) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
/** The date and time in São Paulo, where every schedule is written (UTC−3 all year). */
const hereNow = (now) => new Date(now.getTime() - 3 * 3600e3).toISOString().slice(0, 16).split('T');
function scheduled(a, now, step) {
  if (a.status !== 'Reported active' || !a.days.length) return '';
  const [day, clock] = hereNow(now);
  for (let n = 0; n <= 7; n++) {
    const on = dayAfter(day, n * step);
    const todayCounts = step > 0 ? !a.time || a.time > clock : !!a.time && a.time <= clock;
    if (a.days.includes(new Date(`${on}T12:00:00Z`).getUTCDay()) && (n || todayCounts)) return on;
  }
  return '';
}
/** When it should run next, and when it last should have. From its schedule only: not a sign that it did. */
export const nextRun = (a, now = new Date()) => scheduled(a, now, 1);
export const lastExpected = (a, now = new Date()) => scheduled(a, now, -1);

/** Everything known about its runs, the newest first: what Isabelle wrote down and the files imported from it. */
export const runsOf = (a, { automationRuns, imports }) =>
  [
    ...automationRuns.filter((r) => r.automationId === a.id).map((r) => ({ ...r, kind: 'run' })),
    ...imports.filter((i) => i.automationId === a.id).map((i) => ({ id: i.id, kind: 'import', on: localDay(i.at), createdAt: i.at, result: 'Worked', import: i })),
  ].sort((x, y) => y.on.localeCompare(x.on) || (y.createdAt || '').localeCompare(x.createdAt || ''));
export const localDay = (iso) => hereNow(new Date(iso))[0];

/** The last run that's confirmed, and the problem if the last thing written down was one. */
export function stateOf(a, data, now = new Date()) {
  const runs = runsOf(a, data);
  const confirmed = runs.find((r) => r.result === 'Worked') || null;
  const expected = lastExpected(a, now);
  return { runs, confirmed, problem: runs[0]?.result === 'Had a problem' ? runs[0] : null, next: nextRun(a, now), unconfirmed: expected && expected >= localDay(a.createdAt || now.toISOString()) && !runs.some((r) => r.on >= expected) ? expected : '' };
}

export const validRun = (run) => {
  if (!run.on) throw new Error('Choose the day it ran.');
  if (run.on > today()) throw new Error('That day hasn’t come yet.');
  if (!RESULTS.includes(run.result)) throw new Error('Choose how it went.');
  if (run.result === 'Had a problem' && !run.note.trim()) throw new Error('Write what went wrong.');
};

export const newAutomation = () => ({ ...EMPTY_AUTOMATION, id: crypto.randomUUID() });
