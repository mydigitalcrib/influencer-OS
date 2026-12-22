import { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, ArchiveRestore, Columns2, Copy, CopyPlus, Eye, FileDown, GitBranchPlus, History, Maximize2, Minimize2, Pencil, Pin, PinOff, Star, WandSparkles } from 'lucide-react';
import { plural } from '../data.js';
import { ActionMenu, Segmented, Window, ask, shortDate } from '../ui.jsx';
import Markdown from './Markdown.jsx';
import VersionHistory from './VersionHistory.jsx';
import { TOOLS, allCategories, contentOf, countWords, newPrompt, parseTags, sameContent } from './model.js';
import { INPUT_TYPES, describeVariable, detectVariables } from './variables.js';

/**
 * Write or edit a prompt. `prompt` is null for a new one. Saves go through `lib` (library.js), which keeps the
 * wording from before every save. exportPrompt(prompt, kind), personalize(prompt) and copy(prompt) come from the page.
 */
export default function PromptEditor({ prompt, lib, notify, copyPrompt, exportPrompt, personalize, onOpen, onClose }) {
  const [blank] = useState(() => newPrompt());
  const [opened, setOpened] = useState(prompt); // as saved when editing began
  const [form, setForm] = useState(() => contentOf(prompt || blank));
  const [tagsText, setTagsText] = useState(() => (prompt?.tags || []).join(', '));
  const [mode, setMode] = useState('write');
  const [full, setFull] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [versionNote, setVersionNote] = useState(null); // text while "Save as new version" is asking for a note
  const [showHistory, setShowHistory] = useState(false);

  const id = opened?.id || blank.id;
  const live = lib.prompts.find((p) => p.id === id); // favorite, uses… as they are now
  const dirty = !sameContent(opened || blank, form);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const names = useMemo(() => detectVariables(form.body), [form.body]);
  const categories = allCategories(lib.promptCategories);

  // Closing the browser tab with unsaved text asks first.
  useEffect(() => {
    if (!dirty) return undefined;
    const onLeave = (e) => e.preventDefault();
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [dirty]);

  async function save({ asNewVersion = false, note = '' } = {}) {
    setBusy(true);
    setError('');
    try {
      const saved = await lib.savePrompt({ id, content: form, opened, asNewVersion, note });
      setOpened(saved);
      setForm(contentOf(saved));
      setTagsText(saved.tags.join(', '));
      setVersionNote(null);
      notify(asNewVersion ? `Saved as version ${saved.version}` : 'Prompt saved');
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  const closing = useRef(false);
  async function close() {
    if (closing.current || busy) return;
    if (dirty) {
      closing.current = true;
      const answer = await ask({
        title: 'Save your changes?',
        body: <p>You have changes in “{form.title.trim() || 'New prompt'}” that aren’t saved yet.</p>,
        cancel: 'Keep editing',
        actions: [
          { value: 'discard', label: 'Discard', tone: 'danger' },
          { value: 'save', label: 'Save', tone: 'primary' },
        ],
      });
      closing.current = false;
      if (!answer || (answer === 'save' && !(await save()))) return;
    }
    onClose();
  }

  const act = (work, message) => async () => {
    try {
      const result = await work();
      if (message) notify(message);
      return result;
    } catch (err) {
      return setError(err.message);
    }
  };
  async function duplicate() {
    if (dirty && !(await save())) return;
    const copy = await act(() => lib.duplicatePrompt(id), 'Prompt duplicated')();
    if (copy) onOpen(copy);
  }

  const area = (key, label, rows, placeholder) => (
    <label>
      {label}
      <textarea rows={rows} value={form[key]} placeholder={placeholder} onChange={(e) => set({ [key]: e.target.value })} />
    </label>
  );
  const setVariable = (name, patch) => {
    const next = { ...form.variables[name], ...patch };
    Object.keys(next).forEach((key) => (next[key] === '' || next[key] === false || (Array.isArray(next[key]) && !next[key].length)) && delete next[key]);
    const { [name]: _, ...rest } = form.variables;
    set({ variables: Object.keys(next).length ? { ...rest, [name]: next } : rest });
  };
  const current = { ...(live || blank), ...form }; // what's on screen, for copying and exporting

  return (
    <Window
      className={`wide promptEditor${full ? ' full' : ''}`}
      eyebrow={opened ? `PROMPT · VERSION ${opened.version}${live?.archived ? ' · ARCHIVED' : ''}` : 'NEW PROMPT'}
      title={form.title.trim() || 'New prompt'}
      onClose={close}
      headActions={
        <>
          {live && (
            <button
              type="button"
              className={`icon star${live.favorite ? ' on' : ''}`}
              aria-pressed={live.favorite}
              aria-label={live.favorite ? 'Remove from favorites' : 'Add to favorites'}
              title={live.favorite ? 'Remove from favorites' : 'Add to favorites'}
              onClick={act(() => lib.patchPrompt(id, { favorite: !live.favorite }))}
            >
              <Star size={17} />
            </button>
          )}
          <button type="button" className="icon hideOnPhone" aria-label={full ? 'Exit full screen' : 'Full screen'} title={full ? 'Exit full screen' : 'Full screen'} onClick={() => setFull(!full)}>
            {full ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
          {live && (
            <ActionMenu
              items={[
                { label: 'Version history', icon: History, onSelect: () => setShowHistory(true) },
                { label: 'Duplicate', icon: CopyPlus, onSelect: duplicate },
                { label: live.pinned ? 'Unpin' : 'Pin to top', icon: live.pinned ? PinOff : Pin, onSelect: act(() => lib.patchPrompt(id, { pinned: !live.pinned })) },
                { label: 'Export as text (.txt)', icon: FileDown, onSelect: () => exportPrompt(current, 'txt') },
                { label: 'Export as Markdown (.md)', icon: FileDown, onSelect: () => exportPrompt(current, 'md') },
                { label: 'Export as JSON (.json)', icon: FileDown, onSelect: () => exportPrompt(current, 'json') },
                live.archived
                  ? { label: 'Restore from archive', icon: ArchiveRestore, onSelect: act(() => lib.patchPrompt(id, { archived: false }), 'Prompt restored') }
                  : { label: 'Archive', icon: Archive, onSelect: act(() => lib.patchPrompt(id, { archived: true }), 'Prompt archived') },
              ]}
            />
          )}
        </>
      }
      footer={
        versionNote !== null ? (
          <form
            className="versionNote"
            onSubmit={(e) => {
              e.preventDefault();
              save({ asNewVersion: true, note: versionNote });
            }}
          >
            <input autoFocus aria-label="What changed? (optional)" placeholder="What changed? (optional)" maxLength={200} value={versionNote} onChange={(e) => setVersionNote(e.target.value)} />
            <button type="button" onClick={() => setVersionNote(null)}>
              Back
            </button>
            <button className="primary" disabled={busy}>
              Save version {opened.version + 1}
            </button>
          </form>
        ) : (
          <>
            <span className={`copyStatus${dirty ? ' warn' : ''}`} role="status">
              {dirty ? 'Unsaved changes' : opened ? `Saved ${shortDate(opened.updatedAt)}` : 'Not saved yet'}
            </span>
            <button type="button" className="hideOnPhone" disabled={!form.body.trim()} onClick={() => copyPrompt(current)}>
              <Copy size={15} />
              Copy
            </button>
            <button type="button" className="hideOnPhone" disabled={!form.body.trim()} onClick={() => personalize(current)}>
              <WandSparkles size={15} />
              Personalize
            </button>
            {opened && (
              <button type="button" disabled={busy || !dirty} onClick={() => setVersionNote('')}>
                <GitBranchPlus size={15} />
                Save as new version
              </button>
            )}
            <button type="button" className="primary" disabled={busy || !dirty} onClick={() => save()}>
              {busy ? 'Saving…' : 'Save'}
            </button>
          </>
        )
      }
    >
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="twoPanes editorPanes">
        <div className="pane editorMain">
          <label>
            Title
            <input value={form.title} maxLength={200} placeholder="e.g. Brand research for a creator" autoFocus={!opened} onChange={(e) => set({ title: e.target.value })} />
          </label>
          <div className="paneHead">
            <Segmented
              label="How to show the prompt"
              value={mode}
              onChange={setMode}
              options={[
                ['write', 'Plain text', Pencil],
                ['preview', 'Preview', Eye],
                ['split', 'Side by side', Columns2],
              ]}
            />
            <small>
              {plural(countWords(form.body), 'word')} · {plural(form.body.length, 'character')}
            </small>
          </div>
          <div className={`writing ${mode}`}>
            {mode !== 'preview' && (
              <textarea
                className="promptText"
                aria-label="Prompt text"
                spellCheck="true"
                value={form.body}
                placeholder={'Write or paste your prompt.\n\nUse {{creatorName}}, {{brandName}} or any {{name}} you like for the parts that change.'}
                onChange={(e) => set({ body: e.target.value })}
              />
            )}
            {mode !== 'write' && (
              <div className="markdownBox">
                <Markdown text={form.body} />
              </div>
            )}
          </div>
        </div>

        <div className="pane editorDetails">
          <details open>
            <summary>Details</summary>
            {area('description', 'Short description', 2, 'What it’s for, in one sentence')}
            <label>
              Category
              <select value={form.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Recommended AI tool
              <select value={form.tool} onChange={(e) => set({ tool: e.target.value, altTools: form.altTools.filter((tool) => tool !== e.target.value) })}>
                {[...new Set([...TOOLS, form.tool])].map((tool) => (
                  <option key={tool}>{tool}</option>
                ))}
              </select>
            </label>
            <div className="fieldLabel">
              Also works with
              <div className="chipChoices" role="group" aria-label="Other tools">
                {TOOLS.filter((tool) => tool !== form.tool && tool !== 'Custom').map((tool) => (
                  <button
                    type="button"
                    key={tool}
                    aria-pressed={form.altTools.includes(tool)}
                    onClick={() => set({ altTools: form.altTools.includes(tool) ? form.altTools.filter((item) => item !== tool) : [...form.altTools, tool] })}
                  >
                    {tool}
                  </button>
                ))}
              </div>
            </div>
            <label>
              Tags, separated by commas
              <input
                value={tagsText}
                placeholder="e.g. outreach, weekly"
                onChange={(e) => {
                  setTagsText(e.target.value);
                  set({ tags: parseTags(e.target.value) });
                }}
              />
            </label>
          </details>

          <details open={names.length > 0 && names.length <= 4}>
            <summary>
              Variables <b>{names.length}</b>
            </summary>
            {!names.length && <p className="help">Write {'{{anyName}}'} in the prompt for a part that changes. It shows up here by itself.</p>}
            {names.map((name) => {
              const info = describeVariable(name, { prompt: form, saved: lib.promptVariables });
              const own = form.variables[name] || {};
              const inherited = describeVariable(name, { saved: lib.promptVariables });
              return (
                <details key={name} className="variableSetting">
                  <summary>
                    <code>{`{{${name}}}`}</code>
                    <span>{info.sensitive ? 'Private' : INPUT_TYPES.find(([type]) => type === info.type)?.[1]}</span>
                  </summary>
                  <label>
                    Name shown
                    <input value={own.label || ''} placeholder={inherited.label} onChange={(e) => setVariable(name, { label: e.target.value })} />
                  </label>
                  <label>
                    Kind of box
                    <select value={info.type} onChange={(e) => setVariable(name, { type: e.target.value === inherited.type ? '' : e.target.value })}>
                      {INPUT_TYPES.map(([type, label]) => (
                        <option key={type} value={type}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  {['select', 'multiselect'].includes(info.type) && <OptionsField value={own.options || []} placeholder={inherited.options.join(', ')} onChange={(options) => setVariable(name, { options })} />}
                  <label>
                    Filled in when nothing else is
                    <input value={own.defaultValue || ''} placeholder="Optional" onChange={(e) => setVariable(name, { defaultValue: e.target.value })} />
                  </label>
                  <label>
                    Help text
                    <input value={own.help || ''} placeholder="Optional" onChange={(e) => setVariable(name, { help: e.target.value })} />
                  </label>
                  <label className="checkRow">
                    <input type="checkbox" checked={info.sensitive} disabled={inherited.sensitive} onChange={(e) => setVariable(name, { sensitive: e.target.checked })} />
                    Private: ask before including it
                  </label>
                </details>
              );
            })}
          </details>

          <details>
            <summary>Instructions and results</summary>
            {area('instructions', 'How to use it', 3)}
            {area('inputs', 'What you need first', 2)}
            {area('outputs', 'What you get back', 2)}
            {area('outputFormat', 'Output format', 2)}
            {area('notes', 'Notes (never copied)', 3)}
          </details>

          {live && (
            <details>
              <summary>About this prompt</summary>
              <dl className="facts">
                <div><dt>Created</dt><dd>{shortDate(live.createdAt)}</dd></div>
                <div><dt>Last edited</dt><dd>{shortDate(live.updatedAt)}</dd></div>
                <div><dt>Last used</dt><dd>{shortDate(live.lastUsedAt) || 'Not yet'}</dd></div>
                <div><dt>Times used</dt><dd>{live.useCount || 0}</dd></div>
                <div><dt>Version</dt><dd>{live.version}</dd></div>
                <div><dt>ID</dt><dd><code>{live.id}</code></dd></div>
              </dl>
            </details>
          )}
        </div>
      </div>
      {showHistory && opened && (
        <VersionHistory
          prompt={live || opened}
          versions={lib.promptVersions}
          categories={lib.promptCategories}
          hasUnsaved={dirty}
          onClose={() => setShowHistory(false)}
          onRestore={async (version) => {
            const restored = await act(() => lib.restoreVersion(version.id), `Version ${version.version} restored`)();
            if (!restored) return;
            setOpened(restored);
            setForm(contentOf(restored));
            setTagsText(restored.tags.join(', '));
            setShowHistory(false);
          }}
        />
      )}
    </Window>
  );
}

/** Choices separated by commas; keeps what you type (like a trailing comma) while you type it. */
export function OptionsField({ value, placeholder, onChange }) {
  const [text, setText] = useState(value.join(', '));
  return (
    <label>
      Choices, separated by commas
      <input
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value);
          onChange(parseTags(e.target.value));
        }}
      />
    </label>
  );
}
