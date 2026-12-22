// Onboarding and offboarding: every checklist under way, the finished ones, and the standard steps.
import { useState } from 'react';
import { Check, ChevronDown, ClipboardCheck, ListPlus, Settings2, Trash2 } from 'lucide-react';
import { Window, ask, shortDate } from '../ui.jsx';
import Checklist, { ProgressBar } from './Checklist.jsx';
import { CHECKLISTS, CHECKLIST_KINDS, checklistItems, fullName, openChecklist } from './model.js';
import { Avatar, Badge, ChooseCreator, Empty } from './parts.jsx';

function StandardSteps({ kind, talent, notify, onClose }) {
  const [text, setText] = useState(checklistItems(kind, talent.settings).join('\n'));
  const steps = [...new Set(text.split('\n').map((line) => line.trim()).filter(Boolean))];
  async function save() {
    try {
      await talent.saveSettings('checklists', { [kind]: steps });
      notify('Standard steps saved');
      onClose();
    } catch (err) {
      notify(err.message);
    }
  }
  return (
    <Window
      eyebrow={CHECKLIST_KINDS[kind].toUpperCase()}
      title="Standard steps"
      className="recordWindow"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="primary" disabled={!steps.length} onClick={save}>
            Save <Check size={16} />
          </button>
        </>
      }
    >
      <label>
        One step per line
        <textarea rows={17} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <p className="help">New checklists start with these. Ones already under way don’t change.</p>
      <button type="button" className="textButton" onClick={() => setText(CHECKLISTS[kind].join('\n'))}>
        Use the original steps
      </button>
    </Window>
  );
}

export default function ChecklistsPage({ creators, talent, kind, onKind, choosing, onChoosing, notify, onRelate, onOpenCreator }) {
  const [openId, setOpenId] = useState('');
  const [editing, setEditing] = useState(false);
  const byId = new Map(creators.map((c) => [c.id, c]));
  const lists = talent.checklists.filter((list) => list.kind === kind && byId.has(list.creatorId)).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const open = lists.filter((list) => !list.completedAt);
  const finished = lists.filter((list) => list.completedAt);
  const name = CHECKLIST_KINDS[kind];

  async function start(creator) {
    onChoosing(false);
    try {
      const list = await talent.startChecklist(creator.id, kind);
      setOpenId(list.id);
      notify(`${name} started for ${fullName(creator)}`);
    } catch (err) {
      notify(err.message);
    }
  }
  async function remove(list, creator) {
    const answer = await ask({
      title: `Delete this ${kind} checklist?`,
      body: <p>The ticks and notes for {fullName(creator)} will be gone. The creator stays.</p>,
      actions: [{ value: 'delete', label: 'Delete checklist', tone: 'danger' }],
    });
    if (answer) talent.deleteLinked('checklists', list.id).then(() => notify('Checklist deleted'), (err) => notify(err.message));
  }

  const card = (list) => {
    const creator = byId.get(list.creatorId);
    const isOpen = openId === list.id;
    return (
      <section key={list.id} className="panel checkCard">
        <button type="button" className="checkCardHead" aria-expanded={isOpen} onClick={() => setOpenId(isOpen ? '' : list.id)}>
          <Avatar creator={creator} />
          <span>
            <b>{fullName(creator)}</b>
            <small>{list.completedAt ? `Finished ${shortDate(list.completedAt)}` : `Started ${shortDate(list.startedAt)}`}</small>
          </span>
          {creator.relationship && <Badge value={creator.relationship} />}
          <ProgressBar list={list} />
          <ChevronDown size={16} />
        </button>
        {isOpen && (
          <div className="checkCardBody">
            <Checklist list={list} talent={talent} notify={notify} />
            <div className="checkCardFoot">
              <button type="button" onClick={() => onOpenCreator(creator)}>
                Open profile
              </button>
              <button type="button" onClick={() => onRelate(creator)}>
                Change relationship
              </button>
              <button type="button" className="icon" aria-label="Delete this checklist" title="Delete this checklist" onClick={() => remove(list, creator)}>
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        )}
      </section>
    );
  };

  return (
    <>
      <div className="talentTabs">
        <div className="filters pageTabs">
          {Object.entries(CHECKLIST_KINDS).map(([id, label]) => (
            <button type="button" key={id} className={kind === id ? 'chosen' : ''} aria-pressed={kind === id} onClick={() => onKind(id)}>
              {label} · {talent.checklists.filter((list) => list.kind === id && !list.completedAt && byId.has(list.creatorId)).length}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setEditing(true)}>
          <Settings2 size={14} />
          Standard steps
        </button>
      </div>
      {kind === 'offboarding' && <p className="help checkHint">This is a private checklist. It never ends an agreement or contacts anyone. Going from signed to partnered keeps all their history.</p>}
      {open.map(card)}
      {!open.length && (
        <section className="panel">
          <Empty icon={ClipboardCheck} title={kind === 'onboarding' ? 'Nobody is being onboarded right now' : 'Nobody is leaving right now'}>
            <p>{kind === 'onboarding' ? 'Start a checklist when someone joins, so nothing gets missed.' : 'If a creator asks to leave, this keeps every step in order.'}</p>
            <button type="button" onClick={() => onChoosing(true)}>
              <ListPlus size={15} />
              Start {kind}
            </button>
          </Empty>
        </section>
      )}
      {finished.length > 0 && (
        <>
          <h3 className="finishedTitle">Finished</h3>
          {finished.map(card)}
        </>
      )}
      {choosing && (
        <ChooseCreator title={`Start ${kind}`} creators={creators.filter((c) => !openChecklist(talent.checklists, c.id, kind))} note={(c) => c.relationship} onChoose={start} onClose={() => onChoosing(false)} />
      )}
      {editing && <StandardSteps kind={kind} talent={talent} notify={notify} onClose={() => setEditing(false)} />}
    </>
  );
}
