// Research details and the hand-filled score. Part of the profile's Recruitment tab.
import { ChevronDown, ScanSearch } from 'lucide-react';
import { PRIORITIES, REPRESENTATION, checkCriteria, criteriaFrom, scoreOf, weightsFrom } from './discovery.js';
import { Field } from './parts.jsx';

const FIELDS = [
  { key: 'primaryPlatform', label: 'Primary platform', type: 'select', options: [['', 'Not added'], 'Instagram', 'TikTok', 'YouTube'] },
  { key: 'priority', label: 'Priority', type: 'select', options: [['', 'Not set'], ...PRIORITIES] },
  { key: 'followersInstagram', label: 'Instagram followers', type: 'number', step: 1 },
  { key: 'followersTiktok', label: 'TikTok followers', type: 'number', step: 1 },
  { key: 'followersYoutube', label: 'YouTube subscribers', type: 'number', step: 1 },
  { key: 'lastPost', label: 'Last post', type: 'date' },
  { key: 'representation', label: 'Representation', type: 'select', options: [['', 'Not checked'], ...REPRESENTATION] },
  { key: 'agency', label: 'Agency (only if verified)' },
  { key: 'discoveryDate', label: 'Found on', type: 'date' },
  { key: 'discoverySource', label: 'Found through' },
  { key: 'verifiedDate', label: 'Details verified on', type: 'date' },
  { key: 'previousPartnerships', label: 'Previous partnerships', type: 'textarea', rows: 2 },
  { key: 'researchSources', label: 'Sources checked', type: 'textarea', rows: 2, placeholder: 'One link per line' },
];
const ANSWER = { yes: 'fits', no: 'doesn’t fit', unknown: 'unknown' };

export function ScoreText({ score }) {
  if (!score.scored) return <span className="muted">Not scored</span>;
  return (
    <>
      <strong>
        {score.points} / {score.of}
      </strong>
      {score.of < score.max && <small>{score.missing.length} not scored</small>}
    </>
  );
}

export default function ResearchSection({ draft, settings, onChange }) {
  const score = scoreOf(draft, weightsFrom(settings));
  const { checks } = checkCriteria(draft, criteriaFrom(settings));
  const set = (key, patch) => onChange({ score: { ...draft.score, [key]: { points: '', evidence: '', ...draft.score?.[key], ...patch } } });
  return (
    <details className="workflowSection">
      <summary>
        <ScanSearch size={16} />
        Research &amp; score <span>{score.scored ? `${score.points} of ${score.of} points` : draft.representation || 'Optional'}</span>
        <ChevronDown size={15} />
      </summary>
      <div className="sectionInner">
        <p className="help">
          Your search: followers {ANSWER[checks.followers]}, country {ANSWER[checks.country]}, niche {ANSWER[checks.niche]}, public sources {ANSWER[checks.sources]}, recent post {ANSWER[checks.activity]}. “No agency listed publicly” doesn’t mean someone is unrepresented.
        </p>
        <div className="formgrid">
          {FIELDS.map((field) => (
            <Field key={field.key} field={field} value={draft[field.key]} onChange={onChange} />
          ))}
        </div>
        <h3>Score</h3>
        <p className="help">Your own points, never filled in for you. Leave one empty when you don’t know.</p>
        <div className="scoreRows">
          {score.rows.map(({ key, label, max }) => (
            <div key={key}>
              <label>
                {label} (0–{max})
                <input type="number" min={0} max={max} step="any" value={draft.score?.[key]?.points ?? ''} placeholder="—" onChange={(e) => set(key, { points: e.target.value })} />
              </label>
              <label>
                Evidence
                <input value={draft.score?.[key]?.evidence ?? ''} placeholder="What you saw" onChange={(e) => set(key, { evidence: e.target.value })} />
              </label>
            </div>
          ))}
        </div>
        {score.scored > 0 && (
          <p className="scoreTotal">
            <ScoreText score={score} />
            <small>
              Confidence: {score.confidence.toLowerCase()}, by how much has evidence.{score.missing.length > 0 && ` Still missing: ${score.missing.join(', ')}.`}
            </small>
          </p>
        )}
      </div>
    </details>
  );
}
