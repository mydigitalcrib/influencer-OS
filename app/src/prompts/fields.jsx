// The boxes used to fill in variables, shared by Personalize and Bulk generate.
import { EyeOff } from 'lucide-react';

/** The right kind of box for a variable. Choices always allow "not set" so nothing is picked by accident. */
export function VariableInput({ id, info, value, onChange, brands = [], creators = [], placeholder }) {
  const common = { id, value, placeholder, onChange: (e) => onChange(e.target.value) };
  if (info.type === 'longtext') return <textarea rows={3} {...common} />;
  if (info.type === 'select' && info.options?.length)
    return (
      <select id={id} value={value} onChange={common.onChange}>
        <option value="">Choose…</option>
        {[...new Set([...(value ? [value] : []), ...info.options])].map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    );
  if (info.type === 'multiselect' && info.options?.length) {
    const chosen = value.split(', ').filter(Boolean);
    return (
      <div className="chipChoices" role="group" aria-label={info.label}>
        {info.options.map((option) => (
          <button
            type="button"
            key={option}
            aria-pressed={chosen.includes(option)}
            onClick={() => onChange((chosen.includes(option) ? chosen.filter((item) => item !== option) : [...chosen, option]).join(', '))}
          >
            {option}
          </button>
        ))}
      </div>
    );
  }
  const suggestions = info.type === 'brand' ? brands : info.type === 'creator' ? creators : null;
  // Typed as text, so a number can be written "500,000" and a date keeps the wording you prefer when it isn't a plain date.
  const type = info.type === 'date' && (!value || /^\d{4}-\d{2}-\d{2}$/.test(value)) ? 'date' : info.type === 'url' ? 'url' : 'text';
  return (
    <>
      <input type={type} inputMode={info.type === 'number' ? 'decimal' : undefined} list={suggestions ? `${id}-list` : undefined} {...common} />
      {suggestions && (
        <datalist id={`${id}-list`}>
          {[...new Set(suggestions)].map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      )}
    </>
  );
}

export const PrivateTag = () => (
  <span className="privateTag" title="Private information: left out unless you include it">
    <EyeOff size={11} />
    Private
  </span>
);
