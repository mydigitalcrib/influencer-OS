// Looks inside one file before anything is saved: what's new, what would change (old → new), and what can't be used.
import { useMemo, useState } from 'react';
import { FileUp } from 'lucide-react';
import ContactImport from '../crm/ContactImport.jsx';
import { plural } from '../data.js';
import { Window, ask, shortDate } from '../ui.jsx';
import { fileDone } from './folder.js';
import { picksFrom, planFile } from './plan.js';
import { asCsv, hashOf, readFile } from './read.js';
import { countsText, importedBefore } from './store.js';
import { TYPES, guessType, typeById } from './types.js';

const ROWS = 25;
const short = (text) => (text.length > 220 ? `${text.slice(0, 220)}…` : text);

function Fields({ item, fields, ticks = {}, disabled, onTick }) {
  return (
    <ul className="importFields">
      {fields.map((f) => (
        <li key={f.key}>
          {f.fixed ? (
            <span>
              <b>{f.label}</b> {short(f.to)}
            </span>
          ) : (
            <label className="checkRow">
              <input type="checkbox" disabled={disabled} checked={ticks[f.key] ?? f.on} aria-label={`${item.title}: ${f.label}`} onChange={(e) => onTick({ ...ticks, [f.key]: e.target.checked })} />
              <span>
                <b>{f.label}</b> {f.from && <s>{short(f.from)}</s>} {f.from && '→ '}
                {short(f.to)}
                {f.careful && <small className="warnText">Tick it only if it really happened</small>}
              </span>
            </label>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * file: { name, text, waiting } - waiting is the file in the import folder, if it came from there.
 * start: { type, automationId } when they're already known.
 */
export default function ImportReview({ file, start = {}, data, crm, notify, onSaved, onClose }) {
  const table = useMemo(() => readFile(file.name, file.text), [file]);
  const hash = useMemo(() => hashOf(file.text), [file]);
  const guess = useMemo(() => guessType(table, file.waiting?.folder || start.type), [table]);
  const [typeId, setTypeId] = useState(guess.type);
  const [automationId, setAutomationId] = useState(start.automationId || '');
  const [answers, setAnswers] = useState({});
  const [more, setMore] = useState({});
  const [moveIt, setMoveIt] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);

  const type = typeById(typeId);
  const readable = !table.error && type;
  const plan = useMemo(() => (readable && !type.ownWindow && !done ? planFile(type, table, data) : { items: [], ignored: [], problem: '' }), [readable, type, table, data, done]);
  const picks = useMemo(() => picksFrom(plan.items, answers), [plan, answers]);
  const before = importedBefore(hash, crm.imports);
  const of = (kind) => plan.items.filter((item) => item.kind === kind);
  const adding = picks.filter((p) => !p.id).length;
  const left = plan.items.filter((item) => item.kind === 'error' || (item.kind === 'review' && !answers[item.key]?.as)).map(({ title, why, line }) => ({ title, why: [line && `Line ${line}`, why].filter(Boolean).join(': ') }));
  const answer = (item, patch) => setAnswers((all) => ({ ...all, [item.key]: { ...all[item.key], ...patch } }));

  async function moveAway(counts) {
    try {
      await fileDone(file.waiting, counts);
      return 'The file is now in “processed”.';
    } catch (err) {
      return `The file stayed in its folder. ${err.message}`;
    }
  }
  async function save() {
    setBusy(true);
    setError('');
    try {
      const record = await crm.importFile({ type: typeId, file: { name: file.name, hash }, picks, left, automationId });
      await onSaved();
      const moved = file.waiting && moveIt ? await moveAway({ added: record.added, updated: record.updated, left: record.missed }) : '';
      if (record.failed.length) return setDone({ record, moved });
      notify([`${countsText(record)}.`, moved].filter(Boolean).join(' '), 6000);
      return onClose(true);
    } catch (err) {
      setError(err.message);
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  if (type?.ownWindow && !table.error)
    return (
      <ContactImport
        file={{ name: file.name, text: asCsv(table), hash }}
        crm={crm}
        notify={notify}
        automationId={automationId}
        onSaved={async (counts) => {
          await onSaved();
          if (file.waiting && (await ask({ title: 'Move the file to “processed”?', body: <p>It’s imported. Moving it keeps the folder clear; nothing is deleted.</p>, cancel: 'Leave it there', actions: [{ value: 'yes', label: 'Move it', tone: 'primary' }] }))) notify(await moveAway({ ...counts, left: 0 }), 6000);
        }}
        onClose={() => onClose(true)}
      />
    );

  const group = (key, title, row, { help, open = false } = {}) => {
    const items = of(key);
    return (
      items.length > 0 && (
        <details className="importGroup" open={open}>
          <summary>
            <b>{title(items.length)}</b>
          </summary>
          {help && <p className="help">{help}</p>}
          <ul>
            {items.slice(0, more[key] || ROWS).map((item) => (
              <li key={item.key}>{row(item)}</li>
            ))}
          </ul>
          {items.length > (more[key] || ROWS) && (
            <button type="button" className="textButton" onClick={() => setMore({ ...more, [key]: (more[key] || ROWS) + 200 })}>
              Show more of {items.length}
            </button>
          )}
        </details>
      )
    );
  };
  const who = (item) => (
    <span>
      <b>{item.title}</b>
      <small>{[item.detail, item.why && (item.kind === 'update' ? `Found by: ${item.why}` : item.why)].filter(Boolean).join(' · ')}</small>
    </span>
  );
  const notes = (item) =>
    item.notes.map((text) => (
      <small className="warnText" key={text}>
        {text}
      </small>
    ));
  const included = (item) => {
    const state = answers[item.key] || {};
    return (
      <>
        <label className="checkRow">
          <input type="checkbox" checked={!state.off} onChange={(e) => answer(item, { off: !e.target.checked })} />
          {who(item)}
        </label>
        <Fields item={item} fields={item.fields} ticks={state.ticks} disabled={state.off} onTick={(ticks) => answer(item, { ticks })} />
        {notes(item)}
      </>
    );
  };
  const decide = (item) => {
    const { as, ticks } = answers[item.key] || {};
    return (
      <>
        <div className="brandChoice">
          {who(item)}
          <select aria-label={`What to do with ${item.title}`} value={as || ''} onChange={(e) => answer(item, { as: e.target.value, ticks: {} })}>
            <option value="">Don’t import it</option>
            {item.like && item.sameFields.length > 0 && <option value="same">It’s the same: update {item.likeTitle}</option>}
            <option value="new">Add it as a new one</option>
          </select>
        </div>
        {as && <Fields item={item} fields={as === 'same' ? item.sameFields : item.fields} ticks={ticks} onTick={(next) => answer(item, { ticks: next })} />}
        {notes(item)}
      </>
    );
  };
  const broken = (item) => (
    <>
      <span>
        <b>{item.title}</b>
        <small>{[item.line && `Line ${item.line}`, item.why].filter(Boolean).join(': ')}</small>
      </span>
      {notes(item)}
    </>
  );

  return (
    <Window
      className="wide contactImport"
      eyebrow="IMPORT A FILE"
      title={file.name}
      onClose={() => !busy && onClose(!!done)}
      footer={
        done || !readable || plan.problem ? (
          <button type="button" className={done ? 'primary' : ''} onClick={() => onClose(!!done)}>
            Close
          </button>
        ) : (
          <>
            {error && (
              <span role="alert" className="saveError">
                {error}
              </span>
            )}
            <button type="button" disabled={busy} onClick={() => onClose()}>
              Cancel
            </button>
            <button type="button" className="primary" disabled={busy || !picks.length} onClick={save}>
              <FileUp size={15} />
              {busy ? 'Importing…' : picks.length ? ['Import', adding && `add ${adding}`, picks.length > adding && `update ${picks.length - adding}`].filter(Boolean).join(' · ') : 'Nothing to import'}
            </button>
          </>
        )
      }
    >
      {done ? (
        <>
          <p>
            <b>{countsText(done.record)}.</b> {done.moved}
          </p>
          <p>These weren’t saved completely. Everything else was:</p>
          <ul className="recordList">
            {done.record.failed.map((f, i) => (
              <li key={i}>
                <div>
                  <b>{f.title}</b>
                  <small>{f.why}</small>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : table.error ? (
        <p>{table.error}</p>
      ) : (
        <>
          <div className="formgrid importAsk">
            <label>
              What’s in this file
              <select
                value={typeId}
                onChange={(e) => {
                  setTypeId(e.target.value);
                  setAnswers({});
                  setError('');
                }}
              >
                {!typeId && <option value="">Choose…</option>}
                {TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Made by
              <select value={automationId} onChange={(e) => setAutomationId(e.target.value)}>
                <option value="">Not one of my automations</option>
                {crm.automations.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {automationId && <p className="help">Importing it also notes that this automation ran.</p>}
          {before && (
            <p className="warnText">
              You already imported this same file on {shortDate(before.at)} ({countsText(before)}).
            </p>
          )}
          {table.warning && <p className="warnText">{table.warning}</p>}
          {!typeId && <p>It isn’t clear what this file is about. Choose it above.</p>}
          {typeId && !guess.sure && typeId === guess.type && <p className="help">This is a guess from its columns. Check that it’s right.</p>}
          {plan.problem && <p className="stopText">{plan.problem}</p>}
          {readable && !plan.problem && (
            <>
              <p className="help">Nothing is saved until you click Import. Blank cells never erase anything, and what you already wrote only changes if it’s ticked.</p>
              {group('review', (n) => `${n} to decide`, decide, { open: true, help: 'These look like something you already have. Nothing happens with them unless you choose.' })}
              {group('update', (n) => `${n} to update`, included, { open: true, help: 'Ticked: details that were empty, or that go out of date. The rest differ from what you have, so you decide.' })}
              {group('new', (n) => `${n} new`, included, { open: true })}
              {group('error', (n) => `${n} can’t be imported`, broken, { open: true, help: 'Correct the file and open it again: what’s already imported won’t be repeated.' })}
              {group('skip', () => 'Left out', who)}
              {of('same').length > 0 && (
                <p className="help">
                  {plural(
                    of('same').reduce((sum, item) => sum + (item.count || 1), 0),
                    type.one,
                  )}{' '}
                  already up to date.
                </p>
              )}
              {plan.ignored.length > 0 && (
                <p className="help">
                  Columns that aren’t used: {plan.ignored.slice(0, 12).join(', ')}
                  {plan.ignored.length > 12 ? '…' : ''}.
                </p>
              )}
              {file.waiting && (
                <label className="checkRow">
                  <input type="checkbox" checked={moveIt} onChange={(e) => setMoveIt(e.target.checked)} />
                  Move the file to “processed” afterwards
                </label>
              )}
            </>
          )}
        </>
      )}
    </Window>
  );
}
