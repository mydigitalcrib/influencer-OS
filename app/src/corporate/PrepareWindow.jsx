// "Prepare for Orvane OS": her saved details in the order of the company's form, to copy one by one. Nothing is sent.
import { useState } from 'react';
import { Check, ClipboardCopy, Copy, Settings2 } from 'lucide-react';
import { plural, today } from '../data.js';
import { OutLink } from '../talent/parts.jsx';
import { Window } from '../ui.jsx';
import { DEFAULT_FIELDS, NEEDS, SOURCES, asNotes, fieldsFor, prepare } from './forms.js';
import { corporateSettings, recordUrl } from './model.js';
import { confirmUpdated } from './UpdateCenter.jsx';
import { EMPTY_UPDATE, recordOf } from './updates.js';

export default function PrepareWindow({ record, crm, creators, notify, copy, onClose }) {
  const [editing, setEditing] = useState(false);
  const [done, setDone] = useState({});
  const data = { ...crm, creators };
  // From an update, or straight from a creator or deal.
  const update = record.update || { ...EMPTY_UPDATE, kind: record.kind, recordId: record.recordId, name: record.name, action: `Enter or update this ${record.kind}`, createdOn: today() };
  const about = recordOf(update, data);
  if (!about) return null;
  // The status this update is about, when nothing is noted yet.
  const next = { talks: 'In conversation', signed: 'Represented', partnered: 'Partnered' }[update.rule];
  const rows = prepare(update.kind, about, data).map((r) => (r.from === 'status' && next ? { ...r, value: next } : r));
  const missing = rows.filter((r) => r.missing);
  const sections = [...new Set(rows.map((r) => r.section))];
  const url = update.kind === 'creator' ? recordUrl(about, crm.settings) : corporateSettings(crm.settings).osUrl;
  async function copyRow(r) {
    if (await copy(r.value, `${r.field} copied`)) setDone((d) => ({ ...d, [r.key]: true }));
  }
  return (
    <Window
      eyebrow="PREPARE FOR ORVANE OS"
      title={update.name}
      className="recordWindow crmWindow"
      onClose={onClose}
      headActions={
        <button type="button" className="icon" title="Change the fields" aria-label="Change the fields" onClick={() => setEditing(!editing)}>
          <Settings2 size={17} />
        </button>
      }
      footer={
        <>
          <button type="button" onClick={onClose}>
            Save for later
          </button>
          <button type="button" className="primary" onClick={async () => (await confirmUpdated(update, crm, notify)) && onClose()}>
            I updated it there <Check size={16} />
          </button>
        </>
      }
    >
      {editing ? (
        <Mapping kind={update.kind} crm={crm} notify={notify} onDone={() => setEditing(false)} />
      ) : (
        <>
          <p className="help">{update.action}. The details are in the order of the company’s form. Private notes, minimum rates and commissions are never included.</p>
          {missing.length > 0 && (
            <div className="gate check" role="status">
              <div>
                <b>{plural(missing.length, 'detail')} missing</b>
                <p>{missing.map((r) => r.field).join(', ')}. Add them to the saved record first.</p>
              </div>
            </div>
          )}
          <div className="deskActions">
            <button type="button" onClick={() => copy(asNotes(rows), 'All the details copied')}>
              <ClipboardCopy size={14} /> Copy everything as notes
            </button>
            <OutLink href={url}>Open Orvane OS</OutLink>
          </div>
          {sections.map((section) => (
            <section key={section} className="prepSection">
              <h3>{section}</h3>
              <ul className="prepList">
                {rows
                  .filter((r) => r.section === section)
                  .map((r) => (
                    <li key={r.key} className={r.missing ? 'missing' : done[r.key] ? 'copied' : ''}>
                      <div>
                        <small>
                          {r.field} · {NEEDS[r.needs]}
                        </small>
                        <b>{r.value || (r.from ? 'Empty here' : 'Type it there')}</b>
                        {r.help && <small>{r.help}</small>}
                      </div>
                      {r.value && (
                        <button type="button" className="icon" aria-label={`Copy ${r.field}`} title="Copy" onClick={() => copyRow(r)}>
                          {done[r.key] ? <Check size={15} /> : <Copy size={15} />}
                        </button>
                      )}
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </Window>
  );
}

/** Which of her details goes in which field of the company's form, for when the form changes. */
function Mapping({ kind, crm, notify, onDone }) {
  const [rows, setRows] = useState(() => fieldsFor(kind, crm.settings));
  const [error, setError] = useState('');
  const set = (i, patch) => setRows(rows.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  async function save(fields, message) {
    try {
      await crm.saveCorporateSettings({ fields: { ...crm.settings?.corporate?.fields, [kind]: fields } });
      notify(message);
      onDone();
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <div className="mapping">
      <p className="help">The fields of the company’s form, in its order, and which of your details goes in each. Change them when the form changes.</p>
      {rows.map((r, i) => (
        <details key={r.key} className="moreDetails">
          <summary>
            {r.field || 'New field'} <small>{r.from ? `← ${SOURCES[kind][r.from][0]}` : 'typed there'}</small>
          </summary>
          <div className="formgrid">
            <label>
              Name in Orvane OS
              <input value={r.field} onChange={(e) => set(i, { field: e.target.value })} />
            </label>
            <label>
              Your detail
              <select value={r.from} onChange={(e) => set(i, { from: e.target.value })}>
                <option value="">None: I type it there</option>
                {Object.entries(SOURCES[kind]).map(([id, [label]]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Required?
              <select value={r.needs} onChange={(e) => set(i, { needs: e.target.value })}>
                {Object.entries(NEEDS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Section
              <input value={r.section} onChange={(e) => set(i, { section: e.target.value })} />
            </label>
            <label className="full">
              Format or options
              <input value={r.help} onChange={(e) => set(i, { help: e.target.value })} />
            </label>
            <label>
              Source
              <input value={r.source} onChange={(e) => set(i, { source: e.target.value })} />
            </label>
            <label>
              Last checked
              <input type="date" value={r.verifiedOn} onChange={(e) => set(i, { verifiedOn: e.target.value })} />
            </label>
          </div>
          <div className="deskActions">
            <button type="button" disabled={!i} onClick={() => setRows(rows.map((x, n) => (n === i - 1 ? r : n === i ? rows[i - 1] : x)))}>
              Move up
            </button>
            <button type="button" onClick={() => setRows(rows.filter((_, n) => n !== i))}>
              Remove
            </button>
          </div>
        </details>
      ))}
      {error && (
        <p className="saveError" role="alert">
          {error}
        </p>
      )}
      <div className="questionActions">
        <button type="button" onClick={() => setRows([...rows, { key: crypto.randomUUID(), field: '', from: '', needs: 'unknown', section: rows.at(-1)?.section || '', source: '', help: '', options: '', verifiedOn: today() }])}>
          Add a field
        </button>
        <button type="button" onClick={() => save(DEFAULT_FIELDS[kind], 'Back to the example fields')}>
          Use the example fields
        </button>
        <button type="button" className="primary" onClick={() => save(rows, 'Fields saved')}>
          Save fields
        </button>
      </div>
    </div>
  );
}
