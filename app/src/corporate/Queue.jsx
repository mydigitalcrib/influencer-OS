// The review queue: people waiting to be looked up in the company's Orvane OS, one after another, with as few clicks as possible.
import { useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Search, Settings2, ShieldCheck } from 'lucide-react';
import { formatFollowers, plural, searchText, shortDay, today } from '../data.js';
import { attempt } from '../daily/parts.jsx';
import { fullName } from '../talent/model.js';
import { Avatar, Badge, Empty, OutLink, StageBadge } from '../talent/parts.jsx';
import { Window } from '../ui.jsx';
import { CheckForm, CopyDetails } from './parts.jsx';
import { NOT_CHECKED, PENDING, QUEUE_VIEWS, checkedToday, clarificationText, corporateOf, corporateSettings, gateFor, queue, recordUrl, stateOf } from './model.js';

export default function Queue({ creators, crm, start = 'pending', notify, copy, onCreatorSaved, onOpenCreator }) {
  const [view, setView] = useState(start);
  const [query, setQuery] = useState('');
  const [currentId, setCurrentId] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const day = today();
  const { settings } = crm;
  const views = useMemo(() => queue(creators, settings, day), [creators, settings, day]);
  const q = query.trim().toLowerCase();
  const list = views[view].filter((c) => !q || searchText(c).includes(q));
  const current = list.find((c) => c.id === currentId) || list[0];
  const { dailyGoal } = corporateSettings(settings);
  const done = checkedToday(creators, day);
  const next = () => {
    const i = list.findIndex((c) => c.id === current?.id);
    setCurrentId((list[i + 1] || list[0])?.id || '');
  };
  return (
    <>
      <section className="panel queueTop">
        <div>
          <b>{dailyGoal ? `${done} of ${dailyGoal} checked today` : `${done} checked today`}</b>
          <small>Look each one up in the company’s system before writing to them. Nothing here changes anything there.</small>
          {dailyGoal > 0 && (
            <div className="progress">
              <i style={{ width: `${Math.min(100, (done / dailyGoal) * 100)}%` }} />
            </div>
          )}
        </div>
        <button type="button" onClick={() => setSettingsOpen(true)}>
          <Settings2 size={14} /> Settings
        </button>
      </section>
      <div className="toolbar panel talentTools">
        <select aria-label="Which people" value={view} onChange={(e) => { setView(e.target.value); setCurrentId(''); }}>
          {QUEUE_VIEWS.map(([id, label]) => (
            <option key={id} value={id}>
              {label} ({views[id].length})
            </option>
          ))}
        </select>
        <div className="search">
          <Search size={17} />
          <input aria-label="Search the queue" placeholder="Search this list…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>
      {!list.length ? (
        <section className="panel">
          <Empty icon={ShieldCheck} title={q ? 'Nobody matches' : 'Nobody here'}>
            <p>{q ? 'Try another search.' : view === 'pending' ? 'Everyone has been checked.' : 'Choose another list above.'}</p>
          </Empty>
        </section>
      ) : (
        <div className="queue">
          <section className="panel queueList" aria-label="People">
            <ul>
              {list.slice(0, 200).map((c) => (
                <li key={c.id}>
                  <button type="button" aria-current={c.id === current.id} onClick={() => setCurrentId(c.id)}>
                    <Avatar creator={c} />
                    <span>
                      <b>{fullName(c)}</b>
                      <small>{[c.niche, c.followers && formatFollowers(c.followers)].filter(Boolean).join(' · ') || 'No details yet'}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {list.length > 200 && <p className="help">Showing the first 200 of {list.length}. Search to find the rest.</p>}
          </section>
          <Card key={`${current.id}-${corporateOf(current).log.length}`} creator={current} {...{ view, crm, notify, copy, onCreatorSaved, onOpenCreator }} left={list.length} onNext={next} />
        </div>
      )}
      {settingsOpen && <QueueSettings crm={crm} notify={notify} onClose={() => setSettingsOpen(false)} />}
    </>
  );
}

function Card({ creator, view, crm, notify, copy, left, onCreatorSaved, onOpenCreator, onNext }) {
  const { settings } = crm;
  const [opened] = useState(() => corporateOf(creator));
  const [value, setValue] = useState({ ...opened, state: opened.state === NOT_CHECKED ? PENDING : opened.state, verifiedOn: '', profileUrl: creator.orvaneProfileUrl || '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const top = useRef(null);
  const archived = view === 'archived';
  const facts = [
    ['Followers', formatFollowers(creator.followers)],
    ['Main platform', creator.primaryPlatform],
    ['Country', creator.country],
    ['Niche', creator.niche],
    ['Public email', creator.email],
    ['Representation', [creator.representation || 'Not checked', creator.agency].filter(Boolean).join(', ')],
    ['Talent Manager', opened.manager || opened.inTalksManager],
    ['Last checked', opened.verifiedOn && shortDay(opened.verifiedOn)],
  ];
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const saved = await crm.saveCheck(creator.id, value, opened);
      onNext();
      onCreatorSaved(saved);
      notify(gateFor(saved, settings).review ? `${fullName(creator)}: saved, and kept for review because the details contradict each other` : `${fullName(creator)}: ${value.state}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  const restore = async () => {
    const saved = await attempt(crm.restoreProspect(creator.id), notify, `${fullName(creator)} is back`);
    if (saved) onCreatorSaved(saved);
  };
  return (
    <form className="panel queueCard" ref={top} onSubmit={save} aria-label={fullName(creator)}>
      <div className="queueWho">
        <Avatar creator={creator} size="big" />
        <div>
          <h2>{fullName(creator)}</h2>
          <div className="noteFoot">
            <Badge value={stateOf(creator, settings)} />
            <StageBadge creator={creator} />
          </div>
        </div>
      </div>
      <div className="socialLinks">
        {[['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['youtube', 'YouTube']].map(([key, label]) => (
          <OutLink key={key} href={creator[key]}>
            {label}
          </OutLink>
        ))}
      </div>
      <dl className="factRow">
        {facts.map(([label, text]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{text && text !== '—' ? text : 'Unknown'}</dd>
          </div>
        ))}
      </dl>
      <CopyDetails creator={creator} copy={copy} />
      <div className="deskActions">
        <a className="buttonLink" href={recordUrl(creator, settings)} target="_blank" rel="noreferrer">
          {creator.orvaneProfileUrl ? 'Open their Orvane OS record ↗' : 'Open corporate Orvane OS ↗'}
        </a>
        <button type="button" onClick={() => onOpenCreator(creator)}>
          Open saved profile
        </button>
        <button type="button" onClick={() => copy(clarificationText({ ...creator, corporate: value }), 'Message copied. Check it and send it yourself on Slack.')}>
          Copy a question for the team
        </button>
      </div>
      {archived ? (
        <div className="questionActions">
          <button type="button" className="primary" onClick={restore}>
            Bring back
          </button>
        </div>
      ) : (
        <>
          <CheckForm value={value} idPrefix={`queue-${creator.id}`} change={(patch) => { setError(''); setValue((v) => ({ ...v, ...patch })); }} />
          {error && (
            <p className="saveError" role="alert">
              {error}
            </p>
          )}
          <div className="questionActions">
            <button type="button" onClick={onNext} disabled={left < 2}>
              Skip <ArrowRight size={14} />
            </button>
            <button className="primary" disabled={busy}>
              {left > 1 ? 'Save and next' : 'Save'} <Check size={15} />
            </button>
          </div>
        </>
      )}
      <p className="help">{plural(left, 'person', 'people')} in this list</p>
    </form>
  );
}

function QueueSettings({ crm, notify, onClose }) {
  const now = corporateSettings(crm.settings);
  const [form, setForm] = useState({ freshDays: now.freshDays, dailyGoal: now.dailyGoal, osUrl: now.osUrl });
  const [error, setError] = useState('');
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  return (
    <Window eyebrow="CORPORATE ORVANE OS" title="How you check people" className="recordWindow" onClose={onClose}>
      <form
        className="stackForm"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await crm.saveCorporateSettings(form);
            notify('Saved');
            onClose();
          } catch (err) {
            setError(err.message);
          }
        }}
      >
        <label>
          Ask me to check someone again after this many days (0 = never)
          <input type="number" min={0} max={365} value={form.freshDays} onChange={set('freshDays')} />
        </label>
        <p className="help">This is your own reminder. The handbook doesn’t give an official expiry: requires management confirmation.</p>
        <label>
          People to check per day (0 = no goal)
          <input type="number" min={0} max={365} value={form.dailyGoal} onChange={set('dailyGoal')} />
        </label>
        <label>
          Address of the company’s Orvane OS
          <input type="url" value={form.osUrl} onChange={set('osUrl')} />
        </label>
        {error && (
          <p className="saveError" role="alert">
            {error}
          </p>
        )}
        <div className="questionActions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary">Save</button>
        </div>
      </form>
    </Window>
  );
}
