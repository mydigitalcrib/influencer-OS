// Pieces shared by everything about the company's Orvane OS.
import { Copy, ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react';
import { shortDay } from '../data.js';
import { handlesOf } from '../csv.js';
import { Field, OutLink } from '../talent/parts.jsx';
import { CHECKS, OFFICIAL_STATUS, LOCAL_STATES, NOT_CHECKED, OTHER, OWNERSHIP, USUAL_STATUS, conflictsOf, corporateOf, gateFor, recordUrl } from './model.js';

/** What's needed before writing to someone, or nothing when it's clear. Always shows why. */
export function GateNotice({ creator, settings, onCheck, children }) {
  const gate = gateFor(creator, settings);
  const x = corporateOf(creator);
  if (gate.exempt) return null;
  const Icon = gate.level === 'stop' ? ShieldAlert : gate.open ? ShieldCheck : ShieldQuestion;
  const facts = [x.manager && `Talent Manager: ${x.manager}`, x.inTalksManager && `In talks with: ${x.inTalksManager}`, x.verifiedOn && `Last checked ${shortDay(x.verifiedOn)}`, x.recordId && `Record ${x.recordId}`].filter(Boolean);
  return (
    <div className={`gate ${gate.open ? 'ok' : gate.level}`} role="status">
      <Icon size={18} aria-hidden="true" />
      <div>
        <b>{gate.title}</b>
        {gate.text && <p>{gate.text}</p>}
        {facts.length > 0 && <small>{facts.join(' · ')}</small>}
        {x.notes && <small>{x.notes}</small>}
        {x.nextAction && <small>Next: {x.nextAction}</small>}
        {(onCheck || children) && (
          <div className="gateActions">
            {onCheck && (
              <button type="button" onClick={onCheck}>
                {x.state === NOT_CHECKED ? 'Record a check' : 'Change or check again'}
              </button>
            )}
            <OutLink href={recordUrl(creator, settings)}>{creator.orvaneProfileUrl ? 'Open their record' : 'Open Orvane OS'}</OutLink>
            {children}
          </div>
        )}
      </div>
    </div>
  );
}

/** Buttons to copy what she searches for in the company's system. */
export function CopyDetails({ creator, copy }) {
  const name = [creator.firstName, creator.lastName].filter(Boolean).join(' ');
  const all = [['Name', name], ...handlesOf(creator).map((h) => [h.platform, h.handle]), ['Email', creator.email]].filter(([, value]) => value);
  return (
    <div className="copyChips" role="group" aria-label="Copy to search in Orvane OS">
      {all.map(([label, value]) => (
        <button type="button" key={label} title={`Copy ${value}`} onClick={() => copy(value, `${label} copied`)}>
          <Copy size={12} aria-hidden="true" />
          {label}
          <small>{value}</small>
        </button>
      ))}
    </div>
  );
}

/** What "they no longer apply" empties: only the details that can contradict the result. */
const NO_LONGER = { status: '', manager: '', ownership: '', inTalksManager: '' };

/** The form for one look at the company's system. value is the creator's `corporate`, plus profileUrl. */
export function CheckForm({ value, change, idPrefix = 'check' }) {
  const field = (f) => <Field key={f.key} field={f} value={value[f.key]} onChange={change} />;
  const ticked = CHECKS.filter(([key]) => value.checks[key]).length;
  const conflicts = conflictsOf({ corporate: value });
  const choose = (state) => change({ state, ...(USUAL_STATUS[state] && !value.status ? { status: USUAL_STATUS[state] } : {}) });
  return (
    <>
      <fieldset className="checkList">
        <legend>
          What you checked there <span>{ticked} of {CHECKS.length}</span>
          <button type="button" className="textButton" onClick={() => change({ checks: ticked === CHECKS.length ? {} : Object.fromEntries(CHECKS.map(([key]) => [key, true])) })}>
            {ticked === CHECKS.length ? 'Clear' : 'I checked all of these'}
          </button>
        </legend>
        {CHECKS.map(([key, label]) => (
          <label key={key} className="checkRow">
            <input type="checkbox" checked={!!value.checks[key]} onChange={(e) => change({ checks: { ...value.checks, [key]: e.target.checked } })} />
            {label}
          </label>
        ))}
      </fieldset>
      <fieldset className="stateList">
        <legend>What you found</legend>
        {LOCAL_STATES.filter((s) => s !== NOT_CHECKED).map((state) => (
          <label key={state} className={value.state === state ? 'chosen' : ''}>
            <input type="radio" name={`${idPrefix}-state`} checked={value.state === state} onChange={() => choose(state)} />
            {state}
          </label>
        ))}
      </fieldset>
      {value.state === OTHER && field({ key: 'inTalksManager', label: 'Who are they in talks with?', placeholder: 'Their Talent Manager, or “unknown”' })}
      {conflicts.length > 0 && (
        <div className="gate stop" role="status">
          <ShieldAlert size={18} aria-hidden="true" />
          <div>
            <b>These details contradict each other</b>
            <p>
              You chose “{value.state}”, but below it says: {conflicts.join('; ')}. You can save it, and outreach stays off until it’s reviewed.
            </p>
            <div className="gateActions">
              <button type="button" onClick={() => change(NO_LONGER)}>
                They no longer apply: clear them
              </button>
            </div>
          </div>
        </div>
      )}
      <details className="moreDetails" open={conflicts.length > 0 || undefined}>
        <summary>More details from their record</summary>
        <div className="formgrid">
          {field({ key: 'status', label: 'Status in Orvane OS', type: 'select', options: [['', 'Not in Orvane OS'], ...OFFICIAL_STATUS] })}
          {field({ key: 'manager', label: 'Assigned Talent Manager' })}
          {field({ key: 'ownership', label: 'Who has them', type: 'select', options: OWNERSHIP.map((o) => [o, o || 'Not confirmed']) })}
          {value.state !== OTHER && field({ key: 'inTalksManager', label: 'In talks with' })}
          {field({ key: 'inTalksSince', label: 'In Talks registered on', type: 'date' })}
          {field({ key: 'recordId', label: 'Creator ID there' })}
          {field({ key: 'profileUrl', label: 'Link to their record', type: 'url' })}
          {field({ key: 'verifiedOn', label: 'Day you checked', type: 'date' })}
          {field({ key: 'verifiedBy', label: 'Checked by', placeholder: 'Isabelle' })}
          {field({ key: 'source', label: 'Where you looked', full: true, placeholder: 'Creator Database, Slack message from…' })}
          {field({ key: 'restriction', label: 'Reason not to contact them, if any', full: true })}
          {field({ key: 'clarification', label: 'Management has to clarify something', type: 'checkbox' })}
        </div>
      </details>
      <div className="formgrid">
        {field({ key: 'notes', label: 'Internal notes', type: 'textarea', rows: 2, placeholder: 'Only for you. Never in prompts or emails.' })}
        {field({ key: 'nextAction', label: 'Next action', full: true })}
      </div>
    </>
  );
}
