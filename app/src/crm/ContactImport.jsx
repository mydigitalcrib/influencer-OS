// Importing a contact file: match the columns, look at what would change, then save. Nothing is saved before the last step.
import { useMemo, useState } from 'react';
import { FileUp } from 'lucide-react';
import { plural } from '../data.js';
import { Window } from '../ui.jsx';
import { FIELDS, applyContacts, guessMapping, planContacts, readTable } from './contactImport.js';
import { contactName } from './model.js';
import { hashOf } from '../imports/read.js';

const ROWS = 30;
const EMAIL_FIELDS = ['email', 'linkedin', 'apolloId'];

export default function ContactImport({ file, crm, notify, automationId = '', onSaved, onClose }) {
  const table = useMemo(() => readTable(file.text), [file]);
  const [mapping, setMapping] = useState(() => guessMapping(table.headers));
  const [step, setStep] = useState('columns');
  const [include, setInclude] = useState({});
  const [brandFor, setBrandFor] = useState({});
  const [createBrands, setCreateBrands] = useState(true);
  const [replace, setReplace] = useState(false);
  const [more, setMore] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const plan = useMemo(() => (step === 'check' ? planContacts(table.rows, mapping, crm) : []), [step, table, mapping, crm.contacts, crm.brands, crm.outreach]);
  const result = useMemo(() => applyContacts(plan, { include, brandFor, createBrands, replace }), [plan, include, brandFor, createBrands, replace]);
  const known = useMemo(() => new Set(crm.contacts.map((c) => c.id)), [crm.contacts]);
  const added = result.contacts.filter((c) => !known.has(c.id)).length;
  const updated = result.contacts.length - added;
  const usable = ['firstName', 'lastName', 'fullName', 'email'].some((key) => mapping[key] !== undefined);
  const of = (kind) => plan.filter((item) => item.kind === kind);
  const unsure = plan.filter((item) => ['new', 'review', 'update'].includes(item.kind) && !item.match.sure && item.match.options.length && !item.existing?.brandId);
  const noted = plan.filter((item) => item.kind !== 'skip' && item.notes.length);
  const contacted = plan.filter((item) => item.contacted).length;

  async function save() {
    setBusy(true);
    setError('');
    try {
      const done = await crm.importContactsFile(result, { file: { name: file.name, hash: file.hash || hashOf(file.text) }, automationId });
      await onSaved?.({ added: done.added, updated: done.updated });
      notify([done.added && `${plural(done.added, 'contact')} added`, done.updated && `${plural(done.updated, 'contact')} updated`, done.brands && `${plural(done.brands, 'brand')} added`].filter(Boolean).join(' · ') || 'Nothing changed', 6000);
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const group = (key, title, items, row, help, open = false) =>
    items.length > 0 && (
      <details className="importGroup" open={open}>
        <summary>
          <b>{title}</b>
        </summary>
        {help && <p className="help">{help}</p>}
        <ul>
          {items.slice(0, more[key] || ROWS).map((item) => (
            <li key={item.row}>{row(item)}</li>
          ))}
        </ul>
        {items.length > (more[key] || ROWS) && (
          <button type="button" className="textButton" onClick={() => setMore({ ...more, [key]: (more[key] || ROWS) + 200 })}>
            Show more of {items.length}
          </button>
        )}
      </details>
    );
  const person = ({ contact }) => (
    <span>
      <b>{contactName(contact)}</b>
      <small>{[contact.jobTitle, contact.company, contact.email].filter(Boolean).join(' · ')}</small>
    </span>
  );
  const tick = (item, normally) => (
    <label className="checkRow">
      <input type="checkbox" checked={include[item.row] ?? normally} onChange={(e) => setInclude({ ...include, [item.row]: e.target.checked })} />
      {person(item)}
    </label>
  );

  return (
    <Window
      className="wide contactImport"
      eyebrow="IMPORT CONTACTS"
      title={file.name}
      onClose={() => !busy && onClose()}
      footer={
        table.error ? (
          <button type="button" onClick={onClose}>
            Close
          </button>
        ) : (
          <>
            {error && (
              <span role="alert" className="saveError">
                {error}
              </span>
            )}
            <button type="button" disabled={busy} onClick={step === 'check' ? () => setStep('columns') : onClose}>
              {step === 'check' ? 'Back' : 'Cancel'}
            </button>
            {step === 'columns' ? (
              <button type="button" className="primary" disabled={!usable} onClick={() => setStep('check')}>
                Check the file
              </button>
            ) : (
              <button type="button" className="primary" disabled={busy || !result.contacts.length} onClick={save}>
                <FileUp size={15} />
                {busy ? 'Importing…' : result.contacts.length ? ['Import', added && `add ${added}`, updated && `update ${updated}`].filter(Boolean).join(' · ') : 'Nothing to import'}
              </button>
            )}
          </>
        )
      }
    >
      {table.error ? (
        <p>{table.error}</p>
      ) : step === 'columns' ? (
        <>
          <p className="help">
            {plural(table.rows.length, 'row')} found. Check that each detail points to the right column. Columns you leave out aren’t imported, and nothing is saved yet.
          </p>
          <div className="mapGrid">
            {Object.entries(FIELDS).map(([key, [label]]) => {
              const sample = mapping[key] !== undefined && table.rows.map((row) => String(row[mapping[key]] || '').trim()).find(Boolean);
              return (
                <label key={key}>
                  {label}
                  <select
                    value={mapping[key] ?? ''}
                    onChange={(e) => {
                      const { [key]: _, ...rest } = mapping;
                      setMapping(e.target.value === '' ? rest : { ...rest, [key]: Number(e.target.value) });
                    }}
                  >
                    <option value="">Not in this file</option>
                    {table.headers.map((header, i) => (
                      <option key={i} value={i}>
                        {header || `Column ${i + 1}`}
                      </option>
                    ))}
                  </select>
                  <small className="help">{sample ? `e.g. ${sample.slice(0, 60)}` : mapping[key] !== undefined ? 'This column is empty' : ' '}</small>
                </label>
              );
            })}
          </div>
          {!usable && <p className="stopText">Choose a column with names or emails.</p>}
          {usable && !EMAIL_FIELDS.some((key) => mapping[key] !== undefined) && <p className="help">Without an email, LinkedIn or Apollo ID, people you already have can only be spotted by name.</p>}
        </>
      ) : (
        <>
          <p className="help">Nothing is saved until you click Import. Blank cells never erase anything, and nobody is contacted.</p>
          {contacted > 0 && <p className="help">You’ve already contacted {contacted} of the people you have in here.</p>}
          {group('new', `${of('new').length} new`, of('new'), (item) => tick(item, true), '', true)}
          {group(
            'review',
            `${of('review').length} to decide`,
            of('review'),
            (item) => (
              <>
                {tick(item, false)}
                <small className="warnText">
                  {item.why}: {[contactName(item.existing), item.existing.jobTitle, item.existing.email].filter(Boolean).join(' · ')}
                </small>
              </>
            ),
            'Tick only the ones who are really a different person.',
            true,
          )}
          {unsure.length > 0 &&
            group(
              'brand',
              `${unsure.length} with an unclear brand`,
              unsure,
              (item) => (
                <div className="brandChoice">
                  {person(item)}
                  <select aria-label={`Brand for ${contactName(item.contact)}`} value={brandFor[item.row] || ''} onChange={(e) => setBrandFor({ ...brandFor, [item.row]: e.target.value })}>
                    <option value="">Decide later</option>
                    {item.match.options.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                    {item.contact.company && <option value="new">Add “{item.contact.company}” as a new brand</option>}
                  </select>
                </div>
              ),
              'More than one brand could fit, so you choose. “Decide later” saves them without a brand.',
              true,
            )}
          {group(
            'update',
            `${of('update').length} already saved, with something new`,
            of('update'),
            (item) => (
              <>
                {tick(item, true)}
                <small>
                  {[
                    item.blanks.length && `Fills in ${item.blanks.map((key) => FIELDS[key][0].toLowerCase()).join(', ')}`,
                    ...item.differs.map((d) => `${FIELDS[d.key][0]}: ${d.from} → ${d.to}${replace ? '' : ' (kept as it is)'}`),
                    item.match.brandId && 'Links them to their brand',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
              </>
            ),
          )}
          {plan.some((item) => item.differs.length) && (
            <label className="checkRow">
              <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
              Also replace details that are different in the file
            </label>
          )}
          {plan.some((item) => ['new', 'review'].includes(item.kind)) && (
            <label className="checkRow">
              <input type="checkbox" checked={createBrands} onChange={(e) => setCreateBrands(e.target.checked)} />
              Add brands you don’t have yet{result.brands.length ? ` (${result.brands.length}: ${result.brands.slice(0, 4).map((b) => b.name).join(', ')}${result.brands.length > 4 ? '…' : ''})` : ''}
            </label>
          )}
          {group('notes', `${noted.length} with something to check`, noted, (item) => (
            <>
              {person(item)}
              <small className="warnText">{item.notes.join('. ')}</small>
            </>
          ))}
          {group('skip', `${of('skip').length} left out`, of('skip'), (item) => (
            <>
              {person(item)}
              <small>
                Row {item.row}: {item.why}
              </small>
            </>
          ))}
          {of('same').length > 0 && <p className="help">{plural(of('same').length, 'contact')} already up to date.</p>}
        </>
      )}
    </Window>
  );
}
