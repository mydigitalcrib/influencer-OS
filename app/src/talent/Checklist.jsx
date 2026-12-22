// One onboarding or offboarding checklist. Ticks and notes save by themselves.
import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { AutoSaveField, ask, shortDate } from '../ui.jsx';
import { checklistProgress } from './model.js';

export const ProgressBar = ({ list }) => {
  const { done, total } = checklistProgress(list);
  return (
    <div className="checkProgress">
      <div className="progress">
        <i style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
      </div>
      <small>
        {done} of {total}
      </small>
    </div>
  );
};

export default function Checklist({ list, talent, notify }) {
  const [openNote, setOpenNote] = useState('');
  const [text, setText] = useState('');
  const run = (promise) => promise.catch((err) => notify(err.message));
  const add = () => {
    if (!text.trim()) return;
    run(talent.addItem(list.id, text).then(() => setText('')));
  };
  async function remove(item) {
    if (item.done || item.note) {
      const answer = await ask({ title: 'Remove this step?', body: <p>“{item.text}” and its note will be removed from this checklist.</p>, actions: [{ value: 'remove', label: 'Remove', tone: 'danger' }] });
      if (!answer) return;
    }
    run(talent.removeItem(list.id, item.id));
  }
  return (
    <div className="checklist">
      <ul>
        {list.items.map((item) => (
          <li key={item.id} className={item.done ? 'done' : ''}>
            <div className="checkLine">
              <label className="checkRow">
                <input type="checkbox" checked={item.done} onChange={(e) => run(talent.patchItem(list.id, item.id, { done: e.target.checked }))} />
                <span>{item.text}</span>
              </label>
              {item.doneAt && <small>{shortDate(item.doneAt)}</small>}
              <button type="button" className="textButton" aria-expanded={openNote === item.id} onClick={() => setOpenNote(openNote === item.id ? '' : item.id)}>
                {item.note ? 'Note' : 'Add note'}
              </button>
              <button type="button" className="icon" aria-label={`Remove “${item.text}”`} title="Remove step" onClick={() => remove(item)}>
                <Trash2 size={14} />
              </button>
            </div>
            {openNote === item.id ? (
              <AutoSaveField label="Note" value={item.note} onSave={(note) => run(talent.patchItem(list.id, item.id, { note }))} />
            ) : (
              item.note && <p className="checkNote">{item.note}</p>
            )}
          </li>
        ))}
      </ul>
      <div className="inlineForm">
        <input
          aria-label="New step"
          placeholder="Add a step for this creator"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault(); // it may be inside the profile form
            add();
          }}
        />
        <button type="button" disabled={!text.trim()} onClick={add}>
          <Plus size={14} />
          Add
        </button>
      </div>
    </div>
  );
}
