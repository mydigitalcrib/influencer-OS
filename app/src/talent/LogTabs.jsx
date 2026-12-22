// The contact log and the list of reports and documents. Both hold links and short notes, never the files themselves.
import { useState } from 'react';
import { Check, FileText, MessagesSquare, Pencil, Plus } from 'lucide-react';
import { today } from '../data.js';
import { shortDay as day } from '../ui.jsx';
import { reportTitle } from '../reports/model.js';
import { CONTACT_TYPES, REPORT_TYPES, fullName } from './model.js';
import { Badge, Empty, OutLink, RecordWindow } from './parts.jsx';

const newestFirst = (a, b) => String(b.date).localeCompare(String(a.date)) || String(b.createdAt).localeCompare(String(a.createdAt));

export const ContactTab = ({ creator, talent, notify }) => (
  <ContactLog
    entries={talent.communications.filter((x) => x.creatorId === creator.id)}
    link={{ creatorId: creator.id }}
    onSave={(value, opened) => talent.saveLinked('communications', value, opened)}
    onDelete={(id) => talent.deleteLinked('communications', id)}
    notify={notify}
  />
);

/** The log of a creator or a brand. link: { creatorId } or { brandId }, added to every new entry. */
export function ContactLog({ entries: list, link, onSave, onDelete, notify }) {
  const [editing, setEditing] = useState(null);
  const entries = [...list].sort(newestFirst);
  const waiting = entries.filter((x) => x.followUp && !x.resolved).sort((a, b) => a.followUp.localeCompare(b.followUp));
  const finish = (entry) => onSave({ ...entry, resolved: true }, entry).then(() => notify('Follow-up done'), (err) => notify(err.message));
  return (
    <>
      <div className="tabHead">
        <p className="help">
          {entries.length ? `Last contact: ${day(entries[0].date)}.` : 'Keep the important points of emails, calls and requests here.'}
          {waiting[0] && ` Next follow-up: ${day(waiting[0].followUp)}.`}
        </p>
        <button type="button" onClick={() => setEditing({ value: { id: crypto.randomUUID(), ...link, type: CONTACT_TYPES[0], date: today(), title: '', summary: '', link: '', decision: '', followUp: '', resolved: false } })}>
          <Plus size={14} />
          Log contact
        </button>
      </div>
      {!entries.length && (
        <Empty icon={MessagesSquare} title="Nothing logged yet">
          <p>Paste the Gmail link and a short summary, so the next step is always clear.</p>
        </Empty>
      )}
      <ul className="recordList">
        {entries.map((x) => (
          <li key={x.id}>
            <div>
              <b>
                {x.title || x.type} <span>· {day(x.date)}</span>
              </b>
              {x.title && <small>{x.type}</small>}
              {x.summary && <p>{x.summary}</p>}
              {x.decision && <small className="warnText">Waiting on: {x.decision}</small>}
              {x.followUp && (
                <small className={!x.resolved && x.followUp <= today() ? 'warnText' : ''}>
                  {x.resolved ? 'Followed up' : 'Follow up'} · {day(x.followUp)}
                </small>
              )}
              <OutLink href={x.link}>{/mail\.google\.com/.test(x.link) ? 'Open in Gmail' : 'Open link'}</OutLink>
            </div>
            {x.followUp && !x.resolved && (
              <button type="button" onClick={() => finish(x)}>
                <Check size={14} />
                Done
              </button>
            )}
            <button type="button" className="icon" aria-label="Edit this entry" title="Edit" onClick={() => setEditing({ value: x, opened: x })}>
              <Pencil size={15} />
            </button>
          </li>
        ))}
      </ul>
      {editing && (
        <RecordWindow
          eyebrow="CONTACT LOG"
          title={editing.opened ? 'Edit this entry' : 'Log contact'}
          value={editing.value}
          isNew={!editing.opened}
          fields={(value) => [
            { key: 'type', label: 'Type', type: 'select', options: CONTACT_TYPES },
            { key: 'date', label: 'Date', type: 'date', required: true },
            { key: 'title', label: 'Subject', full: true },
            { key: 'summary', label: 'What was said', type: 'textarea', rows: 4 },
            { key: 'link', label: 'Link (Gmail thread, meeting notes…)', type: 'url', full: true },
            { key: 'decision', label: 'Decision you’re waiting for' },
            { key: 'followUp', label: 'Follow up on', type: 'date' },
            value.followUp && { key: 'resolved', label: 'This follow-up is done', type: 'checkbox' },
          ]}
          onSave={async (value) => {
            if (!value.title.trim() && !value.summary.trim()) throw new Error('Add a subject or a short summary.');
            await onSave(value, editing.opened);
            notify('Contact log saved');
          }}
          onDelete={() => onDelete(editing.value.id)}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

/** Everything about this creator from Documents & Links, and their trend reports. */
export function FilesTab({ creator, talent, onOpen }) {
  const entries = talent.documents.filter((x) => x.creatorId === creator.id).sort(newestFirst);
  const reports = talent.reports.filter((r) => r.creatorId === creator.id).sort((a, b) => Number(b.issueNumber) - Number(a.issueNumber));
  const groups = [
    ['Reports', entries.filter((x) => REPORT_TYPES.includes(x.type))],
    ['Documents', entries.filter((x) => !REPORT_TYPES.includes(x.type))],
  ].filter(([, list]) => list.length);
  const add = (kind, start = {}) => onOpen(kind, null, { creatorId: creator.id, creatorName: fullName(creator), ...start });
  return (
    <>
      <div className="tabHead">
        <p className="help">Links to reports, agreements and media kits, or a note of where the file is saved. Files aren’t copied in here.</p>
        <button type="button" onClick={() => add('document', { date: today() })}>
          <Plus size={14} />
          Add
        </button>
      </div>
      {!groups.length && !reports.length && (
        <Empty icon={FileText} title="No reports or documents yet">
          <p>Add the link to their latest report, agreement or media kit.</p>
        </Empty>
      )}
      {reports.length > 0 && (
        <section>
          <h3>Weekly trend reports</h3>
          <ul className="recordList">
            {reports.map((r) => (
              <li key={r.id}>
                <div>
                  <b>{reportTitle(r)}</b>
                  {r.start && r.end && <small>{`${day(r.start)} to ${day(r.end)}`}</small>}
                  <Badge value={r.stage} />
                  <OutLink href={r.publishedUrl}>Open the report</OutLink>
                </div>
                <button type="button" onClick={() => onOpen('report', r)}>
                  Open
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {groups.map(([label, list]) => (
        <section key={label}>
          <h3>{label}</h3>
          <ul className="recordList">
            {list.map((x) => (
              <li key={x.id}>
                <div>
                  <b>{x.title}</b>
                  <small>{[x.type, x.date && day(x.date), x.place && `Saved in ${x.place}`].filter(Boolean).join(' · ')}</small>
                  {x.notes && <p>{x.notes}</p>}
                  <OutLink href={x.link}>Open</OutLink>
                </div>
                <button type="button" onClick={() => onOpen('document', x)}>
                  {x.content ? 'Read' : 'Edit'}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
