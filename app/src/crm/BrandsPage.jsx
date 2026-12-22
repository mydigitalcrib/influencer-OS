// Brand Database: every brand and agency, with ready-made views.
import { useMemo, useState } from 'react';
import { Building2, Search } from 'lucide-react';
import Tile from '../alive/Tile.jsx';
import { plural } from '../data.js';
import { Badge, Empty } from '../talent/parts.jsx';
import { shortDay } from '../ui.jsx';
import { BRAND_VIEWS, brandStory, domainOf, inBrandView, plain } from './model.js';

const PAGE = 100;

export default function BrandsPage({ crm, creators, onOpen }) {
  const [query, setQuery] = useState('');
  const [view, setView] = useState('all');
  const [industry, setIndustry] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const all = useMemo(() => crm.brands.map((brand) => ({ brand, story: brandStory(brand, crm) })), [crm.brands, crm.contacts, crm.outreach, crm.deals, crm.communications]);
  const industries = [...new Set(crm.brands.map((b) => b.industry.trim()).filter(Boolean))].sort();
  const counts = Object.fromEntries(BRAND_VIEWS.map(([id]) => [id, all.filter(({ brand, story }) => inBrandView(brand, id, story, creators)).length]));
  const q = plain(query);
  const shown = all
    .filter(({ brand, story }) => inBrandView(brand, view, story, creators) && (!industry || brand.industry.trim() === industry))
    .filter(({ brand }) => !q || plain([brand.name, brand.website, brand.parentCompany, brand.industry, brand.categories, brand.markets, brand.notes].join(' ')).includes(q))
    .sort((a, b) => a.brand.name.localeCompare(b.brand.name));
  const open = (brand) => onOpen('brand', brand);
  return (
    <section className="panel database">
      <div className="toolbar">
        <div className="search">
          <Search size={17} />
          <input aria-label="Search brands" placeholder="Search brands, industries, notes…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        {industries.length > 1 && (
          <select aria-label="Filter by industry" value={industry} onChange={(e) => setIndustry(e.target.value)}>
            <option value="">All industries</option>
            {industries.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        )}
      </div>
      {crm.brands.length > 0 && (
        <div className="filters">
          {BRAND_VIEWS.filter(([id]) => id === 'all' || id === view || counts[id]).map(([id, label]) => (
            <button key={id} className={view === id ? 'chosen' : ''} aria-pressed={view === id} onClick={() => setView(id)}>
              {label} {id !== 'all' && counts[id]}
            </button>
          ))}
        </div>
      )}
      {shown.length > 0 && <div className="resultcount">{plural(shown.length, 'brand')}</div>}
      {shown.length ? (
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>BRAND</th>
                <th>INDUSTRY</th>
                <th>RELATIONSHIP</th>
                <th>PRIORITY</th>
                <th>CONTACTS</th>
                <th>OUTREACH · DEALS</th>
                <th>LAST CONTACT</th>
                <th>FOLLOW-UP</th>
              </tr>
            </thead>
            <tbody>
              {shown.slice(0, limit).map(({ brand, story }) => (
                <tr key={brand.id} tabIndex={0} onClick={() => open(brand)} onKeyDown={(e) => e.key === 'Enter' && open(brand)}>
                  <td>
                    <div className="person">
                      <Tile name={brand.name} />
                      <div>
                        <strong>{brand.name}</strong>
                        <small>{[brand.type === 'Agency' && 'Agency', domainOf(brand.website) || 'Website missing'].filter(Boolean).join(' · ')}</small>
                      </div>
                    </div>
                  </td>
                  <td>{brand.industry || <span className="muted">Not added</span>}</td>
                  <td>
                    <Badge value={brand.doNotContact ? 'Do not contact' : brand.status} />
                  </td>
                  <td>{brand.priority || '—'}</td>
                  <td>{story.contacts.length || '—'}</td>
                  <td>{story.outreach.length || story.deals.length ? `${story.outreach.length} · ${story.deals.length}` : '—'}</td>
                  <td>{shortDay(story.lastInteraction) || '—'}</td>
                  <td>{shortDay(story.nextFollowUp) || '—'}</td>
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
        <Empty icon={Building2} title={crm.brands.length ? 'No brands match' : 'Your brands will live here'}>
          <p>{crm.brands.length ? 'Try another search or view.' : 'Add one, or import contacts from Apollo: their brands are added for you.'}</p>
          {!crm.brands.length && (
            <button type="button" onClick={() => onOpen('brand')}>
              + Add your first brand
            </button>
          )}
        </Empty>
      )}
    </section>
  );
}
