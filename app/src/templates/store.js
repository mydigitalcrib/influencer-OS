// Saves email templates. Used inside updateWorkspace (see ../records.js).
import { put } from '../crm/saving.js';
import { EMPTY_TEMPLATE, KEEP_VERSIONS, LANGUAGES, RECIPIENTS, TEMPLATE_CATEGORIES, TONES, isStarter, starterOf } from './model.js';

const stored = (data, id) => data.templates.find((t) => t.id === id);

export const templateChanges = {
  /** The text it replaces is kept as an earlier version. `opened`: the template as it was shown. */
  saveTemplate(data, record, opened) {
    const now = stored(data, record.id);
    if (opened && (now?.updatedAt || '') !== (opened.updatedAt || '')) throw new Error('This was changed in another window since you opened it. Close it and open it again to see the latest version.');
    const next = { ...EMPTY_TEMPLATE, ...record, title: record.title.trim(), subject: record.subject.trim(), body: record.body.trim() };
    if (!next.title) throw new Error('Give the template a name.');
    if (!next.body) throw new Error('Write the email first.');
    if (!TEMPLATE_CATEGORIES.includes(next.category) || !LANGUAGES.includes(next.language) || !TONES.includes(next.tone) || !RECIPIENTS.includes(next.recipient)) throw new Error('Choose the category, language, tone and who it’s for.');
    if (opened && (opened.subject !== next.subject || opened.body !== next.body)) next.versions = [{ at: new Date().toISOString(), subject: opened.subject, body: opened.body }, ...(opened.versions || [])].slice(0, KEEP_VERSIONS);
    return put(data, 'templates', next);
  },
  patchTemplate(data, id, patch) {
    const now = stored(data, id) || starterOf(id);
    if (!now) throw new Error('This was deleted in another window.');
    return put(data, 'templates', { ...EMPTY_TEMPLATE, ...starterOf(id), ...now, ...patch });
  },
  /** Her own ones are deleted. The ones the workspace comes with are only hidden, so they can come back. */
  deleteTemplate(data, id) {
    if (isStarter(id)) return templateChanges.patchTemplate(data, id, { hidden: true });
    data.templates = data.templates.filter((t) => t.id !== id);
    return true;
  },
};
