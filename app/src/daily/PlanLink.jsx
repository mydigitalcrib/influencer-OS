// A line of the day. Following up with a creator opens the conversation in Gmail; anything else opens its window here.
import { Mail, UserRound } from 'lucide-react';

export function PlanMain({ x, onOpen, className, children }) {
  return x.mail && x.mailFirst ? (
    <a className={className} href={x.mail} target="_blank" rel="noreferrer" title="Open the conversation in Gmail">
      {children}
    </a>
  ) : (
    <button type="button" className={className} onClick={() => onOpen(x)}>
      {children}
    </button>
  );
}

/** The other way in: the creator's profile, or the Gmail conversation of a deal. */
export function PlanSide({ x, onOpen }) {
  if (!x.mail) return null;
  return x.mailFirst ? (
    <button type="button" className="planSide" aria-label={`Open the profile: ${x.title}`} title="Open the profile" onClick={() => onOpen(x)}>
      <UserRound size={16} />
    </button>
  ) : (
    <a className="planSide" href={x.mail} target="_blank" rel="noreferrer" aria-label={`Open in Gmail: ${x.title}`} title="Open in Gmail">
      <Mail size={16} />
    </a>
  );
}
