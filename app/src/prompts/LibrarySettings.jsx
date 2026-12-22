import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { plural } from '../data.js';
import { Segmented, Window, ask } from '../ui.jsx';
import { OptionsField } from './PromptEditor.jsx';
import { PrivateTag } from './fields.jsx';
import { DEFAULT_CATEGORIES } from './model.js';
import { BUILT_IN_VARIABLES, INPUT_TYPES, VARIABLE_NAME, detectVariables, labelFor } from './variables.js';

/** Your own categories, and saved variables (a name, a kind of box and a value used everywhere). */
export default function LibrarySettings({ lib, notify, onClose }) {
  const [tab, setTab] = useState('categories');
  const [error, setError] = useState('');
  const run = async (work, message) => {
    setError('');
    try {
      await work();
      if (message) notify(message);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  };
  return (
    <Window eyebrow="PROMPT LIBRARY" title="Categories and variables" onClose={onClose}>
      <Segmented
        label="Section"
        value={tab}
        onChange={(next) => {
          setTab(next);
          setError('');
        }}
        options={[
          ['categories', 'Categories'],
          ['variables', 'Saved variables'],
        ]}
      />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {tab === 'categories' ? <Categories lib={lib} run={run} /> : <Variables lib={lib} run={run} />}
    </Window>
  );
}

function Categories({ lib, run }) {
  const [name, setName] = useState('');
  const [editing, setEditing] = useState(null); // { id, name }
  const countIn = (id) => [...lib.prompts, ...lib.workflows].filter((item) => item.categoryId === id).length;
  return (
    <>
      <form
        className="inlineForm"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await run(() => lib.addCategory(name), 'Category added')) setName('');
        }}
      >
        <input aria-label="New category" placeholder="New category" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        <button disabled={!name.trim()}>
          <Plus size={15} />
          Add
        </button>
      </form>
      <div className="settingsList">
        {lib.promptCategories.map((category) => (
          <div key={category.id}>
            {editing?.id === category.id ? (
              <form
                className="inlineForm"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (await run(() => lib.renameCategory(category.id, editing.name), 'Category renamed')) setEditing(null);
                }}
              >
                <input autoFocus aria-label="Category name" maxLength={80} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                <button>Save</button>
              </form>
            ) : (
              <>
                <b>{category.name}</b>
                <small>{plural(countIn(category.id), 'item')}</small>
                <button type="button" className="icon" aria-label={`Rename ${category.name}`} onClick={() => setEditing({ id: category.id, name: category.name })}>
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  className="icon"
                  aria-label={`Delete ${category.name}`}
                  onClick={async () => {
                    const answer = await ask({
                      title: `Delete “${category.name}”?`,
                      body: <p>{countIn(category.id) ? `Its ${plural(countIn(category.id), 'item')} will move to General Prompts. Nothing else changes.` : 'It’s empty, so nothing else changes.'}</p>,
                      actions: [{ value: 'yes', label: 'Delete category', tone: 'danger' }],
                    });
                    if (answer) run(() => lib.deleteCategory(category.id), 'Category deleted');
                  }}
                >
                  <Trash2 size={15} />
                </button>
              </>
            )}
          </div>
        ))}
      </div>
      <p className="help">
        These {DEFAULT_CATEGORIES.length} are always there: {DEFAULT_CATEGORIES.map((category) => category.name).join(', ')}.
      </p>
    </>
  );
}

const EMPTY = { name: '', label: '', type: 'text', options: [], defaultValue: '', sensitive: false };
function Variables({ lib, run }) {
  const [draft, setDraft] = useState(null);
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const usedBy = (name) => lib.prompts.filter((p) => detectVariables(p.body).includes(name)).length;
  const builtIn = BUILT_IN_VARIABLES.find((item) => item.name === draft?.name);

  if (draft)
    return (
      <form
        className="stackForm"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            if (!VARIABLE_NAME.test(draft.name)) throw new Error('Use letters and numbers only for the variable, starting with a letter. For example: campaignGoal.');
            await lib.saveVariable({ ...draft, label: draft.label.trim() || labelFor(draft.name), id: draft.id || crypto.randomUUID() });
            setDraft(null);
          }, 'Variable saved');
        }}
      >
        <label>
          Variable, as written in prompts
          <input autoFocus required value={draft.name} placeholder="campaignGoal" onChange={(e) => set({ name: e.target.value.replace(/[{}\s]/g, '') })} />
        </label>
        {builtIn && <p className="help">This one is built in. Your settings here are used instead{builtIn.sensitive ? ', and it stays private' : ''}.</p>}
        <label>
          Name shown
          <input value={draft.label} placeholder={draft.name ? labelFor(draft.name) : 'Campaign goal'} onChange={(e) => set({ label: e.target.value })} />
        </label>
        <label>
          Kind of box
          <select value={draft.type} onChange={(e) => set({ type: e.target.value })}>
            {INPUT_TYPES.map(([type, label]) => (
              <option key={type} value={type}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {['select', 'multiselect'].includes(draft.type) && <OptionsField value={draft.options || []} onChange={(options) => set({ options })} />}
        <label>
          Saved value, used when nothing else fills it in
          <textarea rows={2} value={draft.defaultValue} placeholder="Optional" onChange={(e) => set({ defaultValue: e.target.value })} />
        </label>
        <label className="checkRow">
          <input type="checkbox" checked={draft.sensitive} onChange={(e) => set({ sensitive: e.target.checked })} />
          Private: ask before including it in a prompt
        </label>
        <div className="questionActions">
          <button type="button" onClick={() => setDraft(null)}>
            Cancel
          </button>
          <button className="primary">Save variable</button>
        </div>
      </form>
    );

  return (
    <>
      <p className="help">
        Any {'{{name}}'} works in a prompt without setting it up. Save one here to give it a value you reuse, like {'{{managerEmail}}'}.
      </p>
      <div className="settingsList">
        {lib.promptVariables.map((item) => (
          <div key={item.id}>
            <span>
              <code>{`{{${item.name}}}`}</code> {item.sensitive && <PrivateTag />}
              <small>
                {item.sensitive ? 'Value hidden' : item.defaultValue || 'No saved value'} · used in {plural(usedBy(item.name), 'prompt')}
              </small>
            </span>
            <button type="button" className="icon" aria-label={`Edit ${item.name}`} onClick={() => setDraft({ ...EMPTY, ...item })}>
              <Pencil size={15} />
            </button>
            <button
              type="button"
              className="icon"
              aria-label={`Delete ${item.name}`}
              onClick={async () => {
                const answer = await ask({
                  title: `Delete {{${item.name}}}?`,
                  body: <p>Prompts keep the placeholder. Only the saved settings and value go.</p>,
                  actions: [{ value: 'yes', label: 'Delete variable', tone: 'danger' }],
                });
                if (answer) run(() => lib.deleteVariable(item.id), 'Variable deleted');
              }}
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => setDraft({ ...EMPTY })}>
        <Plus size={15} />
        New variable
      </button>
      <details className="builtInVariables">
        <summary>Built-in variables ({BUILT_IN_VARIABLES.length})</summary>
        <p>
          {BUILT_IN_VARIABLES.map((item) => (
            <code key={item.name}>{`{{${item.name}}}`}</code>
          ))}
        </p>
      </details>
    </>
  );
}
