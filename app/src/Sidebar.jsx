import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, DatabaseBackup, Leaf, Lock, Menu as MenuIcon, Palette, Star, X } from 'lucide-react';
import { GROUPS, MENU_PAGES, menuPageOf, pageLabel } from './nav.js';
import { MIN_FOLLOWERS_LABEL } from './data.js';

/**
 * The menu: favorites on top, then groups that fold away (remembered in uiPrefs).
 * badges: { pageId: { count, title } }. On small screens it opens from the Menu button.
 */
export default function Sidebar({ view, goTo, badges, prefs, onPrefs, lock, onBackup, onPersonalize, onSecurity, onReferrals }) {
  const [open, setOpen] = useState(false); // small screens only
  const navRef = useRef(null);
  const [indicator, setIndicator] = useState(null);
  const placed = useRef(false);

  const favorites = MENU_PAGES.filter((page) => prefs.favorites.includes(page.id));
  const collapsed = (id) => prefs.collapsed.includes(id);
  const toggle = (list, id) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);

  // The highlight behind the current page. It's measured from the active button and springs to the next one when
  // you change page (no spring on first load, or when the menu itself changes shape).
  const place = (animate) => {
    const nav = navRef.current;
    const button = nav?.querySelector('button.active');
    if (!button || !button.offsetWidth) return setIndicator(null);
    const [a, b] = [button.getBoundingClientRect(), nav.getBoundingClientRect()];
    return setIndicator({ x: a.left - b.left, y: a.top - b.top, width: button.offsetWidth, height: button.offsetHeight, animate });
  };
  useLayoutEffect(() => {
    place(placed.current);
    placed.current = true;
  }, [view]);
  useLayoutEffect(() => place(false), [prefs, open, badges]);
  useEffect(() => {
    const onResize = () => place(false);
    window.addEventListener('resize', onResize);
    document.fonts?.ready.then(onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const go = (id) => {
    setOpen(false);
    goTo(id);
  };
  const run = (action) => () => {
    setOpen(false);
    action();
  };

  function row(page, inFavorites) {
    const Icon = page.icon;
    const favorite = prefs.favorites.includes(page.id);
    const current = menuPageOf(view) === page.id;
    const label = pageLabel(page.id);
    const badge = badges[page.id];
    return (
      <div className="navRow" key={page.id}>
        {/* A favorite page is listed twice; only the first one gets the highlight. */}
        <button className={current ? (favorite && !inFavorites ? 'current' : 'active') : ''} aria-current={current ? 'page' : undefined} data-page={page.id} onClick={() => go(page.id)}>
          <Icon size={17} />
          <span>{label}</span>
          {badge?.count > 0 && <b title={badge.title}>{badge.count}</b>}
        </button>
        <button
          className={`navStar${favorite ? ' on' : ''}`}
          aria-pressed={favorite}
          aria-label={favorite ? `Remove ${label} from Favorites` : `Add ${label} to Favorites`}
          title={favorite ? 'Remove from Favorites' : 'Add to Favorites'}
          onClick={() => onPrefs({ favorites: toggle(prefs.favorites, page.id) })}
        >
          <Star size={13} />
        </button>
      </div>
    );
  }

  const tools = [
    { label: 'Backup & restore', icon: DatabaseBackup, action: onBackup },
    { label: 'Personalize', icon: Palette, action: onPersonalize },
    lock.enabled
      ? { label: 'Lock now', icon: Lock, action: lock.lockNow }
      : { label: 'Set password', icon: Lock, action: onSecurity, title: 'Protect the workspace with a password' },
  ];

  function group({ id, label }, children, badgeCount = 0, current = false) {
    const closed = collapsed(id);
    return (
      <div className="navGroup" key={id}>
        <button className={`navHead${closed && current ? ' holdsCurrent' : ''}`} aria-expanded={!closed} onClick={() => onPrefs({ collapsed: toggle(prefs.collapsed, id) })}>
          <span>{label}</span>
          {closed && badgeCount > 0 && <b>{badgeCount}</b>}
          <ChevronDown size={13} className="navChevron" />
        </button>
        {!closed && <div className="navItems">{children}</div>}
      </div>
    );
  }

  return (
    <aside className={open ? 'menuOpen' : ''}>
      <div className="sideTop">
        <button className="menuButton" aria-expanded={open} aria-controls="main-menu" onClick={() => setOpen((o) => !o)}>
          {open ? <X size={17} /> : <MenuIcon size={17} />}
          Menu
        </button>
      </div>
      <nav ref={navRef} id="main-menu" aria-label="Main menu">
        <span
          className={`navIndicator${indicator?.animate ? ' ready' : ''}`}
          aria-hidden="true"
          style={indicator ? { transform: `translate(${indicator.x}px, ${indicator.y}px)`, width: indicator.width, height: indicator.height } : { opacity: 0 }}
        />
        {favorites.length > 0 && group({ id: 'favorites', label: 'Favorites' }, favorites.map((page) => row(page, true)))}
        {GROUPS.map((item) => {
          const pages = MENU_PAGES.filter((page) => page.group === item.id);
          const total = pages.reduce((sum, page) => sum + (badges[page.id]?.count || 0), 0);
          const extra =
            item.id === 'system' &&
            tools.map(({ label, icon: Icon, action, title }) => (
              <div className="navRow" key={label}>
                <button onClick={run(action)} title={title} data-tool={label}>
                  <Icon size={17} />
                  <span>{label}</span>
                </button>
              </div>
            ));
          return group(item, [...pages.map((page) => row(page, false)), extra], total, pages.some((page) => page.id === view));
        })}
      </nav>
      <div className="sidecard">
        <div className="leaf">
          <Leaf size={19} />
        </div>
        <strong>
          Big potential.
          <br />A different path.
        </strong>
        <p>
          Under {MIN_FOLLOWERS_LABEL} followers?
          <br />
          There’s a place in Crib Partners.
        </p>
        <button onClick={onReferrals}>
          View referrals <ArrowUpRight size={15} />
        </button>
      </div>
      <div className="profile">
        <span className="avatar">IM</span>
        <div>
          <strong>Isabelle</strong>
          <small>Talent manager</small>
        </div>
        <span className="online" />
      </div>
    </aside>
  );
}
