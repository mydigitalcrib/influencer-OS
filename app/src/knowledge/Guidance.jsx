// Company guidance next to the work: choosing entries for a prompt, reading the ones that fit, and preparing a reply with AI.
import { useMemo, useState } from 'react';
import { BookOpen, Copy, Lock, WandSparkles } from 'lucide-react';
import { plain } from '../crm/model.js';
import { snippet } from './model.js';
import { plural } from '../data.js';
import { Badge, Empty } from '../talent/parts.jsx';
import { Segmented, Window } from '../ui.jsx';
import { SIZES, TOPICS, buildContext, needsConfirmation, sectionsOf, suggest, usable } from './context.js';

/** value: { ids, size, internal }. internalOnly: the result stays inside My Digital Crib, so internal entries can go in. */
export function GuidancePicker({ entries, value, onChange, note }) {
  const [query, setQuery] = useState('');
  const chosen = value.ids.map((id) => entries.find((e) => e.id === id)).filter(Boolean);
  const words = plain(query).split(/\s+/).filter(Boolean);
  const found = words.length ? entries.filter((e) => usable(e) && !value.ids.includes(e.id) && words.every((w) => plain(`${e.title} ${e.category} ${e.tags}`).includes(w))).slice(0, 8) : [];
  const set = (patch) => onChange({ ...value, ...patch });
  const toggle = (id) => set({ ids: value.ids.includes(id) ? value.ids.filter((x) => x !== id) : [...value.ids, id] });
  const held = chosen.filter((e) => e.internal).length;
  const unsure = needsConfirmation(chosen);
  const row = (e) => (
    <label key={e.id} className="checkRow">
      <input type="checkbox" checked={value.ids.includes(e.id)} onChange={() => toggle(e.id)} />
      <span>
        {e.title}
        <small>
          {e.basis || e.kind}
          {e.internal && ' · internal'}
        </small>
      </span>
    </label>
  );
  return (
    <div className="guidancePicker">
      {note && <p className="help">{note}</p>}
      <Segmented label="How much" value={value.size} options={SIZES.map(([id, label]) => [id, label])} onChange={(size) => set({ size })} />
      <small className="help">{SIZES.find(([id]) => id === value.size)[2]}</small>
      <div className="pickList">
        {chosen.map(row)}
        {!chosen.length && <p className="help">Nothing chosen. Search to add an entry.</p>}
      </div>
      <input aria-label="Find more guidance" placeholder="Find more in your Knowledge Base…" value={query} onChange={(e) => setQuery(e.target.value)} />
      {found.length > 0 && <div className="pickList">{found.map(row)}</div>}
      {words.length > 0 && !found.length && <small className="help">Nothing else matches.</small>}
      <label className="checkRow">
        <input type="checkbox" checked={value.internal} onChange={(e) => set({ internal: e.target.checked })} />
        <span>
          Include internal company details
          <small>Only for something nobody outside My Digital Crib will read</small>
        </span>
      </label>
      {held > 0 && (
        <p className={value.internal ? 'warnText' : 'help'}>
          <Lock size={12} /> {value.internal ? 'This text holds internal company information. Use it in a tool you trust, and don’t forward it.' : `${plural(held, 'internal entry', 'internal entries')} left out.`}
        </p>
      )}
      {unsure.length > 0 && <p className="warnText">Not confirmed by the company: {unsure.map((e) => e.title).join(', ')}.</p>}
    </div>
  );
}

/** What fits a prompt, to start with. */
export const firstChoice = (entries, topics, size = 'standard') => ({ ids: suggest(entries, { topics }).map((e) => e.id), size, internal: false });

/** The entries that fit what's on screen, to read. record: { topics, title, creatorId, brandName, dealId } */
export function GuidanceWindow({ record, crm, creators, onOpen, onClose, copy }) {
  const [topic, setTopic] = useState('');
  const topics = topic ? [topic] : record.topics;
  const list = suggest(crm.knowledge, { topics, limit: 12 });
  const quick = list.filter((e) => e.quick);
  const rest = list.filter((e) => !e.quick);
  const templates = list.flatMap((e) => (e.related || []).filter((r) => r.kind === 'document').map((r) => crm.documents.find((d) => d.id === r.id))).filter(Boolean);
  const creator = creators.find((c) => c.id === record.creatorId);
  return (
    <Window eyebrow="RELEVANT GUIDANCE" title={record.title || 'What the handbook says'} className="recordWindow crmWindow" onClose={onClose}>
      <label className="topicPick">
        About
        <select value={topic} onChange={(e) => setTopic(e.target.value)}>
          <option value="">What you have open</option>
          {Object.entries(TOPICS).map(([id, [label]]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {!list.length ? (
        <Empty icon={BookOpen} title="Nothing written about this yet">
          <p>Entries in your Knowledge Base show here when their category or tags fit.</p>
        </Empty>
      ) : (
        <ul className="guidanceList">
          {[...quick, ...rest].map((e) => {
            const s = sectionsOf(e.content);
            const rules = s['Important rules'];
            const approval = s['Approval requirements'];
            return (
              <li key={e.id}>
                <button type="button" className="dayMain" onClick={() => onOpen('entry', e)}>
                  <b>{e.title}</b>
                  <p className={e.quick ? 'asWritten' : undefined}>{e.quick ? e.content.replace(/[*_`#]/g, '').trim() : snippet(s.Summary || s.intro || '', 260)}</p>
                </button>
                <div className="noteFoot">
                  <Badge value={e.quick ? 'Quick reference' : e.basis || e.kind} />
                  {rules && <small>Has rules</small>}
                  {approval && <small>Needs approval</small>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {templates.length > 0 && (
        <>
          <h3>Links that go with it</h3>
          <div className="deskActions">
            {[...new Map(templates.map((d) => [d.id, d])).values()].slice(0, 6).map((d) => (
              <button type="button" key={d.id} onClick={() => onOpen('document', d)}>
                {d.title}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="deskActions">
        <button type="button" disabled={!list.length} onClick={() => copy(buildContext(list, { size: 'compact' }).values.relevantKnowledge, 'Rules copied, without internal entries')}>
          <Copy size={14} /> Copy the rules
        </button>
        <button type="button" onClick={() => onOpen('respond', { id: `respond-${record.id}`, creatorId: creator?.id || '', brandName: record.brandName || '', dealId: record.dealId || '' })}>
          <WandSparkles size={14} /> Prepare an AI response
        </button>
      </div>
    </Window>
  );
}
