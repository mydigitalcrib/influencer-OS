// The tutorial: a guide with a headset, a cat, six levels and a paw print for every small thing you try. What it says is in levels.js.
// Nothing is locked while it plays: the app underneath works as always, and it watches what you press.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Check, PawPrint, Play, X } from 'lucide-react';
import { prefersReducedMotion } from '../motion.jsx';
import { GROUPS, MENU_PAGES, pageLabel } from '../nav.js';
import { Window } from '../ui.jsx';
import { LEVELS, levelOf, loadTutorial, nextLevel, pawId, pawsOf, rankOf, saveTutorial } from './levels.js';
import './tutorial.css';

const WINDOW = '[aria-modal="true"]';
const visible = (el) => !!el && el.getClientRects().length > 0;
/** The element, or its drawer when it's a card of the menu and the drawer is closed. */
const reach = (selector) => {
  const all = [...document.querySelectorAll(selector)];
  return all.find(visible) || all.at(-1)?.closest('.cabSlot')?.querySelector('.cabFront') || null;
};
const inMenu = (el) => !!el?.closest('.cabinet');
/** Its drawer is still on its way out, so it isn't in its place yet. */
const sliding = (el) => ['.cabTray', '.cabCard'].some((part) => el?.closest(part)?.getAnimations().some((a) => a.playState === 'running'));

/** Closes whatever a mission opened, one window at a time, the way she would. */
function closeWindows(times = 4) {
  if (!times || !document.querySelector(WINDOW)) return;
  const from = document.activeElement?.closest(WINDOW) ? document.activeElement : document.body;
  from.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  setTimeout(() => closeWindows(times - 1), 60);
}

/** Letters that appear one after another. All of the text takes its place from the start, so nothing jumps. */
function useTyping(text, still) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (still) return setN(text.length);
    setN(0);
    const timer = setInterval(() => setN((now) => (now >= text.length ? now : now + 2)), 34);
    return () => clearInterval(timer);
  }, [text, still]);
  return { shown: text.slice(0, n), rest: text.slice(n), typing: n < text.length, finish: () => setN(text.length) };
}

const Guide = ({ talking }) => <span className={`tutGuide${talking ? ' talking' : ''}`} aria-hidden="true" />;
const Paws = ({ earned, all }) => (
  <span className="tutPaws" title={`${earned} of ${all} paw prints`}>
    <PawPrint size={14} aria-hidden="true" /> {earned}/{all}
  </span>
);

/** open: 'welcome' | 'levels' | 'playing' | ''. */
export default function Tutorial({ open, onOpen, view, goTo, moving }) {
  const [progress, setProgress] = useState(loadTutorial);
  const [won, setWon] = useState(''); // the level just finished
  const still = !moving || prefersReducedMotion();
  const save = useCallback((change) => {
    setProgress((now) => {
      const next = { ...now, ...change(now) };
      saveTutorial(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!progress.seen && !open) onOpen('welcome');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const leave = () => {
    setWon('');
    save(() => ({ seen: true }));
    onOpen('');
  };
  const play = (id, stop = 0) => {
    setWon('');
    save(() => ({ seen: true, at: { level: id, stop } }));
    onOpen('playing');
  };
  const level = progress.at && levelOf(progress.at.level);

  if (open === 'welcome') return <Welcome still={still} onPlay={() => play(LEVELS[0].id)} onClose={leave} />;
  if (open === 'levels') return <Levels progress={progress} won={won} still={still} onPlay={play} onClose={leave} />;
  if (open !== 'playing' || !level) return null;
  return (
    <Stop
      key={`${level.id}${progress.at.stop}`}
      level={level}
      at={progress.at.stop}
      progress={progress}
      view={view}
      goTo={goTo}
      still={still}
      onPaw={(id) => save((p) => ({ paws: p.paws.includes(id) ? p.paws : [...p.paws, id] }))}
      onMove={(stop) => {
        closeWindows();
        if (level.stops[stop]) return save(() => ({ at: { level: level.id, stop } }));
        save((p) => ({ at: null, done: p.done.includes(level.id) ? p.done : [...p.done, level.id] }));
        setWon(level.id);
        return setTimeout(() => onOpen('levels'), document.querySelector(WINDOW) ? 320 : 0); // once its windows are closed
      }}
      onLeave={leave}
    />
  );
}

function Welcome({ still, onPlay, onClose }) {
  const text = 'Hi! This is one place for creators, brands, deals and money. Play six short levels with me and you’ll know what everything does.';
  const { shown, rest, typing, finish } = useTyping(text, still);
  return (
    <Window
      title="First day? I’ll show you around"
      eyebrow="My Digital Crib OS"
      className="tutWindow tutWelcome"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose}>
            I’ll look around on my own
          </button>
          <button type="button" className="primary" onClick={onPlay}>
            <Play size={14} /> Start the tutorial
          </button>
        </>
      }
    >
      <div className="tutHello" onClick={finish}>
        <Guide talking={typing} />
        <div>
          <p className="tutSay" aria-label={text}>
            <span aria-hidden="true">
              {shown}
              <i>{rest}</i>
            </span>
          </p>
          <p className="help">Everyone in here is made up, so touch whatever you like. Each level takes about a minute, and you can stop at any time.</p>
        </div>
      </div>
    </Window>
  );
}

/** The levels, as a pile of books. A finished one gets its colour. won: the one just finished. */
function Levels({ progress, won, still, onPlay, onClose }) {
  const [earned, all] = pawsOf(progress);
  const finished = progress.done.length >= LEVELS.length;
  const next = nextLevel(progress, won || progress.at?.level || LEVELS.at(-1).id);
  const paused = progress.at && !won ? progress.at : null;
  const title = won ? (finished ? 'You know the whole place now' : `“${levelOf(won).name}” finished`) : 'Choose a level';
  return (
    <Window
      title={title}
      eyebrow={won ? (finished ? rankOf(progress) : 'Level complete') : 'Tutorial'}
      className="tutWindow tutLevels"
      headActions={<Paws earned={earned} all={all} />}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose}>
            {finished ? 'Go to the workspace' : 'That’s enough for now'}
          </button>
          {paused ? (
            <button type="button" className="primary" onClick={() => onPlay(paused.level, paused.stop)}>
              <Play size={14} /> Continue “{levelOf(paused.level).name}”
            </button>
          ) : (
            next && (
              <button type="button" className="primary" onClick={() => onPlay(next.id)}>
                {won ? 'Next' : 'Play'}: {next.name} <ArrowRight size={14} />
              </button>
            )
          )}
        </>
      }
    >
      <p className="help">
        {finished ? (earned === all ? 'Every level and every paw print. The cat is proud of you.' : 'The pile is complete. Play any level again to find the paw prints you skipped.') : won ? `Another book has its colour. ${LEVELS.length - progress.done.length} to go.` : 'Play them in any order. A book gets its colour when you finish it.'}
      </p>
      <div className={`tutPile${still ? ' still' : ''}`}>
        <span className={`tutCat ${won ? 'happy' : 'asleep'}`} aria-hidden="true">
          {won && !still && [0, 1, 2].map((n) => <i key={n} className="tutHeart" style={{ '--n': n }} />)}
        </span>
        <ol>
          {LEVELS.map((level, n) => {
            const done = progress.done.includes(level.id);
            const [has, of] = pawsOf(progress, level);
            return (
              <li key={level.id}>
                <button type="button" className={`tutBook t${n}${done ? ' done' : ''}${won === level.id ? ' justWon' : ''}`} onClick={() => onPlay(level.id)}>
                  <b>{n + 1}</b>
                  <span>
                    <strong>{level.name}</strong>
                    <small>{level.about}</small>
                  </span>
                  {done && <Check size={16} aria-label="Finished" />}
                  <Paws earned={has} all={of} />
                </button>
              </li>
            );
          })}
        </ol>
        <span className="tutPlank" aria-hidden="true" />
      </div>
    </Window>
  );
}

/** One stop: go to the page, hear what it's for, try something. */
function Stop({ level, at, progress, view, goTo, still, onPaw, onMove, onLeave }) {
  const stop = level.stops[at];
  const { mission } = stop;
  const id = pawId(level, stop);
  const [won, setWon] = useState(false);
  const [can, setCan] = useState(true); // the mission's element is on the page
  const away = !!stop.page && view !== stop.page && !won;
  const phase = won ? 'won' : away ? 'go' : 'see';
  const asks = phase === 'see' && !!mission && can;
  const label = stop.page && pageLabel(stop.page);
  const drawer = stop.page && GROUPS.find((group) => group.id === MENU_PAGES.find((page) => page.id === stop.page).group).label;
  const text = phase === 'go' ? (at ? `Next stop: ${label}.` : `Level ${LEVELS.indexOf(level) + 1}: ${level.name}. We start in ${label}.`) : phase === 'won' ? mission.won : stop.say;
  const { shown, rest, typing, finish } = useTyping(text, still);

  const box = useRef(null);
  const [light, setLight] = useState(null); // where the light falls
  const [arrow, setArrow] = useState(null); // { x, y, side }
  const [top, setTop] = useState(false); // the box goes up when it would cover what it talks about
  const [cat, setCat] = useState({ x: 40, turned: false, walking: false, time: 0 });

  // Where things are, many times a second: pages arrive, lists grow and the reader scrolls.
  useEffect(() => {
    const started = Date.now();
    let scrolled = false;
    let was = null; // where it was a moment ago
    let steady = 0;
    let again = 2; // tries left, if the page grew after scrolling and pushed it off the screen
    const look = () => {
      const here = phase === 'go' ? `.cabinet [data-page="${stop.page}"]` : stop.look;
      const area = reach(here);
      if (sliding(area)) return;
      const point = phase === 'go' ? area : phase === 'see' && mission && mission.on !== 'shows' ? (mission.point && reach(mission.point)) || reach(mission.do) : null;
      const busy = [...document.querySelectorAll(WINDOW)].some(visible);
      if (phase === 'see' && mission) setCan(mission.on === 'shows' || !!point || Date.now() - started < 2500);
      if (!area || busy || phase === 'won') {
        setLight(null);
        setArrow(null);
        if (!area || busy) return;
      }
      const high = box.current?.offsetHeight || 200;
      const room = window.innerHeight;
      const menu = document.querySelector('.cabinet')?.offsetHeight || 0; // it stays at the top of the window
      if (!scrolled) {
        scrolled = true;
        const smooth = still || again < 2 ? 'auto' : 'smooth'; // the second time it goes straight there
        if (phase === 'see' && !inMenu(area)) {
          setTop(false); // the page is centred between the menu and a box at the bottom
          const r = (area.offsetHeight > room - menu - high - 130 && point ? point : area).getBoundingClientRect();
          const space = room - menu - high - 60;
          window.scrollTo({ top: window.scrollY + r.top - menu - Math.max(50, (space - r.height) / 2), behavior: smooth });
        }
      }
      const a = area.getBoundingClientRect();
      const p = (point || area).getBoundingClientRect();
      steady = was === Math.round(p.top) ? steady + 1 : 0;
      was = Math.round(p.top);
      if (steady === 3 || inMenu(area)) {
        // It has come to rest: if the box is in the way, it goes to the other side.
        const b = box.current.getBoundingClientRect();
        const covers = (y1, y2) => p.left < b.right && p.right > b.left && p.top < y2 && p.bottom > y1;
        const [up, down] = [covers(0, menu + high + 98), covers(room - high - 24, room)];
        if (inMenu(area)) setTop(false); // the drawers open downwards from the top
        else setTop((now) => (now ? !up || down : down && !up));
        if (phase === 'see' && point && !inMenu(point) && again && Date.now() - started < 6000 && (p.top < menu || p.top + Math.min(p.height, 60) > room)) {
          again--;
          scrolled = false;
        }
      }
      if (phase === 'won') return;
      const round = Math.round;
      const next = { left: round(a.left - 6), top: round(a.top - 6), width: round(a.width + 12), height: round(a.height + 12) };
      setLight((old) => (old && Object.keys(next).every((k) => old[k] === next[k]) ? old : next));
      if (!point) return setArrow(null);
      const side = p.top > (inMenu(point) ? 64 : menu + 44) ? 'above' : 'below';
      const spot = { x: round(p.left + Math.min(p.width / 2, 220)), y: round(side === 'above' ? p.top - 6 : p.bottom + 6) };
      setArrow((old) => (old && old.side === side && old.x === spot.x && old.y === spot.y ? old : { ...spot, side }));
    };
    look();
    const timer = setInterval(look, 120);
    window.addEventListener('scroll', look, { passive: true });
    window.addEventListener('resize', look);
    return () => {
      clearInterval(timer);
      window.removeEventListener('scroll', look);
      window.removeEventListener('resize', look);
    };
  }, [phase, stop, mission, still]);

  // The cat walks along the box until it's next to what you should look at.
  const goal = arrow?.x ?? null;
  useEffect(() => {
    if (goal === null || !box.current) return undefined;
    const b = box.current.getBoundingClientRect();
    const x = Math.round(Math.max(16, Math.min(b.width - 110, goal - b.left - 48)));
    const far = Math.abs(x - cat.x);
    if (far < 24) return undefined;
    const time = still ? 0 : far / 190;
    setCat({ x, turned: x > cat.x, walking: !still, time });
    const timer = setTimeout(() => setCat((c) => ({ ...c, walking: false })), time * 1000);
    return () => {
      clearTimeout(timer);
      setCat((c) => ({ ...c, walking: false }));
    };
  }, [goal === null ? null : Math.round(goal / 24), top]); // eslint-disable-line react-hooks/exhaustive-deps

  // The mission is done when it happens on the page, however it's done: mouse, finger or keyboard.
  useEffect(() => {
    if (phase !== 'see' || !mission) return undefined;
    const win = () => {
      setWon(true);
      onPaw(id);
    };
    if (mission.on === 'shows') {
      const timer = setInterval(() => visible(document.querySelector(mission.do)) && win(), 120);
      return () => clearInterval(timer);
    }
    const name = mission.on || 'click';
    let timer;
    const heard = (e) => {
      const el = e.target.closest?.(mission.do);
      if (!el) return;
      if (name === 'submit' && !el.querySelector('input')?.value.trim()) return;
      clearTimeout(timer);
      timer = setTimeout(win, name === 'input' ? 900 : 0); // lets them finish typing
    };
    document.addEventListener(name, heard, true);
    return () => {
      document.removeEventListener(name, heard, true);
      clearTimeout(timer);
    };
  }, [phase, mission, id]); // eslint-disable-line react-hooks/exhaustive-deps

  // The keyboard goes with the guide, but it never leaves a box she's writing in or an open window.
  const main = useRef(null);
  useEffect(() => {
    const now = document.activeElement;
    if (now?.matches?.('input, textarea, select') || document.querySelector(WINDOW)) return;
    (asks ? box.current : main.current)?.focus({ preventScroll: true });
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && e.isTrusted && !document.querySelector(WINDOW) && onLeave();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  useLayoutEffect(() => {
    document.documentElement.dataset.tutorial = 'on';
    return () => delete document.documentElement.dataset.tutorial;
  }, []);

  const next = () => onMove(at + 1);
  const last = at === level.stops.length - 1;
  const [earned, all] = pawsOf(progress, level);
  return createPortal(
    <div className={`tutorial${still ? ' still' : ''}`}>
      {light && <div className="tutLight" style={light} aria-hidden="true" />}
      {arrow && <span className={`tutArrow ${arrow.side}`} style={{ left: arrow.x, top: arrow.y }} aria-hidden="true" />}
      <section className={`tutBox${top ? ' top' : ''}${won ? ' won' : ''}`} ref={box} role="region" aria-label="Tutorial" tabIndex={-1}>
        <span
          className={`tutCat ${cat.walking ? 'walking' : won ? 'happy' : typing ? 'listening' : ''}${cat.turned ? ' turned' : ''}`}
          style={{ transform: `translateX(${cat.x}px)`, transitionDuration: `${cat.time}s` }}
          aria-hidden="true"
        >
          {won && !still && [0, 1, 2].map((n) => <i key={n} className="tutHeart" style={{ '--n': n }} />)}
        </span>
        <Guide talking={typing} />
        <div className="tutWords" onClick={finish}>
          <div className="tutTop">
            <b className="tutName">My Digital Crib</b>
            <ol className="tutSteps" aria-label={`${level.name}: stop ${at + 1} of ${level.stops.length}, ${earned} of ${all} paw prints`}>
              {level.stops.map((s, n) => (
                <li key={s.id} className={`${n === at ? 'here ' : n < at ? 'past ' : ''}${progress.paws.includes(pawId(level, s)) ? 'paw' : ''}`}>
                  {progress.paws.includes(pawId(level, s)) && <PawPrint size={11} />}
                </li>
              ))}
            </ol>
          </div>
          <p className="tutSay" aria-hidden="true">
            {shown}
            <i>{rest}</i>
          </p>
          <p className="srOnly" role="status">
            {text} {asks ? `Your turn: ${mission.ask}` : ''}
          </p>
          {asks && (
            <p className="tutMission">
              <b>Your turn</b> {mission.ask}
            </p>
          )}
          {phase === 'go' && (
            <p className="tutMission">
              <b>Your turn</b> Open the {drawer} drawer and take the {label} card.
            </p>
          )}
        </div>
        <div className="tutButtons">
          {at > 0 && (
            <button type="button" onClick={() => onMove(at - 1)}>
              Back
            </button>
          )}
          {phase === 'go' ? (
            <button type="button" ref={main} className="primary" onClick={() => goTo(stop.page)}>
              Take me there <ArrowRight size={14} />
            </button>
          ) : (
            <button type="button" ref={main} className={asks ? '' : 'primary'} onClick={next}>
              {asks ? 'Skip' : last ? 'Finish the level' : 'Next'} {!asks && <ArrowRight size={14} />}
            </button>
          )}
        </div>
        <button type="button" className="tutLeave" onClick={onLeave} aria-label="Leave the tutorial" title="Leave. You can continue later">
          <X size={16} />
        </button>
      </section>
    </div>,
    document.body,
  );
}
