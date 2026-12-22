// A board with one column per stage, under the path of every stage. Cards can be dragged, or moved with the list on each card (phones, keyboard).
import { useEffect, useRef, useState } from 'react';
import StageTrail from './alive/StageTrail.jsx';
import { movedCard } from './alive/model.js';
import { burst, prefersReducedMotion } from './motion.jsx';

const PER_COLUMN = 25;

export const StageSelect = ({ stages, value, label, disabled, onChange }) => (
  <select aria-label={label} value={value} disabled={disabled} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} onChange={(e) => onChange(e.target.value)}>
    {stages.map((stage) => (
      <option key={stage}>{stage}</option>
    ))}
  </select>
);

/** stageOf(item) and nameOf(item) describe an item; card(item) draws it; onMove(item, stage) saves the change. */
export default function Board({ stages, items, stageOf, nameOf, card, showEmpty, readOnly, onMove, onOpen }) {
  const [more, setMore] = useState({}); // stage → how many cards to show
  const [dragged, setDragged] = useState(null);
  const [over, setOver] = useState('');
  const [opened, setOpened] = useState([]); // empty stages she went to from the path
  const [landed, setLanded] = useState(''); // the card that has just changed stage
  const board = useRef(null);
  const byStage = new Map(stages.map((name) => [name, []]));
  for (const item of items) (byStage.get(stageOf(item)) || byStage.get(stages[0])).push(item);
  // While dragging, every stage can be dropped on.
  const columns = stages.filter((name) => showEmpty || dragged || opened.includes(name) || byStage.get(name).length);
  const glide = (element, where) => element?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest', inline: where });

  // A card that moves is followed to its new place, with a few sparks when it's a step ahead.
  const places = useRef(null);
  useEffect(() => {
    const now = new Map(items.map((item) => [item.id, stageOf(item)]));
    const moved = places.current && movedCard(stages, places.current, now);
    places.current = now;
    if (!moved) return undefined;
    const card = [...board.current.querySelectorAll('article')].find((el) => el.dataset.id === String(moved.id));
    if (!card) return undefined;
    glide(card, 'nearest');
    setLanded(moved.id);
    if (moved.ahead) burst(card);
    const timer = setTimeout(() => setLanded(''), 700);
    return () => clearTimeout(timer);
  }, [items]); // eslint-disable-line react-hooks/exhaustive-deps

  function goTo(name) {
    if (!columns.includes(name)) setOpened([...opened, name]);
    setTimeout(() => {
      const column = [...(board.current?.children || [])].find((el) => el.dataset.stage === name);
      glide(column, 'center');
      column?.animate?.(
        [
          { outline: '3px solid var(--accent)', outlineOffset: '2px' },
          { outline: '3px solid transparent', outlineOffset: '2px' },
        ],
        900,
      );
    });
  }
  const stop = () => {
    setDragged(null);
    setOver('');
  };
  return (
    <>
      <StageTrail
        stages={stages}
        counts={new Map([...byStage].map(([name, all]) => [name, all.length]))}
        dragging={!!dragged}
        onGo={goTo}
        onDropCard={(name) => {
          stop();
          if (dragged) onMove(dragged, name);
        }}
      />
      <div className="board" ref={board}>
        {columns.map((name) => {
          const all = byStage.get(name);
          const limit = more[name] || PER_COLUMN;
          return (
            <section
              key={name}
              data-stage={name}
              className={`panel boardColumn${over === name ? ' over' : ''}`}
              aria-label={name}
              onDragOver={(e) => {
                if (!dragged) return;
                e.preventDefault();
                setOver(name);
              }}
              onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setOver('')}
              onDrop={(e) => {
                e.preventDefault();
                stop();
                if (dragged) onMove(dragged, name);
              }}
            >
              <h2>
                {name} <span>{all.length}</span>
              </h2>
              <div className="boardCards">
                {all.slice(0, limit).map((item) => (
                  <article
                    key={item.id}
                    data-id={item.id}
                    className={[dragged?.id === item.id && 'lifted', landed === item.id && 'landed'].filter(Boolean).join(' ') || undefined}
                    draggable={!readOnly}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', nameOf(item));
                      setTimeout(() => setDragged(item)); // after the browser has taken its picture of the card
                    }}
                    onDragEnd={stop}
                  >
                    <button type="button" onClick={() => onOpen(item)}>
                      {card(item)}
                    </button>
                    <StageSelect stages={stages} value={stageOf(item)} label={`Stage of ${nameOf(item)}`} disabled={readOnly} onChange={(next) => onMove(item, next)} />
                  </article>
                ))}
                {all.length > limit && (
                  <button type="button" className="textButton" onClick={() => setMore({ ...more, [name]: limit + 50 })}>
                    Show {Math.min(50, all.length - limit)} more of {all.length}
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
