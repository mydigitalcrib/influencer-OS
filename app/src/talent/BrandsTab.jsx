// Brand preferences, restrictions and exclusivities, with a check before pitching. Part of the profile form.
import { useState } from 'react';
import { Plus, Trash2, TriangleAlert } from 'lucide-react';
import { today } from '../data.js';
import { PREFERENCES, brandConflicts } from './model.js';

/** Reasons to check before pitching this brand. Shown in the profile, in prompts and on brand requests. */
export function BrandWarnings({ creator, brand }) {
  const { warnings, remember } = brandConflicts(creator, brand);
  if (!warnings.length && !remember.length) return null;
  return (
    <div className={`brandWarnings${warnings.length ? ' stop' : ''}`} role={warnings.length ? 'alert' : undefined}>
      {warnings.length > 0 && (
        <>
          <b>
            <TriangleAlert size={14} /> Check before you pitch
          </b>
          <ul>
            {warnings.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </>
      )}
      {remember.length > 0 && <p>Also keep in mind: {remember.join(' · ')}</p>}
    </div>
  );
}

const WIDE = ['personal', 'ethical', 'content', 'competitors'];

export default function BrandsTab({ draft, onChange }) {
  const [brand, setBrand] = useState('');
  const preferences = draft.preferences || {};
  const exclusivities = draft.exclusivities || [];
  const { warnings, remember } = brandConflicts(draft, brand);
  const setOne = (id, patch) => onChange({ exclusivities: exclusivities.map((e) => (e.id === id ? { ...e, ...patch } : e)) });
  return (
    <>
      <label>
        Check a brand
        <input value={brand} placeholder="Type a brand before you pitch it" onChange={(e) => setBrand(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
      </label>
      {brand.trim() && (warnings.length || remember.length ? <BrandWarnings creator={draft} brand={brand.trim()} /> : <p className="help">Nothing saved here speaks against {brand.trim()}. Check the contract if there’s any doubt.</p>)}

      <h3>Preferences and restrictions</h3>
      <div className="formgrid">
        {PREFERENCES.map(([key, label]) => (
          <label key={key} className={WIDE.includes(key) ? 'full' : ''}>
            {label}
            <textarea rows={2} value={preferences[key] || ''} placeholder="Separate with commas" onChange={(e) => onChange({ preferences: { ...preferences, [key]: e.target.value } })} />
          </label>
        ))}
      </div>

      <h3>Exclusivities</h3>
      {exclusivities.map((e) => (
        <div key={e.id} className={`exclusivity${e.until && e.until < today() ? ' over' : ''}`}>
          <div className="formgrid">
            <label>
              Exclusive with
              <input required value={e.brand} onChange={(event) => setOne(e.id, { brand: event.target.value })} />
            </label>
            <label>
              Category
              <input value={e.category} placeholder="Skincare, baby food…" onChange={(event) => setOne(e.id, { category: event.target.value })} />
            </label>
            <label>
              Brands it rules out
              <input value={e.competitors} placeholder="Separate with commas" onChange={(event) => setOne(e.id, { competitors: event.target.value })} />
            </label>
            <label>
              Ends on
              <input type="date" value={e.until} onChange={(event) => setOne(e.id, { until: event.target.value })} />
            </label>
          </div>
          <div className="exclusivityFoot">
            <small className="help">{!e.until ? 'No end date: always counted as active.' : e.until < today() ? 'Ended. No longer used in warnings.' : 'Active'}</small>
            <button type="button" className="icon" aria-label={`Remove the exclusivity with ${e.brand || 'this brand'}`} title="Remove" onClick={() => onChange({ exclusivities: exclusivities.filter((x) => x.id !== e.id) })}>
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      ))}
      <button type="button" onClick={() => onChange({ exclusivities: [...exclusivities, { id: crypto.randomUUID(), brand: '', category: '', competitors: '', until: '' }] })}>
        <Plus size={14} />
        Add exclusivity
      </button>
    </>
  );
}
