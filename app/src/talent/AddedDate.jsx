// The "Added" column of the Creators list: the heading that sorts it, and the date.
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { formatDate } from '../calendar.js';
import { addedOn } from './added.js';

const NEXT = { '': 'newest', newest: 'oldest', oldest: '' };
const SAYS = { newest: 'Newest first', oldest: 'Oldest first', '': 'Sort by the date added' };

export function AddedHeading({ order, onOrder }) {
  const Icon = { newest: ArrowDown, oldest: ArrowUp }[order] || ArrowUpDown;
  return (
    <th aria-sort={{ newest: 'descending', oldest: 'ascending' }[order] || 'none'}>
      <button type="button" className="sortHead" title={SAYS[order]} onClick={() => onOrder(NEXT[order])}>
        ADDED <Icon size={11} aria-hidden="true" />
      </button>
    </th>
  );
}

export function AddedCell({ creator }) {
  const day = addedOn(creator);
  return <td>{day ? <time dateTime={day}>{formatDate(day, { month: 'short', day: 'numeric', year: 'numeric' })}</time> : '—'}</td>;
}
