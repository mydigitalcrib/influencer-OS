// Small pieces shared by the talent pages: badges, pictures, the record window and the "choose a creator" window.
import { useMemo, useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { searchText, stageOf } from '../data.js';
import { Window, ask } from '../ui.jsx';
import { fullName } from './model.js';

const TONES = {
  green: ['Approved', 'Signed', 'Signed Creator', 'Agreement signed', 'Approved for outreach', 'Good fit', 'Approved by creator', 'Meets your search', 'Existing relationship', 'Verified', 'Converted to deal', 'Contract signed', 'Confirmed', 'Scheduled', 'Published', 'Paid', 'Results sent', 'Completed', 'Active', 'Received', 'Updated in Orvane OS', 'Official policy', 'Delivered', 'No conflict found', 'Ready to enter', 'Updated manually', 'Explicit company instruction'],
  red: ['Declined', 'Pending Offboarding', 'Not a fit', 'Outside your search', 'Do not contact', 'Previously declined', 'Invalid', 'Lost', 'Cancelled', 'Ended', 'Overdue', 'Couldn’t verify', 'Out of date', 'In Talks — Another Manager', 'Needs manual review'],
  blue: ['Contacted', 'Replied', 'Call booked', 'Qualified', 'Trial Period', 'Pending Onboarding', 'Non-exclusive Creator', 'In contact', 'Sent', 'Pitch sent', 'Interested', 'In production', 'Content submitted', 'Invoiced', 'Sent to brand', 'Planning', 'Expected', 'Waiting for response', 'Contract', 'Payment', 'Researching', 'Research completed', 'Writing', 'Fact-checking', 'YAML prepared', 'Preview ready', 'Recommendation', 'In Talks — Isabelle', 'Pending update', 'Training recommendation'],
  orange: ['Follow-up needed', 'Pending manager approval', 'Pending final approval', 'Agreement sent', 'Temporarily Inactive', 'Waiting for approval', 'First follow-up', 'Second follow-up', 'Pending creator approval', 'Pending management approval', 'Contract pending', 'Revision requested', 'Partially paid', 'Waiting', 'Changes requested', 'To review', 'Ending soon', 'Waiting for results', 'On hold', 'To collect', 'Partly received', 'Choose the %', 'Needs reply', 'Awaiting creator approval', 'Awaiting management approval', 'Pending corporate update', 'Needs verification', 'Partly verified', 'Verification pending', 'Verification outdated', 'Ownership unclear', 'Requires management approval', 'Missing information', 'Requires management confirmation', 'Potentially outdated'],
  purple: ['Partnered', 'Partnered Creator', 'Orvane Partners referral', 'Call completed', 'Negotiating', 'Countered', 'Proposal', 'Already signed', 'Existing partnered relationship'],
};
const toneOf = Object.fromEntries(Object.entries(TONES).flatMap(([tone, names]) => names.map((name) => [name, tone])));

export const Badge = ({ value }) => (
  <span className={`badge ${toneOf[value] || 'gray'}`}>
    <i />
    {value}
  </span>
);
export const StageBadge = ({ creator }) => <Badge value={stageOf(creator)} />;

/** The creator's picture, or their initials. The colour stays the same wherever they appear. */
export const tintOf = (creator) => [...String(creator.id)].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 5;
export function Avatar({ creator, size = '' }) {
  const tint = tintOf(creator);
  if (creator.avatar) return <img className={`avatar ${size}`} src={creator.avatar} alt="" />;
  return (
    <span className={`avatar a${tint} ${size}`} aria-hidden="true">
      {creator.firstName?.[0]}
      {creator.lastName?.[0]}
    </span>
  );
}

/** Turns a chosen picture into a small square, so it doesn't take up room in the saved file. */
export async function smallPicture(file) {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file (JPG, PNG or WebP).');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => {
      throw new Error('That picture couldn’t be opened. Try a JPG or PNG.');
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = Object.assign(document.createElement('canvas'), { width: 144, height: 144 });
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; // see-through pictures become white, not black
    ctx.fillRect(0, 0, 144, 144);
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 144, 144);
    return canvas.toDataURL('image/jpeg', 0.78);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * One labelled box. field: { key, label, type, options, full, placeholder, required, rows, step, help }.
 * type: text (default), number, date, url, email, textarea, select, checkbox.
 */
export function Field({ field, value, onChange, disabled }) {
  const { key, label, type = 'text', options, full, placeholder, required, rows = 3, step, max, list } = field;
  const set = (e) => onChange({ [key]: type === 'checkbox' ? e.target.checked : e.target.value });
  if (type === 'checkbox')
    return (
      <label className="checkRow full">
        <input type="checkbox" checked={!!value} disabled={disabled} onChange={set} />
        {label}
      </label>
    );
  const shared = { value: value ?? '', disabled, required, onChange: set };
  return (
    <label className={full || type === 'textarea' ? 'full' : ''}>
      {label}
      {type === 'select' ? (
        <select {...shared}>
          {options.map((option) =>
            option.items ? (
              <optgroup key={option.label} label={option.label}>
                {option.items.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </optgroup>
            ) : Array.isArray(option) ? (
              <option key={option[0]} value={option[0]}>
                {option[1]}
              </option>
            ) : (
              <option key={option}>{option}</option>
            ),
          )}
        </select>
      ) : type === 'textarea' ? (
        <textarea {...shared} rows={rows} placeholder={placeholder} />
      ) : (
        <input {...shared} type={type} list={list} placeholder={placeholder || (type === 'url' ? 'https://…' : type === 'number' ? 'Unknown' : undefined)} min={type === 'number' ? 0 : undefined} max={max} step={type === 'number' ? step || 'any' : undefined} />
      )}
    </label>
  );
}

/**
 * A window to add or change one record. `fields` can be a function of the current value.
 * onSave(value) saves it and rejects with a message to show (or resolves to false to stay open); onDelete is optional.
 * noValidate: for forms with tabs, where a box the browser complains about could be out of sight.
 */
export function RecordWindow({ title, eyebrow, fields, value: start, isNew, onSave, onDelete, deleteText, className = '', headActions, noValidate, children, onClose }) {
  const [value, setValue] = useState(start);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const change = (patch) => {
    setError('');
    setValue((v) => ({ ...v, ...patch }));
  };
  const formId = `record-${start.id}`;

  async function close() {
    if (busy) return;
    if (JSON.stringify(value) !== JSON.stringify(start) && (await ask({ title: 'Close without saving?', body: <p>What you typed here isn’t saved yet.</p>, cancel: 'Keep editing', actions: [{ value: 'close', label: 'Close without saving', tone: 'danger' }] })) !== 'close') return;
    onClose();
  }
  async function run(work) {
    setBusy(true);
    setError('');
    try {
      if ((await work()) !== false) return onClose();
      setBusy(false);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
    return undefined;
  }
  function submit(e) {
    e.preventDefault();
    e.stopPropagation(); // this window can sit on top of another form
    run(() => onSave(value));
  }
  async function remove() {
    const answer = await ask({ title: 'Delete this?', body: <p>{deleteText || 'It can’t be brought back, except from a backup.'}</p>, actions: [{ value: 'delete', label: 'Delete', tone: 'danger' }] });
    if (answer === 'delete') run(onDelete);
  }

  return (
    <Window
      title={title}
      eyebrow={eyebrow}
      className={`recordWindow ${className}`}
      headActions={headActions}
      onClose={close}
      footer={
        <>
          {error && (
            <span role="alert" className="saveError">
              {error}
            </span>
          )}
          {onDelete && !isNew && (
            <button type="button" className="icon delete" aria-label="Delete" title="Delete" disabled={busy} onClick={remove}>
              <Trash2 size={17} />
            </button>
          )}
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button className="primary" form={formId} disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
            <Check size={16} />
          </button>
        </>
      }
    >
      <form id={formId} noValidate={noValidate} onSubmit={submit}>
        {fields && (
          <div className="formgrid">
            {(typeof fields === 'function' ? fields(value) : fields).filter(Boolean).map((field) => (
              <Field key={field.key} field={field} value={value[field.key]} onChange={change} />
            ))}
          </div>
        )}
        {typeof children === 'function' ? children(value, change) : children}
      </form>
    </Window>
  );
}

/** Pick one creator from a searchable list. `note(creator)` adds a short line. */
export function ChooseCreator({ title, text, creators, note, onChoose, onClose }) {
  const [query, setQuery] = useState('');
  const found = useMemo(() => {
    const q = query.trim().toLowerCase();
    return creators.filter((c) => !q || searchText(c).includes(q)).sort((a, b) => fullName(a).localeCompare(fullName(b)));
  }, [creators, query]);
  return (
    <Window title={title} className="chooseCreator" onClose={onClose}>
      {text && <p className="help">{text}</p>}
      <input type="search" autoFocus aria-label="Search creators" placeholder="Search by name, email or niche" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="chooseList">
        {found.slice(0, 60).map((c) => (
          <button type="button" key={c.id} onClick={() => onChoose(c)}>
            <Avatar creator={c} />
            <span>
              <b>{fullName(c)}</b>
              <small>{note?.(c) || [c.niche, stageOf(c)].filter(Boolean).join(' · ')}</small>
            </span>
          </button>
        ))}
        {found.length > 60 && <p className="help">And {found.length - 60} more. Type a name to narrow it down.</p>}
        {!found.length && <p className="help">{creators.length ? 'Nobody matches that search.' : 'There’s nobody to choose here.'}</p>}
      </div>
    </Window>
  );
}

export function Empty({ icon: Icon, title, children }) {
  return (
    <div className="empty">
      <Icon size={28} />
      <h3>{title}</h3>
      {children}
    </div>
  );
}

/** A link that opens outside, only for real web addresses. */
export const OutLink = ({ href, children }) =>
  /^https:\/\//i.test(href || '') ? (
    <a className="outLink" href={href} target="_blank" rel="noreferrer">
      {children} ↗
    </a>
  ) : null;
