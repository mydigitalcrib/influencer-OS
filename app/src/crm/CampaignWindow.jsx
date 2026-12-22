// One campaign: its deliverables, the brief, the rights agreed in the deal, results and history.
import { useState } from 'react';
import { Plus, ShieldCheck } from 'lucide-react';
import { RecordDesk } from '../daily/parts.jsx';
import QuickActions from '../QuickActions.jsx';
import { known, money } from '../talent/model.js';
import { Field, OutLink, RecordWindow } from '../talent/parts.jsx';
import { shortDay } from '../ui.jsx';
import { CAMPAIGN_STATUS, METRICS, campaignTitle, campaignValues, campaignWarnings, dealStageFor, isCancelled, pieceTitle, piecesOf, rightsList, totals } from './campaigns.js';
import { PieceList, RightsList, Warnings } from './campaignParts.jsx';
import { confirmDeal, ContactSelect, HistoryList, Tabs } from './parts.jsx';
import { creatorLabel, dealRef } from './model.js';

const MAIN = [
  { key: 'name', label: 'Campaign name' },
  { key: 'status', label: 'Status', type: 'select', options: CAMPAIGN_STATUS },
  { key: 'startDate', label: 'Starts', type: 'date' },
  { key: 'endDate', label: 'Ends', type: 'date' },
  { key: 'manager', label: 'Campaign manager' },
];
const BRIEF = [
  { key: 'brief', label: 'Brief', type: 'textarea', rows: 5 },
  { key: 'objectives', label: 'Objectives', type: 'textarea', rows: 2 },
  { key: 'keyMessages', label: 'Key messages', type: 'textarea' },
  { key: 'requirements', label: 'Must include', type: 'textarea' },
  { key: 'prohibited', label: 'Not allowed to say or show', type: 'textarea' },
  { key: 'guidelines', label: 'Content guidelines', type: 'textarea' },
  { key: 'hashtags', label: 'Hashtags and tags', full: true },
  { key: 'disclosure', label: 'Advertising disclosure', full: true, placeholder: 'For example: #ad and the paid partnership label' },
];

export default function CampaignWindow({ record, startTab, crm, creators, lib, notify, isOpenBelow, onOpen, onPrompt, onClose }) {
  const [tab, setTab] = useState(startTab || 'content');
  const deal = crm.deals.find((d) => d.id === record.dealId);
  const pieces = piecesOf(record, crm.deliverables);
  const live = crm.campaigns.find((c) => c.id === record.id) || record; // who it's for follows the deal
  const below = deal && isOpenBelow(deal.id);
  const suggested = dealStageFor(deal, pieces);
  const sums = totals(pieces);

  async function moveDeal() {
    if (!(await confirmDeal(suggested))) return;
    crm.moveDeal(deal.id, suggested).then(
      () => notify(`The deal moved to ${suggested}`),
      (err) => notify(err.message, 8000),
    );
  }
  const openDeal = deal && !below && (
    <button type="button" className="textButton" onClick={() => onOpen('deal', deal)}>
      Open the deal
    </button>
  );

  return (
    <RecordWindow
      eyebrow={`CAMPAIGN${deal ? ` · DEAL ${dealRef(deal)}` : ''}`}
      title={`${campaignTitle(live)}${creatorLabel(live, creators) ? ` for ${creatorLabel(live, creators)}` : ''}`}
      className="wide crmWindow"
      noValidate
      value={record}
      deleteText={`${pieces.length ? 'Its deliverables, versions and results are deleted too. ' : ''}The deal stays. If it was just called off, set its status to Cancelled instead.`}
      onSave={async (value) => {
        await crm.saveCampaign(value, record);
        notify('Campaign saved');
      }}
      onDelete={() => crm.deleteCampaign(record.id).then(() => notify('Campaign deleted. The deal is still there.'))}
      onClose={onClose}
    >
      {(value, change) => {
        const field = (item) => <Field key={item.key} field={item} value={value[item.key]} onChange={change} />;
        return (
          <>
            <Tabs
              label="Campaign sections"
              value={tab}
              onChange={setTab}
              tabs={[
                ['content', `Deliverables (${pieces.length})`],
                ['brief', 'Details & brief'],
                ['rights', 'Rights & terms'],
                ['results', 'Results'],
                ['notes', 'Notes & history'],
              ]}
            />
            {tab === 'content' && (
              <>
                <Warnings list={campaignWarnings(value, crm)} open />
                {suggested && (
                  <div className="improvement stageHint">
                    <span>
                      The deal says <b>{deal.stage}</b>, and the content says <b>{suggested}</b>.
                    </span>
                    {below ? (
                      <small>Go back to the deal to change its stage.</small>
                    ) : (
                      <button type="button" onClick={moveDeal}>
                        Move the deal
                      </button>
                    )}
                  </div>
                )}
                <div className="tabHead">
                  <p className="help">Stages you change here are saved right away.</p>
                  <button type="button" onClick={() => onOpen('piece', null, { campaignId: record.id, submitDue: deal?.contentDue || '', publishOn: deal?.postingTo || '' })}>
                    <Plus size={14} />
                    Add deliverable
                  </button>
                </div>
                <PieceList pieces={pieces} crm={crm} notify={notify} isOpen={isOpenBelow} onOpen={onOpen} />
                <QuickActions
                  kind="campaign"
                  onOpen={onOpen}
                  about={{ id: record.id, creatorId: live.creatorId, brandName: live.brandName, dealId: deal?.id }}
                  lib={lib}
                  onPrompt={(prompt) => onPrompt(prompt, { creatorId: live.creatorId, brandName: live.brandName, contactId: value.contactId, deal, campaign: campaignValues(value, pieces) })}
                />
              </>
            )}
            {tab === 'brief' && (
              <>
                <div className="formgrid">
                  {MAIN.map(field)}
                  <ContactSelect value={value.contactId} brandIds={[live.brandId, live.agencyId].filter(Boolean)} contacts={crm.contacts} onChange={(contactId) => change({ contactId })} />
                  {field({ key: 'approvers', label: 'Who approves the content', full: true, placeholder: 'Names, and who has the last word' })}
                </div>
                <h3>Brief</h3>
                <div className="formgrid">{BRIEF.map(field)}</div>
                <h3>Links</h3>
                <div className="formgrid">
                  {field({ key: 'briefUrl', label: 'Brief document', full: true, placeholder: 'https://…' })}
                  {field({ key: 'gmailUrl', label: 'Gmail thread', full: true, placeholder: 'https://…' })}
                </div>
                <div className="socialLinks">
                  <OutLink href={value.briefUrl}>Open the brief</OutLink>
                  <OutLink href={value.gmailUrl}>Open in Gmail</OutLink>
                </div>
              </>
            )}
            {tab === 'rights' && (
              <>
                <p className="help">These come from the deal. {below ? 'Go back to it to change them.' : 'Change them there.'} {openDeal}</p>
                <dl className="facts">
                  {[
                    ['Agreed amount', deal && money(deal.agreed, deal.currency)],
                    ['Payment terms', deal?.paymentTerms],
                    ['Contract', deal?.contractRef],
                    ['Posting window', deal && [deal.postingFrom, deal.postingTo].filter(Boolean).map(shortDay).join(' to ')],
                    ['Usage rights', deal && [deal.usageRights, deal.usageDuration].filter(Boolean).join(' · ')],
                    ['Licensing period', deal?.licensing],
                    ['Ads', deal?.adPermissions],
                    ['Revisions included', deal?.revisions],
                    ['Exclusivity', deal && (deal.exclusivity === 'Yes' ? [deal.exclusivityCategory, deal.exclusivityUntil && `until ${shortDay(deal.exclusivityUntil)}`].filter(Boolean).join(' ') || 'Yes, details missing' : deal.exclusivity)],
                  ].map(([label, text]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{text || <span className="muted">Not noted</span>}</dd>
                    </div>
                  ))}
                </dl>
                <h3>End dates to watch</h3>
                <RightsList
                  rights={rightsList({ campaigns: [live], deliverables: pieces, deals: deal ? [deal] : [] })}
                  icon={ShieldCheck}
                  withBrand={false}
                  empty="The end of the usage rights is set on each deliverable, once it’s published."
                />
              </>
            )}
            {tab === 'results' && (
              <>
                <p className="help">The numbers you typed in each deliverable. Missing ones are left out, never estimated.</p>
                {Object.keys(sums).length > 0 ? (
                  <div className="tablewrap resultsTable">
                    <table>
                      <thead>
                        <tr>
                          <th>CONTENT</th>
                          {METRICS.filter(([key]) => sums[key]).map(([key, label]) => (
                            <th key={key}>{label.toUpperCase()}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {pieces
                          .filter((p) => !isCancelled(p))
                          .map((p) => (
                            <tr key={p.id}>
                              <td>
                                {pieceTitle(p)}
                                <OutLink href={p.url}>View</OutLink>
                              </td>
                              {METRICS.filter(([key]) => sums[key]).map(([key]) => (
                                <td key={key}>{known(p.metrics?.[key]) ? Number(p.metrics[key]).toLocaleString('en-US') : '—'}</td>
                              ))}
                            </tr>
                          ))}
                        <tr className="sum">
                          <td>Total of the numbers you have</td>
                          {METRICS.filter(([key]) => sums[key]).map(([key]) => (
                            <td key={key}>{sums[key].total.toLocaleString('en-US')}</td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="help">Nothing yet. Open a published deliverable to add its numbers.</p>
                )}
                {sums.reach && sums.reach.from > 1 && <p className="help">Adding up reach can count the same person more than once.</p>}
              </>
            )}
            {tab === 'notes' && (
              <>
                <div className="formgrid">{field({ key: 'notes', label: 'Internal notes', type: 'textarea', rows: 5 })}</div>
                <RecordDesk kind="campaign" record={record} crm={crm} creators={creators} notify={notify} onOpen={onOpen} />
                {openDeal}
                <h3>History</h3>
                <HistoryList history={live.history} />
              </>
            )}
          </>
        );
      }}
    </RecordWindow>
  );
}
