import { useEffect, useRef, useState } from 'react';
import { catSpot } from './model.js';

const SIZE = 96;
const SPEED = 300; // pixels a second
const NAP = 30000; // it falls asleep when nothing happens

/** The grey cat on top of the cabinet: it follows you to each drawer, watches the cards, naps, and likes to be petted. */
export default function CabinetCat({ drawer, open, still, cabinet }) {
  const [cat, setCat] = useState({ x: -SIZE - 10, turned: true, walking: false, time: 0 });
  const [mood, setMood] = useState(''); // '' | 'happy' | 'asleep'
  const at = useRef(cat.x);
  const pet = useRef(0);
  const [width, setWidth] = useState(window.innerWidth);

  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const slot = cabinet.current?.querySelector(`[data-drawer="${drawer}"]`);
    if (!slot) return;
    const cards = open ? cabinet.current.querySelector(`#drawer-${drawer}`)?.getBoundingClientRect() : null;
    const s = slot.getBoundingClientRect();
    const x = catSpot({ left: s.left, width: s.width, room: document.documentElement.clientWidth, cat: SIZE, cards: cards?.width ? cards : null });
    const far = Math.abs(x - at.current);
    if (far < 6) return;
    const time = still ? 0 : Math.min(2.6, far / SPEED);
    setMood('');
    setCat({ x, turned: x > at.current, walking: !still, time });
    at.current = x;
  }, [drawer, open, still, width, cabinet]);
  useEffect(() => {
    if (!cat.walking) return undefined;
    const timer = setTimeout(() => setCat((c) => ({ ...c, walking: false })), cat.time * 1000);
    return () => clearTimeout(timer);
  }, [cat.walking, cat.x, cat.time]);

  useEffect(() => {
    if (open || cat.walking) return undefined;
    const timer = setTimeout(() => setMood('asleep'), NAP);
    return () => clearTimeout(timer);
  }, [open, cat.walking, cat.x, mood === 'happy']); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (open) setMood('');
  }, [open]);
  useEffect(() => () => clearTimeout(pet.current), []);

  const state = cat.walking ? 'walking' : mood || (open ? 'listening' : '');
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden="true"
      className={`tutCat cabCat ${state}${cat.turned ? ' turned' : ''}`}
      style={{ transform: `translateX(${cat.x}px)`, transitionDuration: `${cat.time}s` }}
      title="Pet the cat"
      onClick={() => {
        clearTimeout(pet.current);
        setMood('happy');
        pet.current = setTimeout(() => setMood((now) => (now === 'happy' ? '' : now)), 2200);
      }}
    >
      {mood === 'happy' && !cat.walking && !still && [0, 1, 2].map((n) => <i key={n} className="tutHeart" style={{ '--n': n }} />)}
    </button>
  );
}
