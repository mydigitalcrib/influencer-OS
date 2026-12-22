// The whole path above a board: one book per stage. Click one to go to it, or drop a card on it. In the Cozy library the cat walks
// along the books to the stage you point at.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { busiest } from './model.js';

/** counts: Map stage → how many. dragging: a card is being dragged. onGo(stage), onDropCard(stage). */
export default function StageTrail({ stages, counts, dragging, onGo, onDropCard }) {
  const row = useRef(null);
  const [point, setPoint] = useState('');
  const [spot, setSpot] = useState({ x: 0, wide: 0 });
  const here = point || busiest(stages, counts);
  const n = counts.get(here) || 0;

  useEffect(() => {
    if (!dragging) setPoint('');
  }, [dragging]);
  useLayoutEffect(() => {
    const measure = () => {
      const book = row.current?.children[stages.indexOf(here)];
      if (!book) return;
      const x = book.offsetLeft + book.offsetWidth / 2;
      setSpot({ x, wide: row.current.scrollWidth });
      const walk = row.current.parentElement;
      if (!point) walk.scrollLeft = x - walk.clientWidth / 2; // on a phone the path is longer than the screen
    };
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(row.current);
    return () => watcher.disconnect();
  }, [here, point, stages, n]);

  return (
    <div className={`panel stageTrail${dragging ? ' dropping' : ''}`} role="group" aria-label="Every stage">
      <div className="trailWalk">
        <span className={`trailCat${spot.x > spot.wide / 2 ? ' turned' : ''}`} style={{ '--at': `${spot.x}px` }} aria-hidden="true">
          <i />
          <span className="trailSay">
            <b>{here}</b> {dragging ? 'Drop it here' : n || 'Empty'}
          </span>
        </span>
        <div className="trailBooks" ref={row}>
          {stages.map((stage, i) => {
            const count = counts.get(stage) || 0;
            return (
              <button
                key={stage}
                type="button"
                className={`trailBook t${i % 6}${count ? ' full' : ''}${here === stage ? ' here' : ''}`}
                aria-label={`${stage}: ${count}`}
                tabIndex={count ? 0 : -1} // the empty ones are also in "Show all stages" and in each card's list
                onPointerEnter={() => setPoint(stage)}
                onPointerLeave={() => setPoint('')}
                onFocus={() => setPoint(stage)}
                onBlur={() => setPoint('')}
                onClick={() => onGo(stage)}
                onDragOver={(e) => {
                  if (!dragging) return;
                  e.preventDefault();
                  setPoint(stage);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  onDropCard(stage);
                }}
              >
                {count > 0 && (
                  <>
                    <b>{count}</b>
                    <span>{stage}</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
