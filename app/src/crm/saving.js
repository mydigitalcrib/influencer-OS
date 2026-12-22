// Small steps shared by everything that saves business records (store.js and campaignStore.js).
import { isDate } from '../calendar.js';
import { putRecords } from '../storage.js';
import { cleanUrl } from './model.js';

const stamp = () => new Date().toISOString();

export const find = (data, name, id) => {
  const item = data[name].find((one) => one.id === id);
  if (!item) throw new Error('This was deleted in another window.');
  return item;
};
/** Stops a save when the record changed in another window since it was opened. */
export const checkFresh = (data, name, record, opened) => {
  if (opened && find(data, name, record.id).updatedAt !== opened.updatedAt)
    throw new Error('This was changed in another window since you opened it. Close it and open it again to see the latest version.');
};
export const put = (data, name, record) => {
  const saved = { ...record, createdAt: record.createdAt || stamp(), updatedAt: stamp() };
  putRecords(data, name, [saved]);
  return saved;
};
export const note = (record, text) => ({ ...record, history: [`${stamp()} | ${text}`, ...(record.history || [])].slice(0, 100) });
export const links = (record, keys) => {
  const next = { ...record };
  for (const [key, label] of keys) {
    const url = cleanUrl(next[key]);
    if (url === null) throw new Error(`The ${label} isn’t a web address.`);
    next[key] = url;
  }
  return next;
};
export const dates = (record, keys) => {
  for (const [key, label] of keys) if (record[key] && !isDate(record[key])) throw new Error(`The ${label} isn’t a valid date.`);
};
