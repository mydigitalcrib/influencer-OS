// The creator profile: one record per person, from first discovery to former creator.
// Profile, Recruitment, Brands and Private notes are one form, saved with "Save creator". Social, Rates, Contact log,
// Files and checklists are separate records that save on their own (see store.js).
import { useRef, useState } from 'react';
import { ArrowRight, Check, ChevronDown, Copy, ImagePlus, Trash2, X } from 'lucide-react';
import { RecordDesk } from '../daily/parts.jsx';
import CallWorkflow from '../CallWorkflow.jsx';
import QuickActions from '../QuickActions.jsx';
import CampaignsTab from '../crm/CampaignsTab.jsx';
import DealsTab from '../crm/DealsTab.jsx';
import { contentNeeds } from '../crm/campaigns.js';
import { APPROVAL_OPTIONS, MIN_FOLLOWERS_LABEL, STAGES, hasFollowerCount, isUnderMinimum, missingDetails, plural, stageOf } from '../data.js';
import { toPlain, writeEmail } from '../templates/links.js';
import { fillForCreator, forCreators } from '../templates/model.js';
import { ask, useEscape } from '../ui.jsx';
import { gateFor, isRecruitment } from '../corporate/model.js';
import { GateNotice } from '../corporate/parts.jsx';
import { confirmStage } from './stage.jsx';
import BrandsTab from './BrandsTab.jsx';
import Checklist, { ProgressBar } from './Checklist.jsx';
import { ContactTab, FilesTab } from './LogTabs.jsx';
import RatesTab from './RatesTab.jsx';
import RelationshipWindow from './Relationship.jsx';
import ResearchSection from './Research.jsx';
import SocialTab from './SocialTab.jsx';
import { asDifferent, findDuplicates } from './discovery.js';
import { CHECKLIST_KINDS, NOTE_TOPICS, attention, fullName, isActive, onRoster } from './model.js';
import { Avatar, Badge, Field, OutLink, StageBadge, smallPicture } from './parts.jsx';

const TABS = [
  ['profile', 'Profile'],
  ['recruitment', 'Recruitment'],
  ['social', 'Social'],
  ['rates', 'Rates'],
  ['brands', 'Brands'],
  ['deals', 'Deals'],
  ['campaigns', 'Campaigns'],
  ['contact', 'Contact log'],
  ['files', 'Files'],
  ['notes', 'Private notes'],
  ['history', 'History'],
];
let lastTab = 'profile'; // profiles open where you last were, until the page is reloaded

const ESSENTIALS = [
  { key: 'firstName', label: 'First name *', placeholder: 'First name', required: true },
  { key: 'lastName', label: 'Last name' },
  { key: 'publicName', label: 'Public name' },
  { key: 'email', label: 'Email', type: 'email' },
  { key: 'niche', label: 'Niche' },
  { key: 'subNiche', label: 'Sub-niche' },
  { key: 'followers', label: 'Follower count', type: 'number', step: 1 },
  { key: 'owner', label: 'Assigned owner' },
  { key: 'instagram', label: 'Instagram', type: 'url' },
  { key: 'tiktok', label: 'TikTok', type: 'url' },
  { key: 'youtube', label: 'YouTube', type: 'url' },
  { key: 'website', label: 'Website', type: 'url' },
];
const ABOUT = [
  { key: 'pronouns', label: 'Pronouns' },
  { key: 'primaryContact', label: 'Primary contact', placeholder: 'If it isn’t the creator' },
  { key: 'country', label: 'Country' },
  { key: 'city', label: 'City' },
  { key: 'timezone', label: 'Time zone', placeholder: 'America/New_York' },
  { key: 'languages', label: 'Languages' },
  { key: 'mediaKitUrl', label: 'Media kit', type: 'url' },
  { key: 'portfolio', label: 'Portfolio', type: 'url' },
];
const AGREEMENT = [
  { key: 'contractInfo', label: 'Contract details', full: true, placeholder: 'Length, notice period, what it covers' },
  { key: 'contractRenewal', label: 'Renewal date', type: 'date' },
  { key: 'orvaneProfileUrl', label: 'Orvane OS profile', type: 'url' },
];
const LINKS = [
  ['instagram', 'Instagram'],
  ['tiktok', 'TikTok'],
  ['youtube', 'YouTube'],
  ['website', 'Website'],
  ['mediaKitUrl', 'Media kit'],
  ['portfolio', 'Portfolio'],
  ['orvaneProfileUrl', 'Orvane OS'],
];


export default function CreatorProfile({
  draft,
  base,
  isSaved,
  readOnly,
  busy,
  error,
  creators,
  talent,
  lib,
  templates,
  startTab,
  notify,
  copy,
  onChange,
  onSave,
  onDelete,
  onClose,
  onOpenCreator,
  onOpenBusiness,
  onCreatorSaved,
  onPrompt,
  onWorkflow,
}) {
  const [tab, setTabState] = useState(startTab || (isSaved ? lastTab : 'profile'));
  const [relating, setRelating] = useState(false);
  const [templateId, setTemplateId] = useState('tpl-intro');
  const form = useRef(null);
  const body = useRef(null);
  const picture = useRef(null);

  const setTab = (next) => {
    lastTab = next;
    setTabState(next);
    body.current?.scrollTo(0, 0);
  };
  const hasUnsaved = Object.keys(draft).some((key) => key !== 'id' && JSON.stringify(draft[key]) !== JSON.stringify(base[key]));
  const mayLeave = async () =>
    !hasUnsaved ||
    readOnly ||
    (await ask({
      title: 'Leave without saving?',
      body: <p>The changes you made in this profile aren’t saved yet.</p>,
      cancel: 'Stay here',
      actions: [{ value: 'leave', label: 'Leave without saving', tone: 'danger' }],
    })) === 'leave';
  const close = async () => !busy && (await mayLeave()) && onClose();
  useEscape(close);

  /** Boxes on other tabs are checked too: go to the first one that needs fixing. */
  function submit(e) {
    e.preventDefault();
    const bad = form.current.querySelector('input:invalid, select:invalid, textarea:invalid');
    if (!bad) return onSave();
    setTab(bad.closest('[data-tab]').dataset.tab);
    return setTimeout(() => {
      const details = bad.closest('details');
      if (details) details.open = true;
      bad.reportValidity();
    });
  }
  async function choosePicture(file) {
    try {
      onChange({ avatar: await smallPicture(file) });
    } catch (err) {
      notify(err.message);
    }
  }

  const missing = missingDetails(draft);
  const duplicates = readOnly ? [] : findDuplicates(draft, creators).slice(0, 3);
  const lists = talent.checklists.filter((list) => list.creatorId === draft.id).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const field = (item) => <Field key={item.key} field={item} value={draft[item.key]} onChange={onChange} />;
  const links = LINKS.filter(([key]) => /^https:\/\//.test(draft[key] || ''));
  const mails = forCreators(templates);
  const mail = mails.flatMap(([, list]) => list).find((t) => t.id === templateId) || mails[0]?.[1][0];
  const message = mail ? fillForCreator(mail.body, draft) : '';
  const subject = mail ? fillForCreator(mail.subject, draft) : '';
  const needs = [...attention(draft, talent), ...contentNeeds(draft.id, talent)];
  const check = () => onOpenBusiness('verify', draft);
  const held = isSaved && !readOnly && !!mail && isRecruitment(mail) && !gateFor(draft, talent.settings).open;
  const linkedTab = { creator: draft, talent, notify, copy, onCreatorSaved };

  return (
    <div className="overlay" onClick={close}>
      <section className="drawer profile2" role="dialog" aria-modal="true" aria-label="Creator profile" onClick={(e) => e.stopPropagation()}>
        <div className="drawerHead">
          <div className="profileTop">
            <Avatar creator={draft} size="big" />
            <div>
              <span className="eyebrow">CREATOR PROFILE</span>
              <h2>{draft.firstName ? `${draft.firstName} ${draft.lastName}` : 'A new connection'}</h2>
              <div className="profileBadges">
                {onRoster(draft) && <Badge value={draft.relationship} />}
                <StageBadge creator={draft} />
              </div>
            </div>
          </div>
          <button className="icon" aria-label="Close profile" onClick={close}>
            <X />
          </button>
        </div>
        <div className="profileTabs" role="tablist" aria-label="Profile sections">
          {TABS.map(([id, label]) => (
            <button type="button" role="tab" key={id} id={`tab-${id}`} aria-selected={tab === id} aria-controls={`panel-${id}`} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>
        <form ref={form} noValidate onSubmit={submit}>
          <div className="drawerBody" ref={body}>
            {readOnly && <div className="notice">Sample profile · read-only preview</div>}

            <div role="tabpanel" id="panel-profile" aria-labelledby="tab-profile" data-tab="profile" hidden={tab !== 'profile'}>
              {duplicates.length > 0 && (
                <div className="brandWarnings" role="status">
                  <b>{duplicates.some((d) => d.certain) ? 'You already have this person' : 'This may be someone you already have'}</b>
                  {duplicates.map(({ creator, why, certain }) => (
                    <p key={creator.id}>
                      {fullName(creator)}: {why}.{' '}
                      <button type="button" className="textButton" onClick={async () => (await mayLeave()) && onOpenCreator(creator)}>
                        Open
                      </button>
                      {!certain && (
                        <button type="button" className="textButton" onClick={() => onChange({ differentFrom: asDifferent(draft, [{ creator }]).differentFrom })}>
                          Different people
                        </button>
                      )}
                    </p>
                  ))}
                </div>
              )}
              {needs.length > 0 && (
                <ul className="needs">
                  {needs.map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
              )}
              <h3>The essentials</h3>
              <div className="formgrid">{ESSENTIALS.map(field)}</div>
              {links.length > 0 && (
                <div className="socialLinks">
                  {links.map(([key, label]) => (
                    <OutLink key={key} href={draft[key]}>
                      {label}
                    </OutLink>
                  ))}
                </div>
              )}
              <div className="completeness">
                <b>{missing.length ? `${plural(missing.length, 'detail')} to enrich` : 'Profile complete'}</b>
                <span>{missing.join(' · ')}</span>
              </div>

              <h3>My Roster</h3>
              {!isSaved ? (
                <p className="help">Save this creator first. Then you can add them to My Roster.</p>
              ) : (
                <div className="relationCard">
                  <div>
                    <b>{onRoster(draft) ? draft.relationship : 'Not on My Roster'}</b>
                    <small>{onRoster(draft) ? (draft.relationshipStart ? `Since ${draft.relationshipStart}` : 'Start date not added') : 'Add them when you’re working together.'}</small>
                  </div>
                  <button type="button" disabled={readOnly} onClick={() => setRelating(true)}>
                    {onRoster(draft) ? 'Change' : 'Add to My Roster'}
                  </button>
                </div>
              )}
              {onRoster(draft) && (
                <div className="formgrid">
                  {AGREEMENT.map(field)}
                  {field({ key: 'nextAction', label: 'Next action', full: true, placeholder: 'What happens next, and by when' })}
                  {field({ key: 'priorities', label: 'Current priorities', type: 'textarea', rows: 2 })}
                </div>
              )}
              {isSaved && !readOnly && <RecordDesk kind="creator" record={draft} crm={talent} creators={creators} notify={notify} onOpen={onOpenBusiness} />}
              {lists.map((list, i) => (
                <details key={list.id} className="listDetails" open={i === 0 && !list.completedAt}>
                  <summary>
                    <b>{CHECKLIST_KINDS[list.kind]}</b>
                    <ProgressBar list={list} />
                    <ChevronDown size={15} />
                  </summary>
                  <Checklist list={list} talent={talent} notify={notify} />
                </details>
              ))}

              <h3>More about them</h3>
              <div className="formgrid">{ABOUT.map(field)}</div>
              <div className="pictureRow">
                <Avatar creator={draft} size="big" />
                <button type="button" onClick={() => picture.current.click()}>
                  <ImagePlus size={14} />
                  {draft.avatar ? 'Change picture' : 'Add a picture'}
                </button>
                {draft.avatar && (
                  <button type="button" onClick={() => onChange({ avatar: '' })}>
                    Remove
                  </button>
                )}
                <input
                  ref={picture}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    if (e.target.files?.[0]) choosePicture(e.target.files[0]);
                    e.target.value = '';
                  }}
                />
              </div>

              {isSaved && !readOnly && <QuickActions kind="creator" lib={lib} onOpen={onOpenBusiness} about={{ id: draft.id, creatorId: draft.id, ...(isActive(draft) && { topics: ['onboarding', 'campaign'] }) }} onPrompt={onPrompt} onWorkflow={async (workflow) => (await mayLeave()) && onWorkflow(workflow)} />}
            </div>

            <div role="tabpanel" id="panel-recruitment" aria-labelledby="tab-recruitment" data-tab="recruitment" hidden={tab !== 'recruitment'}>
              {isSaved && !readOnly ? <GateNotice creator={draft} settings={talent.settings} onCheck={check} /> : <p className="help">Save this creator, then record what the company’s Orvane OS says before writing to them.</p>}
              <CallWorkflow value={draft} readOnly={readOnly} notify={notify} onChange={onChange} />

              <h3>Recent collaboration</h3>
              <div className="formgrid">
                {field({ key: 'brand', label: 'Brand' })}
                {field({ key: 'collabDate', label: 'Collaboration date', type: 'date' })}
              </div>

              <h3>Review &amp; outreach</h3>
              <div className="eligibility">
                {!hasFollowerCount(draft)
                  ? 'Add a follower count to check eligibility.'
                  : isUnderMinimum(draft)
                    ? `Below the ${MIN_FOLLOWERS_LABEL}-follower minimum. Consider Orvane Partners.`
                    : `Meets the ${MIN_FOLLOWERS_LABEL}-follower minimum. Ready for your review.`}
                {isUnderMinimum(draft) && (
                  <button type="button" onClick={() => onChange({ approval: 'Orvane Partners referral', reason: `Below the ${MIN_FOLLOWERS_LABEL}-follower minimum for Orvane Talent.` })}>
                    Route to Orvane Partners <ArrowRight size={14} />
                  </button>
                )}
              </div>
              <div className="formgrid">
                <label>
                  Approval status
                  <select value={draft.approval} onChange={(e) => onChange({ approval: e.target.value })}>
                    {APPROVAL_OPTIONS.map((option) => (
                      <option key={option} disabled={option === 'Approved' && (!hasFollowerCount(draft) || isUnderMinimum(draft))}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Pipeline stage
                  <select
                    value={stageOf(draft)}
                    onChange={async (e) => {
                      const stage = e.target.value;
                      if (await confirmStage(draft, stage, { settings: talent.settings, onCheck: isSaved ? check : undefined })) onChange({ outreach: stage });
                    }}
                  >
                    {STAGES.map((stage) => (
                      <option key={stage}>{stage}</option>
                    ))}
                  </select>
                </label>
                <label className="full">
                  Decision reason
                  <input value={draft.reason} required={draft.approval !== 'Needs review'} placeholder="Why is this creator a fit, declined, or referred?" onChange={(e) => onChange({ reason: e.target.value })} />
                </label>
                {field({ key: 'followUp', label: 'Follow-up date', type: 'date' })}
              </div>
              <label className="notes">
                Outreach notes
                <textarea rows={4} value={draft.notes} placeholder="Content fit, conversation notes, next steps…" onChange={(e) => onChange({ notes: e.target.value })} />
              </label>

              <ResearchSection draft={draft} settings={talent.settings} onChange={onChange} />

              <h3>Start a conversation</h3>
              <select aria-label="Outreach template" value={mail?.id || ''} onChange={(e) => setTemplateId(e.target.value)}>
                {mails.map(([category, list]) => (
                  <optgroup key={category} label={category}>
                    {list.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                        {t.language === 'English' ? '' : ` (${t.language})`}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              {held ? (
                <p className="help">This message is off until they’re cleared. See the top of this tab.</p>
              ) : (
                <>
              {subject && <p className="help">Subject: {subject}</p>}
              <textarea className="generated" aria-label="Personalised message preview" readOnly rows={6} value={toPlain(message)} />
              <button type="button" className="secondary" onClick={() => copy(message, 'Personalised message copied', 'Select the message above to copy it', writeEmail)}>
                <Copy size={15} />
                Copy personalised message
              </button>
              <small className="help">Replace any bracketed placeholders before sending. Update outreach status after you send.</small>
                </>
              )}
            </div>

            <div role="tabpanel" id="panel-brands" aria-labelledby="tab-brands" data-tab="brands" hidden={tab !== 'brands'}>
              <BrandsTab draft={draft} onChange={onChange} />
            </div>

            <div role="tabpanel" id="panel-notes" aria-labelledby="tab-notes" data-tab="notes" hidden={tab !== 'notes'}>
              <p className="help">Only for you. These notes are left out of CSV files and prompts.</p>
              <div className="formgrid">
                {NOTE_TOPICS.map(([key, label]) => (
                  <label key={key} className="full">
                    {label}
                    <textarea rows={2} value={draft.privateNotes?.[key] || ''} onChange={(e) => onChange({ privateNotes: { ...draft.privateNotes, [key]: e.target.value } })} />
                  </label>
                ))}
              </div>
            </div>

            {['social', 'rates', 'deals', 'campaigns', 'contact', 'files'].includes(tab) && (
              <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
                {!isSaved ? (
                  <p className="help">Save this creator first. Then you can add this.</p>
                ) : tab === 'social' ? (
                  <SocialTab {...linkedTab} />
                ) : tab === 'rates' ? (
                  <RatesTab {...linkedTab} />
                ) : tab === 'deals' ? (
                  <DealsTab creator={draft} crm={talent} onOpen={onOpenBusiness} />
                ) : tab === 'campaigns' ? (
                  <CampaignsTab creator={draft} crm={talent} notify={notify} onOpen={onOpenBusiness} />
                ) : tab === 'contact' ? (
                  <ContactTab {...linkedTab} />
                ) : (
                  <FilesTab {...linkedTab} onOpen={onOpenBusiness} />
                )}
              </div>
            )}
            {tab === 'history' && (
              <div role="tabpanel" id="panel-history" aria-labelledby="tab-history">
                {!draft.history?.length && <p className="help">Nothing here yet. Changes to the stage, approval, relationship and other key details are noted by themselves.</p>}
                <ul className="activity">
                  {(draft.history || []).map((entry, i) => {
                    const [, at, text] = entry.match(/^(\d{4}-\d{2}-\d{2}T\S+) \| (.*)$/s) || [];
                    return (
                      <li key={i}>
                        {at && <small>{new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</small>}
                        <p>{text || entry}</p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
          <div className="drawerFoot">
            {error ? (
              <span role="alert" className="saveError">
                {error}
              </span>
            ) : (
              hasUnsaved && !readOnly && <span className="unsaved">Not saved yet</span>
            )}
            {isSaved && !readOnly && (
              <button type="button" className="icon delete" aria-label="Delete creator" title="Delete creator" onClick={onDelete} disabled={busy}>
                <Trash2 size={17} />
              </button>
            )}
            <button type="button" onClick={close}>
              {hasUnsaved ? 'Cancel' : 'Close'}
            </button>
            <button className="primary" disabled={busy || readOnly}>
              {busy ? 'Saving…' : 'Save creator'}
              <Check size={16} />
            </button>
          </div>
        </form>
      </section>
      {relating && <RelationshipWindow creator={draft} talent={talent} onDone={onCreatorSaved} onClose={() => setRelating(false)} />}
    </div>
  );
}
