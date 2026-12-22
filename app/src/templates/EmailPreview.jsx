// An email as Gmail will show it: links on their words, filled-in blanks marked.
import { splitTemplate } from '../prompts/variables.js';
import { emailParts } from './links.js';

export default function EmailPreview({ text, values, info }) {
  const fill = (piece) =>
    splitTemplate(piece, values).map((p, i) =>
      p.text !== undefined ? (
        p.text
      ) : (
        <mark key={i} className={p.value === undefined ? 'blank' : info[p.name]?.sensitive ? 'private' : 'filled'}>
          {p.value ?? p.raw}
        </mark>
      ),
    );
  const address = (url) => splitTemplate(url, values).map((p) => p.text ?? p.value ?? '').join('');
  return emailParts(text).map((part, i) => {
    if (part.text !== undefined) return <span key={i}>{fill(part.text)}</span>;
    if (part.bold) return <b key={i}>{fill(part.bold)}</b>;
    const url = address(part.url);
    return url.startsWith('https://') ? (
      <a key={i} href={url} title={url} target="_blank" rel="noreferrer">
        {part.label ? fill(part.label) : url}
      </a>
    ) : (
      <span key={i}>
        {part.label} ({fill(part.url)})
      </span>
    );
  });
}
