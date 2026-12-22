// Adding someone to My Roster, or changing how you work with them. It only records your decision.
import { useState } from 'react';
import { Check } from 'lucide-react';
import { today } from '../data.js';
import { Window } from '../ui.jsx';
import { FORMER, RELATIONSHIPS, fullName, onRoster, openChecklist } from './model.js';

const CHECKLIST_FOR = {
  'Signed Creator': 'onboarding',
  'Partnered Creator': 'onboarding',
  'Non-exclusive Creator': 'onboarding',
  'Trial Period': 'onboarding',
  'Pending Onboarding': 'onboarding',
  'Pending Offboarding': 'offboarding',
  [FORMER]: 'offboarding',
};
const UNCHOSEN = '?'; // '' means "not on my roster"
const STAGE_FOR = { 'Signed Creator': 'Signed', 'Partnered Creator': 'Partnered' };

/** start: a relationship to suggest. onDone(creator) gets the saved creator. */
export default function RelationshipWindow({ creator, start = '', talent, onDone, onClose }) {
  const isNew = !onRoster(creator);
  const [relationship, setRelationship] = useState(start || creator.relationship || UNCHOSEN);
  const [date, setDate] = useState(creator.relationshipStart || '');
  const [reason, setReason] = useState('');
  const [withList, setWithList] = useState(isNew || relationship === 'Pending Offboarding');
  const [withStage, setWithStage] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const kind = CHECKLIST_FOR[relationship];
  const alreadyHas = kind && talent.checklists.some((list) => list.creatorId === creator.id && list.kind === kind);
  const stage = STAGE_FOR[relationship];
  const offerStage = stage && creator.outreach !== stage;

  async function save(e) {
    e.preventDefault();
    e.stopPropagation();
    setBusy(true);
    setError('');
    try {
      const saved = await talent.setRelationship(creator.id, {
        relationship,
        start: relationship ? date : '',
        reason,
        stage: offerStage && withStage ? stage : '',
        checklist: kind && withList && !alreadyHas ? kind : '',
      });
      onDone(saved);
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Window
      eyebrow={isNew ? 'ADD TO MY ROSTER' : 'CHANGE RELATIONSHIP'}
      title={fullName(creator)}
      className="recordWindow"
      onClose={onClose}
      footer={
        <>
          {error && (
            <span role="alert" className="saveError">
              {error}
            </span>
          )}
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" form="relationship-form" disabled={busy || relationship === UNCHOSEN}>
            {busy ? 'Saving…' : !relationship ? 'Remove from My Roster' : isNew ? 'Add to My Roster' : 'Save'}
            <Check size={16} />
          </button>
        </>
      }
    >
      <form id="relationship-form" onSubmit={save} className="stackForm">
        <div className="formgrid">
          <label>
            Relationship
            <select value={relationship} onChange={(e) => setRelationship(e.target.value)}>
              {relationship === UNCHOSEN && (
                <option value={UNCHOSEN} disabled>
                  Choose one
                </option>
              )}
              {RELATIONSHIPS.map((name) => (
                <option key={name}>{name}</option>
              ))}
              {!isNew && <option value="">Not on my roster</option>}
            </select>
          </label>
          {relationship && (
            <label>
              Start date (if you know it)
              <input type="date" value={date} max={relationship === FORMER ? today() : undefined} onChange={(e) => setDate(e.target.value)} />
            </label>
          )}
          <label className="full">
            Reason or note (optional)
            <input value={reason} placeholder="Kept in their activity history" onChange={(e) => setReason(e.target.value)} />
          </label>
        </div>
        {offerStage && (
          <label className="checkRow">
            <input type="checkbox" checked={withStage} onChange={(e) => setWithStage(e.target.checked)} />
            Also move them to “{stage}” in the Recruitment Pipeline
          </label>
        )}
        {kind && !alreadyHas && (
          <label className="checkRow">
            <input type="checkbox" checked={withList} onChange={(e) => setWithList(e.target.checked)} />
            Start the {kind} checklist
          </label>
        )}
        {kind && openChecklist(talent.checklists, creator.id, kind) && <p className="help">Their {kind} checklist is already under way and stays as it is.</p>}
        <p className="help">
          {relationship
            ? 'This records your decision here. Nothing is sent, and Orvane OS isn’t changed.'
            : 'They stay in your creators with their whole history. Their rates, analytics and notes stay too.'}
        </p>
      </form>
    </Window>
  );
}
