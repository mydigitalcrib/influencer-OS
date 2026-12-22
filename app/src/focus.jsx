// Focus time: some quiet minutes, with or without one thing to do. It keeps going while she moves between pages, survives a refresh, and
// when it ends it waits to be told what's next. What she sees inside is daily/FocusRoom.jsx.
import { useEffect, useState } from 'react';
import { Coffee } from 'lucide-react';

export const FOCUS_MINUTES = 25;
const KEY = 'crib-focus';
const FORGET = 30 * 60_000; // one that ended long ago isn't brought back

/** id and title: the line of the day it's for, if any. */
export const newFocus = (minutes = FOCUS_MINUTES, { id = '', title = '' } = {}, now = Date.now()) => ({ id, title, minutes, until: now + minutes * 60_000, over: false, parked: 0 });
/** Added to what's left, or from now if the time was already up. */
export const moreTime = ({ until, minutes }, more, now = Date.now()) => (until <= now ? { until: now + more * 60_000, minutes: more, over: false } : { until: until + more * 60_000, minutes: minutes + more, over: false });
/** The one in progress (it outlives a refresh, not the tab), or null. */
export const savedFocus = (now = Date.now()) => {
  try {
    const focus = JSON.parse(sessionStorage.getItem(KEY));
    return focus?.until + FORGET > now ? { ...focus, over: focus.until <= now } : null;
  } catch {
    return null;
  }
};
export const keepFocus = (focus) => (focus ? sessionStorage.setItem(KEY, JSON.stringify(focus)) : sessionStorage.removeItem(KEY));
export const timeLeft = (until, now = Date.now()) => {
  const s = Math.max(0, Math.ceil((until - now) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** At the top of every page, and in the name of the browser tab, so it's seen from Gmail too. page: what the tab is called otherwise. */
export function FocusPill({ focus, page, onOpen, onOver }) {
  const [, tick] = useState(0);
  const { until, over, title } = focus;
  useEffect(() => {
    const show = () => {
      if (!over && Date.now() >= until) return onOver();
      document.title = `${over ? 'Time’s up' : timeLeft(until)} · ${title || 'Focus time'}`;
      return tick((n) => n + 1);
    };
    show();
    const timer = over ? 0 : setInterval(show, 1000);
    return () => {
      clearInterval(timer);
      document.title = `${page} · My Digital Crib OS`;
    };
  }, [until, over, title, page]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <button type="button" className="focusPill" onClick={onOpen} aria-label={`${over ? 'Time’s up' : 'Focus time'}${title ? `: ${title}` : ''}. Open it`} title={title || 'Focus time'}>
      <Coffee size={15} />
      <span>{over ? 'Time’s up' : timeLeft(until)}</span>
    </button>
  );
}
