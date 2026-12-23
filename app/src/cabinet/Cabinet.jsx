// The menu: a library's card cabinet along the top of the window. Each group of pages is a drawer; you pull it out towards you
// and its cards are inside, one for each page. A ribbon hangs from the drawer you're in, and in the Cozy library the cat walks on top.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DatabaseBackup, Leaf, Lock, Palette, Star } from 'lucide-react';
import { prefersReducedMotion } from '../motion.jsx';
import { GROUPS, MENU_PAGES, menuPageOf, pageLabel } from '../nav.js';
import { MIN_FOLLOWERS_LABEL } from '../data.js';
import { cardSteps, drawerSteps } from './model.js';
import CabinetCat from './CabinetCat.jsx';

const FAVORITES = { id: 'favorites', label: 'Favorites' };

/** badges: { pageId: { count, title } }. prefs.favorites: the pages kept in the first drawer. withCat: only the Cozy library has one. */
export default function Cabinet({ view, goTo, badges, prefs, onPrefs, lock, onBackup, onPersonalize, onSecurity, onReferrals, withCat, moving }) {
  const [open, setOpen] = useState(''); // the drawer that's out
  const [shut, setShut] = useState(''); // the one that was out just before: it slides back in
  const [taken, setTaken] = useState(''); // the card just chosen: it's lifted for a moment, then the drawer closes
  const root = useRef(null);
  const closing = useRef(0);
  const still = !moving || prefersReducedMotion();
  const here = menuPageOf(view);

  const tools = {
    talent: [{ id: 'Crib Partners', about: `Under ${MIN_FOLLOWERS_LABEL} followers`, icon: Leaf, action: onReferrals }],
    system: [
      { id: 'Backup & restore', about: 'A copy of everything', icon: DatabaseBackup, action: onBackup },
      { id: 'Personalize', about: 'Change how it looks', icon: Palette, action: onPersonalize },
      lock.enabled ? { id: 'Lock now', about: 'Asks for the password', icon: Lock, action: lock.lockNow } : { id: 'Set password', about: 'Only you can open it', icon: Lock, action: onSecurity },
    ],
  };
  const favorites = MENU_PAGES.filter((page) => prefs.favorites.includes(page.id));
  const drawers = [
    ...(favorites.length ? [{ ...FAVORITES, pages: favorites }] : []),
    ...GROUPS.map((group) => ({ ...group, pages: MENU_PAGES.filter((page) => page.group === group.id), tools: tools[group.id] })),
  ];
  const hereDrawer = GROUPS.find((group) => MENU_PAGES.some((page) => page.id === here && page.group === group.id))?.id || '';

  const front = (id) => root.current?.querySelector(`[data-drawer="${id}"]`);
  const cardsOf = (id) => [...(root.current?.querySelectorAll(`#drawer-${id} .cabPage`) || [])];
  const close = useCallback(() => setOpen(''), []);
  // The second click of a double click on a drawer lands on what is there by then, a card or the hole: that's why both look at e.detail.
  const choose = (id, action) => {
    clearTimeout(closing.current);
    setTaken(id);
    action();
    closing.current = setTimeout(
      () => {
        closing.current = 0;
        setOpen('');
        setTaken('');
      },
      still ? 0 : 190,
    );
  };
  useEffect(() => () => clearTimeout(closing.current), []);
  useLayoutEffect(() => (open ? () => setShut(open) : undefined), [open]);
  // Another way of changing page (the search, a link) leaves it closed too.
  useEffect(() => {
    if (!closing.current) setOpen('');
  }, [view]);

  // Pressing anywhere else closes it.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !root.current?.contains(e.target) && !e.target.closest?.('.tutorial') && close();
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open, close]);

  // Left and right go from drawer to drawer, down opens one, up and down go through its cards, Escape closes.
  const onKeyDown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape' && open) {
      e.stopPropagation();
      front(open)?.focus();
      return close();
    }
    const ids = drawers.map((drawer) => drawer.id);
    const at = open || e.target.dataset?.drawer || '';
    const side = at && drawerSteps(ids, at, e.key);
    if (side) {
      e.preventDefault();
      front(side)?.focus();
      if (open) setOpen(side);
      return;
    }
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    if (!open) {
      if (e.key === 'ArrowDown' && at) {
        setOpen(at);
        setTimeout(() => cardsOf(at)[0]?.focus());
      }
      return;
    }
    const cards = cardsOf(open);
    const next = cardSteps(cards.length, cards.indexOf(e.target.closest('.cabPage')), e.key);
    (next < 0 ? front(open) : cards[next])?.focus();
  };

  function card(item, n, all, drawer) {
    const Icon = item.icon;
    const page = !item.action;
    const label = page ? pageLabel(item.id) : item.id;
    const favorite = page && prefs.favorites.includes(item.id);
    const current = page && here === item.id;
    const due = page ? badges[item.id] : null;
    return (
      <li key={item.id} className={`cabCard${current ? ' here' : ''}${taken === item.id ? ' taken' : ''}`} style={{ '--behind': all - 1 - n }}>
        <button
          type="button"
          className="cabPage"
          aria-current={current ? 'page' : undefined}
          {...(page ? { 'data-page': item.id } : { 'data-tool': item.id })}
          onClick={(e) => e.detail < 2 && choose(item.id, () => (page ? goTo(item.id) : item.action()))}
        >
          <Icon size={18} aria-hidden="true" />
          <span className="cabName">{label}</span>
          {due?.count > 0 && (
            <b className="cabDue" title={due.title}>
              {due.count}
            </b>
          )}
          <span className="cabAbout">{item.about}</span>
        </button>
        {page && (
          <button
            type="button"
            className={`cabKeep${favorite ? ' on' : ''}`}
            aria-pressed={favorite}
            aria-label={favorite ? `Take ${label} out of Favorites` : `Keep ${label} in Favorites`}
            title={favorite ? 'Take out of Favorites' : 'Keep in the Favorites drawer'}
            onClick={() => {
              const favorites = favorite ? prefs.favorites.filter((id) => id !== item.id) : [...prefs.favorites, item.id];
              onPrefs({ favorites });
              if (drawer === FAVORITES.id && !favorites.length) setOpen('');
            }}
          >
            <Star size={15} />
          </button>
        )}
      </li>
    );
  }

  // What sticks or scrolls below the cabinet needs its height (two rows on phones).
  useLayoutEffect(() => {
    const set = () => document.documentElement.style.setProperty('--cabinet', `${root.current?.offsetHeight || 0}px`);
    set();
    const watcher = new ResizeObserver(set);
    watcher.observe(root.current);
    return () => {
      watcher.disconnect();
      document.documentElement.style.removeProperty('--cabinet');
    };
  }, []);

  return (
    <nav
      className={`cabinet${still ? ' still' : ''}`}
      aria-label="Main menu"
      ref={root}
      onKeyDown={onKeyDown}
      onMouseDown={(e) => e.detail > 1 && e.preventDefault()}
      onBlur={(e) => open && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && !e.relatedTarget.closest('.tutorial') && close()}
    >
      {withCat && <CabinetCat drawer={open || hereDrawer} open={!!open} still={still} cabinet={root} />}
      <div className="cabBoard" aria-hidden="true" />
      <ul className="cabRow" style={{ '--drawers': drawers.length }}>
        {drawers.map((drawer) => {
          const out = open === drawer.id;
          const items = [...drawer.pages, ...(drawer.tools || [])];
          const due = drawer.pages.reduce((sum, page) => sum + (badges[page.id]?.count || 0), 0);
          const inside = hereDrawer === drawer.id;
          return (
            <li
              key={drawer.id}
              className={`cabSlot${out ? ' out' : shut === drawer.id ? ' shut' : ''}${inside ? ' here' : ''}`}
              onClick={(e) => out && e.target === e.currentTarget && e.detail < 2 && close()} // the hole it came out of
            >
              <div className="cabTray">
                <ul className={`cabCards${items.length > 6 ? ' many' : ''}`} id={`drawer-${drawer.id}`} aria-label={drawer.label} hidden={!out} style={{ '--cards': items.length }}>
                  {items.map((item, n) => card(item, n, items.length, drawer.id))}
                </ul>
                <button
                  type="button"
                  className="cabFront"
                  data-drawer={drawer.id}
                  aria-expanded={out}
                  aria-controls={`drawer-${drawer.id}`}
                  aria-label={`${drawer.label}${due ? `, ${due} to look at` : ''}${inside ? `, you’re in ${pageLabel(here)}` : ''}`}
                  onClick={() => setOpen(out ? '' : drawer.id)}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && open && !taken && setOpen(drawer.id)}
                >
                  {inside && <i className="cabRibbon" aria-hidden="true" />}
                  <span className="cabLabel">{drawer.label}</span>
                  <i className="cabPull" aria-hidden="true" />
                  {due > 0 && (
                    <b className="cabTag" title={`${due} to look at`}>
                      {due > 99 ? '99+' : due}
                    </b>
                  )}
                </button>
              </div>
            </li>
          );
        })}
        {drawers.length % 2 === 1 && <li className="cabNook" aria-hidden="true">{withCat && <i className="tutCat asleep" />}</li>}
      </ul>
    </nav>
  );
}
