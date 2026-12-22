// Saves the automations and what's known about their runs. Used inside updateWorkspace (see ../records.js).
import { checkFresh, find, links, note, put } from '../crm/saving.js';
import { putRecords } from '../storage.js';
import { AUTO_STATUS, EMPTY_AUTOMATION, EMPTY_RUN, scheduleText, validRun } from './model.js';

export const automationsToInstall = (settings, items) => items.filter((item) => !(settings?.starters?.automations || []).includes(item.id));

export const automationChanges = {
  /** Each is added once, ever: deleting one doesn't bring it back. */
  installAutomations(data, items) {
    const todo = automationsToInstall(data.settings, items);
    if (!todo.length) return false;
    const at = new Date().toISOString();
    putRecords(data, 'automations', todo.filter((item) => !data.automations.some((a) => a.id === item.id)).map((item) => ({ ...EMPTY_AUTOMATION, ...item, createdAt: at, updatedAt: at })));
    data.settings = { ...data.settings, starters: { ...data.settings.starters, automations: [...(data.settings.starters?.automations || []), ...todo.map((item) => item.id)] } };
    return true;
  },
  saveAutomation(data, record, opened) {
    checkFresh(data, 'automations', record, opened);
    if (!record.name.trim()) throw new Error('Give the automation a name.');
    if (!AUTO_STATUS.includes(record.status)) throw new Error('Choose a status.');
    if (record.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(record.time)) throw new Error('The time isn’t valid.');
    if (record.time && !record.days.length) throw new Error('Choose the days it runs, or clear the time.');
    const next = links({ ...record, name: record.name.trim() }, [['link', 'link to the task']]);
    const changed = opened ? [opened.status !== next.status && `${opened.status} → ${next.status}`, scheduleText(opened) !== scheduleText(next) && `Schedule: ${scheduleText(next)}`].filter(Boolean) : ['Added'];
    return put(data, 'automations', changed.length ? note(next, changed.join(' · ')) : next);
  },
  /** Its runs go with it. Imports stay in the import history. */
  deleteAutomation(data, id) {
    data.automations = data.automations.filter((a) => a.id !== id);
    data.automationRuns = data.automationRuns.filter((r) => r.automationId !== id);
    return true;
  },
  saveAutomationRun(data, record) {
    find(data, 'automations', record.automationId);
    validRun(record);
    return put(data, 'automationRuns', { ...EMPTY_RUN, ...record, id: record.id || crypto.randomUUID(), note: record.note.trim() });
  },
  deleteAutomationRun(data, id) {
    data.automationRuns = data.automationRuns.filter((r) => r.id !== id);
    return true;
  },
};
