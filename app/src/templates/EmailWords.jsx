import { labelFor } from '../prompts/variables.js';
import { toWords } from './links.js';

/** An email to read on a card: links and bold as plain words, and each blank as a small label instead of {{firstName}}. */
export default function EmailWords({ text }) {
  return toWords(text)
    .split(/\{\{\s*([A-Za-z][\w.-]*)\s*\}\}/)
    .map((part, i) =>
      i % 2 ? (
        <span key={i} className="blank">
          {labelFor(part).toLowerCase()}
        </span>
      ) : (
        part
      ),
    );
}
