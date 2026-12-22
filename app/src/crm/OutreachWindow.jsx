// One conversation with a brand about one creator: the pitch, the dates and what comes next.
import { Copy, Handshake } from 'lucide-react';
import QuickActions from '../QuickActions.jsx';
import { today } from '../data.js';
import { BrandWarnings } from '../talent/BrandsTab.jsx';
import { Field, OutLink, RecordWindow } from '../talent/parts.jsx';
import { shortDay } from '../ui.jsx';
import { OUTREACH_STAGES, PRIORITIES, SOURCES, addBusinessDays, followUpStop, outreachSettings } from './model.js';
import { BrandBox, ContactSelect, CreatorSelect, HistoryList, confirmOutreach } from './parts.jsx';

const ABOUT = [
  { key: 'direction', label: 'Who started it', type: 'select', options: [['Outbound', 'We wrote first'], ['Inbound', 'They wrote first']] },
  { key: 'source', label: 'Where it came from', type: 'select', options: SOURCES.map((s) => [s, s || 'Not set']) },
  { key: 'priority', label: 'Priority', type: 'select', options: PRIORITIES.map((p) => [p, p || 'Not set']) },
];
const PITCH = [
  { key: 'concept', label: 'Campaign idea', type: 'textarea', rows: 2 },
  { key: 'compatibility', label: 'Why they fit', type: 'textarea', rows: 2 },
  { key: 'subject', label: 'Email subject', full: true },
  { key: 'pitch', label: 'Email', type: 'textarea', rows: 7 },
  { key: 'gmailUrl', label: 'Gmail thread link', full: true },
];

export default function OutreachWindow({ record, isNew, crm, creators, lib, notify, copy, onOpen, onPrompt, onWorkflow, onClose }) {
  const settings = outreachSettings(crm.settings);
  const dirty = (value) => JSON.stringify(value) !== JSON.stringify(record);

  async function save(value) {
    let options = {};
    if (value.stage !== (isNew ? '' : record.stage)) {
      options = await confirmOutreach(value, value.stage);
      if (!options) return false;
    }
    const saved = await crm.saveOutreach(value, isNew ? null : record, options);
    notify(saved.nextFollowUp ? `Saved. Follow up on ${shortDay(saved.nextFollowUp)}` : 'Saved');
    return saved;
  }
  async function toDeal(value) {
    try {
      const saved = dirty(value) || isNew ? await save(value) : record;
      if (!saved) return;
      const deal = await crm.dealFromOutreach(saved.id);
      onClose();
      onOpen('deal', deal);
    } catch (err) {
      notify(err.message, 8000);
    }
  }

  return (
    <RecordWindow
      eyebrow={isNew ? 'NEW OUTREACH' : 'BRAND OUTREACH'}
      title={isNew ? 'Write to a brand' : `${record.brandName}${record.creatorName ? ` for ${record.creatorName}` : ''}`}
      className="wide crmWindow"
      noValidate
      value={record}
      isNew={isNew}
      deleteText="The brand, the contact and any deal stay."
      onSave={save}
      onDelete={() => crm.deleteOutreach(record.id).then(() => notify('Outreach deleted'))}
      onClose={onClose}
    >
      {(value, change) => {
        const field = (item) => <Field key={item.key} field={item} value={value[item.key]} onChange={change} />;
        const creator = creators.find((c) => c.id === value.creatorId);
        const contact = crm.contacts.find((c) => c.id === value.contactId);
        const brand = crm.brands.find((b) => b.id === value.brandId);
        const others = crm.outreach.filter((o) => o.id !== value.id && o.brandId && o.brandId === value.brandId && o.sentOn);
        const stopped = value.stage === record.stage ? followUpStop(value, crm) : '';
        const stages = OUTREACH_STAGES.filter((s) => s !== 'Converted to deal' || value.stage === s);
        return (
          <>
            {(brand?.doNotContact || contact?.doNotContact) && (
              <div className="brandWarnings stop" role="alert">
                <b>{brand?.doNotContact ? brand.name : 'This contact'} is marked do not contact</b>
              </div>
            )}
            <BrandWarnings creator={creator} brand={value.brandName?.trim()} />
            {others.length > 0 && (
              <div className="brandWarnings" role="status">
                <b>You’ve written to this brand before</b>
                <p>{others.map((o) => `${o.creatorName || 'No creator'}, ${shortDay(o.sentOn)} (${o.stage.toLowerCase()})`).join(' · ')}</p>
              </div>
            )}
            <div className="formgrid">
              <BrandBox id={value.brandId} name={value.brandName} brands={crm.brands} onChange={({ id, name }) => change({ brandId: id, brandName: name, ...(contact && contact.brandId !== id && contact.brandId !== value.agencyId ? { contactId: '' } : {}) })} />
              <CreatorSelect value={value.creatorId} savedName={value.creatorName} creators={creators} onChange={(creatorId) => change({ creatorId, creatorName: '' })} />
              <BrandBox label="Agency (if there is one)" agencies id={value.agencyId} name={value.agencyName} brands={crm.brands} onChange={({ id, name }) => change({ agencyId: id, agencyName: name })} />
              <ContactSelect value={value.contactId} brandIds={[value.brandId, value.agencyId].filter(Boolean)} contacts={crm.contacts} onChange={(contactId) => change({ contactId })} />
              {field({ key: 'stage', label: 'Stage', type: 'select', options: stages })}
              {ABOUT.map(field)}
            </div>

            <h3>The pitch</h3>
            <div className="formgrid">{PITCH.map(field)}</div>
            <div className="socialLinks">
              {value.pitch.trim() && (
                <button type="button" onClick={() => copy(value.pitch, 'Email copied')}>
                  <Copy size={13} />
                  Copy the email
                </button>
              )}
              {contact?.email && !contact.doNotContact && !brand?.doNotContact && (
                <button type="button" onClick={() => copy(contact.email, 'Address copied')}>
                  <Copy size={13} />
                  Copy {contact.email}
                </button>
              )}
              <OutLink href={value.gmailUrl}>Open in Gmail</OutLink>
            </div>

            <h3>Dates</h3>
            <div className="formgrid">
              {field({ key: 'preparedOn', label: 'Draft ready on', type: 'date' })}
              {field({ key: 'sentOn', label: 'Sent on', type: 'date', max: today() })}
              {(value.firstFollowUpOn || value.sentOn) && field({ key: 'firstFollowUpOn', label: 'First follow-up sent on', type: 'date', max: today() })}
              {(value.secondFollowUpOn || value.firstFollowUpOn) && field({ key: 'secondFollowUpOn', label: 'Second follow-up sent on', type: 'date', max: today() })}
              {field({ key: 'lastResponse', label: 'Last reply from them', type: 'date', max: today() })}
              {field({ key: 'nextFollowUp', label: 'Next follow-up', type: 'date' })}
              {field({ key: 'followUpsPaused', label: 'Pause follow-ups for this one', type: 'checkbox' })}
            </div>
            <p className="help">
              {stopped && value.nextFollowUp
                ? `No follow-up reminder: ${stopped.charAt(0).toLowerCase()}${stopped.slice(1)}.`
                : `When you mark it as sent, the follow-up is planned ${settings.firstAfter} business days later${value.sentOn ? '' : ` (${shortDay(addBusinessDays(today(), settings.firstAfter))} if you send it today)`}. You send every email yourself.`}
            </p>

            <div className="formgrid">{field({ key: 'notes', label: 'Notes', type: 'textarea', rows: 3 })}</div>
            {!isNew && value.stage !== 'Do not contact' && (
              <div className="nextStep">
                {crm.deals.some((d) => d.id === record.dealId) ? (
                  <button type="button" onClick={() => onOpen('deal', crm.deals.find((d) => d.id === record.dealId))}>
                    <Handshake size={15} />
                    Open the deal
                  </button>
                ) : (
                  <button type="button" onClick={() => toDeal(value)}>
                    <Handshake size={15} />
                    Turn it into a deal
                  </button>
                )}
              </div>
            )}
            <QuickActions
              kind="outreach"
              onOpen={onOpen}
              about={{ id: record.id, creatorId: value.creatorId, brandName: value.brandName }}
              lib={lib}
              onPrompt={(prompt) => onPrompt(prompt, { creatorId: value.creatorId, brandName: value.brandName, contactId: value.contactId, extra: { gmailThread: value.gmailUrl, previousMessage: value.sentOn ? value.pitch : '' } })}
              onWorkflow={(workflow) => onWorkflow(workflow, { creatorId: value.creatorId, brandName: value.brandName }, dirty(value))}
            />
            {!isNew && (
              <details className="listDetails">
                <summary>
                  <b>History</b>
                </summary>
                <HistoryList history={record.history} />
              </details>
            )}
          </>
        );
      }}
    </RecordWindow>
  );
}
