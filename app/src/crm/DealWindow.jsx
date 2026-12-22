// One deal: who and how much, the terms, the negotiation and what's still open.
import { useState } from 'react';
import { Check, Pencil, Plus, Trash2, TriangleAlert } from 'lucide-react';
import { RecordDesk } from '../daily/parts.jsx';
import QuickActions from '../QuickActions.jsx';
import DealMoney from '../finance/DealMoney.jsx';
import { currencyList } from '../finance/model.js';
import { DELIVERABLES, known, money } from '../talent/model.js';
import { Badge, Field, OutLink, RecordWindow } from '../talent/parts.jsx';
import { ask } from '../ui.jsx';
import {
  APPROVALS,
  CONTRACT_REVIEW,
  DEAL_STAGES,
  DIRECTIONS,
  EMPTY_OFFER,
  EXCLUSIVITY,
  FROM_BRAND,
  FROM_US,
  OUTCOMES,
  SOURCES,
  dealRef,
  dealTitle,
  dealWarnings,
  describeItems,
  fromRateCard,
  improvement,
  isLost,
  offersInOrder,
  reached,
  withOffer,
} from './model.js';
import { readyDeals } from './campaigns.js';
import { startCampaign } from './CampaignsPage.jsx';
import { BrandBox, ContactSelect, CreatorSelect, HistoryList, Tabs, confirmDeal } from './parts.jsx';

const AMOUNTS = [
  { key: 'initialOffer', label: 'Their first offer', type: 'number' },
  { key: 'asking', label: 'Our asking rate', type: 'number' },
  { key: 'counter', label: 'Our counteroffer', type: 'number' },
  { key: 'agreed', label: 'Agreed amount', type: 'number' },
  { key: 'minimum', label: 'Approved minimum', type: 'number' },
];
const RIGHTS = [
  { key: 'usageRights', label: 'Usage rights', type: 'textarea', rows: 2, placeholder: 'What the brand can do with the content, and where' },
  { key: 'usageDuration', label: 'For how long', placeholder: '90 days from posting' },
  { key: 'licensing', label: 'Licensing period' },
  { key: 'adPermissions', label: 'Ads (whitelisting, Spark Ads…)' },
  { key: 'revisions', label: 'Revisions included', placeholder: '2 rounds' },
];
const PLANNING = [
  { key: 'contentDue', label: 'Content due', type: 'date' },
  { key: 'postingFrom', label: 'Post from', type: 'date' },
  { key: 'postingTo', label: 'Post until', type: 'date' },
  { key: 'paymentTerms', label: 'Payment terms', placeholder: 'Net 30 after posting' },
];
const APPROVING = [
  { key: 'creatorApproval', label: 'Creator', type: 'select', options: APPROVALS },
  { key: 'managementApproval', label: 'Management', type: 'select', options: APPROVALS },
  { key: 'contractReview', label: 'Contract', type: 'select', options: CONTRACT_REVIEW },
  { key: 'contractRef', label: 'Contract link or reference' },
];

const localNow = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export default function DealWindow({ record, isNew, startTab, crm, creators, lib, notify, isOpenBelow, onOpen, onPrompt, onWorkflow, onClose }) {
  const [tab, setTab] = useState(startTab || 'deal');
  const [offer, setOffer] = useState(null); // the negotiation entry being written
  async function save(value) {
    if (offer) {
      setTab('negotiation');
      throw new Error('You’re still writing an offer. Press “Add to the deal” or “Cancel” first.');
    }
    if (value.stage !== (isNew ? '' : record.stage) && !(await confirmDeal(value.stage))) return false;
    await crm.saveDeal(value, isNew ? null : record);
    notify('Deal saved');
    return true;
  }
  const campaign = crm.campaigns.find((c) => c.dealId === record.id);
  return (
    <RecordWindow
      eyebrow={isNew ? 'NEW DEAL' : `DEAL ${dealRef(record)}`}
      title={isNew ? 'Add a deal' : `${dealTitle(record)}${record.creatorName ? ` for ${record.creatorName}` : ''}`}
      className="wide crmWindow"
      noValidate
      value={record}
      isNew={isNew}
      deleteText="Its amounts, terms and negotiation are deleted. If it just didn’t work out, mark it as Lost instead."
      onSave={save}
      onDelete={() => crm.deleteDeal(record.id).then(() => notify('Deal deleted'))}
      onClose={onClose}
    >
      {(value, change) => {
        const field = (item) => <Field key={item.key} field={item} value={value[item.key]} onChange={change} />;
        const contact = crm.contacts.find((c) => c.id === value.contactId);
        const currencies = currencyList(crm.settings, value.currency);
        const warnings = dealWarnings(value, { ...crm, creators });
        const card = { asking: fromRateCard(value, crm.rates, 'asking'), minimum: fromRateCard(value, crm.rates, 'minimum') };
        const fill = Object.fromEntries(['asking', 'minimum'].filter((key) => card[key].total !== null && Number(value[key] || NaN) !== card[key].total).map((key) => [key, String(card[key].total)]));
        return (
          <>
            <Tabs
              label="Deal sections"
              value={tab}
              onChange={setTab}
              tabs={[
                ['deal', 'Deal'],
                ['terms', 'Terms'],
                ['negotiation', `Negotiation (${value.negotiations.length})`],
                ...(isNew ? [] : [['money', 'Payments']]),
                ['notes', 'Notes & history'],
              ]}
            />
            {warnings.length > 0 && (
              <details className="brandWarnings dealWarnings" open={tab === 'deal'}>
                <summary>
                  <TriangleAlert size={14} /> {warnings.length === 1 ? '1 thing' : `${warnings.length} things`} to check
                </summary>
                <ul>
                  {warnings.map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
              </details>
            )}

            {tab === 'deal' && (
              <>
                {campaign && !isOpenBelow(campaign.id) && (
                  <div className="improvement stageHint">
                    <span>Its content is followed in the campaign.</span>
                    <button type="button" onClick={() => onOpen('campaign', campaign)}>
                      Open the campaign
                    </button>
                  </div>
                )}
                {!isNew && !campaign && readyDeals([record], crm.campaigns).length > 0 && (
                  <div className="improvement stageHint">
                    <span>It’s signed. The campaign starts with this deal’s brief, deliverables and dates.</span>
                    {JSON.stringify(value) === JSON.stringify(record) ? (
                      <button type="button" onClick={() => startCampaign(crm, record, notify, onOpen)}>
                        Start the campaign
                      </button>
                    ) : (
                      <small>Save your changes first.</small>
                    )}
                  </div>
                )}
                <div className="formgrid">
                  <BrandBox id={value.brandId} name={value.brandName} brands={crm.brands} onChange={({ id, name }) => change({ brandId: id, brandName: name, ...(contact && contact.brandId !== id && contact.brandId !== value.agencyId ? { contactId: '' } : {}) })} />
                  <CreatorSelect value={value.creatorId} savedName={value.creatorName} creators={creators} onChange={(creatorId) => change({ creatorId, creatorName: '' })} />
                  {field({ key: 'campaign', label: 'Campaign' })}
                  {field({ key: 'stage', label: 'Stage', type: 'select', options: DEAL_STAGES })}
                  {isLost(value) && field({ key: 'lostReason', label: value.stage === 'Lost' ? 'Why it was lost' : 'Why it was cancelled', full: true })}
                  {field({ key: 'direction', label: 'Who started it', type: 'select', options: DIRECTIONS.map((d) => [d, d === 'Inbound' ? 'They wrote first' : 'We wrote first']) })}
                  {field({ key: 'source', label: 'Where it came from', type: 'select', options: SOURCES.map((s) => [s, s || 'Not set']) })}
                  <BrandBox label="Agency (if there is one)" agencies id={value.agencyId} name={value.agencyName} brands={crm.brands} onChange={({ id, name }) => change({ agencyId: id, agencyName: name })} />
                  <ContactSelect value={value.contactId} brandIds={[value.brandId, value.agencyId].filter(Boolean)} contacts={crm.contacts} onChange={(contactId) => change({ contactId })} />
                </div>
                <h3>What happens next</h3>
                <div className="formgrid">
                  {field({ key: 'nextAction', label: 'Next action', full: true, placeholder: 'What needs to happen' })}
                  {field({ key: 'nextFollowUp', label: 'Follow up on', type: 'date' })}
                  {field({ key: 'responsible', label: 'Who’s on it' })}
                  {field({ key: 'gmailUrl', label: 'Gmail thread link', full: true })}
                </div>
                <div className="socialLinks">
                  <OutLink href={value.gmailUrl}>Open in Gmail</OutLink>
                </div>
                {!isNew && <RecordDesk kind="deal" record={record} crm={crm} creators={creators} notify={notify} onOpen={onOpen} />}
                <h3>Money</h3>
                <div className="formgrid">{[...AMOUNTS, { key: 'currency', label: 'Currency', type: 'select', options: currencies }].map(field)}</div>
                {Object.keys(fill).length > 0 && (
                  <p className="help">
                    From the creator’s approved rate card: {[fill.asking && `asking ${money(fill.asking, value.currency)}`, fill.minimum && `minimum ${money(fill.minimum, value.currency)}`].filter(Boolean).join(', ')}.{' '}
                    <button type="button" className="textButton" onClick={() => change(fill)}>
                      Use these
                    </button>
                  </p>
                )}
                {!isNew && (
                  <QuickActions
                    kind="deal"
                    onOpen={onOpen}
                    about={{ id: record.id, creatorId: record.creatorId, brandName: record.brandName, dealId: record.id }}
                    lib={lib}
                    onPrompt={(prompt) => onPrompt(prompt, { creatorId: value.creatorId, brandName: value.brandName, contactId: value.contactId, deal: value })}
                    onWorkflow={(workflow) => onWorkflow(workflow, { creatorId: value.creatorId, brandName: value.brandName }, JSON.stringify(value) !== JSON.stringify(record))}
                  />
                )}
              </>
            )}

            {tab === 'terms' && (
              <>
                <h3>Deliverables</h3>
                <Items items={value.items} onChange={(items) => change({ items, itemsConfirmed: false })} />
                <div className="formgrid">
                  {value.items.some((i) => i.item) && field({ key: 'itemsConfirmed', label: 'The brand has confirmed these', type: 'checkbox' })}
                  {field({ key: 'platforms', label: 'Platforms', full: true })}
                  {field({ key: 'brief', label: 'Campaign brief', type: 'textarea', rows: 3 })}
                </div>
                <h3>Dates and payment</h3>
                <div className="formgrid">{PLANNING.map(field)}</div>
                <h3>Rights</h3>
                <div className="formgrid">{RIGHTS.map(field)}</div>
                <h3>Exclusivity</h3>
                <div className="formgrid">
                  {field({ key: 'exclusivity', label: 'Is there one?', type: 'select', options: EXCLUSIVITY })}
                  {value.exclusivity === 'Yes' && (
                    <>
                      {field({ key: 'exclusivityCategory', label: 'What it covers', placeholder: 'Skincare, baby food…' })}
                      {field({ key: 'exclusivityFrom', label: 'From', type: 'date' })}
                      {field({ key: 'exclusivityUntil', label: 'Until', type: 'date' })}
                    </>
                  )}
                </div>
                <h3>Approvals and contract</h3>
                <div className="formgrid">
                  {APPROVING.map(field)}
                  {reached(value, 'Contract signed') && field({ key: 'signedOn', label: 'Signed on', type: 'date' })}
                </div>
              </>
            )}

            {tab === 'negotiation' && <Negotiation deal={value} currencies={currencies} draft={offer} setDraft={setOffer} onChange={change} />}

            {tab === 'money' && <DealMoney deal={record} stage={value.stage} crm={crm} notify={notify} isOpenBelow={isOpenBelow} onOpen={onOpen} onStage={(stage) => change({ stage })} />}

            {tab === 'notes' && (
              <>
                <div className="formgrid">{field({ key: 'notes', label: 'Internal notes', type: 'textarea', rows: 5 })}</div>
                {record.outreachId && crm.outreach.some((o) => o.id === record.outreachId) && (
                  <button type="button" className="textButton" onClick={() => onOpen('outreach', crm.outreach.find((o) => o.id === record.outreachId))}>
                    Open the outreach it came from
                  </button>
                )}
                <h3>History</h3>
                <HistoryList history={record.history} />
              </>
            )}
          </>
        );
      }}
    </RecordWindow>
  );
}

function Items({ items, onChange }) {
  const set = (id, patch) => onChange(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  return (
    <div className="itemRows">
      {items.map((i) => (
        <div key={i.id}>
          <input type="number" min="1" step="1" aria-label="How many" value={i.qty} onChange={(e) => set(i.id, { qty: e.target.value })} />
          <select aria-label="Deliverable" value={i.item} onChange={(e) => set(i.id, { item: e.target.value })}>
            <option value="" disabled>
              Choose one
            </option>
            {DELIVERABLES.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <input aria-label="Details" placeholder="Details" value={i.detail} onChange={(e) => set(i.id, { detail: e.target.value })} />
          <button type="button" className="icon" aria-label={`Remove ${i.item || 'this deliverable'}`} title="Remove" onClick={() => onChange(items.filter((x) => x.id !== i.id))}>
            <Trash2 size={15} />
          </button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...items, { id: crypto.randomUUID(), item: '', qty: '1', detail: '' }])}>
        <Plus size={14} />
        Add deliverable
      </button>
    </div>
  );
}

function Negotiation({ deal, currencies, draft, setDraft, onChange }) {
  const offers = offersInOrder(deal).reverse();
  const change = improvement(deal);
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const start = () =>
    setDraft({ ...EMPTY_OFFER, id: crypto.randomUUID(), at: localNow(), currency: deal.currency, deliverables: describeItems(deal.items), direction: offers[0]?.direction === FROM_BRAND ? FROM_US : FROM_BRAND });
  const ready = draft && draft.at && (known(draft.amount) || draft.notes.trim() || draft.deliverables.trim() || draft.rights.trim()) && (!draft.link.trim() || /^https:\/\/\S+$/i.test(draft.link.trim()));
  async function remove(offer) {
    const answer = await ask({ title: 'Remove this entry?', body: <p>The deal’s own amounts stay as they are.</p>, actions: [{ value: 'yes', label: 'Remove', tone: 'danger' }] });
    if (answer) onChange({ negotiations: deal.negotiations.filter((o) => o.id !== offer.id) });
  }
  return (
    <>
      {change && (
        <div className="improvement">
          {change.amount !== undefined && (
            <b>
              {change.amount === 0 ? 'No change' : `${change.amount > 0 ? '+' : '−'}${money(Math.abs(change.amount), change.currency)}`}
              {change.percent ? ` (${change.percent > 0 ? '+' : ''}${change.percent}%)` : ''}
              <span>
                {' '}
                since their first offer: {money(change.from, change.currency)} → {money(change.to, change.currency)}
              </span>
            </b>
          )}
          {change.caution && <small>{change.caution}</small>}
        </div>
      )}
      <div className="tabHead">
        <p className="help">{offers.length ? 'Newest first. Saved with the deal.' : 'Write down each offer and answer, so you can always see how it moved.'}</p>
        {!draft && (
          <button type="button" onClick={start}>
            <Plus size={14} />
            Add an offer
          </button>
        )}
      </div>
      {draft && (
        <div className="offerForm">
          <div className="formgrid">
            {[
              { key: 'direction', label: 'From', type: 'select', options: [FROM_BRAND, FROM_US] },
              { key: 'at', label: 'When', type: 'datetime-local' },
              { key: 'amount', label: 'Amount', type: 'number' },
              { key: 'currency', label: 'Currency', type: 'select', options: currencies },
              { key: 'deliverables', label: 'For these deliverables', type: 'textarea', rows: 2 },
              { key: 'rights', label: 'Rights included', full: true },
              { key: 'outcome', label: 'What happened', type: 'select', options: OUTCOMES },
              { key: 'link', label: 'Email link' },
              { key: 'notes', label: 'Notes', type: 'textarea', rows: 2 },
            ].map((item) => (
              <Field key={item.key} field={item} value={draft[item.key]} onChange={set} />
            ))}
          </div>
          <div className="offerActions">
            <button type="button" onClick={() => setDraft(null)}>
              Cancel
            </button>
            <button
              type="button"
              className="primary"
              disabled={!ready}
              onClick={() => {
                const next = withOffer(deal, { ...draft, link: draft.link.trim() });
                onChange({ negotiations: next.negotiations, initialOffer: next.initialOffer, asking: next.asking, counter: next.counter, agreed: next.agreed });
                setDraft(null);
              }}
            >
              <Check size={15} />
              Add to the deal
            </button>
          </div>
        </div>
      )}
      <ul className="recordList">
        {offers.map((o) => (
          <li key={o.id}>
            <div>
              <b>
                {known(o.amount) ? money(o.amount, o.currency) : 'No amount'} <span>· {o.direction}</span>
              </b>
              <small>{new Date(o.at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</small>
              {o.deliverables && <p>{o.deliverables}</p>}
              {o.rights && <small>Rights: {o.rights}</small>}
              {o.notes && <p>{o.notes}</p>}
              <Badge value={o.outcome} />
              <OutLink href={o.link}>Open the email</OutLink>
            </div>
            <button type="button" className="icon" aria-label="Edit this entry" title="Edit" onClick={() => setDraft(o)}>
              <Pencil size={15} />
            </button>
            <button type="button" className="icon" aria-label="Remove this entry" title="Remove" onClick={() => remove(o)}>
              <Trash2 size={15} />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
