// Small pieces shared by the campaign screens: questions before a stage, lists and progress.
import { TriangleAlert } from 'lucide-react';
import { StageSelect } from '../Board.jsx';
import { plural, today } from '../data.js';
import { Badge, Empty } from '../talent/parts.jsx';
import { ask, shortDay } from '../ui.jsx';
import { CONFIRM_PIECE, PIECE_STAGES, campaignTitle, campaignWarnings, daysLeft, inDays, nextDeadline, pieceTitle, piecesOf, progress, rightState } from './campaigns.js';
import { creatorLabel } from './model.js';

/** Asks before a stage that stands for something real. */
export const confirmPiece = async (stage) =>
  !CONFIRM_PIECE[stage] ||
  (await ask({
    title: CONFIRM_PIECE[stage],
    body: <p>This only records it here. Nothing is sent, approved or published for you.</p>,
    actions: [{ value: 'yes', label: `Yes, mark as ${stage.toLowerCase()}`, tone: 'primary' }],
  })) === 'yes';

export async function movePiece(crm, piece, stage, notify) {
  if (piece.stage === stage || !(await confirmPiece(stage))) return;
  crm.movePiece(piece.id, stage).then(
    () => notify(`${pieceTitle(piece)} moved to ${stage}`),
    (err) => notify(err.message, 8000),
  );
}

export const NextDate = ({ pieces, day = today() }) => {
  const next = nextDeadline(pieces);
  return next && <small className={next.date <= day ? 'warnText' : ''}>{`${next.label} ${shortDay(next.date)}${next.date <= day ? ` (${inDays(daysLeft(next.date, day))})` : ''}`}</small>;
};

export const Flag = ({ warnings }) =>
  warnings.length > 0 && (
    <small className="warnText" title={warnings.join('\n')}>
      <TriangleAlert size={11} /> {plural(warnings.length, 'thing')} to check
    </small>
  );

export const Warnings = ({ list, open }) =>
  list.length > 0 && (
    <details className="brandWarnings dealWarnings" open={open}>
      <summary>
        <TriangleAlert size={14} /> {plural(list.length, 'thing')} to check
      </summary>
      <ul>
        {list.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
    </details>
  );

export function Progress({ pieces }) {
  const { total, published } = progress(pieces);
  if (!total) return <span className="muted">No deliverables</span>;
  return (
    <div className="contentProgress">
      <small>
        {published} of {total} published
      </small>
      <div className="progress" role="img" aria-label={`${published} of ${total} published`}>
        <i style={{ width: `${(published / total) * 100}%` }} />
      </div>
    </div>
  );
}

/** Deliverables with their stage. isOpen(id): its window is already open underneath, so it's edited there. */
export const PieceList = ({ pieces, crm, notify, isOpen = () => false, onOpen }) => (
  <ul className="recordList pieceList">
    {pieces.map((p) => (
      <li key={p.id}>
        <div>
          <b>{pieceTitle(p)}</b>
          <NextDate pieces={[p]} />
          {p.publishedOn && <small>Published {shortDay(p.publishedOn)}</small>}
          {isOpen(p.id) ? <Badge value={p.stage} /> : <StageSelect stages={PIECE_STAGES} value={p.stage} label={`Stage of ${pieceTitle(p)}`} onChange={(stage) => movePiece(crm, p, stage, notify)} />}
        </div>
        {!isOpen(p.id) && (
          <button type="button" onClick={() => onOpen('piece', p)}>
            Open
          </button>
        )}
      </li>
    ))}
  </ul>
);

export const CampaignList = ({ campaigns, crm, creators, withCreator = true, onOpen }) => (
  <ul className="recordList">
    {campaigns.map((c) => {
      const pieces = piecesOf(c, crm.deliverables);
      return (
        <li key={c.id}>
          <div>
            <b>
              {campaignTitle(c)} {withCreator && creatorLabel(c, creators) && <span>· {creatorLabel(c, creators)}</span>}
            </b>
            <Progress pieces={pieces} />
            <NextDate pieces={pieces} />
            <Flag warnings={campaignWarnings(c, crm)} />
            <Badge value={c.status} />
          </div>
          <button type="button" onClick={() => onOpen('campaign', c)}>
            Open
          </button>
        </li>
      );
    })}
  </ul>
);

const STATES = { ended: 'Ended', soon: 'Ending soon', active: 'Active', open: 'No end date' };
/** When something ends, in words, with a warning colour when it's close. */
export function Ends({ right }) {
  const state = rightState(right);
  return (
    <>
      <Badge value={STATES[state]} />
      {right.ends && (
        <small>
          {shortDay(right.ends)} · {inDays(daysLeft(right.ends))}
        </small>
      )}
    </>
  );
}

export const RightsList = ({ rights, empty, icon, withBrand = true, onOpen }) =>
  rights.length ? (
    <ul className="recordList">
      {rights.map((r) => (
        <li key={r.id}>
          <div>
            <b>
              {r.kind} {withBrand && <span>· {r.brandName}</span>}
            </b>
            <small>{[r.what, r.creatorName, r.terms].filter(Boolean).join(' · ')}</small>
            <Ends right={r} />
          </div>
          {onOpen && (
            <button type="button" onClick={() => onOpen(r)}>
              {r.open ? 'Open' : 'Open profile'}
            </button>
          )}
        </li>
      ))}
    </ul>
  ) : (
    <Empty icon={icon} title="Nothing to watch yet">
      <p>{empty}</p>
    </Empty>
  );
