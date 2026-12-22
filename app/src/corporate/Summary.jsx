// What's waiting about the company's Orvane OS, in one line of buttons. Each one opens the people or updates it counts.
import { Building } from 'lucide-react';
import { useMemo } from 'react';
import { isWaiting } from '../daily/model.js';
import { needsReview, queue } from './model.js';
import { updatesList } from './updates.js';

/** [{ id, label, count, urgent, page: 'discovery' | 'tasks', start }], only the ones with something. */
export function corporateSummary(data, day) {
  const views = queue(data.creators, data.settings, day);
  const updates = updatesList(data, day).filter((u) => u.open);
  const about = new Set(data.approvals.filter(isWaiting).map((a) => a.creatorId));
  const waiting = new Set([...views.approval.map((c) => c.id), ...data.creators.filter((c) => about.has(c.id) && views.pending.includes(c)).map((c) => c.id)]);
  return [
    ['conflicts', 'With another manager', views.other.length, true, 'discovery', 'other'],
    ['review', 'To review by hand', data.creators.filter((c) => views.unclear.includes(c) && needsReview(c)).length, true, 'discovery', 'unclear'],
    ['late', 'Updates overdue', updates.filter((u) => u.late).length, true, 'tasks', 'late'],
    ['talks', 'To register as In Talks', updates.filter((u) => u.rule === 'talks').length, false, 'tasks', 'open'],
    ['updates', 'Updates to make', updates.length, false, 'tasks', 'open'],
    ['approval', 'Waiting for approval', waiting.size, false, 'discovery', 'approval'],
    ['outdated', 'To check again', views.outdated.length, false, 'discovery', 'outdated'],
    ['pending', 'To check', views.pending.length, false, 'discovery', 'pending'],
    ['ready', 'Ready to contact', views.available.length, false, 'discovery', 'available'],
  ]
    .map(([id, label, count, urgent, page, start]) => ({ id, label, count, urgent, page, start }))
    .filter((x) => x.count);
}

export default function CorporateSummary({ data, day, onOpen }) {
  const list = useMemo(() => corporateSummary(data, day), [data, day]);
  if (!list.length) return null;
  return (
    <section className="panel corporateStrip" aria-label="Corporate Orvane OS">
      <h2>
        <Building size={16} aria-hidden="true" /> Corporate Orvane OS
      </h2>
      <div>
        {list.map((x) => (
          <button type="button" key={x.id} className={x.urgent ? 'urgent' : ''} onClick={() => onOpen(x.page, x.start)}>
            <b>{x.count}</b> {x.label}
          </button>
        ))}
      </div>
    </section>
  );
}
