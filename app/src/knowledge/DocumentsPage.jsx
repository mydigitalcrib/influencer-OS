// Documents & Links: where every file is. Only links and places are kept here, never the files.
import { useState } from 'react';
import { FolderOpen, Pencil, Search, Star } from 'lucide-react';
import { plain } from '../crm/model.js';
import { aboutText } from '../daily/model.js';
import { Chips, Some, attempt } from '../daily/parts.jsx';
import { Empty, OutLink } from '../talent/parts.jsx';
import { shortDay } from '../ui.jsx';
import { ACTION, ALL_TYPES, MARKS, documentText, linksElsewhere } from './model.js';

const VIEWS = [
  ['all', 'Everything', () => true],
  ['favorites', 'Favorites', (d) => d.favorite],
  ['often', 'Frequently used', (d) => (d.marks || []).includes('Frequently used')],
  ['company', 'Company', (d) => d.area],
  ['creators', 'Creators', (d) => d.creatorId],
  ['business', 'Brands & deals', (d) => d.brandId || d.dealId || d.campaignId],
  ['general', 'General', (d) => !d.creatorId && !d.brandId && !d.dealId && !d.campaignId],
];

export default function DocumentsPage({ crm, data, notify, onOpen }) {
  const [view, setView] = useState('all');
  const [type, setType] = useState('');
  const [mark, setMark] = useState('');
  const [query, setQuery] = useState('');
  const q = plain(query);
  const found = crm.documents.filter((d) => (!type || d.type === type) && (!mark || (d.marks || []).includes(mark)) && (!q || documentText(d, data).includes(q)));
  const shown = found.filter(VIEWS.find(([id]) => id === view)[2]).sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || (b.date || '').localeCompare(a.date || '') || a.title.localeCompare(b.title));
  const others = linksElsewhere(data).filter((x) => (!type || x.type === type) && (!q || plain(`${x.type} ${x.title} ${x.link}`).includes(q)));
  return (
    <>
      <div className="toolbar panel talentTools">
        <div className="search">
          <Search size={17} />
          <input aria-label="Search documents" placeholder="Search documents, links, people…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All types</option>
          {ALL_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select aria-label="Mark" value={mark} onChange={(e) => setMark(e.target.value)}>
          <option value="">All marks</option>
          {MARKS.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </div>
      <Chips label="Which documents" value={view} options={VIEWS.map(([id, label, test]) => [id, label, found.filter(test).length])} onChange={setView} />
      <section className="panel requests">
        {!shown.length ? (
          <Empty icon={FolderOpen} title={crm.documents.length ? 'Nothing here' : 'No documents yet'}>
            <p>{crm.documents.length ? 'Try another search or view.' : 'Add a link, or a note of where a file is. The file stays where it is.'}</p>
          </Empty>
        ) : (
          <Some items={shown} limit={25} key={view}>
            {(some) => (
              <ul className="recordList wrapList">
                {some.map((d) => (
                  <li key={d.id}>
                    <button type="button" className={`icon star${d.favorite ? ' on' : ''}`} aria-pressed={!!d.favorite} aria-label={`Favorite: ${d.title}`} onClick={() => attempt(crm.patchDocument(d.id, { favorite: !d.favorite }), notify)}>
                      <Star size={15} fill={d.favorite ? 'currentColor' : 'none'} />
                    </button>
                    <div>
                      <button type="button" className="dayMain" onClick={() => onOpen('document', d)}>
                        <b>{d.title}</b>
                        <small>{[d.type, aboutText(d, data), d.date && shortDay(d.date), d.place && `Saved in ${d.place}`].filter(Boolean).join(' · ')}</small>
                        {d.purpose && <small>{d.purpose}</small>}
                        {(d.marks || []).length > 0 && <small>{[d.area, ...d.marks].filter(Boolean).join(' · ')}</small>}
                      </button>
                      {(d.marks || []).includes(ACTION) ? <small className="warnText">Opening it does something. Open it from its details.</small> : <OutLink href={d.link}>Open</OutLink>}
                    </div>
                    <button type="button" className="icon" aria-label={`Edit ${d.title}`} title="Edit" onClick={() => onOpen('document', d)}>
                      <Pencil size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Some>
        )}
      </section>
      {others.length > 0 && ['all', 'creators', 'business'].includes(view) && (
        <section className="panel requests">
          <h2>Links in other places</h2>
          <p className="help">From your creators, deals, campaigns and reports. Change them there.</p>
          <Some items={others.filter((x) => view === 'all' || (view === 'creators') === (x.open[0] === 'creator'))}>
            {(some) => (
              <ul className="recordList wrapList">
                {some.map((x) => (
                  <li key={x.key}>
                    <div>
                      <b>{x.title}</b>
                      <small>{x.type}</small>
                      <OutLink href={x.link}>Open</OutLink>
                    </div>
                    <button type="button" onClick={() => onOpen(...x.open)}>
                      See the {x.open[0]}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Some>
        </section>
      )}
    </>
  );
}
