// Automation Center: schedules in São Paulo time, what's confirmed, and the starters.
import { check, fakeStorage, finish } from './helpers.mjs';
fakeStorage();
const m = await import('../src/automations/model.js');
const { automationChanges: c, automationsToInstall } = await import('../src/automations/store.js');
const { starterAutomations } = await import('../src/automations/starters.js');
const { starterPrompts } = await import('../src/prompts/starters.js');
const { starterWorkflows } = await import('../src/workflows/starters.js');
const { changes: library } = await import('../src/prompts/library.js');
const { typeById } = await import('../src/imports/types.js');
const { emptyWorkspace } = await import('../src/schema.js');
const { today } = await import('../src/data.js');
const fails = (work) => {
  try {
    work();
    return '';
  } catch (err) {
    return err.message;
  }
};
const daily = { ...m.EMPTY_AUTOMATION, id: 'a1', name: 'Daily', status: 'Reported active', days: [1, 2, 3, 4, 5], time: '08:00', createdAt: '2026-12-01T12:00:00Z' };

// 2026-12-18 is a Friday. São Paulo is three hours behind UTC.
check('schedules in words', [daily, { days: [5], time: '08:00' }, { days: [1, 3], time: '' }, { days: [0, 1, 2, 3, 4, 5, 6], time: '17:30' }, { days: [], time: '' }].map(m.scheduleText), ['Mon–Fri, 8:00 AM', 'Every Friday, 8:00 AM', 'Mon, Wed', 'Every day, 5:30 PM', 'No schedule yet']);
check('the next run', ['2026-12-18T10:59:00Z', '2026-12-18T11:01:00Z', '2026-12-19T02:00:00Z'].map((at) => m.nextRun(daily, new Date(at))), ['2026-12-18', '2026-12-21', '2026-12-21']);
check('the last one expected', ['2026-12-18T10:59:00Z', '2026-12-18T11:01:00Z', '2026-12-20T15:00:00Z'].map((at) => m.lastExpected(daily, new Date(at))), ['2026-12-17', '2026-12-18', '2026-12-18']);
check('only running ones have a next run', ['Planned', 'Paused', 'Stopped'].map((status) => m.nextRun({ ...daily, status })), ['', '', '']);

const now = new Date('2026-12-18T15:00:00Z');
const run = (on, result = 'Worked') => ({ id: on + result, automationId: 'a1', on, result, note: 'x', createdAt: `${on}T12:00:00Z` });
const from = (automationRuns, imports = []) => m.stateOf(daily, { automationRuns, imports }, now);
check('nothing is taken as done', [from([]).confirmed, from([]).unconfirmed], [null, '2026-12-18']);
check('a run she wrote down, or a file it made', [from([run('2026-12-17')]).confirmed.on, from([run('2026-12-17')]).unconfirmed, from([], [{ id: 'i', automationId: 'a1', at: '2026-12-18T14:00:00Z' }]).confirmed.on, from([], [{ id: 'i', automationId: 'a1', at: '2026-12-18T14:00:00Z' }]).unconfirmed], ['2026-12-17', '2026-12-18', '2026-12-18', '']);
check('a problem shows until a later run works', [from([run('2026-12-17'), run('2026-12-18', 'Had a problem')]).problem?.on, from([run('2026-12-18'), run('2026-12-17', 'Had a problem')]).problem], ['2026-12-18', null]);
check('it doesn’t ask about days before it was added', m.stateOf({ ...daily, createdAt: '2026-12-18T14:00:00Z' }, { automationRuns: [], imports: [] }, new Date('2026-12-18T10:00:00Z')).unconfirmed, '');

// ---- starters ----
const data = emptyWorkspace();
const items = starterAutomations();
c.installAutomations(data, items);
check('eight, three of them reported active', [data.automations.length, data.automations.filter((a) => a.status === 'Reported active').map((a) => m.scheduleText(a))], [8, ['Mon–Fri, 8:00 AM', 'Every Friday, 8:00 AM', 'Every Friday, 8:00 AM']]);
const prompts = starterPrompts({ trendReport: '' });
const workflows = starterWorkflows();
check('their prompts, workflows and file kinds exist', items.every((a) => prompts.some((p) => p.id === a.promptId) && (!a.workflowId || workflows.some((w) => w.id === a.workflowId)) && (!a.importType || typeById(a.importType))), true);
c.deleteAutomation(data, items[0].id);
check('a deleted one doesn’t come back', [c.installAutomations(data, items), data.automations.length, automationsToInstall(data.settings, items).length], [false, 7, 0]);
library.installStarters(data, { prompts: [{ id: 'p1', title: 'A', body: 'B' }], workflows: [] });
check('adding starter prompts keeps that memory', [data.settings.starters.automations.length, data.settings.starters.prompts], [8, ['p1']]);

// ---- saving ----
const a = data.automations[0];
check('what can’t be saved', [fails(() => c.saveAutomation(data, { ...a, name: ' ' }, a)), fails(() => c.saveAutomation(data, { ...a, days: [], time: '08:00' }, a)), fails(() => c.saveAutomation(data, { ...a, link: 'nope' }, a))], ['Give the automation a name.', 'Choose the days it runs, or clear the time.', 'The link to the task isn’t a web address.']);
const saved = c.saveAutomation(data, { ...a, status: 'Paused' }, a);
check('changes are noted', saved.history[0].split(' | ')[1], 'Reported active → Paused');
const write = (patch) => c.saveAutomationRun(data, { ...m.EMPTY_RUN, automationId: a.id, on: today(), ...patch });
check('runs need a real day, and a problem needs words', [fails(() => write({ on: '2999-01-01' })), fails(() => write({ result: 'Had a problem' })), fails(() => write({}))], ['That day hasn’t come yet.', 'Write what went wrong.', '']);
c.deleteAutomation(data, a.id);
check('deleting one takes its runs', data.automationRuns.length, 0);
finish();
