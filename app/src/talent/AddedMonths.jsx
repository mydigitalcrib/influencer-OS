// Buttons to hide or show the creators added in a month. Creators and Creator Discovery share what's hidden; the Recruitment
// Pipeline (and "In recruitment" on the Overview) has its own.
import { Eye, EyeOff } from 'lucide-react';
import { formatDate } from '../calendar.js';
import { plural } from '../data.js';
import { isArchived, monthsOf, withoutMonths } from './added.js';

const nameOf = (month) => (month === 'none' ? 'No date' : formatDate(`${month}-01`, { month: 'long', year: 'numeric' }));

export default function AddedMonths({ creators, hidden, onHidden }) {
  const months = monthsOf(creators);
  if (!months.length) return null;
  const away = creators.length - withoutMonths(creators, hidden).length;
  return (
    <div className="addedMonths" role="group" aria-label="Show or hide creators by the month they were added">
      <small>Added in</small>
      {months.map(([month, count]) => {
        const off = hidden.includes(month);
        const Icon = off ? EyeOff : Eye;
        return (
          <button
            type="button"
            key={month}
            className={off ? 'off' : 'chosen'}
            aria-pressed={!off}
            title={off ? `Show the ones from ${nameOf(month)}` : `Hide the ones from ${nameOf(month)}`}
            onClick={() => onHidden(off ? hidden.filter((m) => m !== month) : [...hidden, month])}
          >
            <Icon size={12} aria-hidden="true" /> {nameOf(month)} <span>{count}</span>
          </button>
        );
      })}
      {away > 0 && (
        <>
          <small role="status">{plural(away, 'creator')} hidden, not deleted</small>
          <button type="button" className="textButton" onClick={() => onHidden([])}>
            Show all
          </button>
        </>
      )}
    </div>
  );
}

/** Shows or hides the archived ones (stage Closed) in a list. */
export function ArchivedToggle({ creators, shown, onShown }) {
  const count = creators.filter(isArchived).length;
  if (!count) return null;
  return (
    <div className="addedMonths">
      <small>{plural(count, 'archived creator')}, still saved</small>
      <button type="button" className="textButton" aria-pressed={shown} onClick={() => onShown(!shown)}>
        {shown ? 'Hide them' : 'Show them'}
      </button>
    </div>
  );
}
