// Pricing: choose who it's for (a saved creator, or any account), then read the rates. The app never goes online to look
// numbers up, so each account has a link that opens it in another tab.
import { useRef, useState } from 'react';
import { ArrowUpRight, Save, Search, UserPlus, X } from 'lucide-react';
import { handlesOf } from '../csv.js';
import { formatFollowers, plural } from '../data.js';
import { PricingCalculator } from '../Pricing.jsx';
import { fullName } from '../talent/model.js';
import { Avatar } from '../talent/parts.jsx';
import { ACCOUNTS, EMPTY_ESTIMATE, averageViews, estimateChanges, estimateFor, estimateStart, findCreators, ownerOf, readAccount, viewShare } from './model.js';
import './pricing.css';

const handleText = (c) => handlesOf(c).map((h) => `@${h.handle}`)[0] || '';

function PersonSearch({ creators, onCreator, onAccount }) {
  const [text, setText] = useState('');
  const box = useRef(null);
  const found = findCreators(creators, text);
  const account = readAccount(text);
  const isNew = account && !ownerOf(creators, account);
  const choose = (action) => {
    setText('');
    action();
  };
  /** Up and down go through the results. */
  function move(e) {
    if (e.key === 'Escape' && text) return setText('');
    if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    const stops = [...box.current.querySelectorAll('input, button.result')];
    const next = stops[stops.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1)];
    if (!next) return;
    e.preventDefault();
    next.focus();
  }
  return (
    <div className="priceSearch" ref={box} onKeyDown={move}>
      <div className="search">
        <Search size={17} />
        <input
          aria-label="Find a creator by name, handle or link"
          placeholder="Creator’s name, @handle or profile link"
          value={text}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            box.current.querySelector('button.result')?.click();
          }}
        />
      </div>
      {text.trim().length > 1 && (
        <div className="priceResults">
          {found.map((c) => (
            <button key={c.id} type="button" className="result" onClick={() => choose(() => onCreator(c))}>
              <Avatar creator={c} />
              <span>
                <b>{fullName(c)}</b>
                <small>{[handleText(c), c.niche, formatFollowers(c.followers) !== '—' && `${formatFollowers(c.followers)} followers`].filter(Boolean).join(' · ')}</small>
              </span>
            </button>
          ))}
          {isNew && (
            <div className="newAccount">
              <span>
                Not in your creators: <b>@{account.handle}</b>. Use it on
              </span>
              {ACCOUNTS.filter((a) => !account.field || a.field === account.field).map((a) => (
                <button key={a.field} type="button" className="result" onClick={() => choose(() => onAccount(a.field, account.field ? account.link : a.profile + account.handle))}>
                  {a.name}
                </button>
              ))}
            </div>
          )}
          {!found.length && !isNew && <p>Nobody saved with that name. For someone new, type their @handle or paste the link to their profile.</p>}
        </div>
      )}
    </div>
  );
}

/** An account on one platform, with its followers. */
function AccountBox({ a, estimate, onChange, creators, creator, onCreator }) {
  const account = readAccount(estimate[a.field], a.field);
  const typed = estimate[a.field].trim();
  const owner = !creator && account && ownerOf(creators, account);
  const name = creator ? fullName(creator) : ACCOUNTS.map((x) => readAccount(estimate[x.field], x.field)?.handle).find(Boolean);
  const posts = averageViews(estimate[a.posts]);
  const share = viewShare(estimate[a.views], estimate[a.followers]);
  return (
    <div className="priceAccount">
      <label>
        {a.name} handle
        <input placeholder="@handle or link" value={/^https?:/.test(typed) && account ? `@${account.handle}` : estimate[a.field]} autoComplete="off" spellCheck={false} onChange={(e) => onChange({ [a.field]: e.target.value })} />
      </label>
      <div className="accountLink">
        {account ? (
          <a href={account.link} target="_blank" rel="noreferrer">
            Open on {a.name} <ArrowUpRight size={14} />
          </a>
        ) : typed ? (
          <small className="stopText">This isn’t on {a.name}</small>
        ) : a.search && name ? (
          <a href={a.search + encodeURIComponent(name)} target="_blank" rel="noreferrer">
            Look for them on {a.name} <ArrowUpRight size={14} />
          </a>
        ) : null}
        {owner && (
          <button type="button" onClick={() => onCreator(owner)}>
            Saved: use {fullName(owner)}
          </button>
        )}
      </div>
      <label>
        {a.field === 'youtube' ? 'Subscribers' : 'Followers'}
        <input type="number" min={0} step={1} inputMode="numeric" placeholder="Not known" value={estimate[a.followers]} onChange={(e) => onChange({ [a.followers]: e.target.value })} />
      </label>
      <label>
        Views of recent posts
        <input
          placeholder="12.4K 8,900 15K…"
          value={estimate[a.posts]}
          autoComplete="off"
          onChange={(e) => {
            const { average } = averageViews(e.target.value);
            onChange({ [a.posts]: e.target.value, ...(average === null ? estimate[a.posts] && { [a.views]: '' } : { [a.views]: String(average) }) });
          }}
        />
      </label>
      <small className="viewShare" aria-live="polite">
        {posts.unread.length ? (
          <span className="stopText">Can’t read: {posts.unread.join(', ')}</span>
        ) : posts.count ? (
          `Average of ${plural(posts.count, 'post')}: ${posts.average.toLocaleString('en')} views`
        ) : (
          'Separate posts with a space'
        )}
      </small>
      <small className="viewShare">{share && `Average views are ${share} of followers`}</small>
    </div>
  );
}

export function PricingPanel({ creators, estimate, onEstimate, onSave, onOpen, onAdd }) {
  const [busy, setBusy] = useState(false);
  const creator = creators.find((c) => c.id === estimate.creatorId);
  const change = (patch) => onEstimate((e) => ({ ...e, ...patch }));
  const pick = (c) => onEstimate(estimateFor(c));
  const changes = creator ? estimateChanges(creator, estimate) : {};
  const account = !creator && ACCOUNTS.map((a) => readAccount(estimate[a.field], a.field)).find(Boolean);
  const used = Object.values(estimate).some(Boolean);
  async function save() {
    setBusy(true);
    const saved = await onSave(creator, changes);
    if (saved) pick(saved);
    setBusy(false);
  }
  return (
    <section className="panel pricingPanel">
      <PersonSearch
        creators={creators}
        onCreator={pick}
        onAccount={(field, link) => onEstimate({ ...EMPTY_ESTIMATE, [field]: link })}
      />
      {used && (
        <div className="priceWho" aria-live="polite">
          {creator && <Avatar creator={creator} />}
          <span className="whoName">
            <b>{creator ? fullName(creator) : account ? `@${account.handle}` : 'Quick estimate'}</b>
            <small>
              {creator
                ? [creator.niche, formatFollowers(creator.followers) !== '—' && `${formatFollowers(creator.followers)} followers`].filter(Boolean).join(' · ')
                : account
                  ? 'Not in your creators yet'
                  : 'Not linked to anyone'}
            </small>
          </span>
          {creator && Object.keys(changes).length > 0 && (
            <button type="button" className="primary" disabled={busy} onClick={save}>
              <Save size={15} /> Save to their profile
            </button>
          )}
          {creator && (
            <button type="button" onClick={() => onOpen(creator)}>
              Open profile
            </button>
          )}
          {account && !ownerOf(creators, account) && (
            <button type="button" onClick={() => onAdd(estimateStart(estimate))}>
              <UserPlus size={15} /> Add to creators
            </button>
          )}
          <button type="button" aria-label="Start again" title="Start again" onClick={() => onEstimate(EMPTY_ESTIMATE)}>
            <X size={15} />
          </button>
        </div>
      )}
      <PricingCalculator
        values={estimate}
        onChange={(patch) => change({ ...patch, ...Object.fromEntries(ACCOUNTS.filter((a) => a.views in patch).map((a) => [a.posts, ''])) })}
        extra={(key) => {
          const a = ACCOUNTS.find((x) => x.views === key);
          return <AccountBox a={a} estimate={estimate} onChange={change} creators={creators} creator={creator} onCreator={pick} />;
        }}
      />
    </section>
  );
}
