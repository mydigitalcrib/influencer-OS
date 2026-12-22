// A small Markdown preview. It builds page elements directly (never raw HTML), so a pasted prompt can't run anything.
import { Fragment } from 'react';

const INLINE = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\*[^*\s][^*\n]*\*)|(\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))|(\{\{\s*[A-Za-z][\w.-]*\s*\}\})|(https?:\/\/[^\s<>{}]*[^\s<>{}.,;:!?)\]'"”’])/g;

function inline(text) {
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const [whole, code, bold, italic, link, variable, address] = match;
    const key = match.index;
    if (code) parts.push(<code key={key}>{code.slice(1, -1)}</code>);
    else if (bold) parts.push(<strong key={key}>{inline(bold.slice(2, -2))}</strong>);
    else if (italic) parts.push(<em key={key}>{italic.slice(1, -1)}</em>);
    else if (link) {
      const [, label, url] = link.match(/^\[(.+)\]\((.+)\)$/);
      parts.push(
        <a key={key} href={url} target="_blank" rel="noreferrer">
          {label}
        </a>,
      );
    } else if (address)
      parts.push(
        <a key={key} href={address} target="_blank" rel="noreferrer">
          {address}
        </a>,
      );
    else parts.push(<mark key={key} className="variable">{variable}</mark>);
    last = match.index + whole.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

const LIST = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const ROW = /^\s*\|.*\|\s*$/;
const cells = (line) => line.trim().slice(1, -1).split('|').map((cell) => cell.trim());
const startsBlock = (line) => !line.trim() || /^(#{1,6}\s|>\s?|```|~~~)/.test(line) || /^\s*([-*_])(\s*\1){2,}\s*$/.test(line) || LIST.test(line) || ROW.test(line);

function blocks(source) {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const key = i;
    const fence = line.match(/^\s*(```|~~~)/);
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (!line.trim()) i++;
    else if (fence) {
      const code = [];
      for (i++; i < lines.length && !lines[i].trim().startsWith(fence[1]); i++) code.push(lines[i]);
      i++;
      out.push(<pre key={key}>{code.join('\n')}</pre>);
    } else if (heading) {
      const Tag = `h${Math.min(6, heading[1].length + 2)}`; // the window already has its own title
      out.push(<Tag key={key}>{inline(heading[2])}</Tag>);
      i++;
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      out.push(<hr key={key} />);
      i++;
    } else if (/^>/.test(line)) {
      const quote = [];
      for (; i < lines.length && /^>/.test(lines[i]); i++) quote.push(lines[i].replace(/^>\s?/, ''));
      out.push(<blockquote key={key}>{blocks(quote.join('\n'))}</blockquote>);
    } else if (ROW.test(line) && /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[i + 1] || '') && (lines[i + 1] || '').includes('-')) {
      const head = cells(line);
      const rows = [];
      for (i += 2; i < lines.length && ROW.test(lines[i]); i++) rows.push(cells(lines[i]));
      out.push(
        <div className="mdTable" key={key}>
          <table>
            <thead>
              <tr>{head.map((cell, c) => <th key={c}>{inline(cell)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r}>{head.map((_, c) => <td key={c}>{inline(row[c] || '')}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (LIST.test(line)) {
      const items = [];
      for (; i < lines.length; i++) {
        const item = lines[i].match(LIST);
        if (item) items.push({ depth: Math.min(5, Math.floor(item[1].replace(/\t/g, '  ').length / 2)), mark: /\d/.test(item[2]) ? item[2] : '•', text: item[3] });
        else if (lines[i].trim() && /^\s+/.test(lines[i])) items.at(-1).text += ` ${lines[i].trim()}`;
        else break;
      }
      out.push(
        <ul key={key}>
          {items.map((item, n) => (
            <li key={n} style={{ marginLeft: item.depth * 18 }}>
              <i>{item.mark}</i>
              <span>{inline(item.text)}</span>
            </li>
          ))}
        </ul>,
      );
    } else {
      const text = [line];
      for (i++; i < lines.length && !startsBlock(lines[i]); i++) text.push(lines[i]);
      out.push(
        <p key={key}>
          {text.map((part, n) => (
            <Fragment key={n}>
              {n > 0 && <br />}
              {inline(part)}
            </Fragment>
          ))}
        </p>,
      );
    }
  }
  return out;
}

export default function Markdown({ text }) {
  return <div className="markdown">{text.trim() ? blocks(text) : <p className="help">Nothing to preview yet.</p>}</div>;
}
