// The windows for one Knowledge Base entry and one document. They open like deals and brands do (see ../crm/CrmWindows.jsx).
import { useState } from 'react';
import { Copy } from 'lucide-react';
import { Tabs } from '../crm/parts.jsx';
import { aboutText } from '../daily/model.js';
import { AboutFields } from '../daily/parts.jsx';
import Markdown from '../prompts/Markdown.jsx';
import { sourcesOf } from '../reports/model.js';
import { DOCUMENT_TYPES, REPORT_TYPES } from '../talent/model.js';
import { Badge, Field, OutLink, RecordWindow } from '../talent/parts.jsx';
import { shortDate, shortDay } from '../ui.jsx';
import { ACTION, BASIS, CONFLICT, ENTRY_KINDS, ENTRY_STATUS, KNOWLEDGE_CATEGORIES, LINK_STATUS, MARKS, OFFICIAL, needsReview } from './model.js';
import { sourceOf } from './context.js';

const boxes = (value, change) => (f) => <Field key={f.key} field={f} value={value[f.key]} onChange={change} />;

const RELATED = { entry: ['knowledge', 'Knowledge'], document: ['documents', 'Link'], template: ['templates', 'Email template'], prompt: ['prompts', 'Prompt'], workflow: ['workflows', 'Workflow'] };
/** What goes with it, as buttons. Prompts, templates and workflows open the way the app does it elsewhere. */
function Related({ related, crm, lib, templates, onOpen, onPrompt, onWorkflow, onTemplate }) {
  const list = (related || []).map(({ kind, id }) => ({ kind, item: ({ ...crm, templates, prompts: lib.prompts, workflows: lib.workflows }[RELATED[kind]?.[0]] || []).find((x) => x.id === id) })).filter((x) => x.item && !x.item.archived);
  if (!list.length) return null;
  const open = { entry: (x) => onOpen('entry', x), document: (x) => onOpen('document', x), template: (x) => onTemplate(x), prompt: (x) => onPrompt(x, {}), workflow: (x) => onWorkflow(x, {}) };
  return (
    <>
      <h3>Goes with it</h3>
      <div className="deskActions">
        {list.map(({ kind, item }) => (
          <button type="button" key={item.id} title={RELATED[kind][1]} onClick={() => open[kind](item)}>
            {item.title}
          </button>
        ))}
      </div>
    </>
  );
}

export function EntryWindow({ record, isNew, crm, creators, notify, copy, onClose, ...more }) {
  const [tab, setTab] = useState(isNew || !record.content ? 'edit' : 'read');
  return (
    <RecordWindow
      eyebrow={isNew ? 'NEW ENTRY' : 'KNOWLEDGE BASE'}
      title={isNew ? 'Add to the knowledge base' : record.title}
      className="crmWindow"
      noValidate
      value={record}
      isNew={isNew}
      onSave={async (value) => {
        await crm.saveEntry(value, isNew ? null : record);
        notify('Saved');
      }}
      onDelete={() => crm.deleteEntry(record.id).then(() => notify('Entry deleted'))}
      onClose={onClose}
    >
      {(value, change) => {
        const box = boxes(value, change);
        const about = aboutText(value, { ...crm, creators });
        return (
          <>
            <Tabs label="Entry" value={tab} onChange={setTab} tabs={[['read', 'Read'], ['edit', 'Edit']]} />
            {tab === 'read' ? (
              <>
                <div className="noteFoot">
                  <Badge value={value.kind} />
                  {value.basis && <Badge value={value.basis} />}
                  <Badge value={needsReview(value) ? 'To review' : value.status} />
                  <small>{[value.category, about, value.checkedOn && value.status === 'Verified' && `checked ${shortDay(value.checkedOn)}`, value.updatedAt && `updated ${shortDate(value.updatedAt)}`].filter(Boolean).join(' · ')}</small>
                </div>
                {value.kind !== OFFICIAL && <p className="help">{value.kind === CONFLICT ? 'Two sources don’t say the same. Nothing changes until you decide.' : `This is ${value.kind === 'Recommendation' ? 'a recommendation' : 'your own note'}, not an official My Digital Crib policy.`}</p>}
                {value.internal && <p className="help">Internal: it stays out of anything others may read.</p>}
                <Markdown text={value.content} />
                {(value.source || value.sourceUrl) && (
                  <p className="help">
                    Source: {sourceOf({ ...value, checkedOn: '' })} <OutLink href={value.sourceUrl}>Open the source</OutLink>
                  </p>
                )}
                <Related related={value.related} crm={crm} {...more} />
                {value.references.trim() && (
                  <>
                    <h3>Files and links</h3>
                    <ul className="recordList">
                      {sourcesOf(value.references).map((s, i) => (
                        <li key={i}>
                          <div>
                            <b>{s.label}</b>
                            <OutLink href={s.url}>Open</OutLink>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <div className="deskActions">
                  <button type="button" onClick={() => copy(value.content, 'Text copied')}>
                    <Copy size={14} /> Copy the text
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="formgrid">
                  {box({ key: 'title', label: 'Title', full: true })}
                  {box({ key: 'category', label: 'Category', type: 'select', options: KNOWLEDGE_CATEGORIES })}
                  {box({ key: 'kind', label: 'Whose word is it?', type: 'select', options: ENTRY_KINDS })}
                  {box({ key: 'basis', label: 'How sure is it?', type: 'select', options: BASIS.map((b) => [b, b || 'Not said']) })}
                  {box({ key: 'content', label: 'Text (Markdown works)', type: 'textarea', rows: 10 })}
                  {box({ key: 'tags', label: 'Tags, separated by commas', full: true })}
                  {box({ key: 'source', label: 'Source: who said it, or which document' })}
                  {box({ key: 'sourceUrl', label: 'Link to the source', type: 'url' })}
                  {box({ key: 'episode', label: 'Episode or part' })}
                  {box({ key: 'timestamp', label: 'Where in the video', placeholder: '3:15' })}
                  {box({ key: 'status', label: 'Status', type: 'select', options: ENTRY_STATUS })}
                  {box({ key: 'reviewOn', label: 'Check it again on', type: 'date' })}
                  {box({ key: 'references', label: 'Files and links that go with it, one per line', type: 'textarea', rows: 2 })}
                </div>
                {box({ key: 'internal', label: 'Internal: only for inside My Digital Crib', type: 'checkbox' })}
                {box({ key: 'quick', label: 'Quick reference: the answer in under a minute', type: 'checkbox' })}
                <p className="help">Choose “Official policy” only for what the company says itself.</p>
                <h3>What it’s about (optional)</h3>
                <div className="formgrid">
                  <AboutFields value={value} change={change} crm={crm} creators={creators} />
                </div>
              </>
            )}
          </>
        );
      }}
    </RecordWindow>
  );
}

export function DocumentWindow({ record, isNew, crm, creators, notify, copy, onClose }) {
  return (
    <RecordWindow
      eyebrow={isNew ? 'NEW DOCUMENT OR LINK' : 'DOCUMENTS & LINKS'}
      title={isNew ? 'Add a document or link' : record.title}
      className="crmWindow"
      noValidate
      value={record}
      isNew={isNew}
      deleteText="Only this entry is deleted. The file itself isn’t touched."
      onSave={async (value) => {
        await crm.saveDocument(value, isNew ? null : record);
        notify('Saved');
      }}
      onDelete={() => crm.deleteDocument(record.id).then(() => notify('Deleted here. The file itself is still where it was.'))}
      onClose={onClose}
    >
      {(value, change) => {
        const box = boxes(value, change);
        return (
          <>
            <div className="formgrid">
              {box({ key: 'title', label: 'Name', full: true })}
              {box({ key: 'type', label: 'Type', type: 'select', options: [{ label: 'Documents', items: DOCUMENT_TYPES }, { label: 'Reports', items: REPORT_TYPES }] })}
              {box({ key: 'date', label: 'Date', type: 'date' })}
              {box({ key: 'link', label: 'Link', type: 'url', full: true })}
              {box({ key: 'place', label: 'Or where it’s saved', full: true, placeholder: 'Drive folder, folder on this computer…' })}
              {box({ key: 'purpose', label: 'What it’s for', full: true })}
              {box({ key: 'howTo', label: 'When and how to use it', type: 'textarea', rows: 2 })}
              {box({ key: 'area', label: 'Category', type: 'select', options: [['', 'None'], ...KNOWLEDGE_CATEGORIES.map((c) => [c, c])] })}
              {box({ key: 'access', label: 'What you need to open it', placeholder: 'My Digital Crib login, Google account…' })}
              {box({ key: 'linkStatus', label: 'Does it work?', type: 'select', options: LINK_STATUS.map((s) => [s, s || 'Not said']) })}
              {box({ key: 'verifiedOn', label: 'Last checked', type: 'date' })}
              {box({ key: 'notes', label: 'Notes', type: 'textarea', rows: 2 })}
            </div>
            <fieldset className="stateList">
              <legend>Marks</legend>
              {MARKS.map((mark) => (
                <label key={mark} className={value.marks.includes(mark) ? 'chosen' : ''}>
                  <input type="checkbox" checked={value.marks.includes(mark)} onChange={(e) => change({ marks: e.target.checked ? [...value.marks, mark] : value.marks.filter((m) => m !== mark) })} />
                  {mark}
                </label>
              ))}
            </fieldset>
            {value.marks.includes(ACTION) && <p className="warnText">Opening this link can do something by itself, like joining a group or starting a form.</p>}
            {value.content && (
              <>
                <h3>The report</h3>
                <div className="markdownBox savedText">
                  <Markdown text={value.content} />
                </div>
                <div className="deskActions">
                  <button type="button" onClick={() => copy(value.content, 'Report copied. Read it before you send it.')}>
                    <Copy size={14} /> Copy the report
                  </button>
                </div>
              </>
            )}
            <h3>What it’s about (optional)</h3>
            <div className="formgrid">
              <AboutFields value={value} change={change} crm={crm} creators={creators} />
            </div>
          </>
        );
      }}
    </RecordWindow>
  );
}
