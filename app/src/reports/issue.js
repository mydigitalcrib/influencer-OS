// Reads the few details a report needs from an issue file of one of her report sites (src/content/issues/*.yaml).
// Only text is read: nothing in the file is run, and the file itself is never changed. The sites' own check is stricter.
import { isDate } from '../calendar.js';

const bare = (text) => {
  const value = text.trim();
  const quoted = value.match(/^"((?:[^"\\]|\\.)*)"|^'((?:[^']|'')*)'/);
  if (quoted) return quoted[1] !== undefined ? quoted[1].replace(/\\(["\\])/g, '$1') : quoted[2].replaceAll("''", "'");
  return value.replace(/\s+#.*$/, '').trim();
};

/** { details, counts } or throws with a message to show. */
export function readIssue(text) {
  const lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/);
  const top = {}; // "topic: …" at the left edge
  const counts = {}; // how many entries the list `section.key` has
  let section = '';
  let list = '';
  let edge = 0;
  for (const line of lines) {
    if (!line.trim() || /^\s*#/.test(line)) continue;
    const outer = line.match(/^([A-Za-z][\w-]*):(.*)$/);
    if (outer) {
      [, section] = outer;
      list = '';
      top[section] = bare(outer[2]);
      continue;
    }
    const inner = line.match(/^ {2}([A-Za-z][\w-]*):\s*$/);
    if (inner) {
      list = `${section}.${inner[1]}`;
      edge = 0;
      continue;
    }
    if (/^ {2}\S/.test(line) && !/^ {2}- /.test(line)) list = '';
    const dash = list && line.match(/^( +)- /);
    if (dash && (!edge || dash[1].length === edge)) {
      edge = dash[1].length;
      counts[list] = (counts[list] || 0) + 1;
    }
  }
  const number = /^\d+$/.test(top.number || '') ? String(Number(top.number)) : '';
  if (!number || !top.topic) throw new Error('This doesn’t look like an issue of one of your report sites. It needs its number and topic.');
  const date = (value) => (isDate(value) ? value : '');
  return {
    details: {
      issueNumber: number,
      niche: top.topic,
      ...(top.audience ? { audience: top.audience } : {}),
      ...(date(top.start) ? { start: top.start } : {}),
      ...(date(top.end) ? { end: top.end } : {}),
    },
    checks: {
      ...(counts['five.items'] >= 5 && { trends: true }),
      ...(counts['talking.questions'] && { conversations: true }),
      ...(counts['ideas.items'] >= 12 && { ideas: true }),
      ...('sound' in top && { sounds: true }),
      ...('challenge' in top && { challenge: true }),
      ...(counts['originals.groups'] && { sources: true }),
      ...(counts['originals.notes'] && { limits: true }),
    },
    draft: top.draft !== 'false',
    found: [`issue ${number}`, counts['five.items'] && `${counts['five.items']} trends`, counts['ideas.items'] && `${counts['ideas.items']} ideas`].filter(Boolean).join(', '),
  };
}
