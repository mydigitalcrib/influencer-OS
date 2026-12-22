// Every creator as a book: taller with more followers, coloured by niche, lit once nothing stops her from writing to them.
import { useMemo, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { gateFor } from '../corporate/model.js';
import { parseFollowers } from '../csv.js';
import { fullName } from '../talent/model.js';
import { shelfBooks } from './model.js';

const STATE = { together: 'You work together', clear: 'Ready to contact', stop: 'On hold', check: 'To check in Orvane OS' };
const COLORS = 6;

export default function CreatorShelf({ data, day, onOpen, onQueue }) {
  const books = useMemo(() => shelfBooks(data.creators, (c) => gateFor(c, data.settings, day), fullName, (c) => parseFollowers(c.followers)), [data.creators, data.settings, day]);
  const niches = useMemo(() => [...Map.groupBy(books, (b) => b.niche)].map(([name, list]) => ({ name, count: list.length })).sort((a, b) => b.count - a.count), [books]);
  const [lit, setLit] = useState(''); // a niche or a state to look for
  const [at, setAt] = useState(-1);
  const row = useRef(null);
  if (!books.length) return null;
  const color = (niche) => Math.min(COLORS - 1, niches.findIndex((n) => n.name === niche));
  const done = books.filter((b) => b.state !== 'check').length;
  const book = books[at];
  const open = (b) => onOpen(b.state === 'check' || b.state === 'stop' ? 'verify' : 'creator', b.creator);

  function move(e) {
    const perRow = Math.max(1, [...row.current.children].findIndex((el, i) => i && el.offsetTop !== row.current.children[0].offsetTop));
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: perRow, ArrowUp: -perRow, Home: -books.length, End: books.length }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(books.length - 1, Math.max(at, 0) + step));
    setAt(next);
    row.current.children[next].focus();
  }
  const chip = (id, label, count, extra) => (
    <button key={id} type="button" aria-pressed={lit === id} onClick={() => setLit(lit === id ? '' : id)} {...extra}>
      <i aria-hidden="true" /> {label} <span>{count}</span>
    </button>
  );
  return (
    <section className="panel creatorShelf" aria-label="Your library of creators">
      <div className="dayHead">
        <h2>
          Your library <span>{done} of {books.length} checked</span>
        </h2>
        <button type="button" onClick={onQueue}>
          Check the next one <ArrowRight size={14} />
        </button>
      </div>
      <p className="help">Each book is a creator. Once you check them in the company’s Orvane OS, theirs lights up, or gets a red band if it’s on hold.</p>
      <div className="shelfBooks" ref={row} role="group" aria-label="Creators. Move with the arrow keys" onKeyDown={move} data-looking={lit ? '' : undefined}>
        {books.map((b, i) => (
          <button
            key={b.id}
            type="button"
            className={`book ${b.state}${lit && (lit === b.niche || lit === b.state) ? ' found' : ''}`}
            data-color={color(b.niche)}
            style={{ '--tall': `${b.tall}%`, '--i': i }}
            tabIndex={i === Math.max(at, 0) ? 0 : -1}
            aria-label={`${b.name}, ${b.niche}. ${STATE[b.state]}`}
            onPointerEnter={() => setAt(i)}
            onFocus={() => setAt(i)}
            onClick={(e) => (e.nativeEvent.pointerType === 'touch' ? setAt(i) : open(b))}
          >
            <span />
          </button>
        ))}
      </div>
      <div className="shelfCaption">
        {book ? (
          <>
            <span>
              <b>{book.name}</b>
              <small>{[book.niche, book.followers && `${book.followers.toLocaleString('en')} followers`, book.state === 'stop' ? book.why : STATE[book.state]].filter(Boolean).join(' · ')}</small>
            </span>
            <button type="button" onClick={() => open(book)}>
              {book.state === 'check' ? 'Check' : 'Open'}
            </button>
          </>
        ) : (
          <small>Move along the shelf to see who’s who.</small>
        )}
      </div>
      <div className="shelfLegend" role="group" aria-label="Find on the shelf">
        {niches.slice(0, COLORS - 1).map((n, i) => chip(n.name, n.name, n.count, { 'data-color': i }))}
        {['clear', 'together', 'stop'].map((s) => [s, books.filter((b) => b.state === s).length]).filter(([, n]) => n).map(([s, n]) => chip(s, STATE[s], n, { className: s }))}
      </div>
    </section>
  );
}
