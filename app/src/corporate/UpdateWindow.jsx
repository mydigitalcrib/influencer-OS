// One update for the company's Orvane OS: what, why, where, by when, and the day Isabelle did it.
import { ClipboardCopy } from 'lucide-react';
import { today } from '../data.js';
import { HistoryList } from '../crm/parts.jsx';
import { dealTitle } from '../crm/model.js';
import { campaignTitle } from '../crm/campaigns.js';
import { fullName } from '../talent/model.js';
import { Badge, Field, RecordWindow } from '../talent/parts.jsx';
import { confirmUpdated } from './UpdateCenter.jsx';
import { DONE, UPDATE_KINDS, UPDATE_STATUS, updatesList } from './updates.js';

const NAME = { creator: fullName, deal: (d) => [dealTitle(d), d.creatorName].filter(Boolean).join(' · '), campaign: (c) => [campaignTitle(c), c.creatorName].filter(Boolean).join(' · ') };

export default function UpdateWindow({ record, isNew, crm, creators, notify, onOpen, onClose }) {
  const data = { ...crm, creators };
  const lists = { creator: creators, deal: crm.deals, campaign: crm.campaigns };
  const live = updatesList(data).find((u) => u.id === record.id) || record;
  const saved = crm.companyUpdates.some((u) => u.id === record.id);
  async function save(value) {
    const about = lists[value.kind].find((r) => r.id === value.recordId);
    const next = { ...value, name: about ? NAME[value.kind](about) : value.name };
    if (next.status === DONE && live.status !== DONE) return confirmUpdated(next, { saveUpdate: (u) => crm.saveUpdate({ ...u, doneOn: next.doneOn || u.doneOn }) }, notify);
    await crm.saveUpdate(next);
    notify('Saved');
    return true;
  }
  const own = record.rule === 'manual';
  return (
    <RecordWindow
      eyebrow="UPDATE FOR CORPORATE ORVANE OS"
      title={isNew ? 'Something to update there' : record.name}
      className="crmWindow"
      noValidate
      value={record}
      isNew={isNew || !saved}
      deleteText={own ? 'Only this reminder is deleted.' : 'Your notes on it are deleted. If it still applies, it shows up again by itself.'}
      onSave={save}
      onDelete={() => crm.deleteUpdate(record.id).then(() => notify('Deleted'))}
      onClose={onClose}
    >
      {(value, change) => {
        const field = (f) => <Field key={f.key} field={f} value={value[f.key]} onChange={change} />;
        return (
          <>
            {!isNew && (
              <div className="noteFoot">
                <Badge value={live.status || 'Pending update'} />
                <small>{record.reason}</small>
              </div>
            )}
            <div className="formgrid">
              {own && field({ key: 'kind', label: 'What is it about?', type: 'select', options: Object.entries(UPDATE_KINDS) })}
              {own && field({ key: 'recordId', label: 'Which one', type: 'select', options: [['', 'Choose…'], ...[...lists[value.kind]].map((r) => [r.id, NAME[value.kind](r)]).sort((a, b) => a[1].localeCompare(b[1]))] })}
              {field({ key: 'action', label: 'What has to change there', type: 'textarea', rows: 2 })}
              {own && field({ key: 'reason', label: 'Why', full: true })}
              {field({ key: 'destination', label: 'Where in Orvane OS', full: true })}
              {field({ key: 'status', label: 'Status', type: 'select', options: [['', 'Work it out for me'], ...UPDATE_STATUS] })}
              {field({ key: 'doneOn', label: 'Day you updated it', type: 'date', max: today() })}
              {field({ key: 'deadline', label: 'Do it by', type: 'date' })}
              {field({ key: 'priority', label: 'Priority', type: 'select', options: [['', 'Normal'], 'High', 'Medium', 'Low'] })}
              {field({ key: 'lastReminder', label: 'Last reminder', type: 'date' })}
              {field({ key: 'notes', label: 'Notes', type: 'textarea', rows: 2 })}
            </div>
            {record.source && <p className="help">Source: {record.source}</p>}
            {!isNew && record.kind !== 'campaign' && (
              <div className="deskActions">
                <button type="button" onClick={() => onOpen('prepare', { id: record.id, update: live })}>
                  <ClipboardCopy size={14} /> Prepare the details to copy
                </button>
              </div>
            )}
            {record.history?.length > 0 && (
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
