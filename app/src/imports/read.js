// Reads a CSV, JSON, Markdown, TXT or YAML file into rows of text. Files are only ever read as text: nothing in them is
// run, and only the simple shapes described in docs/IMPORT_SCHEMAS.md are understood. No screens, nothing is saved.
import { parseCsv } from '../csv.js';

export const EXTENSIONS = ['csv', 'tsv', 'json', 'md', 'markdown', 'txt', 'yaml', 'yml'];
export const ACCEPT = EXTENSIONS.map((ext) => `.${ext}`).join(',');
export const MAX_FILE = 5 * 1024 * 1024;
const MAX_ROWS = 5000;

export const squash = (text) => String(text).normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');
export const extensionOf = (name) => String(name).toLowerCase().split('.').at(-1);

/** A short fingerprint, to notice the same file twice (not for security). */
export function hashOf(text) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    a = Math.imul(a ^ ch, 2654435761);
    b = Math.imul(b ^ ch, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `${(b >>> 0).toString(16).padStart(8, '0')}${(a >>> 0).toString(16).padStart(8, '0')}`;
}

/** A value as text: lists become "a, b"; anything deeper can't be shown in one box, so it's left out. */
function asText(value) {
  if (value == null) return '';
  if (Array.isArray(value)) return value.every((x) => x == null || typeof x !== 'object') ? value.map(asText).filter(Boolean).join(', ') : '';
  return typeof value === 'object' ? '' : String(value).trim();
}
const row = (line, pairs) => ({ line, values: new Map(pairs.map(([key, value]) => [String(key).trim(), asText(value)]).filter(([key]) => key)) });

// ---- CSV ----

function readCsv(text) {
  const first = text.split(/\r?\n/, 1)[0];
  const count = (mark) => first.split(mark).length;
  const mark = [',', ';', '\t'].sort((a, b) => count(b) - count(a))[0];
  const [headers = [], ...rows] = parseCsv(text, mark);
  return { rows: rows.map((cells, i) => row(i + 2, headers.map((header, col) => [header, cells[col]]))) };
}

// ---- JSON ----

const LISTS = ['records', 'items', 'rows', 'data'];
function readJson(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This isn’t valid JSON. Ask the tool that made it for the file again, or for a CSV.');
  }
  const list = Array.isArray(data) ? data : LISTS.map((key) => data?.[key]).find(Array.isArray) || (data && typeof data === 'object' ? [data] : []);
  if (data?.app === 'influencer-os' || data?.schemaVersion) throw new Error('This is a workspace backup, so it can’t be imported here. Use Backup & restore.');
  return { type: asText(data?.type), rows: list.map((item, i) => row(i + 1, item && typeof item === 'object' && !Array.isArray(item) ? Object.entries(item) : [])) };
}

// ---- YAML: a list of records with "key: value" lines ----

const YAML_KEY = /^("[^"]+"|'[^']+'|[^\s:#'"[\]{}&*!|>%@`-][^:#]*?|-?[A-Za-z][^:#]*?)\s*:(?:\s+(.*))?$/;
function scalar(raw, line) {
  let text = raw.trim();
  if (/^["']/.test(text)) {
    const quote = text[0];
    const end = quote === '"' ? text.match(/^"((?:[^"\\]|\\.)*)"\s*(?:#.*)?$/) : text.match(/^'((?:[^']|'')*)'\s*(?:#.*)?$/);
    if (!end) throw new Error(`Line ${line}: the quotes aren’t closed.`);
    return quote === '"' ? end[1].replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\(.)/g, '$1') : end[1].replaceAll("''", "'");
  }
  text = text.replace(/\s+#.*$/, '');
  if (/^[&*!{]/.test(text)) throw new Error(`Line ${line}: only simple values are understood in YAML. Put “${text.slice(0, 20)}” between quotes.`);
  if (/^\[.*\]$/.test(text)) return text.slice(1, -1).split(',').map((item) => item.trim().replace(/^(["'])(.*)\1$/, '$2')).filter(Boolean).join(', ');
  return ['~', 'null'].includes(text) ? '' : text;
}

/** { top: [[key, value]], records: [{ line, pairs }] } */
function parseYaml(text, offset = 0) {
  const lines = text.split(/\r?\n/);
  const top = [];
  const records = [];
  let current = null; // the record being read
  let itemIndent = -1;
  let waiting = null; // a key whose value comes on the next lines: { pair, indent }
  const indentOf = (s) => s.match(/^ */)[0].length;
  for (let i = 0; i < lines.length; i++) {
    const at = i + 1 + offset;
    const full = lines[i];
    if (/^\s*(#.*)?$/.test(full) || /^(---|\.\.\.)\s*$/.test(full)) continue;
    if (/^ *\t/.test(full)) throw new Error(`Line ${at}: use spaces, not tabs, at the start of the line.`);
    let indent = indentOf(full);
    let body = full.trim();
    const isItem = /^-(\s|$)/.test(body);
    if (isItem) {
      const inner = body.slice(1).trim();
      const isRecord = YAML_KEY.test(inner) && !/^["'].*["']$/.test(inner);
      if (waiting && indent >= waiting.indent && !isRecord) {
        waiting.pair[1] = [waiting.pair[1], scalar(inner, at)].filter(Boolean).join(', ');
        continue;
      }
      if (!isRecord) throw new Error(`Line ${at}: this list should have “key: value” lines.`);
      if (itemIndent >= 0 && indent > itemIndent) throw new Error(`Line ${at}: records inside other records aren’t understood.`);
      current = { line: at, pairs: [] };
      records.push(current);
      itemIndent = indent;
      indent += body.length - inner.length;
      body = inner;
    }
    const found = body.match(YAML_KEY);
    if (!found) throw new Error(`Line ${at}: expected “key: value”.`);
    const into = current && indent > itemIndent ? current.pairs : top;
    const pair = [found[1].replace(/^(["'])(.*)\1$/, '$2'), ''];
    into.push(pair);
    const value = (found[2] || '').trim();
    waiting = null;
    if (/^[|>][+-]?\d?$/.test(value)) {
      // A block of text: every following line that is further in.
      const block = [];
      while (i + 1 < lines.length && (!lines[i + 1].trim() || indentOf(lines[i + 1]) > indent)) block.push(lines[++i]);
      const margin = Math.min(...block.filter((l) => l.trim()).map(indentOf));
      pair[1] = block.map((l) => l.slice(margin)).join(value[0] === '|' ? '\n' : ' ').trim();
    } else if (!value || value.startsWith('#')) waiting = { pair, indent };
    else pair[1] = scalar(value, at);
  }
  return { top, records };
}
const typeIn = (pairs) => pairs.find(([key]) => squash(key) === 'type')?.[1] || '';
function readYaml(text) {
  const { top, records } = parseYaml(text);
  if (records.length) return { type: typeIn(top), rows: records.map((r) => row(r.line, r.pairs)) };
  return { type: typeIn(top), rows: top.length ? [row(1, top)] : [] };
}

// ---- Markdown: a table, or a header with the details and a text ----

const cellText = (cell) =>
  cell
    .trim()
    .replace(/^\[[^\]]*\]\((https?:[^)\s]+)\)$/, '$1')
    .replace(/^<(https?:[^>]+)>$/, '$1')
    .replace(/^(\*\*|__|`)(.*)\1$/, '$2')
    .replace(/<br\s*\/?>/gi, '\n')
    .replaceAll('\\|', '|');
const cells = (line) => line.trim().replace(/^\|/, '').replace(/(?<!\\)\|\s*$/, '').split(/(?<!\\)\|/).map(cellText);
const isRule = (line) => line?.includes('-') && line.includes('|') && cells(line).every((cell) => /^:?-+:?$/.test(cell));

function readMarkdown(text) {
  const head = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  const top = head ? parseYaml(head[1], 1).top : [];
  const body = head ? text.slice(head[0].length) : text;
  const skipped = head ? head[0].split('\n').length - 1 : 0;
  const lines = body.split(/\r?\n/);
  const rows = [];
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].includes('|') || !isRule(lines[i + 1])) continue;
    const headers = cells(lines[i]);
    for (i += 2; i < lines.length && lines[i].includes('|'); i++) {
      const values = cells(lines[i]);
      rows.push(row(i + 1 + skipped, headers.map((header, col) => [header, values[col]])));
    }
  }
  if (rows.length) return { type: typeIn(top), rows };
  return { type: typeIn(top), rows: top.length > 1 ? [row(1, [...top, ['body', body]])] : [] };
}

// ---- TXT: blocks of "Key: value", with an empty line between records ----

function readText(text) {
  const first = text.split(/\r?\n/, 1)[0];
  if (first.includes('\t') || (!/^[^,;]{1,40}:\s/.test(first) && /[,;]/.test(first) && text.trim().includes('\n'))) return readCsv(text);
  const rows = [];
  let type = '';
  let block = null;
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim() || /^-{3,}$/.test(line.trim())) {
      block = null;
      return;
    }
    const pair = line.match(/^\s*[-*•]?\s*([\p{L}][\p{L}\p{N} ()/%&’'-]{0,40}):(?:\s+(.*)|\s*)$/u);
    if (!pair) {
      if (block) block.pairs.at(-1)[1] += `\n${line.trim()}`;
      return;
    }
    if (!block) {
      block = { line: i + 1, pairs: [] };
      rows.push(block);
    }
    block.pairs.push([pair[1], pair[2] || '']);
  });
  if (rows[0]?.pairs.length === 1 && typeIn(rows[0].pairs)) type = typeIn(rows.shift().pairs);
  return { type, rows: rows.map((r) => row(r.line, r.pairs)) };
}

const READERS = { csv: readCsv, tsv: readCsv, json: readJson, md: readMarkdown, markdown: readMarkdown, txt: readText, yaml: readYaml, yml: readYaml };

/** { headers, rows: [{ line, values: Map(header → text) }], type (what the file says it is), error }. */
export function readFile(name, raw) {
  const nothing = { headers: [], rows: [], type: '' };
  const text = String(raw).replace(/^\uFEFF/, '');
  const reader = READERS[extensionOf(name)];
  if (!reader) return { ...nothing, error: `This kind of file can’t be read. Use ${EXTENSIONS.filter((x) => !['markdown', 'yml', 'tsv'].includes(x)).map((x) => x.toUpperCase()).join(', ')}.` };
  if (text.length > MAX_FILE) return { ...nothing, error: 'This file is too big (over 5 MB). Split it and import the parts.' };
  if (text.includes('\0')) return { ...nothing, error: 'This doesn’t look like a text file. If it’s from Excel, save it as CSV first.' };
  try {
    const { rows, type = '' } = reader(text);
    const full = rows.filter((r) => [...r.values.values()].some(Boolean));
    if (!full.length) return { ...nothing, type, error: 'No records found in this file. Compare it with the template.' };
    if (full.length > MAX_ROWS) return { ...nothing, type, error: `This file has ${full.length.toLocaleString('en-US')} rows. Import up to ${MAX_ROWS.toLocaleString('en-US')} at a time.` };
    return { headers: [...new Set(full.flatMap((r) => [...r.values.keys()]))], rows: full, type, error: '', warning: text.includes('\uFFFD') ? 'Some letters (like ñ or é) couldn’t be read. In Excel, save the file as “CSV UTF-8” and try again.' : '' };
  } catch (err) {
    return { ...nothing, error: err.message };
  }
}

/** The same rows as CSV, for the imports that read CSV. */
export function asCsv({ headers, rows }) {
  const quote = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  return [headers, ...rows.map((r) => headers.map((header) => r.values.get(header)))].map((line) => line.map(quote).join(',')).join('\r\n');
}
