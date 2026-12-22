// One brand: its details, contacts, outreach, deals and contact history.
import { useState } from 'react';
import { Plus, UserRound, X } from 'lucide-react';
import { RecordDesk } from '../daily/parts.jsx';
import { CampaignList } from './campaignParts.jsx';
import QuickActions from '../QuickActions.jsx';
import { MoneyLine } from '../finance/parts.jsx';
import { plural } from '../data.js';
import { fullName } from '../talent/model.js';
import { ContactLog } from '../talent/LogTabs.jsx';
import { Empty, Field, OutLink, RecordWindow } from '../talent/parts.jsx';
import { shortDay } from '../ui.jsx';
import { BRAND_STATUS, BRAND_TYPES, PRIORITIES, ROLE_LABELS, brandDuplicates, brandStory, contactName, creatorMatches, roleFit } from './model.js';
import { DealList, OutreachList, Tabs } from './parts.jsx';

const FIELDS = [
  { key: 'name', label: 'Name' },
  { key: 'type', label: 'Kind', type: 'select', options: BRAND_TYPES },
  { key: 'website', label: 'Website', placeholder: 'brand.com' },
  { key: 'parentCompany', label: 'Parent company' },
  { key: 'status', label: 'Relationship', type: 'select', options: BRAND_STATUS },
  { key: 'priority', label: 'Priority', type: 'select', options: PRIORITIES.map((p) => [p, p || 'Not set']) },
  { key: 'industry', label: 'Industry', placeholder: 'Skincare, toys…' },
  { key: 'categories', label: 'Product categories' },
  { key: 'headquarters', label: 'Headquarters' },
  { key: 'markets', label: 'Target markets' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'tiktok', label: 'TikTok' },
  { key: 'linkedin', label: 'LinkedIn' },
];
const RESEARCH = [
  { key: 'description', label: 'What they do', type: 'textarea', rows: 2 },
  { key: 'influencerActivity', label: 'How they work with creators', type: 'textarea', rows: 2 },
  { key: 'campaigns', label: 'Recent campaigns', type: 'textarea', rows: 2 },
  { key: 'previousCreators', label: 'Creators they’ve worked with', type: 'textarea', rows: 2 },
  { key: 'partnerships', label: 'Existing partnerships with My Digital Crib', type: 'textarea', rows: 2 },
  { key: 'sources', label: 'Research links', type: 'textarea', rows: 2 },
  { key: 'notes', label: 'Notes', type: 'textarea', rows: 3 },
];

export default function BrandWindow({ record, isNew, startTab, crm, creators, lib, notify, onOpen, onOpenCreator, onPrompt, onWorkflow, onClose }) {
  const [tab, setTab] = useState(startTab || 'details');
  const story = brandStory(record, crm);
  const campaigns = crm.campaigns.filter((c) => [c.brandId, c.agencyId].includes(record.id));
  const field = (value, change) => (item) => <Field key={item.key} field={item} value={value[item.key]} onChange={change} />;
  const link = { brandId: record.id, brandName: record.name };
  return (
    <RecordWindow
      eyebrow={isNew ? 'NEW BRAND' : record.type === 'Agency' ? 'AGENCY' : 'BRAND'}
      title={record.name || 'Add a brand'}
      className="wide crmWindow"
      noValidate
      value={record}
      isNew={isNew}
      deleteText="Its contacts stay, without a brand. Its contact history is deleted with it."
      onSave={async (value) => {
        await crm.saveBrand(value, isNew ? null : record);
        notify('Brand saved');
      }}
      onDelete={() => crm.deleteBrand(record.id).then(() => notify('Brand deleted'))}
      onClose={onClose}
    >
      {(value, change) => {
        const twins = brandDuplicates(value, crm.brands);
        const matches = creatorMatches(value, creators).filter(({ creator }) => !value.creatorIds?.includes(creator.id));
        const relevant = creators.filter((c) => value.creatorIds?.includes(c.id));
        return (
          <>
            {!isNew && (
              <Tabs
                label="Brand sections"
                value={tab}
                onChange={setTab}
                tabs={[
                  ['details', 'Details'],
                  ['contacts', `Contacts (${story.contacts.length})`],
                  ['work', `Outreach & deals (${story.outreach.length + story.deals.length})`],
                  ['log', 'Contact history'],
                ]}
              />
            )}
            {tab === 'details' && (
              <>
                {value.doNotContact && (
                  <div className="brandWarnings stop" role="alert">
                    <b>Do not contact</b>
                    {value.doNotContactReason && <p>{value.doNotContactReason}</p>}
                  </div>
                )}
                {twins.length > 0 && (
                  <div className="brandWarnings" role="status">
                    <b>You may already have this one</b>
                    {twins.map((t) => (
                      <p key={t.brand.id}>
                        {t.brand.name}: {t.why}.
                      </p>
                    ))}
                  </div>
                )}
                {!isNew && (
                  <p className="help">
                    {story.lastInteraction ? `Last contact ${shortDay(story.lastInteraction)}.` : 'No contact yet.'} {story.nextFollowUp && `Next follow-up ${shortDay(story.nextFollowUp)}.`}
                  </p>
                )}
                <div className="formgrid">{FIELDS.map(field(value, change))}</div>
                <div className="socialLinks">
                  {[
                    ['website', 'Website'],
                    ['instagram', 'Instagram'],
                    ['tiktok', 'TikTok'],
                    ['linkedin', 'LinkedIn'],
                  ].map(([key, label]) => (
                    <OutLink key={key} href={value[key]}>
                      {label}
                    </OutLink>
                  ))}
                </div>
                <h3>Creators who fit</h3>
                <div className="chipRow">
                  {relevant.map((c) => (
                    <span key={c.id} className="nameChip">
                      <button type="button" className="textButton" onClick={() => onOpenCreator(c)}>
                        {fullName(c)}
                      </button>
                      <button type="button" className="icon" aria-label={`Remove ${fullName(c)}`} onClick={() => change({ creatorIds: value.creatorIds.filter((id) => id !== c.id) })}>
                        <X size={13} />
                      </button>
                    </span>
                  ))}
                  <select aria-label="Add a creator who fits" value="" onChange={(e) => change({ creatorIds: [...(value.creatorIds || []), e.target.value] })}>
                    <option value="" disabled>
                      Add a creator…
                    </option>
                    {creators
                      .filter((c) => !value.creatorIds?.includes(c.id))
                      .sort((a, b) => fullName(a).localeCompare(fullName(b)))
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {fullName(c)}
                        </option>
                      ))}
                  </select>
                </div>
                {matches.length > 0 && (
                  <p className="help matchLine">
                    From their brand preferences:{' '}
                    {matches.slice(0, 6).map(({ creator, why }) => (
                      <button type="button" className="textButton" key={creator.id} title="Add" onClick={() => change({ creatorIds: [...(value.creatorIds || []), creator.id] })}>
                        + {fullName(creator)} ({why})
                      </button>
                    ))}
                  </p>
                )}
                <h3>Research and notes</h3>
                <div className="formgrid">
                  {RESEARCH.map(field(value, change))}
                  {field(value, change)({ key: 'doNotContact', label: 'Do not contact this brand', type: 'checkbox' })}
                  {value.doNotContact && field(value, change)({ key: 'doNotContactReason', label: 'Why', full: true })}
                </div>
                {!isNew && (
                  <QuickActions
                    kind="brand"
                    onOpen={onOpen}
                    about={{ id: record.id, brandName: record.name }}
                    lib={lib}
                    onPrompt={(prompt) => onPrompt(prompt, { brandName: value.name, brand: value })}
                    onWorkflow={(workflow) => onWorkflow(workflow, { brandName: record.name }, JSON.stringify(value) !== JSON.stringify(record))}
                  />
                )}
              </>
            )}
            {tab === 'contacts' && (
              <>
                <div className="tabHead">
                  <p className="help">{story.contacts.length ? plural(story.contacts.length, 'contact') : 'Nobody saved for this brand yet.'}</p>
                  <button type="button" onClick={() => onOpen('contact', null, { brandId: record.id, company: record.name })}>
                    <Plus size={14} />
                    Add contact
                  </button>
                </div>
                {!story.contacts.length && (
                  <Empty icon={UserRound} title="No contacts yet">
                    <p>Add someone, or import a file from Apollo on the Contacts page.</p>
                  </Empty>
                )}
                <ul className="recordList">
                  {[...story.contacts]
                    .sort((a, b) => roleFit(b.jobTitle) - roleFit(a.jobTitle))
                    .map((c) => (
                      <li key={c.id}>
                        <div>
                          <b>{contactName(c)}</b>
                          <small>{[c.jobTitle, c.email].filter(Boolean).join(' · ') || 'No details yet'}</small>
                          {c.doNotContact ? <small className="stopText">Do not contact</small> : roleFit(c.jobTitle) > 1 && <small>{ROLE_LABELS[roleFit(c.jobTitle)]}</small>}
                        </div>
                        <button type="button" onClick={() => onOpen('contact', c)}>
                          Open
                        </button>
                      </li>
                    ))}
                </ul>
              </>
            )}
            {tab === 'work' && (
              <>
                <RecordDesk kind="brand" record={record} crm={crm} creators={creators} notify={notify} onOpen={onOpen} />
                <div className="tabHead">
                  <p className="help">{story.outreach.length || story.deals.length ? 'Everything with this brand, for any creator.' : 'Nothing started with this brand yet.'}</p>
                  <div className="tabTools">
                    <button type="button" disabled={record.doNotContact} onClick={() => onOpen('outreach', null, link)}>
                      <Plus size={14} />
                      Outreach
                    </button>
                    <button type="button" onClick={() => onOpen('deal', null, link)}>
                      <Plus size={14} />
                      Deal
                    </button>
                  </div>
                </div>
                <MoneyLine deals={story.deals} data={crm} />
                {story.deals.length > 0 && <h3>Deals</h3>}
                <DealList deals={story.deals} creators={creators} onOpen={onOpen} />
                {campaigns.length > 0 && <h3>Campaigns</h3>}
                <CampaignList campaigns={campaigns} crm={crm} creators={creators} onOpen={onOpen} />
                {story.outreach.length > 0 && <h3>Outreach</h3>}
                <OutreachList outreach={story.outreach} creators={creators} data={crm} onOpen={onOpen} />
              </>
            )}
            {tab === 'log' && <ContactLog entries={story.log} link={{ brandId: record.id, creatorId: '' }} onSave={(entry, opened) => crm.saveBrandLog(entry, opened)} onDelete={(id) => crm.deleteBrandLog(id)} notify={notify} />}
          </>
        );
      }}
    </RecordWindow>
  );
}
