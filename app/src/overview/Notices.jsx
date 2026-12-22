// The notices window (the bell), with what to be told about, and optional computer notifications.
import { useEffect, useState } from 'react';
import { BellOff, CalendarClock, EyeOff, Settings2 } from 'lucide-react';
import { addDays } from '../calendar.js';
import { attempt } from '../daily/parts.jsx';
import { plural } from '../data.js';
import { Empty } from '../talent/parts.jsx';
import { ActionMenu, Window } from '../ui.jsx';
import { RULES, byRule, noticeSettings, ruleTitle } from './notices.js';

function hideItems(n, { crm, all, day, notify }) {
  const hide = (until, said) => () => attempt(crm.hideNotice(n.id, until, all.map((x) => x.id)), notify, () => said);
  return [
    { label: 'Remind me tomorrow', icon: CalendarClock, onSelect: hide(addDays(day, 1), 'You’ll see it again tomorrow') },
    { label: 'Remind me in a week', icon: CalendarClock, onSelect: hide(addDays(day, 7), 'You’ll see it again in a week') },
    { label: 'Hide until it changes', icon: EyeOff, onSelect: hide('', 'Hidden until something changes') },
  ];
}

export const NoticeRow = ({ notice, tools, onOpen }) => (
  <li className="dayRow">
    <button type="button" className="dayMain" onClick={() => onOpen(notice)}>
      <b>{notice.title}</b>
      <small>{tools.withRule ? `${ruleTitle(notice.rule)}. ${notice.text}` : notice.text}</small>
    </button>
    <ActionMenu label={`Remind later or hide “${notice.title}”`} items={hideItems(notice, tools)} />
  </li>
);

/** list: the ones shown; all: also the hidden ones. start: a rule to open first. */
export function NoticesWindow({ list, all, crm, day, start = '', desktop, onDesktop, notify, onOpen, onClose }) {
  const [settings, setSettings] = useState(false);
  const groups = byRule(list);
  const hidden = all.length - list.length;
  const tools = { crm, all, day, notify };
  if (settings) return <NoticeSettings crm={crm} desktop={desktop} onDesktop={onDesktop} notify={notify} onClose={() => setSettings(false)} />;
  return (
    <Window
      title="Needs your attention"
      eyebrow={plural(list.length, 'notice')}
      className="noticesWindow"
      onClose={onClose}
      footer={
        <>
          {hidden > 0 && (
            <button type="button" onClick={() => attempt(crm.showNotices(), notify, () => 'All notices are back')}>
              Show {hidden} hidden
            </button>
          )}
          <button type="button" onClick={() => setSettings(true)}>
            <Settings2 size={14} /> Choose what to be told
          </button>
        </>
      }
    >
      {groups.length ? (
        groups.map(({ rule, title, items }) => (
          <details key={rule} className="noticeGroup" open={start ? start === rule : groups.length < 4 || items.length < 4}>
            <summary>
              {title} <span>{items.length}</span>
            </summary>
            <ul className="dayList">
              {items.map((n) => (
                <NoticeRow key={n.id} notice={n} tools={tools} onOpen={onOpen} />
              ))}
            </ul>
          </details>
        ))
      ) : (
        <Empty icon={BellOff} title="Nothing needs you right now">
          <p>When a deal goes quiet, a payment is late or something is missing, it shows here.</p>
        </Empty>
      )}
    </Window>
  );
}

const canNotify = () => typeof Notification !== 'undefined';

function NoticeSettings({ crm, desktop, onDesktop, notify, onClose }) {
  const saved = noticeSettings(crm.settings);
  const [off, setOff] = useState(saved.off);
  const [days, setDays] = useState(saved.days);
  const [error, setError] = useState('');
  function save(e) {
    e.preventDefault();
    crm.saveNoticeSettings({ off, days }).then(
      () => {
        notify('Notices updated');
        onClose();
      },
      (err) => setError(err.message),
    );
  }
  async function toggleDesktop(on) {
    if (!on) return onDesktop(false);
    const answer = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    if (answer === 'granted') return onDesktop(true);
    return setError('This browser is blocking notifications from the workspace. Allow them in the browser’s settings for this page, then try again.');
  }
  return (
    <Window title="Choose what to be told" eyebrow="NOTICES" className="noticesWindow" onClose={onClose}>
      <form onSubmit={save} noValidate>
        <ul className="noticeRules">
          {RULES.map(([id, title, normal, unit]) => (
            <li key={id}>
              <label className="checkLine">
                <input type="checkbox" checked={!off.includes(id)} onChange={(e) => setOff(e.target.checked ? off.filter((x) => x !== id) : [...off, id])} />
                {title}
              </label>
              {normal !== null && (
                <label className="daysLine">
                  <input type="number" min="0" max="365" aria-label={`${title}: ${unit}`} disabled={off.includes(id)} value={days[id]} onChange={(e) => setDays({ ...days, [id]: e.target.value })} />
                  {unit}
                </label>
              )}
            </li>
          ))}
        </ul>
        <h3>On this computer</h3>
        {canNotify() ? (
          <label className="checkLine">
            <input type="checkbox" checked={desktop && Notification.permission === 'granted'} onChange={(e) => toggleDesktop(e.target.checked)} />
            Also show a computer notification when something new appears
          </label>
        ) : (
          <p className="help">This browser can’t show computer notifications.</p>
        )}
        <p className="help">They say what kind of thing it is, never a name or an amount. Notices and reminders only work while the workspace is open: with it closed, nothing is checked.</p>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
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

const SHOWN_KEY = 'my-digital-crib-os:notices-shown:v1';
/** One computer notification for what's new since last time. Each notice is announced once, until it changes. */
export function useDesktopNotices(list, on, onClick) {
  const ids = list.map((n) => n.id).join('\n');
  useEffect(() => {
    if (!on || !canNotify() || Notification.permission !== 'granted') return;
    let shown = [];
    try {
      shown = JSON.parse(localStorage.getItem(SHOWN_KEY)) || [];
    } catch {
      /* start again */
    }
    const fresh = list.filter((n) => !shown.includes(n.id));
    try {
      localStorage.setItem(SHOWN_KEY, JSON.stringify(list.map((n) => n.id)));
    } catch {
      return; // without remembering it, it would be announced again and again
    }
    if (!fresh.length) return;
    const one = fresh.length === 1;
    try {
      const box = new Notification(one ? ruleTitle(fresh[0].rule) : `${fresh.length} new things to look at`, {
        body: one ? 'Open your workspace to see it.' : byRule(fresh).map((g) => g.title).slice(0, 4).join(' · '),
        tag: 'crib-notices',
      });
      box.onclick = () => {
        window.focus();
        onClick();
      };
    } catch {
      /* some browsers only allow notifications from a service worker */
    }
  }, [ids, on]);
}
