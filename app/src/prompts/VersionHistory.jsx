import { useMemo, useState } from 'react';
import { History, RotateCcw } from 'lucide-react';
import { Window } from '../ui.jsx';
import { CONTENT_FIELDS, FIELD_LABELS, categoryName, diffLines, versionsOf } from './model.js';

const when = (iso) => (iso ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'Unknown date');
const CONTEXT = 3;

/** Long stretches without changes fold into one line. */
function fold(lines) {
  const near = lines.map((_, i) => lines.slice(Math.max(0, i - CONTEXT), i + CONTEXT + 1).some((line) => line.type !== 'same'));
  const out = [];
  lines.forEach((line, i) => {
    if (near[i]) out.push(line);
    else if (out.at(-1)?.type === 'fold') out.at(-1).count++;
    else out.push({ type: 'fold', count: 1 });
  });
  return out;
}

/** Earlier versions of a prompt: compare with the current one, or bring one back. */
export default function VersionHistory({ prompt, versions, categories, hasUnsaved, onRestore, onClose }) {
  const list = useMemo(() => versionsOf(versions, prompt.id), [versions, prompt.id]);
  const [pickedId, setPickedId] = useState(list[0]?.id);
  const picked = list.find((item) => item.id === pickedId) || list[0];
  const [busy, setBusy] = useState(false);

  const lines = useMemo(() => (picked ? fold(diffLines(picked.content.body, prompt.body)) : []), [picked, prompt.body]);
  const show = (key, value) =>
    key === 'categoryId' ? categoryName(value, categories) : Array.isArray(value) ? value.join(', ') : typeof value === 'object' && value ? Object.keys(value).join(', ') : String(value ?? '');
  const changed = picked ? CONTENT_FIELDS.filter((key) => key !== 'body' && JSON.stringify(picked.content[key]) !== JSON.stringify(prompt[key])) : [];

  return (
    <Window className="wide" eyebrow="VERSION HISTORY" title={prompt.title} onClose={onClose}>
      {!list.length ? (
        <div className="empty">
          <History size={26} />
          <h3>No earlier versions yet</h3>
          <p>Every time you save a change, the wording from before is kept here.</p>
        </div>
      ) : (
        <div className="twoPanes history2">
          <div className="pane versionList">
            <div className="versionNow">
              <b>Version {prompt.version}</b>
              <span>Current{prompt.versionNote ? ` · ${prompt.versionNote}` : ''}</span>
              <small>{when(prompt.updatedAt)}</small>
            </div>
            {list.map((item) => (
              <button type="button" key={item.id} aria-pressed={item.id === picked.id} onClick={() => setPickedId(item.id)}>
                <b>{item.isVersion ? `Version ${item.version}` : `Version ${item.version}, earlier edit`}</b>
                {item.note && <span>{item.note}</span>}
                <small>{when(item.savedAt)}</small>
              </button>
            ))}
          </div>
          <div className="pane previewPane">
            <div className="paneHead">
              <b>What changed since then</b>
              <button
                type="button"
                disabled={busy || hasUnsaved}
                title={hasUnsaved ? 'Save or discard your edits first' : undefined}
                onClick={async () => {
                  setBusy(true);
                  await onRestore(picked);
                  setBusy(false);
                }}
              >
                <RotateCcw size={14} />
                Restore this version
              </button>
            </div>
            <p className="help">{hasUnsaved ? 'Save or discard your edits before restoring a version.' : 'Restoring makes a new version. The current wording stays in this list.'}</p>
            <div className="diff">
              {lines.every((line) => line.type === 'fold') && <p className="help">The prompt text is the same.</p>}
              {!lines.every((line) => line.type === 'fold') &&
                lines.map((line, i) =>
                  line.type === 'fold' ? (
                    <div key={i} className="diffFold">
                      {line.count} lines without changes
                    </div>
                  ) : (
                    <div key={i} className={`diffLine ${line.type}`}>
                      <i aria-label={line.type === 'same' ? undefined : line.type}>{{ added: '+', removed: '−', same: '' }[line.type]}</i>
                      <span>{line.text || ' '}</span>
                    </div>
                  ),
                )}
            </div>
            {changed.length > 0 && (
              <dl className="fieldChanges">
                {changed.map((key) => (
                  <div key={key}>
                    <dt>{FIELD_LABELS[key]}</dt>
                    <dd>
                      <del>{show(key, picked.content[key]) || 'Empty'}</del> → <ins>{show(key, prompt[key]) || 'Empty'}</ins>
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      )}
    </Window>
  );
}
