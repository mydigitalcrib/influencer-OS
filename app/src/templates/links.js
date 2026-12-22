// Links and bold inside an email. A template writes them as [words](https://…) and **words**; copied, Gmail gets real
// links and bold, and anywhere that only takes plain text gets "words (https://…)". Nothing is sent from here.

// The address can still be a blank: {{deckLink}}, or [signing deck] once a creator's message is filled in.
const ADDRESS = String.raw`https:\/\/[^\s()<>"]+|\{\{\s*[A-Za-z][\w.-]*\s*\}\}|\[[^\]\n]+\]`;
const PARTS = new RegExp(String.raw`\[([^[\]\n]+)\]\((${ADDRESS})\)|\*\*([^*\n]+)\*\*|(https:\/\/[^\s<>"{}]*[^\s<>"{}.,;:!?)\]'”’])`, 'g');

/** The pieces of an email, in order: { text } | { bold } | { label, url } (no label for an address written out). */
export function emailParts(text) {
  const parts = [];
  const all = String(text || '');
  let last = 0;
  for (const match of all.matchAll(PARTS)) {
    if (match.index > last) parts.push({ text: all.slice(last, match.index) });
    const [, label, url, bold, address] = match;
    parts.push(bold ? { bold } : address ? { url: address } : { label, url });
    last = match.index + match[0].length;
  }
  if (last < all.length) parts.push({ text: all.slice(last) });
  return parts;
}

/** Without any marks: "words (https://…)". */
export const toPlain = (text) => emailParts(text).map((p) => p.text ?? p.bold ?? (p.label ? `${p.label} (${p.url})` : p.url)).join('');
/** Only the words, to read it on a card. */
export const toWords = (text) => emailParts(text).map((p) => p.text ?? p.bold ?? p.label ?? p.url).join('');

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escape = (text) => text.replace(/[&<>"]/g, (c) => ESCAPES[c]);
const asLink = ({ label, url }) => (url.startsWith('https://') ? `<a href="${escape(url)}">${escape(label || url)}</a>` : escape(`${label} (${url})`));
/** What Gmail receives: one line per <div>, like the ones it writes itself. */
export function toHtml(text) {
  const html = emailParts(text).map((p) => (p.text !== undefined ? escape(p.text) : p.bold ? `<b>${escape(p.bold)}</b>` : asLink(p))).join('');
  return html.split('\n').map((line) => `<div>${line.trim() ? line : '<br>'}</div>`).join('');
}

/** Puts an email on the clipboard, with its links when the browser can. */
export async function writeEmail(text, clipboard = navigator.clipboard, Item = globalThis.ClipboardItem) {
  const plain = toPlain(text);
  if (Item && clipboard.write) {
    try {
      return await clipboard.write([new Item({ 'text/html': new Blob([toHtml(text)], { type: 'text/html' }), 'text/plain': new Blob([plain], { type: 'text/plain' }) })]);
    } catch {
      // Plain text still works below.
    }
  }
  return clipboard.writeText(plain);
}
