// My Roster: the creators Isabelle works with. Nobody is here until she adds them.
import { useMemo, useState } from 'react';
import { HeartHandshake, Plus, Search } from 'lucide-react';
import { plural, searchText, today } from '../data.js';
import { shortDate, shortDay } from '../ui.jsx';
import { biggestPlatform } from './discovery.js';
import { totalsText } from '../finance/model.js';
import { FORMER, RELATIONSHIPS, fullName, isActive, lastContact, latestByPlatform, numberOr, onRoster } from './model.js';
import { Badge, ChooseCreator, Empty, tintOf } from './parts.jsx';
import { byNeed, rosterFacts } from './roster.js';

/** "Instagram 48,200 · TikTok 12,000", or the profile's own count when there are no snapshots. */
function followersLine(creator, analytics) {
  const latest = latestByPlatform(analytics, creator.id).filter((s) => numberOr(s.followers, ''));
  if (latest.length) return latest.map((s) => `${s.platform} ${numberOr(s.followers)}`).join(' · ');
  const biggest = biggestPlatform(creator);
  return biggest ? `${numberOr(biggest.followers)} followers` : 'Followers unknown';
}

export default function RosterPage({ creators, talent, choosing, onChoosing, onRelate, onOpenCreator }) {
  const [show, setShow] = useState('active');
  const [query, setQuery] = useState('');
  const roster = useMemo(() => creators.filter(onRoster), [creators]);
  const counts = RELATIONSHIPS.map((name) => [name, roster.filter((c) => c.relationship === name).length]).filter(([, count]) => count);
  const q = query.trim().toLowerCase();
  const shown = byNeed(roster.filter((c) => (show === 'active' ? isActive(c) : c.relationship === show) && (!q || searchText(c).includes(q))).map((c) => ({ c, facts: rosterFacts(c, talent) })));

  return (
    <>
      {!roster.length ? (
        <section className="panel">
          <Empty icon={HeartHandshake} title="Your roster starts with you">
            <p>Choose the creators you work with from the ones you already have. Nobody is added by itself, and their history comes along.</p>
            <button type="button" className="primary" onClick={() => onChoosing(true)}>
              <Plus size={16} />
              Choose a creator
            </button>
          </Empty>
        </section>
      ) : (
        <>
          <div className="toolbar panel talentTools">
            <div className="search">
              <Search size={17} />
              <input aria-label="Search my roster" placeholder="Search your roster…" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <div className="filters">
              <button type="button" className={show === 'active' ? 'chosen' : ''} aria-pressed={show === 'active'} onClick={() => setShow('active')}>
                Current · {roster.filter(isActive).length}
              </button>
              {counts.map(([name, count]) => (
                <button type="button" key={name} className={show === name ? 'chosen' : ''} aria-pressed={show === name} onClick={() => setShow(name)}>
                  {name} · {count}
                </button>
              ))}
            </div>
          </div>
          <div className="rosterGrid">
            {shown.map(({ c, facts }) => {
              const { needs } = facts;
              const contact = lastContact(talent.communications, c.id);
              return (
                <button type="button" key={c.id} className="panel rosterCard" onClick={() => onOpenCreator(c)}>
                  <span className="rosterBook" aria-hidden="true">
                    <span className="bookPages" />
                    <span className={`bookCover t${tintOf(c)}`}>
                      {c.avatar ? <img src={c.avatar} alt="" /> : `${c.firstName?.[0] || ''}${c.lastName?.[0] || ''}`}
                    </span>
                    {needs.length > 0 && <span className="bookmark">{needs.length}</span>}
                  </span>
                  <span className="rosterPage">
                    <strong>{fullName(c)}</strong>
                    <small>{[c.niche, c.country].filter(Boolean).join(' · ') || 'Niche not added'}</small>
                    <Badge value={c.relationship} />
                    <small>{followersLine(c, talent.analytics)}</small>
                    <small>{contact ? `Last contact ${shortDate(`${contact}T12:00:00`)}` : 'No contact logged yet'}</small>
                  </span>
                  <span className="rosterFacts">
                    <span>
                      <small>Open deals</small>
                      <b>{facts.open || 'None'}</b>
                    </span>
                    <span>
                      <small>Their value</small>
                      <b>{totalsText(facts.money).join(' + ') || '—'}</b>
                    </span>
                    <span>
                      <small>Next date</small>
                      <b className={facts.next && facts.next <= today() ? 'due' : ''}>{facts.next ? shortDay(facts.next) : 'Not set'}</b>
                    </span>
                  </span>
                  {c.nextAction && c.relationship !== FORMER && (
                    <span className="nextAction">
                      <b>Next:</b> {c.nextAction}
                    </span>
                  )}
                  {needs.length > 0 && (
                    <span className="needs">
                      {needs.map((text) => (
                        <span key={text}>{text}</span>
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {!shown.length && <p className="help noMatches">{q ? 'Nobody on this list matches your search.' : 'Nobody here right now.'}</p>}
        </>
      )}
      {choosing && (
        <ChooseCreator
          title="Add to My Roster"
          text={`${plural(creators.length - roster.length, 'creator')} not on your roster yet. Not in the list? Add them with “Add creator” on the Creators page first.`}
          creators={creators.filter((c) => !onRoster(c))}
          onChoose={(c) => {
            onChoosing(false);
            onRelate(c);
          }}
          onClose={() => onChoosing(false)}
        />
      )}
    </>
  );
}
