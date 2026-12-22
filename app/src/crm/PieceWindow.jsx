// One deliverable: its plan and dates, the versions sent to the brand, publishing and rights, and results.
import { useState } from 'react';
import { Check, MessageSquareWarning, Send } from 'lucide-react';
import QuickActions from '../QuickActions.jsx';
import { DELIVERABLES } from '../talent/model.js';
import { Badge, Field, OutLink, RecordWindow } from '../talent/parts.jsx';
import { shortDay } from '../ui.jsx';
import { METRICS, MUSIC, PIECE_STAGES, PLATFORMS, atPieceStage, campaignTitle, campaignValues, isCancelled, pieceAt, platformOf, pieceTitle, pieceWarnings, usageEnd } from './campaigns.js';
import { Warnings, confirmPiece } from './campaignParts.jsx';
import { HistoryList, Tabs } from './parts.jsx';
import { creatorLabel } from './model.js';

const WHAT = [
  { key: 'item', label: 'What it is', type: 'select', options: [['', 'Choose one'], ...DELIVERABLES.map((d) => [d, d])] },
  { key: 'quantity', label: 'How many', type: 'number', step: 1 },
  { key: 'platform', label: 'Where', type: 'select', options: PLATFORMS.map((p) => [p, p || 'Not set']) },
];
const DATES = [
  { key: 'draftDue', label: 'Creator’s draft due', type: 'date' },
  { key: 'submitDue', label: 'Send to the brand by', type: 'date' },
  { key: 'revisionDue', label: 'Changes due', type: 'date' },
  { key: 'publishOn', label: 'Publish by', type: 'date' },
  { key: 'analyticsDue', label: 'Send results by', type: 'date' },
];

export default function PieceWindow({ record, isNew, startTab, crm, creators, lib, notify, isOpenBelow, onOpen, onPrompt, onClose }) {
  const [tab, setTab] = useState(startTab || 'plan');
  const campaign = crm.campaigns.find((c) => c.id === record.campaignId);
  const deal = crm.deals.find((d) => d.id === campaign?.dealId);
  const who = campaign ? [campaignTitle(campaign), creatorLabel(campaign, creators)].filter(Boolean).join(' · ') : '';

  async function save(value) {
    if (value.stage !== (isNew ? PIECE_STAGES[0] : record.stage) && !(await confirmPiece(value.stage))) return false;
    await crm.savePiece(value, isNew ? null : record);
    notify('Deliverable saved');
    return true;
  }

  return (
    <RecordWindow
      eyebrow={who ? who.toUpperCase() : 'DELIVERABLE'}
      title={isNew ? 'Add a deliverable' : pieceTitle(record)}
      className="wide crmWindow"
      noValidate
      value={record}
      isNew={isNew}
      deleteText="Its versions, dates and results are deleted. If the brand just dropped it, set its stage to Cancelled instead."
      onSave={save}
      onDelete={() => crm.deletePiece(record.id).then(() => notify('Deliverable deleted'))}
      onClose={onClose}
    >
      {(value, change) => {
        const field = (item) => <Field key={item.key} field={item} value={value[item.key]} onChange={change} />;
        const to = (stage) => change(atPieceStage(value, stage));
        const setRound = (id, patch) => change({ rounds: value.rounds.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
        const end = usageEnd(deal?.usageDuration, value.publishedOn);
        return (
          <>
            <Tabs
              label="Deliverable sections"
              value={tab}
              onChange={setTab}
              tabs={[
                ['plan', 'Plan'],
                ['reviews', `Versions & approval (${value.rounds.length})`],
                ['publish', 'Publishing & rights'],
                ['results', 'Results'],
                ['notes', 'Notes & history'],
              ]}
            />
            <Warnings list={pieceWarnings(value, { campaign, deal })} open={tab === 'plan'} />

            {tab === 'plan' && (
              <>
                <div className="formgrid">
                  <Field field={{ key: 'stage', label: 'Stage', type: 'select', options: PIECE_STAGES }} value={value.stage} onChange={({ stage }) => to(stage)} />
                  <Field field={WHAT[0]} value={value.item} onChange={({ item }) => change({ item, platform: platformOf(item) || value.platform })} />
                  {WHAT.slice(1).map(field)}
                  {field({ key: 'description', label: 'Description', full: true, placeholder: 'Idea, format or length' })}
                </div>
                <h3>Dates</h3>
                <div className="formgrid">{DATES.map(field)}</div>
                <p className="help">Each date shows on My calendar until it’s done, with a reminder the day before.</p>
                {campaign && !isNew && (
                  <QuickActions
                    kind="piece"
                    lib={lib}
                    onPrompt={(prompt) => onPrompt(prompt, { creatorId: campaign.creatorId, brandName: campaign.brandName, contactId: campaign.contactId, deal, campaign: campaignValues(campaign, [value]) })}
                  />
                )}
                {campaign && !isOpenBelow(campaign.id) && (
                  <p>
                    <button type="button" className="textButton" onClick={() => onOpen('campaign', campaign)}>
                      Open the campaign
                    </button>
                  </p>
                )}
              </>
            )}

            {tab === 'reviews' && (
              <>
                <div className="tabHead">
                  <p className="help">
                    {value.approvedOn
                      ? `Approved ${shortDay(value.approvedOn)}.`
                      : value.stage === 'Sent to brand'
                        ? 'Waiting for the brand. No answer isn’t an approval.'
                        : deal?.revisions
                          ? `The deal includes: ${deal.revisions}.`
                          : 'Each version you send is kept here with the brand’s answer.'}
                  </p>
                  {!isCancelled(value) && (
                    <div className="tabTools">
                      {['Not started', 'In production', 'To review', 'Changes requested'].includes(value.stage) && (
                        <button type="button" onClick={() => to('Sent to brand')}>
                          <Send size={14} />I sent {value.rounds.length ? 'a new version' : 'it to the brand'}
                        </button>
                      )}
                      {value.stage === 'Sent to brand' && (
                        <>
                          <button type="button" onClick={() => to('Changes requested')}>
                            <MessageSquareWarning size={14} />
                            They want changes
                          </button>
                          <button type="button" onClick={() => to('Approved')}>
                            <Check size={14} />
                            They approved it
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
                {value.stage === 'Changes requested' && <div className="formgrid">{field(DATES[2])}</div>}
                {value.stage !== record.stage && <p className="help">New stage: {value.stage}. Press Save to keep it.</p>}
                {[...value.rounds].reverse().map((r) => (
                  <div className="offerForm" key={r.id}>
                    <div className="roundHead">
                      <b>Version {value.rounds.indexOf(r) + 1}</b>
                      <Badge value={r.outcome || 'Waiting'} />
                    </div>
                    <div className="formgrid">
                      {[
                        { key: 'sentOn', label: 'Sent on', type: 'date' },
                        r.outcome && { key: 'answeredOn', label: 'Answered on', type: 'date' },
                        { key: 'link', label: 'Link to this version', full: true, placeholder: 'https://…' },
                        { key: 'feedback', label: 'What the brand said', type: 'textarea' },
                      ]
                        .filter(Boolean)
                        .map((item) => (
                          <Field key={item.key} field={item} value={r[item.key]} onChange={(patch) => setRound(r.id, patch)} />
                        ))}
                    </div>
                    <OutLink href={r.link}>Open this version</OutLink>
                  </div>
                ))}
                {pieceAt(value, 'Approved') && <div className="formgrid">{field({ key: 'approvedOn', label: 'Approved on', type: 'date' })}</div>}
              </>
            )}

            {tab === 'publish' && (
              <>
                <div className="formgrid">
                  {field({ key: 'disclosure', label: 'Advertising disclosure', placeholder: campaign?.disclosure ? `From the campaign: ${campaign.disclosure}` : '#ad, paid partnership label…' })}
                  {field({ key: 'music', label: 'Music', type: 'select', options: MUSIC })}
                  {pieceAt(value, 'Published') && field({ key: 'publishedOn', label: 'Published on', type: 'date' })}
                  {field({ key: 'url', label: 'Published link', full: true, placeholder: 'https://…' })}
                </div>
                {!pieceAt(value, 'Published') && !isCancelled(value) && (
                  <p>
                    <button type="button" onClick={() => to('Published')}>
                      <Check size={14} />
                      It’s live
                    </button>
                  </p>
                )}
                <OutLink href={value.url}>Open it</OutLink>
                <h3>Usage rights and ads</h3>
                {deal && (deal.usageRights || deal.usageDuration || deal.adPermissions) && <p className="help">In the deal: {[deal.usageRights, deal.usageDuration, deal.adPermissions].filter(Boolean).join(' · ')}</p>}
                <div className="formgrid">
                  {field({ key: 'usageUntil', label: 'Usage rights end', type: 'date' })}
                  {field({ key: 'adCode', label: 'Ad code (Spark Ads, partnership ads)' })}
                  {field({ key: 'adCodeUntil', label: 'Ad code expires', type: 'date' })}
                </div>
                {end && end !== value.usageUntil && (
                  <p className="help">
                    “{deal.usageDuration}”, counted from the publication date, ends {shortDay(end)}.{' '}
                    <button type="button" className="textButton" onClick={() => change({ usageUntil: end })}>
                      Use this date
                    </button>
                  </p>
                )}
              </>
            )}

            {tab === 'results' && (
              <>
                <p className="help">Copy the numbers from the creator’s analytics. Leave a box empty if you don’t have it.</p>
                <div className="formgrid">
                  {METRICS.map(([key, label]) => (
                    <Field key={key} field={{ key, label, type: 'number', step: 1 }} value={value.metrics[key]} onChange={(patch) => change({ metrics: { ...value.metrics, ...patch } })} />
                  ))}
                </div>
                {value.stage === 'Published' && (
                  <p>
                    <button type="button" onClick={() => to('Results sent')}>
                      <Send size={14} />I sent the results to the brand
                    </button>
                  </p>
                )}
                {value.resultsSentOn && <p className="help">Results sent {shortDay(value.resultsSentOn)}.</p>}
              </>
            )}

            {tab === 'notes' && (
              <>
                <div className="formgrid">{field({ key: 'notes', label: 'Internal notes', type: 'textarea', rows: 5 })}</div>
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
