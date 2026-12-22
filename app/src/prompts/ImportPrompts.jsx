import { useRef, useState } from 'react';
import { FileUp } from 'lucide-react';
import { plural } from '../data.js';
import { Window } from '../ui.jsx';
import { planPromptImport } from './model.js';

const STATUS = { new: 'New', same: 'Already here', changed: 'Same name, different text' };
const CHOICES = {
  new: [['copy', 'Add'], ['skip', 'Skip']],
  same: [['skip', 'Skip'], ['copy', 'Add another copy']],
  changed: [['copy', 'Add as a separate prompt'], ['update', 'Save as a new version of it'], ['skip', 'Skip']],
};

/** Reads TXT, Markdown or JSON files, shows what's in them, and adds only what's confirmed. */
export default function ImportPrompts({ lib, notify, onClose }) {
  const [plan, setPlan] = useState(null);
  const [choices, setChoices] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef(null);

  async function read(files) {
    setError('');
    try {
      const texts = await Promise.all([...files].map(async (file) => ({ name: file.name, text: await file.text() })));
      const next = planPromptImport(texts, lib.prompts, lib.promptCategories);
      setPlan(next);
      setChoices(Object.fromEntries(next.items.map((item) => [item.key, CHOICES[item.status][0][0]])));
    } catch {
      setError('Those files couldn’t be read. Try again.');
    }
  }
  const count = plan ? plan.items.filter((item) => choices[item.key] !== 'skip').length : 0;

  async function apply() {
    setBusy(true);
    setError('');
    try {
      const { added, updated } = await lib.importPrompts(plan.items.map((item) => ({ ...item, choice: choices[item.key] })));
      notify([added && `${plural(added, 'prompt')} added`, updated && `${plural(updated, 'prompt')} updated`].filter(Boolean).join(' · '));
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Window
      eyebrow="PROMPT LIBRARY"
      title="Import prompts"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="primary" disabled={busy || !count} onClick={apply}>
            {busy ? 'Importing…' : count ? `Import ${plural(count, 'prompt')}` : 'Import'}
          </button>
        </>
      }
    >
      <button
        type="button"
        className="dropFiles"
        onClick={() => input.current.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer.files.length) read(e.dataTransfer.files);
        }}
      >
        <FileUp size={20} />
        <b>{plan ? 'Choose other files' : 'Choose files or drop them here'}</b>
        <span>Text (.txt), Markdown (.md) or JSON (.json). Nothing is saved until you confirm.</span>
      </button>
      <input
        ref={input}
        hidden
        multiple
        type="file"
        accept=".txt,.md,.markdown,.json"
        onChange={(e) => {
          if (e.target.files.length) read(e.target.files);
          e.target.value = '';
        }}
      />
      {error && <p className="error">{error}</p>}
      {plan?.errors.length > 0 && (
        <div className="error importErrors" role="alert">
          <b>{plan.items.length ? 'Some files or prompts can’t be imported:' : 'Nothing to import:'}</b>
          <ul>
            {plan.errors.slice(0, 8).map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
          {plan.errors.length > 8 && <p>…and {plan.errors.length - 8} more.</p>}
        </div>
      )}
      {plan?.items.map((item) => (
        <div key={item.key} className="importItem">
          <div>
            <b>{item.content.title}</b>
            <small>
              {STATUS[item.status]} · {item.content.tool} · {item.content.category || 'General Prompts'}
              {item.newCategory ? ' (new category)' : ''}
              {item.versions.length ? ` · ${plural(item.versions.length, 'earlier version')}` : ''}
            </small>
          </div>
          <select aria-label={`What to do with ${item.content.title}`} value={choices[item.key]} onChange={(e) => setChoices({ ...choices, [item.key]: e.target.value })}>
            {CHOICES[item.status].map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      ))}
    </Window>
  );
}
