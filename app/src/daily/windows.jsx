// The windows for one task, email, approval or company record. They open like deals and brands do (see ../crm/CrmWindows.jsx).
import { useState } from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import { HistoryList, BrandBox } from '../crm/parts.jsx';
import { today } from '../data.js';
import { Field, OutLink, RecordWindow } from '../talent/parts.jsx';
import { ask, shortDay } from '../ui.jsx';
import {
  APPROVAL_TYPES,
  APPROVERS,
  COMPANY_KINDS,
  COMPANY_STATUS,
  DECISIONS,
  DRAFTS,
  LAST_FROM,
  PRIORITIES,
  REPEATS,
  THREAD_STAGES,
  WAIT_FOR,
  aboutText,
  companyName,
  companyRecord,
  dealAnswer,
  dealField,
  taskFrom,
} from './model.js';
import { AboutFields, attempt, tick } from './parts.jsx';

const PRIORITY = { key: 'priority', label: 'Priority', type: 'select', options: PRIORITIES.map((p) => [p, p || 'Normal']) };
const boxes = (value, change) => (item) => <Field key={item.key} field={item} value={value[item.key]} onChange={change} />;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---- tasks ----

export function TaskWindow({ record, isNew, crm, creators, notify, onClose }) {
  const live = crm.tasks.find((t) => t.id === record.id);
  return (
    <RecordWindow
      eyebrow={isNew ? 'NEW TASK' : 'TASK'}
      title={isNew ? 'Add a task' : record.title}
      className="crmWindow"
      noValidate
      value={record}
      isNew={isNew}
      deleteText={record.repeat ? 'It stops repeating too.' : undefined}
      onSave={async (value) => {
        await crm.saveTask(value, isNew ? null : record);
        notify(isNew ? 'Task added' : 'Task saved');
      }}
      onDelete={() => crm.deleteTask(record.id).then(() => notify('Task deleted'))}
      onClose={onClose}
    >
      {(value, change) => {
        const field = boxes(value, change);
        return (
          <>
            <div className="formgrid">
              {field({ key: 'title', label: 'What needs to be done', full: true })}
              {field({ key: 'due', label: 'Date', type: 'date' })}
              {field(PRIORITY)}
              {field({ key: 'repeat', label: 'Repeats', type: 'select', options: REPEATS })}
              {field({ key: 'waitingFor', label: 'Waiting for someone?', type: 'select', options: [['', 'No, it’s up to me'], ...WAIT_FOR.map((w) => [w, w])] })}
              {value.waitingFor && (
                <>
                  {field({ key: 'waitingWho', label: 'Who' })}
                  {field({ key: 'waitingSince', label: 'Since', type: 'date', max: today() })}
                </>
              )}
            </div>
            {value.repeat && <p className="help">When you finish it, the next one is added for you. The date is the first time.</p>}
            {value.waitingFor && <p className="help">It shows in Waiting For. The date is when to check on it.</p>}
            {value.snoozedUntil > today() && (
              <p className="help">
                Hidden until {shortDay(value.snoozedUntil)}.{' '}
                <button type="button" className="textButton" onClick={() => change({ snoozedUntil: '' })}>
                  Show it now
                </button>
              </p>
            )}
            <h3>Steps</h3>
            <Steps steps={value.steps} onChange={(steps) => change({ steps })} />
            <h3>What it’s about</h3>
            <div className="formgrid">
              <AboutFields value={value} change={change} crm={crm} creators={creators} />
              {field({ key: 'notes', label: 'Notes', type: 'textarea', rows: 4 })}
            </div>
            {!isNew && live && (
              <>
                <div className="deskActions">
                  <button
                    type="button"
                    disabled={!same(value, record)}
                    title={same(value, record) ? undefined : 'Save your changes first'}
                    onClick={async () => {
                      await tick(crm, live, !live.done, notify);
                      onClose();
                    }}
                  >
                    {live.done ? 'Mark as not done' : 'Mark as done'}
                  </button>
                </div>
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

function Steps({ steps, onChange }) {
  const set = (id, patch) => onChange(steps.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const add = () => onChange([...steps, { id: crypto.randomUUID(), text: '', done: false }]);
  return (
    <div className="stepRows">
      {steps.map((s, i) => (
        <div key={s.id}>
          <input type="checkbox" aria-label={`Step ${i + 1} done`} checked={s.done} onChange={(e) => set(s.id, { done: e.target.checked })} />
          <input
            aria-label={`Step ${i + 1}`}
            autoFocus={!s.text}
            value={s.text}
            onChange={(e) => set(s.id, { text: e.target.value })}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault(); // adds another step instead of saving the task
              if (s.text.trim()) add();
            }}
          />
          <button type="button" className="icon" aria-label={`Remove step ${i + 1}`} title="Remove" onClick={() => onChange(steps.filter((x) => x.id !== s.id))}>
            <Trash2 size={15} />
          </button>
        </div>
      ))}
      <button type="button" onClick={add}>
        <Plus size={14} />
        Add step
      </button>
    </div>
  );
}

// ---- inbox ----

const NEW_BRAND = 'Not in your Brand Database yet. Starting a deal adds it.';

export function ThreadWindow({ record, isNew, crm, creators, lib, notify, copy, isOpenBelow, onOpen, onPrompt, onClose }) {
  const data = { ...crm, creators };
  const reply = lib.prompts.find((p) => p.id === 'starter-gmail-draft' && !p.archived);
  async function save(value) {
    if (value.draft !== (isNew ? 'No draft' : record.draft) && value.draft !== 'No draft') {
      const sent = value.draft === 'Sent';
      const answer = await ask({
        title: sent ? 'Was the reply really sent?' : 'Is the draft really in your Gmail?',
        body: <p>This only records it here. The app can’t see or change your Gmail.</p>,
        actions: [{ value: 'yes', label: sent ? 'Yes, it was sent' : 'Yes, it’s in Gmail', tone: 'primary' }],
      });
      if (!answer) return false;
    }
    await crm.saveThread(value, isNew ? null : record);
    notify(isNew ? 'Added to your inbox' : 'Saved');
    return true;
  }
  return (
    <RecordWindow
      eyebrow={isNew ? 'NEW EMAIL' : 'EMAIL'}
      title={isNew ? 'Add an email conversation' : record.subject}
      className="wide crmWindow"
      noValidate
      value={record}
      isNew={isNew}
      deleteText="It’s removed from here only. The email stays in your Gmail."
      onSave={save}
      onDelete={() => crm.deleteThread(record.id).then(() => notify('Removed from here. It’s still in your Gmail.'))}
      onClose={onClose}
    >
      {(value, change) => {
        const field = boxes(value, change);
        const saved = same(value, record) && !isNew;
        const deal = crm.deals.find((d) => d.id === value.dealId);
        return (
          <>
            <div className="formgrid">
              {field({ key: 'subject', label: 'Subject', full: true })}
              {field({ key: 'sender', label: 'From' })}
              {field({ key: 'recipient', label: 'To' })}
              {field({ key: 'lastEmail', label: 'Last email', type: 'date', max: today() })}
              {field({ key: 'lastFrom', label: 'Who wrote last', type: 'select', options: LAST_FROM })}
              {field({ key: 'stage', label: 'Where it is', type: 'select', options: THREAD_STAGES })}
              {field({ key: 'gmailUrl', label: 'Gmail link' })}
              {field({ key: 'summary', label: 'What it says', type: 'textarea', rows: 4 })}
              {field({ key: 'urgent', label: 'Urgent', type: 'checkbox' })}
            </div>
            <div className="socialLinks">
              <OutLink href={value.gmailUrl}>Open in Gmail</OutLink>
            </div>
            <h3>What it’s about</h3>
            <div className="formgrid">
              {/* An email can come from a brand that isn't saved yet, so its name can be typed. */}
              <AboutFields
                value={value}
                change={change}
                crm={crm}
                creators={creators}
                brandField={
                  <>
                    <BrandBox id={value.brandId} name={value.brandName} brands={crm.brands} newNote={NEW_BRAND} onChange={({ id, name }) => change({ brandId: id, brandName: name })} />
                    <BrandBox label="Agency (if there is one)" agencies id={value.agencyId} name={value.agencyName} brands={crm.brands} newNote={NEW_BRAND} onChange={({ id, name }) => change({ agencyId: id, agencyName: name })} />
                  </>
                }
              />
            </div>
            <h3>What happens next</h3>
            <div className="formgrid">
              {field({ key: 'nextAction', label: 'Next action', full: true })}
              {field({ key: 'followUp', label: 'Follow up on', type: 'date' })}
            </div>
            <h3>Your reply</h3>
            <div className="formgrid">
              {field({ key: 'suggestion', label: 'Suggested reply (only saved here, not in Gmail)', type: 'textarea', rows: 6 })}
              {field({ key: 'draft', label: 'In your Gmail', type: 'select', options: DRAFTS })}
            </div>
            {value.draft !== 'No draft' && value.draftOn && (
              <p className="help">
                You marked it as {value.draft === 'Sent' ? 'sent' : 'saved in Gmail'} on {shortDay(value.draftOn)}.
              </p>
            )}
            <div className="deskActions">
              {value.suggestion.trim() && (
                <button type="button" onClick={() => copy(value.suggestion, 'Suggested reply copied. Paste it in Gmail')}>
                  <Copy size={14} />
                  Copy suggested reply
                </button>
              )}
              {reply && (
                <button
                  type="button"
                  onClick={() =>
                    onPrompt(reply, {
                      creatorId: value.creatorId,
                      brandName: value.brandName,
                      deal,
                      extra: { conversation: [value.gmailUrl, value.subject && `Subject: ${value.subject}`, value.summary].filter(Boolean).join('\n'), replyGoal: value.nextAction },
                    })
                  }
                >
                  Prompt for a reply
                </button>
              )}
            </div>
            {!isNew && (
              <>
                <h3>Take it further</h3>
                <div className="deskActions">
                  <button type="button" onClick={() => onOpen('task', null, taskFrom(value))}>
                    <Plus size={14} />
                    Add task
                  </button>
                  {deal ? (
                    !isOpenBelow(deal.id) && (
                      <button type="button" onClick={() => onOpen('deal', deal)}>
                        Open the deal
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled={!saved || !record.brandName}
                      title={!saved ? 'Save your changes first' : !record.brandName ? 'Add the brand first' : undefined}
                      onClick={async () => {
                        const made = await attempt(crm.dealFromThread(record.id), notify, 'Deal started. It’s in your Deal Pipeline');
                        if (!made) return;
                        onClose();
                        onOpen('deal', made);
                      }}
                    >
                      Start a deal
                    </button>
                  )}
                  <button type="button" disabled={!saved} title={saved ? undefined : 'Save your changes first'} onClick={async () => (await attempt(crm.patchThread(record.id, { archived: !record.archived }), notify, record.archived ? 'Back in your inbox' : 'Archived here. Gmail doesn’t change')) && onClose()}>
                    {record.archived ? 'Move back to the inbox' : 'Archive here'}
                  </button>
                </div>
                {crm.tasks.some((t) => t.threadId === record.id && !t.done) && <p className="help">Task: {crm.tasks.filter((t) => t.threadId === record.id && !t.done).map((t) => t.title).join(' · ')}</p>}
                {aboutText(record, data) && <p className="help">About: {aboutText(record, data)}</p>}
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

// ---- approvals ----

export function ApprovalWindow({ record, isNew, crm, creators, notify, isOpenBelow, onOpen, onClose }) {
  const [updateDeal, setUpdateDeal] = useState(true);
  async function save(value) {
    if (value.status !== (isNew ? 'Waiting' : record.status) && ['Approved', 'Declined'].includes(value.status)) {
      const yes = value.status === 'Approved';
      const answer = await ask({
        title: yes ? 'Did they say yes?' : 'Did they say no?',
        body: <p>{yes ? 'Only mark it as approved when you have a clear answer. No answer isn’t a yes.' : 'This records their answer.'}</p>,
        actions: [{ value: 'yes', label: yes ? 'Yes, it’s approved' : 'Yes, it’s declined', tone: 'primary' }],
      });
      if (!answer) return false;
    }
    await crm.saveApproval(value, isNew ? null : record, { updateDeal: updateDeal && !isOpenBelow(value.dealId) });
    notify(isNew ? 'Approval added' : 'Approval saved');
    return true;
  }
  return (
    <RecordWindow
      eyebrow={isNew ? 'NEW APPROVAL' : 'APPROVAL'}
      title={isNew ? 'Add an approval' : record.title}
      className="crmWindow"
      noValidate
      value={record}
      isNew={isNew}
      onSave={save}
      onDelete={() => crm.deleteApproval(record.id).then(() => notify('Approval deleted'))}
      onClose={onClose}
    >
      {(value, change) => {
        const field = boxes(value, change);
        const deal = crm.deals.find((d) => d.id === value.dealId);
        const box = deal && dealField(value);
        const differs = box && deal[box] !== dealAnswer(value.status);
        return (
          <>
            <div className="formgrid">
              {field({ key: 'title', label: 'What needs a yes', full: true })}
              {field({ key: 'from', label: 'Who decides', type: 'select', options: APPROVERS })}
              {['Other manager', 'Brand', 'Agency', 'Someone else', 'Creator'].includes(value.from) && field({ key: 'fromName', label: value.from === 'Creator' ? 'Name (if it’s not the creator below)' : 'Their name' })}
              {field({ key: 'type', label: 'Kind', type: 'select', options: APPROVAL_TYPES })}
              {field(PRIORITY)}
              {field({ key: 'requestedOn', label: 'Asked on', type: 'date', max: today() })}
              {field({ key: 'requestedBy', label: 'Asked by' })}
              {field({ key: 'deadline', label: 'Answer needed by', type: 'date' })}
              {field({ key: 'info', label: 'What they need to know', type: 'textarea', rows: 3 })}
              {field({ key: 'link', label: 'Link to the email or message', full: true })}
            </div>
            <div className="socialLinks">
              <OutLink href={value.link}>Open the message</OutLink>
            </div>
            <h3>What it’s about</h3>
            <div className="formgrid">
              <AboutFields value={value} change={change} crm={crm} creators={creators} />
            </div>
            {deal && !isOpenBelow(deal.id) && (
              <button type="button" className="textButton" onClick={() => onOpen('deal', deal)}>
                Open the deal
              </button>
            )}
            <h3>The answer</h3>
            <div className="formgrid">
              {field({ key: 'status', label: 'Status', type: 'select', options: DECISIONS })}
              {['Approved', 'Declined'].includes(value.status) && field({ key: 'decidedOn', label: 'Decided on', type: 'date', max: today() })}
              {value.status !== 'Waiting' && field({ key: 'decision', label: 'What they said', full: true })}
              {['Waiting', 'Changes requested'].includes(value.status) && (
                <>
                  {field({ key: 'lastFollowUp', label: 'Last asked again', type: 'date', max: today() })}
                  {field({ key: 'nextFollowUp', label: 'Ask again on', type: 'date' })}
                </>
              )}
              {field({ key: 'notes', label: 'Notes', type: 'textarea', rows: 2 })}
            </div>
            {differs &&
              (isOpenBelow(deal.id) ? (
                <p className="help">The deal is open underneath, so change its {box === 'creatorApproval' ? 'creator' : 'management'} approval there.</p>
              ) : (
                <label className="checkRow">
                  <input type="checkbox" checked={updateDeal} onChange={(e) => setUpdateDeal(e.target.checked)} />
                  Also set the deal’s {box === 'creatorApproval' ? 'creator' : 'management'} approval to “{dealAnswer(value.status)}”
                </label>
              ))}
            {value.status === 'Waiting' && <p className="help">It stays waiting until you write their answer. Silence never counts as a yes.</p>}
            {!isNew && (
              <>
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

// ---- the company's Orvane OS ----

export function CompanyWindow({ record, isNew, crm, creators, notify, onClose }) {
  const about = companyRecord(record, { ...crm, creators });
  async function save(value) {
    if (value.status === 'Updated in Orvane OS' && value.status !== (isNew ? '' : record.status)) {
      const answer = await ask({
        title: 'Did you update it in the company’s system?',
        body: <p>This app isn’t connected to it, so only you can confirm it.</p>,
        actions: [{ value: 'yes', label: 'Yes, it’s updated', tone: 'primary' }],
      });
      if (!answer) return false;
    }
    await crm.saveCompany(value, isNew ? null : record);
    notify('Saved');
    return true;
  }
  return (
    <RecordWindow
      eyebrow={`COMPANY’S ORVANE OS · ${(COMPANY_KINDS[record.kind] || '').toUpperCase()}`}
      title={about ? companyName(record.kind, about) : record.name}
      className="crmWindow"
      noValidate
      value={record}
      isNew={isNew}
      deleteText="Only these notes are deleted. Nothing changes in the company’s system."
      onSave={save}
      onDelete={() => crm.deleteCompany(record.id).then(() => notify('Notes deleted'))}
      onClose={onClose}
    >
      {(value, change) => {
        const field = boxes(value, change);
        return (
          <>
            <p className="help">A reminder for you of what’s in the official system. This app never connects to it.</p>
            <div className="formgrid">
              {field({ key: 'status', label: 'Status', type: 'select', options: COMPANY_STATUS })}
              {field({ key: 'confirmedOn', label: 'Last updated there on', type: 'date', max: today() })}
              {field({ key: 'pending', label: 'What still has to change there', type: 'textarea', rows: 3 })}
              {field({ key: 'url', label: 'Link to the official record', full: true })}
              {field({ key: 'companyId', label: 'Its number or ID there' })}
              {field({ key: 'notes', label: 'Notes', type: 'textarea', rows: 2 })}
            </div>
            <div className="socialLinks">
              <OutLink href={value.url}>Open the official record</OutLink>
            </div>
            {!isNew && (
              <>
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
