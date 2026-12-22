// Small pieces shared by the business pages: choosing a brand, creator or contact, tabs inside a window, and stage questions.
import { useId } from 'react';
import { fullName } from '../talent/model.js';
import { Badge } from '../talent/parts.jsx';
import { ask, shortDay } from '../ui.jsx';
import { CONFIRM_DEAL, CONFIRM_OUTREACH, contactName, creatorLabel, dealTitle, findBrand, followUpStop, isOpen, onTheTable } from './model.js';
import { money } from '../talent/model.js';
import { today } from '../data.js';

/** Type a brand or pick a saved one. A new name is added to the Brand Database when the form is saved. */
export function BrandBox({ label = 'Brand', id, name, brands, agencies, placeholder, newNote, onChange }) {
  const listId = useId();
  const sorted = [...brands].filter((b) => !agencies || b.type === 'Agency').sort((a, b) => a.name.localeCompare(b.name));
  const found = brands.find((b) => b.id === id);
  return (
    <label>
      {label}
      <input
        list={listId}
        value={name || ''}
        placeholder={placeholder || 'Choose or type'}
        onChange={(e) => {
          const match = findBrand(e.target.value, brands);
          onChange({ id: match?.id || '', name: e.target.value });
        }}
      />
      <datalist id={listId}>
        {sorted.map((b) => (
          <option key={b.id} value={b.name} />
        ))}
      </datalist>
      {name?.trim() && !found && <small className="help">{newNote || 'New: it’s added to your Brand Database when you save.'}</small>}
      {found?.doNotContact && <small className="stopText">Marked do not contact</small>}
    </label>
  );
}

export const CreatorSelect = ({ label = 'Creator', value, savedName, creators, empty = 'No creator yet', onChange }) => (
  <label>
    {label}
    <select value={value || ''} onChange={(e) => onChange(e.target.value)}>
      <option value="">{!value && savedName ? `${savedName} (no profile)` : empty}</option>
      {value && !creators.some((c) => c.id === value) && <option value={value}>{savedName || 'Deleted creator'} (deleted)</option>}
      {[...creators]
        .sort((a, b) => fullName(a).localeCompare(fullName(b)))
        .map((c) => (
          <option key={c.id} value={c.id}>
            {fullName(c)}
          </option>
        ))}
    </select>
  </label>
);

/** The contacts of a brand (and its agency). */
export function ContactSelect({ value, brandIds, contacts, onChange }) {
  const own = contacts.filter((c) => c.id === value || (c.brandId && brandIds.includes(c.brandId)));
  return (
    <label>
      Contact
      <select value={value || ''} onChange={(e) => onChange(e.target.value)}>
        <option value="">{own.length ? 'No contact chosen' : 'No contacts saved for this brand'}</option>
        {own.map((c) => (
          <option key={c.id} value={c.id}>
            {contactName(c)}
            {c.jobTitle ? ` · ${c.jobTitle}` : ''}
            {c.doNotContact ? ' (do not contact)' : ''}
          </option>
        ))}
      </select>
    </label>
  );
}

export const Tabs = ({ label, tabs, value, onChange }) => (
  <div className="profileTabs windowTabs" role="tablist" aria-label={label}>
    {tabs.filter(Boolean).map(([id, text]) => (
      <button type="button" role="tab" key={id} aria-selected={value === id} onClick={() => onChange(id)}>
        {text}
      </button>
    ))}
  </div>
);

export const HistoryList = ({ history = [] }) =>
  history.length ? (
    <ul className="activity">
      {history.map((entry, i) => {
        const [, at, text] = entry.match(/^(\d{4}-\d{2}-\d{2}T\S+) \| (.*)$/s) || [];
        return (
          <li key={i}>
            {at && <small>{new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</small>}
            <p>{text || entry}</p>
          </li>
        );
      })}
    </ul>
  ) : (
    <p className="help">Changes are noted here by themselves.</p>
  );

// ---- questions before a stage that stands for something real ----

const confirm = async (title, stage) =>
  (await ask({ title, body: <p>This only records it here. Nothing is sent, signed or approved for you.</p>, actions: [{ value: 'yes', label: `Yes, mark as ${stage.toLowerCase()}`, tone: 'primary' }] })) === 'yes';

export const confirmDeal = async (stage) => !CONFIRM_DEAL[stage] || confirm(CONFIRM_DEAL[stage], stage);

/** Resolves to { block } when it's fine to go ahead (who to mark do not contact, if anyone), or null. */
export async function confirmOutreach(outreach, stage) {
  if (stage === 'Do not contact') {
    const answer = await ask({
      title: 'Who shouldn’t be contacted again?',
      body: <p>They’ll be marked everywhere, and you’ll be stopped before writing to them by mistake.</p>,
      actions: [{ value: 'brand', label: 'The whole brand' }, outreach.contactId && { value: 'contact', label: 'Only this contact' }].filter(Boolean),
    });
    return answer ? { block: answer } : null;
  }
  if (outreach.direction === 'Outbound' && CONFIRM_OUTREACH[stage]) return (await confirm(CONFIRM_OUTREACH[stage], stage)) ? { block: '' } : null;
  return { block: '' };
}

// ---- short lists of linked records ----

export const DealList = ({ deals, creators, onOpen, withCreator = true }) => (
  <ul className="recordList">
    {deals.map((d) => {
      const offer = onTheTable(d);
      return (
        <li key={d.id}>
          <div>
            <b>
              {dealTitle(d)} {withCreator && creatorLabel(d, creators) && <span>· {creatorLabel(d, creators)}</span>}
            </b>
            <small>{[d.direction, offer && money(offer.amount, offer.currency), isOpen(d) && d.nextAction].filter(Boolean).join(' · ')}</small>
            <Badge value={d.stage} />
          </div>
          <button type="button" onClick={() => onOpen('deal', d)}>
            Open
          </button>
        </li>
      );
    })}
  </ul>
);

export const OutreachList = ({ outreach, creators, data, onOpen, withCreator = true }) => (
  <ul className="recordList">
    {outreach.map((o) => {
      const stopped = followUpStop(o, data);
      return (
        <li key={o.id}>
          <div>
            <b>
              {o.brandName} {withCreator && creatorLabel(o, creators) && <span>· {creatorLabel(o, creators)}</span>}
            </b>
            <small>{[o.direction, o.sentOn && `Sent ${shortDay(o.sentOn)}`, o.lastResponse && `Replied ${shortDay(o.lastResponse)}`].filter(Boolean).join(' · ')}</small>
            {o.nextFollowUp && !stopped && <small className={o.nextFollowUp <= today() ? 'warnText' : ''}>Follow up {shortDay(o.nextFollowUp)}</small>}
            <Badge value={o.stage} />
          </div>
          <button type="button" onClick={() => onOpen('outreach', o)}>
            Open
          </button>
        </li>
      );
    })}
  </ul>
);
