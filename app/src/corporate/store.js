// Saves what Isabelle checked in, or typed into, the company's Orvane OS. Used inside updateWorkspace (see ../records.js).
// Everything here stays in this workspace: nothing is sent to the company's system.
import { find, note, put } from '../crm/saving.js';
import { isDate } from '../calendar.js';
import { shortDay, stageOf, today } from '../data.js';
import { SOURCES } from './forms.js';
import { CHECKS, CLEAR, EMPTY_CORPORATE, LOCAL_STATES, MINE, NOT_CHECKED, OFFICIAL_STATUS, OTHER, OWNERSHIP, PENDING, corporateOf } from './model.js';
import { DONE, EMPTY_UPDATE, TRIGGERS, UPDATE_KINDS, UPDATE_STATUS, recordOf } from './updates.js';

const line = (record, text) => ({ ...record, history: [`${new Date().toISOString()} | ${text}`, ...(record.history || [])].slice(0, 100) });

export const corporateChanges = {
  /** Records one look at the company's system. `opened` is what the window started from. */
  saveCheck(data, creatorId, value, opened) {
    const creator = find(data, 'creators', creatorId);
    const before = corporateOf(creator);
    if (opened && JSON.stringify(corporateOf({ corporate: opened })) !== JSON.stringify(before)) throw new Error('This was changed in another window since you opened it. Close it and open it again.');
    const { profileUrl = creator.orvaneProfileUrl || '', ...rest } = value;
    const next = { ...EMPTY_CORPORATE, ...rest, log: before.log, stageBefore: before.stageBefore };
    if (!LOCAL_STATES.includes(next.state)) throw new Error('Choose what you found.');
    if (next.status && !OFFICIAL_STATUS.includes(next.status)) throw new Error('Choose one of the statuses Orvane OS uses.');
    if (!OWNERSHIP.includes(next.ownership)) throw new Error('Choose who has them.');
    if (profileUrl && !/^https:\/\/\S+$/.test(profileUrl.trim())) throw new Error('The link to their record needs to start with https://');
    for (const [key, label] of [['verifiedOn', 'day you checked'], ['inTalksSince', 'day In Talks was registered']]) {
      if (next[key] && !isDate(next[key])) throw new Error(`The ${label} isn’t a valid date.`);
      if (next[key] > today()) throw new Error(`The ${label} is in the future.`);
    }
    const checked = ![NOT_CHECKED, PENDING].includes(next.state);
    if (checked && !next.verifiedOn) next.verifiedOn = today();
    if (next.state === CLEAR) {
      const left = CHECKS.filter(([key]) => !next.checks[key]).map(([, label]) => label.replace(/\.$/, '').toLowerCase());
      if (left.length) throw new Error(`“No conflict found” needs every check. Still to do: ${left.join('; ')}. Choose “Verification pending” to finish later.`);
    }
    if (next.state === OTHER && !next.inTalksManager.trim() && !next.manager.trim()) throw new Error('Write who they’re in talks with, or “unknown” if Orvane OS doesn’t say.');
    if (next.state === MINE && !next.ownership) next.ownership = 'Isabelle';
    if (checked) next.verifiedBy ||= 'Isabelle';
    next.verifiedAt = checked ? new Date().toISOString() : before.verifiedAt;
    const entry = { at: new Date().toISOString(), on: next.verifiedOn, state: next.state, status: next.status, manager: next.inTalksManager || next.manager, source: next.source, notes: next.notes };
    next.log = [entry, ...before.log].slice(0, 50);
    const summary = [before.state === next.state ? `Checked again in corporate Orvane OS: ${next.state}` : `Corporate Orvane OS: ${before.state} → ${next.state}`, entry.manager && `manager ${entry.manager}`].filter(Boolean).join(' · ');
    return put(data, 'creators', line({ ...creator, orvaneProfileUrl: profileUrl.trim(), corporate: next }, summary));
  },
  /** Her own notes about it, without counting as a check. */
  noteCheck(data, creatorId, notes) {
    const creator = find(data, 'creators', creatorId);
    return put(data, 'creators', { ...creator, corporate: { ...corporateOf(creator), notes } });
  },
  archiveProspect(data, creatorId) {
    const creator = find(data, 'creators', creatorId);
    return put(data, 'creators', line({ ...creator, outreach: 'Closed', corporate: { ...corporateOf(creator), stageBefore: creator.outreach } }, `Prospect archived (was ${stageOf(creator)})`));
  },
  restoreProspect(data, creatorId) {
    const creator = find(data, 'creators', creatorId);
    const stage = corporateOf(creator).stageBefore || 'Discovered';
    return put(data, 'creators', line({ ...creator, outreach: stage, corporate: { ...corporateOf(creator), stageBefore: '' } }, `Prospect back in ${stage}`));
  },

  /** Keeps one update. A suggestion becomes a saved one the first time she touches it; the same id never comes twice. */
  saveUpdate(data, update) {
    const { said: _, late, open, due, isSuggestion, since, step, ...value } = { ...EMPTY_UPDATE, ...update };
    if (!UPDATE_KINDS[value.kind] || !value.recordId) throw new Error('Choose the creator, deal or campaign it’s about.');
    if (!value.action.trim()) throw new Error('Write what has to change there.');
    if (value.status && !UPDATE_STATUS.includes(value.status)) throw new Error('Choose a status.');
    for (const key of ['deadline', 'doneOn', 'lastReminder']) if (value[key] && !isDate(value[key])) throw new Error('That isn’t a valid date.');
    if (value.status === DONE && !value.doneOn) throw new Error('Add the day you updated it there.');
    if (value.doneOn > today()) throw new Error('That date is in the future.');
    const before = data.companyUpdates.find((u) => u.id === value.id);
    if (!before && value.rule === 'manual' && data.companyUpdates.some((u) => u.rule === 'manual' && u.recordId === value.recordId && u.action.trim().toLowerCase() === value.action.trim().toLowerCase() && u.status !== DONE)) throw new Error('That update is already on your list.');
    const next = { ...value, id: value.id || crypto.randomUUID(), createdOn: value.createdOn || today() };
    if (next.status !== DONE) next.doneOn = '';
    const told = next.status !== (before?.status || '') ? (next.status === DONE ? `Updated by hand in Orvane OS on ${shortDay(next.doneOn)}` : next.status || 'Open again') : '';
    const saved = put(data, 'companyUpdates', told ? note(next, told) : next);
    const record = recordOf(next, data);
    if (told && next.kind === 'creator' && record && next.status === DONE) put(data, 'creators', line(record, `Corporate Orvane OS, updated by hand: ${next.action}`));
    return saved;
  },
  deleteUpdate(data, id) {
    data.companyUpdates = data.companyUpdates.filter((u) => u.id !== id);
    return true;
  },

  saveCorporateSettings(data, patch) {
    const next = { ...data.settings?.corporate, ...patch };
    for (const key of ['freshDays', 'remindAfter', 'dailyGoal'])
      if (key in patch) {
        const n = Number(patch[key]);
        if (!Number.isInteger(n) || n < 0 || n > 365) throw new Error('Use a whole number of days, from 0 (off) to 365.');
        next[key] = n;
      }
    if (patch.osUrl !== undefined && !/^https:\/\/\S+$/.test(patch.osUrl.trim())) throw new Error('The address of Orvane OS needs to start with https://');
    if (patch.triggers && Object.keys(patch.triggers).some((id) => !TRIGGERS.some(([t]) => t === id))) throw new Error('Unknown reminder.');
    for (const [kind, fields] of Object.entries(patch.fields || {})) {
      if (!SOURCES[kind]) throw new Error('Unknown form.');
      if (fields?.some((f) => !f.field?.trim())) throw new Error('Every field needs the name it has in Orvane OS.');
      if (fields?.some((f) => f.from && !SOURCES[kind][f.from])) throw new Error('Unknown detail.');
    }
    data.settings = { ...data.settings, corporate: next };
    return true;
  },
};
