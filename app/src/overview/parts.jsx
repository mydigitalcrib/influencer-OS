// Pieces shared by the Overview and Performance Insights: the list behind a figure, amounts, and bars.
import { useState } from 'react';
import { ArrowRight, CircleCheck } from 'lucide-react';
import { plural } from '../data.js';
import { totalsText } from '../finance/model.js';
import { pageLabel } from '../nav.js';
import { Empty } from '../talent/parts.jsx';
import { Window } from '../ui.jsx';

const STEP = 60;
/** The records behind a figure. figure: { label, rows, totals?, page, help }. */
export function FigureWindow({ figure, when, onRow, onPage, onClose }) {
  const [limit, setLimit] = useState(STEP);
  const { label, rows, totals, page, help } = figure;
  return (
    <Window
      title={label}
      eyebrow={[when, totals ? totalsText(totals).join(' + ') || 'Nothing' : plural(rows.length, 'record')].filter(Boolean).join(' · ')}
      onClose={onClose}
      className="figureWindow"
      footer={
        page && (
          <button type="button" onClick={onPage}>
            Go to {pageLabel(page)} <ArrowRight size={14} />
          </button>
        )
      }
    >
      {help && <p className="help">{help}</p>}
      {rows.length ? (
        <ul className="dayList">
          {rows.slice(0, limit).map((row) => (
            <li key={row.key} className="dayRow">
              <button type="button" className="dayMain" onClick={() => onRow(row)}>
                <b>{row.title || 'No title'}</b>
                {row.sub && <small>{row.sub}</small>}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty icon={CircleCheck} title="Nothing here">
          <p>No saved record counts for this figure{when ? ` (${when.toLowerCase()})` : ''}.</p>
        </Empty>
      )}
      {rows.length > limit && (
        <button type="button" className="textButton" onClick={() => setLimit(limit + STEP)}>
          Show more of {rows.length}
        </button>
      )}
    </Window>
  );
}

/** One figure in a list: a name, and a number or amounts. Opens its records. */
export function FigureRow({ figure, when, onOpen }) {
  const amounts = figure.totals && totalsText(figure.totals);
  return (
    <button type="button" className="figureRow" onClick={() => onOpen(figure)}>
      <span>
        {figure.label}
        {figure.period && when && <small>{when}</small>}
      </span>
      <b>{amounts ? amounts.map((text) => <i key={text}>{text}</i>) : figure.rows.length}{amounts && !amounts.length && '—'}</b>
    </button>
  );
}

/** A bar with its label and value in words, so the colour is never the only clue. */
export function Bar({ label, value, percent, sub, onClick }) {
  const Box = onClick ? 'button' : 'div';
  return (
    <Box className="barRow" {...(onClick && { type: 'button', onClick })}>
      <span>
        {label}
        <b>{value}</b>
      </span>
      <span className="progress" aria-hidden="true">
        <i style={{ width: `${Math.min(100, Math.max(0, percent || 0))}%` }} />
      </span>
      {sub && <small>{sub}</small>}
    </Box>
  );
}
