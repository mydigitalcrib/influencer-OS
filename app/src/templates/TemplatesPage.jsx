// Email templates: find one, fill it in from a record, copy it. Nothing is ever sent from here.
import { useEffect, useState } from 'react';
import { Building2, Check, Copy, EyeOff, HeartHandshake, MessageSquare, Pencil, Search, Star, Undo2, UserRoundPen, Users } from 'lucide-react';
import { Chips, attempt } from '../daily/parts.jsx';
import { plain } from '../crm/model.js';
import { burst } from '../motion.jsx';
import { plural } from '../data.js';
import { Empty, Field, RecordWindow } from '../talent/parts.jsx';
import { ActionMenu, ask, shortDate } from '../ui.jsx';
import EmailWords from './EmailWords.jsx';
import { toWords, writeEmail } from './links.js';
import { EMPTY_TEMPLATE, LANGUAGES, RECIPIENTS, TEMPLATE_CATEGORIES, TONES, isStarter, sortTemplates, starterOf, templateText } from './model.js';

const STAMPS = { Creator: HeartHandshake, Brand: Building2 };
const LANGUAGE_CODE = { English: 'EN', Spanish: 'ES' };
/** The stamp on a letter: who it's for and its language. The same is written under it for whoever can't see it. */
const Stamp = ({ t }) => {
  const Icon = STAMPS[t.recipient] || Users;
  return (
    <span className="stamp" data-for={t.recipient} aria-hidden="true">
      <i>
        <Icon size={18} />
      </i>
      {LANGUAGE_CODE[t.language] || t.language.slice(0, 2).toUpperCase()}
    </span>
  );
};

function TemplateWindow({ record, isNew, crm, notify, onClose }) {
  const starter = starterOf(record.id);
  return (
    <RecordWindow
      eyebrow={isNew ? 'NEW TEMPLATE' : 'EMAIL TEMPLATE'}
      title={isNew ? 'Add a template' : record.title}
      className="crmWindow"
      noValidate
      value={record}
      isNew={isNew}
      deleteText={isStarter(record.id) ? 'This one comes with the workspace, so it’s only hidden. You can bring it back from “Hidden”.' : undefined}
      onSave={async (value) => {
        await crm.saveTemplate(value, isNew ? null : record);
        notify('Template saved');
      }}
      onDelete={() => crm.deleteTemplate(record.id).then(() => notify(isStarter(record.id) ? 'Template hidden' : 'Template deleted'))}
      onClose={onClose}
    >
      {(value, change) => {
        const box = (f) => <Field key={f.key} field={f} value={value[f.key]} onChange={change} />;
        const usesStarter = starter && starter.subject === value.subject && starter.body === value.body;
        return (
          <>
            <div className="formgrid">
              {box({ key: 'title', label: 'Name', full: true })}
              {box({ key: 'category', label: 'Category', type: 'select', options: TEMPLATE_CATEGORIES })}
              {box({ key: 'recipient', label: 'Who it’s for', type: 'select', options: RECIPIENTS })}
              {box({ key: 'language', label: 'Language', type: 'select', options: LANGUAGES })}
              {box({ key: 'tone', label: 'Tone', type: 'select', options: TONES })}
              {box({ key: 'subject', label: 'Subject', full: true })}
              {box({ key: 'body', label: 'Email', type: 'textarea', rows: 13 })}
            </div>
            <details className="moreFields" open={!!(value.scenario || value.approval)}>
              <summary>When to use it</summary>
              <div className="formgrid">
                {box({ key: 'scenario', label: 'Situation', full: true })}
                {box({ key: 'needs', label: 'What you need first', type: 'textarea', rows: 2 })}
                {box({ key: 'considerations', label: 'Keep in mind', type: 'textarea', rows: 2 })}
                {box({ key: 'approval', label: 'Approval needed', full: true })}
                {box({ key: 'source', label: 'Source', full: true })}
              </div>
              <p className="help">Only for you: none of this goes in the email.</p>
            </details>
            <p className="help">
              Write blanks like {'{{firstName}}'}, {'{{brandName}}'} or {'{{meetingDate}}'}. Known ones fill in by themselves; you type the rest before copying.
            </p>
            <p className="help">
              For a link on a word, write {'[our brochure](https://…)'}. For bold, {'**like this**'}. Gmail shows them properly when you paste.
            </p>
            {(value.versions.length > 0 || (starter && !usesStarter)) && (
              <details className="moreFields">
                <summary>Earlier versions</summary>
                <ul className="recordList">
                  {value.versions.map((v) => (
                    <li key={v.at}>
                      <div>
                        <b>{shortDate(v.at)}</b>
                        {v.subject && <small>{v.subject}</small>}
                        <p className="clamp">{toWords(v.body)}</p>
                      </div>
                      <button type="button" onClick={() => change({ subject: v.subject, body: v.body })}>
                        Use this text
                      </button>
                    </li>
                  ))}
                  {starter && !usesStarter && (
                    <li>
                      <div>
                        <b>The original</b>
                        <small>As it came with the workspace</small>
                      </div>
                      <button type="button" onClick={() => change({ subject: starter.subject, body: starter.body })}>
                        Use this text
                      </button>
                    </li>
                  )}
                </ul>
                <p className="help">Nothing changes until you save.</p>
              </details>
            )}
          </>
        );
      }}
    </RecordWindow>
  );
}

export default function TemplatesPage({ crm, templates, editing, onEdit, onUse, notify, copy }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [view, setView] = useState('all');
  const [copied, setCopied] = useState('');
  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(''), 1800);
    return () => clearTimeout(timer);
  }, [copied]);
  async function copyEmail(t, button) {
    if (!(await copy(t.body, 'Email copied as it is, blanks included', undefined, writeEmail))) return;
    setCopied(t.id);
    burst(button);
  }
  const views = [
    ['all', 'All', (t) => !t.hidden],
    ['favorites', 'Favorites', (t) => t.favorite && !t.hidden],
    ...LANGUAGES.map((l) => [l, l, (t) => t.language === l && !t.hidden]),
    ...['Creator', 'Brand'].map((r) => [r, `For ${r.toLowerCase()}s`, (t) => t.recipient === r && !t.hidden]),
    templates.some((t) => t.hidden) && ['hidden', 'Hidden', (t) => t.hidden],
  ].filter(Boolean);
  const found = templates.filter((t) => (!category || t.category === category) && (!query || templateText(t).includes(plain(query))));
  const shown = sortTemplates(found.filter((views.find(([id]) => id === view) || views[0])[2]));
  const opened = (t) => onEdit({ record: { ...EMPTY_TEMPLATE, ...t }, isNew: false });
  async function remove(t) {
    const own = !isStarter(t.id);
    if (own && (await ask({ title: `Delete “${t.title}”?`, body: <p>It can’t be brought back, except from a backup.</p>, actions: [{ value: 'yes', label: 'Delete', tone: 'danger' }] })) !== 'yes') return;
    attempt(crm.deleteTemplate(t.id), notify, own ? 'Template deleted' : 'Template hidden');
  }
  return (
    <>
      <div className="toolbar panel talentTools">
        <div className="search">
          <Search size={17} />
          <input aria-label="Search templates" placeholder="Search templates…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {TEMPLATE_CATEGORIES.filter((c) => templates.some((t) => t.category === c && !t.hidden)).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <Chips label="Which templates" value={view} options={views.map(([id, label, test]) => [id, label, found.filter(test).length])} onChange={setView} />
      <p className="autoNote">Copied, never sent: you paste each one in Gmail yourself.</p>
      {!shown.length ? (
        <section className="panel">
          <Empty icon={MessageSquare} title="Nothing here">
            <p>Try another search, category or view.</p>
          </Empty>
        </section>
      ) : (
        <div className="noteGrid">
          {shown.map((t) => (
            <article key={t.id} className="panel noteCard letter" data-for={t.recipient}>
              <div className="noteTop">
                <span>{t.category}</span>
                <button type="button" className={`icon star${t.favorite ? ' on' : ''}`} aria-pressed={t.favorite} aria-label={`Favorite: ${t.title}`} onClick={() => attempt(crm.patchTemplate(t.id, { favorite: !t.favorite }), notify)}>
                  <Star size={15} fill={t.favorite ? 'currentColor' : 'none'} />
                </button>
              </div>
              <button type="button" className="noteMain" onClick={() => opened(t)}>
                <h2>{t.title}</h2>
                {t.scenario && <small>{t.scenario}</small>}
                {t.subject && (
                  <small className="letterSubject">
                    Subject: <EmailWords text={t.subject} />
                  </small>
                )}
                <p>
                  <EmailWords text={t.body} />
                </p>
              </button>
              <Stamp t={t} />
              <small className="noteFacts">{[t.language, t.tone, t.recipient === 'Anyone' ? 'for anyone' : `for a ${t.recipient.toLowerCase()}`, t.versions.length && plural(t.versions.length, 'earlier version')].filter(Boolean).join(' · ')}</small>
              <footer className="deskActions">
                {t.hidden ? (
                  <button type="button" onClick={() => attempt(crm.patchTemplate(t.id, { hidden: false }), notify, 'Template back')}>
                    <Undo2 size={14} /> Bring back
                  </button>
                ) : (
                  <>
                    <button type="button" onClick={() => onUse(t)}>
                      <UserRoundPen size={14} /> Fill in
                    </button>
                    <button type="button" onClick={(e) => copyEmail(t, e.currentTarget)}>
                      {copied === t.id ? <Check size={14} /> : <Copy size={14} />} {copied === t.id ? 'Copied' : 'Copy'}
                    </button>
                    <ActionMenu
                      label={`More for ${t.title}`}
                      items={[
                        { label: 'Edit', icon: Pencil, onSelect: () => opened(t) },
                        { label: 'Duplicate', icon: Copy, onSelect: () => onEdit({ record: { ...EMPTY_TEMPLATE, ...t, id: crypto.randomUUID(), title: `${t.title} (copy)`, favorite: false, versions: [], createdAt: '', updatedAt: '' }, isNew: true }) },
                        { label: isStarter(t.id) ? 'Hide' : 'Delete', icon: EyeOff, danger: !isStarter(t.id), onSelect: () => remove(t) },
                      ]}
                    />
                  </>
                )}
              </footer>
            </article>
          ))}
        </div>
      )}
      {editing && <TemplateWindow key={editing.record.id} {...editing} crm={crm} notify={notify} onClose={() => onEdit(null)} />}
    </>
  );
}
