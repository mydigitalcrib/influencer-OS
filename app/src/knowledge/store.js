// Saves Knowledge Base entries and documents. Used inside updateWorkspace (see ../records.js).
import { checkFresh, dates, find, links, put } from '../crm/saving.js';
import { today } from '../data.js';
import { pack } from './pack.js';
import { ALL_TYPES, BASIS, ENTRY_KINDS, ENTRY_STATUS, EMPTY_ENTRY, KNOWLEDGE_CATEGORIES, OFFICIAL, tagsOf } from './model.js';

export const knowledgeChanges = {
  saveEntry(data, record, opened) {
    checkFresh(data, 'knowledge', record, opened);
    const next = links({ ...record, title: record.title.trim(), tags: tagsOf(record).join(', ') }, [['sourceUrl', 'link to the source']]);
    if (!next.title) throw new Error('Give it a title.');
    if (!KNOWLEDGE_CATEGORIES.includes(next.category) || !ENTRY_KINDS.includes(next.kind) || !ENTRY_STATUS.includes(next.status)) throw new Error('Choose the category, whose word it is and its status.');
    if (next.basis && !BASIS.includes(next.basis)) throw new Error('Choose how sure it is.');
    if (next.kind === OFFICIAL && next.basis && next.basis !== BASIS[1]) throw new Error('Only an explicit company instruction can be an official policy.');
    dates(next, [['reviewOn', 'review date']]);
    const sourced = next.source.trim() || next.sourceUrl;
    if (next.kind === OFFICIAL && !sourced) throw new Error('An official policy needs its source: who said it, or the document it’s in.');
    if (next.status === 'Verified' && !sourced) throw new Error('Write where you checked it before marking it as verified.');
    if (next.status === 'Verified' && opened?.status !== 'Verified') next.checkedOn = today();
    return put(data, 'knowledge', next);
  },
  patchEntry: (data, id, patch) => put(data, 'knowledge', { ...find(data, 'knowledge', id), ...patch }),
  deleteEntry(data, id) {
    data.knowledge = data.knowledge.filter((e) => e.id !== id);
    return true;
  },
  /** Only the ones that aren't there yet. Returns how many were added. */
  addEntries(data, entries) {
    const fresh = entries.filter((e) => !data.knowledge.some((x) => x.id === e.id));
    for (const e of fresh) put(data, 'knowledge', { ...EMPTY_ENTRY, ...e });
    return fresh.length;
  },

  saveDocument(data, record, opened) {
    checkFresh(data, 'documents', record, opened);
    const next = links({ ...record, title: record.title.trim(), place: record.place.trim() }, [['link', 'link']]);
    if (!next.title) throw new Error('Give it a name.');
    if (!ALL_TYPES.includes(next.type)) throw new Error('Choose what it is.');
    dates(next, [['date', 'date'], ['verifiedOn', 'day you checked it']]);
    if (!next.link && !next.place && !next.content) throw new Error('Add its link, or where it’s saved.');
    return put(data, 'documents', next);
  },
  addPack: pack,
  patchDocument: (data, id, patch) => put(data, 'documents', { ...find(data, 'documents', id), ...patch }),
  deleteDocument(data, id) {
    data.documents = data.documents.filter((d) => d.id !== id);
    return true;
  },
};
