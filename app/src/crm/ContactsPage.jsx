// Contacts at brands and agencies, and the window to add or change one.
import Tile from '../alive/Tile.jsx';
import { useState } from 'react';
import { Contact, Copy, FileUp, Search } from 'lucide-react';
import { plural } from '../data.js';
import { Badge, Empty, Field, OutLink, RecordWindow } from '../talent/parts.jsx';
import ContactImport from './ContactImport.jsx';
import { EMAIL_STATUS, ROLE_LABELS, contactName, plain, roleFit } from './model.js';
import { BrandBox } from './parts.jsx';

const PAGE = 100;
const SHOW = [
  ['all', 'All'],
  ['role', 'Work with creators'],
  ['ready', 'Not contacted yet'],
  ['contacted', 'Contacted before'],
  ['noEmail', 'No usable email'],
  ['noBrand', 'Without a brand'],
  ['never', 'Do not contact'],
];

export default function ContactsPage({ crm, notify, onOpen }) {
  const [query, setQuery] = useState('');
  const [show, setShow] = useState('all');
  const [limit, setLimit] = useState(PAGE);
  const [file, setFile] = useState(null); // { name, text }
  const contacted = new Set(crm.outreach.filter((o) => o.sentOn || o.lastResponse).map((o) => o.contactId));
  const brandOf = new Map(crm.brands.map((b) => [b.id, b]));
  const inShow = (c, id) => {
    if (id === 'never') return c.doNotContact || !!brandOf.get(c.brandId)?.doNotContact;
    if (id === 'all') return true;
    if (c.doNotContact || brandOf.get(c.brandId)?.doNotContact) return false;
    return { role: roleFit(c.jobTitle) === 3, ready: !contacted.has(c.id), contacted: contacted.has(c.id), noEmail: !c.email || c.emailStatus === 'Invalid', noBrand: !c.brandId }[id];
  };
  const q = plain(query);
  const shown = crm.contacts
    .filter((c) => inShow(c, show) && (!q || plain([contactName(c), c.email, c.jobTitle, c.company, brandOf.get(c.brandId)?.name, c.country, c.notes].join(' ')).includes(q)))
    .sort((a, b) => roleFit(b.jobTitle) - roleFit(a.jobTitle) || contactName(a).localeCompare(contactName(b)));
  const open = (c) => onOpen('contact', c);
  return (
    <>
      <section className="panel database">
        <div className="toolbar">
          <div className="search">
            <Search size={17} />
            <input aria-label="Search contacts" placeholder="Search names, brands, job titles…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <label className="fileButton">
            <FileUp size={15} />
            Import from Apollo
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={async (e) => {
                const [chosen] = e.target.files;
                e.target.value = '';
                if (chosen) setFile({ name: chosen.name, text: await chosen.text() });
              }}
            />
          </label>
        </div>
        {crm.contacts.length > 0 && (
          <div className="filters">
            {SHOW.map(([id, label]) => [id, label, crm.contacts.filter((c) => inShow(c, id)).length])
              .filter(([id, , n]) => id === 'all' || id === show || n)
              .map(([id, label, n]) => (
                <button key={id} className={show === id ? 'chosen' : ''} aria-pressed={show === id} onClick={() => setShow(id)}>
                  {label} {id !== 'all' && n}
                </button>
              ))}
          </div>
        )}
        {shown.length > 0 && (
          <div className="resultcount">
            {plural(shown.length, 'contact')} <span>People who work with creators come first</span>
          </div>
        )}
        {shown.length ? (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>CONTACT</th>
                  <th>BRAND</th>
                  <th>EMAIL</th>
                  <th>COUNTRY</th>
                  <th>STATUS</th>
                </tr>
              </thead>
              <tbody>
                {shown.slice(0, limit).map((c) => (
                  <tr key={c.id} tabIndex={0} onClick={() => open(c)} onKeyDown={(e) => e.key === 'Enter' && open(c)}>
                    <td>
                      <div className="person">
                        <Tile name={contactName(c)} />
                        <div>
                          <strong>{contactName(c)}</strong>
                          <small>{c.jobTitle || 'Job title missing'}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      {brandOf.get(c.brandId)?.name || c.company || <span className="muted">Not added</span>}
                      {!c.brandId && c.company && <small>Not linked to a brand</small>}
                    </td>
                    <td>
                      {c.email || <span className="muted">Missing</span>}
                      {c.email && <small>{c.emailStatus === 'Unknown' ? 'Not verified' : c.emailStatus}</small>}
                    </td>
                    <td>{c.country || '—'}</td>
                    <td>{c.doNotContact || brandOf.get(c.brandId)?.doNotContact ? <Badge value="Do not contact" /> : contacted.has(c.id) ? 'Contacted before' : ROLE_LABELS[roleFit(c.jobTitle)] || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {shown.length > limit && (
              <button type="button" className="textButton moreRows" onClick={() => setLimit(limit + PAGE)}>
                Show more of {shown.length}
              </button>
            )}
          </div>
        ) : (
          <Empty icon={Contact} title={crm.contacts.length ? 'Nobody matches' : 'No brand contacts yet'}>
            <p>{crm.contacts.length ? 'Try another search or view.' : 'Export contacts from Apollo as CSV and import the file here. You check everything before it’s saved.'}</p>
          </Empty>
        )}
      </section>
      {file && <ContactImport file={file} crm={crm} notify={notify} onClose={() => setFile(null)} />}
    </>
  );
}

const PERSON = [
  { key: 'firstName', label: 'First name' },
  { key: 'lastName', label: 'Last name' },
  { key: 'jobTitle', label: 'Job title' },
];
const DETAILS = [
  { key: 'email', label: 'Email' },
  { key: 'emailStatus', label: 'Email status', type: 'select', options: EMAIL_STATUS },
  { key: 'linkedin', label: 'LinkedIn' },
  { key: 'country', label: 'Country' },
  { key: 'department', label: 'Department' },
  { key: 'seniority', label: 'Seniority' },
  { key: 'source', label: 'Where you found them' },
  { key: 'notes', label: 'Notes', type: 'textarea', rows: 3 },
  { key: 'doNotContact', label: 'Do not contact this person', type: 'checkbox' },
];

export function ContactWindow({ record, isNew, crm, notify, copy, onOpen, onClose }) {
  const [start] = useState(() => ({ ...record, brandName: crm.brands.find((b) => b.id === record.brandId)?.name || '' }));
  const history = crm.outreach.filter((o) => o.contactId === record.id);
  const deals = crm.deals.filter((d) => d.contactId === record.id);
  return (
    <RecordWindow
      eyebrow={isNew ? 'NEW CONTACT' : 'CONTACT'}
      title={isNew ? 'Add a contact' : contactName(record)}
      noValidate
      value={start}
      isNew={isNew}
      onSave={async (value) => {
        await crm.saveContact(value, isNew ? null : record);
        notify('Contact saved');
      }}
      onDelete={() => crm.deleteContact(record.id).then(() => notify('Contact deleted'))}
      onClose={onClose}
    >
      {(value, change) => {
        const field = (item) => <Field key={item.key} field={item} value={value[item.key]} onChange={change} />;
        return (
          <>
            <div className="formgrid">
              {PERSON.map(field)}
              <BrandBox label="Brand or agency" id={value.brandId} name={value.brandName} brands={crm.brands} onChange={({ id, name }) => change({ brandId: id, brandName: name })} />
              {DETAILS.map(field)}
              {value.doNotContact && field({ key: 'doNotContactReason', label: 'Why', full: true })}
            </div>
            <div className="socialLinks">
              {value.email && !value.doNotContact && (
                <button type="button" onClick={() => copy(value.email, 'Email copied')}>
                  <Copy size={13} />
                  Copy email
                </button>
              )}
              <OutLink href={value.linkedin}>LinkedIn</OutLink>
            </div>
            {(history.length > 0 || deals.length > 0) && (
              <>
                <h3>With this person</h3>
                <ul className="recordList">
                  {history.map((o) => (
                    <li key={o.id}>
                      <div>
                        <b>
                          {o.brandName} {o.creatorName && <span>· {o.creatorName}</span>}
                        </b>
                        <Badge value={o.stage} />
                      </div>
                      <button type="button" onClick={() => onOpen('outreach', o)}>
                        Open
                      </button>
                    </li>
                  ))}
                  {deals.map((d) => (
                    <li key={d.id}>
                      <div>
                        <b>
                          Deal: {d.brandName} {d.creatorName && <span>· {d.creatorName}</span>}
                        </b>
                        <Badge value={d.stage} />
                      </div>
                      <button type="button" onClick={() => onOpen('deal', d)}>
                        Open
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        );
      }}
    </RecordWindow>
  );
}
