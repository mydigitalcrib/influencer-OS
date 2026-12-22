import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../motion.jsx';
import { DESK, DESK_THINGS, Desk, SHELF, SHELF_THINGS, Shelf, deskState, loadPictures, shelfState } from './cozyPictures.js';

const STEP = 130; // milliseconds between drawings: slow on purpose, like an old game

/** Draws `make(canvas, pictures)` and keeps it moving while it can be seen. Returns the canvas ref and `act`. */
function usePicture(make, moving, key) {
  const canvas = useRef(null);
  const picture = useRef(null);
  const still = !moving || prefersReducedMotion();
  useEffect(() => {
    let timer;
    let gone = false;
    let seen = true;
    const run = () => {
      clearInterval(timer);
      if (!picture.current || document.hidden || !seen) return;
      // When nothing moves it's still drawn again now and then, for the clock.
      timer = setInterval(
        () => {
          if (!still) picture.current.step();
          picture.current.draw();
        },
        still ? 10000 : STEP,
      );
    };
    const watcher = new IntersectionObserver((entries) => {
      seen = entries.at(-1).isIntersecting;
      run();
    });
    loadPictures().then(
      (pictures) => {
        if (gone || !canvas.current) return;
        picture.current = make(canvas.current, pictures);
        picture.current.draw();
        watcher.observe(canvas.current);
      },
      () => {}, // the page works the same without its pictures
    );
    document.addEventListener('visibilitychange', run);
    return () => {
      gone = true;
      clearInterval(timer);
      watcher.disconnect();
      document.removeEventListener('visibilitychange', run);
      picture.current = null;
    };
  }, [still, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return {
    canvas,
    still,
    act: (...args) => {
      picture.current?.act(...args, still);
      picture.current?.draw();
    },
  };
}

/** The desk by the window, on the Overview. Almost everything on it can be touched. */
export function CozyDesk({ mode, moving, focus, onNotebook, onFocus }) {
  const { canvas, still, act } = usePicture((el, pictures) => new Desk(el, pictures, mode === 'dark'), moving, mode);
  const frame = useRef(null);
  const stage = useRef(null);
  const [range, setRange] = useState([0, DESK.width]);
  const [, refresh] = useState(0);
  const [tip, setTip] = useState(null); // what's under the pointer
  deskState.focus = focus;

  // Only what can be seen gets a button, so the keyboard never lands on something outside the picture.
  useEffect(() => {
    const measure = () => {
      const a = frame.current.getBoundingClientRect();
      const b = stage.current.getBoundingClientRect();
      const px = b.width / DESK.width;
      setRange([(a.left - b.left) / px, (a.right - b.left) / px]);
    };
    const watcher = new ResizeObserver(measure);
    watcher.observe(frame.current);
    measure();
    return () => watcher.disconnect();
  }, []);

  const inView = (thing) => thing.x + thing.w / 2 > range[0] && thing.x + thing.w / 2 < range[1];
  const x = (n) => `${(n / DESK.width) * 100}%`;
  const y = (n) => `${(n / DESK.height) * 100}%`;
  return (
    <div className="pixelScene" ref={frame} role="group" aria-label="Your desk. You can touch the things on it">
      <div className="cozyStage" ref={stage}>
        <canvas ref={canvas} width={DESK.width} height={DESK.height} aria-hidden="true" />
        {DESK_THINGS.filter((thing) => (thing.still || !still) && inView(thing)).map((thing) => (
          <button
            key={thing.id}
            type="button"
            aria-label={thing.label(deskState)}
            style={{ left: x(thing.x), top: y(thing.y), width: x(thing.w), height: y(thing.h) }}
            onPointerEnter={() => setTip(thing)}
            onPointerLeave={() => setTip(null)}
            onFocus={() => setTip(thing)}
            onBlur={() => setTip(null)}
            onClick={() => {
              act(thing.id);
              if (thing.id === 'book') onNotebook();
              if (thing.id === 'mug') onFocus();
              refresh((n) => n + 1);
            }}
          />
        ))}
      </div>
      <span className={`deskTip${tip ? ' on' : ''}`} aria-hidden="true">
        {tip ? tip.label(deskState) : 'Touch the things on the desk'}
      </span>
    </div>
  );
}

/** A small shelf beside the title, with something different for each group of pages. */
export function CozyShelf({ group, moving }) {
  const { canvas, still, act } = usePicture((el, pictures) => new Shelf(el, pictures, group), moving, group);
  const [, refresh] = useState(0);
  const thing = SHELF_THINGS[group];
  if (!thing) return null;
  const picture = <canvas ref={canvas} width={SHELF.width} height={SHELF.height} aria-hidden="true" />;
  if (still && !thing.still) return <span className="pixelArt cozyShelf">{picture}</span>;
  return (
    <button
      type="button"
      className="pixelArt cozyShelf"
      title={thing.label(shelfState)}
      aria-label={thing.label(shelfState)}
      onClick={() => {
        act();
        refresh((n) => n + 1);
      }}
    >
      {picture}
    </button>
  );
}

/** Lamplight that follows the pointer along the shelves behind the panels. */
export function CozyGlow() {
  const glow = useRef(null);
  useEffect(() => {
    let frame = 0;
    const move = (e) => {
      if (e.pointerType === 'touch' || frame) return;
      const { clientX, clientY } = e;
      frame = requestAnimationFrame(() => {
        frame = 0;
        glow.current?.style.setProperty('--x', `${clientX}px`);
        glow.current?.style.setProperty('--y', `${clientY}px`);
        glow.current?.classList.add('lit');
      });
    };
    const leave = () => glow.current?.classList.remove('lit');
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, []);
  return <div className="cozyGlow" ref={glow} />;
}
