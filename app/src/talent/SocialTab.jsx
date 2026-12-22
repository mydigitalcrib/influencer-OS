// Social analytics: dated snapshots per platform, never overwritten by newer ones, with month-by-month growth.
import { useState } from 'react';
import { ChartNoAxesCombined, Pencil, Plus } from 'lucide-react';
import { engagementRateFrom, today } from '../data.js';
import { Segmented, shortDate } from '../ui.jsx';
import { METRICS, PLATFORMS, known, latestByPlatform, monthly, numberOr, snapshotsOf } from './model.js';
import { Empty, OutLink, RecordWindow } from './parts.jsx';

const PROFILE_FIELDS = { Instagram: 'instagram', TikTok: 'tiktok', YouTube: 'youtube' };
const isRate = (key) => key === 'engagementRate';
const show = (key, value) => (known(value) ? `${numberOr(value)}${isRate(key) ? '%' : ''}` : <span className="muted">Unknown</span>);

const FIELDS = [
  { key: 'platform', label: 'Platform', type: 'select', options: PLATFORMS },
  { key: 'date', label: 'Checked on', type: 'date', required: true },
  { key: 'username', label: 'Username', placeholder: '@name' },
  { key: 'url', label: 'Profile link', type: 'url' },
  { key: 'followers', label: 'Followers or subscribers', type: 'number', step: 1 },
  { key: 'avgViews', label: 'Average views', type: 'number' },
  { key: 'avgLikes', label: 'Average likes', type: 'number' },
  { key: 'avgComments', label: 'Average comments', type: 'number' },
  { key: 'avgReach', label: 'Average reach', type: 'number' },
  { key: 'engagementRate', label: 'Engagement rate (%)', type: 'number', max: 100 },
  { key: 'method', label: 'How the rate was worked out', full: true, placeholder: 'For example: likes + comments ÷ followers, last 12 posts' },
];
const AUDIENCE = [
  { key: 'audience', label: 'Audience', type: 'textarea', rows: 2 },
  { key: 'ages', label: 'Ages', placeholder: '25–34: 48%, 35–44: 22%' },
  { key: 'genders', label: 'Gender', placeholder: 'Women 81%, men 19%' },
  { key: 'topCountries', label: 'Top countries', placeholder: 'United States 60%, Canada 9%' },
  { key: 'topCities', label: 'Top cities' },
];
const SOURCE = [
  { key: 'source', label: 'Where the numbers come from', placeholder: 'Creator’s screenshot, media kit, public profile…' },
  { key: 'screenshot', label: 'Screenshot (link or where it’s saved)' },
];

function Change({ change, rate }) {
  if (!change || !change.amount) return null;
  const up = change.amount > 0;
  return (
    <small className={up ? 'up' : 'down'}>
      {up ? '+' : '−'}
      {numberOr(Math.abs(change.amount))}
      {rate ? ' pts' : change.percent !== null ? ` (${up ? '+' : '−'}${Math.abs(change.percent)}%)` : ''}
    </small>
  );
}

export default function SocialTab({ creator, talent, notify, onCreatorSaved }) {
  const [editing, setEditing] = useState(null); // { value, opened }
  const latest = latestByPlatform(talent.analytics, creator.id);
  const [chosen, setChosen] = useState('');
  const platform = latest.some((s) => s.platform === chosen) ? chosen : latest[0]?.platform;
  const months = platform ? monthly(talent.analytics, creator.id, platform) : [];
  const all = platform ? snapshotsOf(talent.analytics, creator.id, platform).reverse() : [];

  /** A new snapshot starts with what rarely changes, never with old numbers. */
  function add(name = platform || creator.primaryPlatform || 'Instagram') {
    const before = latest.find((s) => s.platform === name);
    setEditing({
      value: { id: crypto.randomUUID(), creatorId: creator.id, platform: name, date: today(), username: before?.username || '', url: before?.url || creator[PROFILE_FIELDS[name]] || '', method: before?.method || '', updateProfile: true },
    });
  }

  return (
    <>
      <div className="tabHead">
        <p className="help">Each check is kept with its date, so you can see growth. Anything left blank is “unknown”, not zero.</p>
        <button type="button" onClick={() => add()}>
          <Plus size={14} />
          Add numbers
        </button>
      </div>
      {!latest.length && (
        <Empty icon={ChartNoAxesCombined} title="No numbers yet">
          <p>Add today’s numbers for one platform. Next month’s will show the change.</p>
        </Empty>
      )}
      {latest.length > 0 && (
        <>
          <div className="platformCards">
            {latest.map((s) => (
              <div key={s.platform} className="platformCard">
                <b>{s.platform}</b>
                <small>{s.username}</small>
                <strong>{show('followers', s.followers)}</strong>
                <small>followers</small>
                <dl className="facts">
                  <div>
                    <dt>Average views</dt>
                    <dd>{show('avgViews', s.avgViews)}</dd>
                  </div>
                  <div>
                    <dt>Engagement</dt>
                    <dd>{show('engagementRate', s.engagementRate)}</dd>
                  </div>
                  <div>
                    <dt>Last checked</dt>
                    <dd>{shortDate(`${s.date}T12:00:00`)}</dd>
                  </div>
                </dl>
                <OutLink href={s.url}>Open profile</OutLink>
              </div>
            ))}
          </div>

          {latest.length > 1 && <Segmented label="Platform" value={platform} options={latest.map((s) => [s.platform, s.platform])} onChange={setChosen} />}
          <h3>{platform} by month</h3>
          <div className="tablewrap">
            <table className="numbers">
              <thead>
                <tr>
                  <th>MONTH</th>
                  {METRICS.map(([key, label]) => (
                    <th key={key}>{label.toUpperCase()}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {months.map(({ month, snapshot, change }) => (
                  <tr key={month}>
                    <td>
                      <strong>{new Date(`${month}-15T12:00:00`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</strong>
                    </td>
                    {METRICS.map(([key]) => (
                      <td key={key}>
                        {show(key, snapshot[key])}
                        <Change change={change[key]} rate={isRate(key)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3>Every {platform} check</h3>
          <ul className="recordList">
            {all.map((s) => (
              <li key={s.id}>
                <div>
                  <b>{shortDate(`${s.date}T12:00:00`)}</b>
                  <small>
                    {[`${numberOr(s.followers)} followers`, s.source || 'No source noted'].join(' · ')}
                  </small>
                  {AUDIENCE.filter(({ key }) => s[key]).map(({ key, label }) => (
                    <small key={key}>
                      {label}: {s[key]}
                    </small>
                  ))}
                  {s.screenshot && (/^https:/.test(s.screenshot) ? <OutLink href={s.screenshot}>Screenshot</OutLink> : <small>Screenshot: {s.screenshot}</small>)}
                </div>
                <button type="button" className="icon" aria-label={`Correct the ${s.date} numbers`} title="Correct a mistake" onClick={() => setEditing({ value: s, opened: s })}>
                  <Pencil size={15} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {editing && (
        <RecordWindow
          eyebrow="SOCIAL ANALYTICS"
          title={editing.opened ? 'Correct these numbers' : 'Add numbers'}
          value={editing.value}
          isNew={!editing.opened}
          fields={(value) => [
            ...FIELDS,
            ...AUDIENCE,
            ...SOURCE,
            !editing.opened && PROFILE_FIELDS[value.platform] && { key: 'updateProfile', label: 'Also update the followers and views on their profile', type: 'checkbox' },
          ]}
          onSave={async ({ updateProfile, ...value }) => {
            const saved = await talent.saveSnapshot(value, { opened: editing.opened, updateProfile: !editing.opened && updateProfile });
            if (saved.creator) onCreatorSaved(saved.creator);
            setChosen(value.platform);
            notify('Numbers saved');
          }}
          onDelete={() => talent.deleteLinked('analytics', editing.value.id)}
          onClose={() => setEditing(null)}
        >
          {(value, change) => {
            const rate = engagementRateFrom(value.avgLikes, value.avgComments, value.followers);
            return (
              rate &&
              String(value.engagementRate ?? '') !== rate && (
                <button type="button" className="textButton" onClick={() => change({ engagementRate: rate, method: 'Average likes + comments ÷ followers' })}>
                  Use {rate}% as the engagement rate (likes + comments ÷ followers)
                </button>
              )
            );
          }}
        </RecordWindow>
      )}
    </>
  );
}
