// Import Center: files from ChatGPT, Claude, Codex or Apollo, checked before they're saved, with a history that can be undone.
import { useRef, useState } from 'react';
import { Download, FileUp, FolderOpen, History, RefreshCw } from 'lucide-react';
import { plural } from '../data.js';
import { Some, attempt } from '../daily/parts.jsx';
import { Badge, Empty } from '../talent/parts.jsx';
import { ActionMenu, Window, ask, download, shortDate } from '../ui.jsx';
import { createFolders, readWaiting } from './folder.js';
import { ACCEPT, MAX_FILE, readFile } from './read.js';
import { countsText } from './store.js';
import { TYPES, guessType, instructionsFor, templateCsv, templateJson, typeById } from './types.js';

const sizeText = (bytes) => (bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
const when = (iso) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function ImportCenterPage({ crm, inbox, onInbox, onReview, onPrompts, onSaved, copy, notify }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const [checking, setChecking] = useState(false);
  const [seen, setSeen] = useState(null);
  const automation = (id) => crm.automations.find((a) => a.id === id)?.name;

  async function open(files) {
    const file = files[0];
    if (!file) return;
    if (files.length > 1) notify('One file at a time, so you can check each one. The first one is open.', 6000);
    if (file.size > MAX_FILE) {
      notify('This file is too big (over 5 MB). Split it and import the parts.', 6000);
      return;
    }
    try {
      onReview({ file: { name: file.name, text: await file.text() } });
    } catch {
      notify('That file couldn’t be opened. Try again.');
    }
  }
  async function openWaiting(item) {
    try {
      const waiting = await readWaiting(item);
      const { type } = guessType(readFile(waiting.name, waiting.text), waiting.folder);
      const makers = crm.automations.filter((a) => a.status === 'Reported active' && a.importType === type);
      onReview({ file: { name: waiting.name, text: waiting.text, waiting }, start: { automationId: makers.length === 1 ? makers[0].id : '' } });
    } catch (err) {
      notify(err.message, 6000);
      onInbox();
    }
  }
  async function check() {
    setChecking(true);
    await onInbox();
    setChecking(false);
  }
  async function undo(entry) {
    const { added, changed } = entry.undo;
    const says = [added.length && `${plural(added.length, 'record')} it added will be removed`, changed.length && `${plural(changed.length, 'record')} will go back to how ${changed.length === 1 ? 'it was' : 'they were'}`].filter(Boolean).join(', and ');
    const answer = await ask({
      title: 'Undo this import?',
      body: <p>{says}. Anything you changed or used since stays as it is.</p>,
      actions: [{ value: 'undo', label: 'Undo it', tone: 'danger' }],
    });
    if (!answer) return;
    try {
      const { removed, restored, kept } = await crm.undoImport(entry.id);
      await onSaved();
      notify(`Undone: ${removed} removed, ${restored} put back${kept.length ? `, ${kept.length} kept because of later changes` : ''}.`, 7000);
    } catch (err) {
      notify(err.message, 6000);
    }
  }

  const files = inbox?.files || [];
  return (
    <>
      <section className="panel importDrop">
        <button
          type="button"
          className={`dropFiles${over ? ' over' : ''}`}
          onClick={() => input.current.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            open(e.dataTransfer.files);
          }}
        >
          <FileUp size={20} />
          <b>Choose a file or drop it here</b>
          <span>CSV, JSON, Markdown, TXT or YAML. You see every change before anything is saved.</span>
        </button>
        <input
          ref={input}
          type="file"
          hidden
          accept={ACCEPT}
          aria-label="File to import"
          onChange={(e) => {
            open([...e.target.files]);
            e.target.value = '';
          }}
        />
      </section>

      {inbox && (
        <section className="panel requests">
          <div className="dayHead">
            <h2>
              Waiting in your folder <span>{files.length || ''}</span>
            </h2>
            {inbox.ready && (
              <button type="button" disabled={checking} onClick={check}>
                <RefreshCw size={13} /> Check again
              </button>
            )}
          </div>
          {!inbox.ready ? (
            <div className="importFolderAsk">
              <p className="help">Optional: a folder on this computer where Codex or Claude can leave files for you. The workspace only looks inside that folder, and nothing is imported until you check it.</p>
              <button type="button" onClick={() => attempt(createFolders().then(onInbox), notify, 'The folders are ready')}>
                <FolderOpen size={15} /> Create the folders
              </button>
            </div>
          ) : (
            <>
              {files.length ? (
                <Some items={files}>
                  {(some) => (
                    <ul className="recordList wrapList">
                      {some.map((f) => {
                        const { label, soon } = typeById(f.folder);
                        return (
                          <li key={`${f.folder}/${f.name}`}>
                            <div>
                              <b>{f.name}</b>
                              <small>{[label, sizeText(f.size), shortDate(new Date(f.modified).toISOString())].join(' · ')}</small>
                              {f.tooBig && <small className="warnText">Too big (over 5 MB). Split it into smaller files.</small>}
                              {soon && <small>Waits for the Trend Report Center</small>}
                            </div>
                            {!f.tooBig && !soon && (
                              <button type="button" onClick={() => openWaiting(f)}>
                                Check it
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </Some>
              ) : (
                <p className="help">Nothing waiting.</p>
              )}
              {inbox.other > 0 && <p className="help">{plural(inbox.other, 'other item')} in there can’t be imported.</p>}
              <p className="help folderPath">
                <span>{inbox.path}</span>
                <button type="button" className="textButton" onClick={() => copy(inbox.path, 'Folder address copied')}>
                  Copy address
                </button>
              </p>
            </>
          )}
        </section>
      )}

      <section className="panel requests">
        <div className="dayHead">
          <h2>What you can import</h2>
        </div>
        <p className="help">“Copy instructions” gives you the text to paste in ChatGPT, Claude or Codex so the file comes out right.</p>
        <ul className="recordList wrapList">
          {TYPES.map((t) => (
            <li key={t.id}>
              <div>
                <b>{t.label}</b>
                <small>{t.what}</small>
              </div>
              <button type="button" onClick={() => copy(instructionsFor(t), 'Instructions copied. Paste them after your prompt.')}>
                Copy instructions
              </button>
              <ActionMenu
                label={`Template for ${t.label.toLowerCase()}`}
                items={[
                  { label: 'Download the CSV template', icon: Download, onSelect: () => download(`\uFEFF${templateCsv(t)}`, `${t.id}-template.csv`, 'text/csv') },
                  { label: 'Download the JSON example', icon: Download, onSelect: () => download(templateJson(t), `${t.id}-example.json`, 'application/json') },
                ]}
              />
            </li>
          ))}
          <li>
            <div>
              <b>Prompts</b>
              <small>TXT, Markdown or JSON files for your Prompt Library.</small>
            </div>
            <button type="button" onClick={onPrompts}>
              Import prompts
            </button>
          </li>
        </ul>
      </section>

      <section className="panel requests">
        <div className="dayHead">
          <h2>Import history</h2>
        </div>
        {crm.imports.length ? (
          <Some items={crm.imports}>
            {(some) => (
              <ul className="recordList wrapList">
                {some.map((i) => (
                  <li key={i.id}>
                    <div>
                      <b>{i.file}</b>
                      <small>{[typeById(i.type)?.label, when(i.at), automation(i.automationId)].filter(Boolean).join(' · ')}</small>
                      <small>{[countsText(i), i.missed > 0 && `${i.missed} not imported`].filter(Boolean).join(' · ')}</small>
                    </div>
                    {i.undoneAt && <Badge value="Undone" />}
                    {(i.reasons?.length > 0 || i.kept?.length > 0) && (
                      <button type="button" onClick={() => setSeen(i)}>
                        See why
                      </button>
                    )}
                    {i.undo && (
                      <button type="button" onClick={() => undo(i)}>
                        Undo
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Some>
        ) : (
          <Empty icon={History} title="No imports yet">
            <p>Every file you import here is listed, and the last 10 can be undone.</p>
          </Empty>
        )}
      </section>
      {seen && (
        <Window title={seen.file} eyebrow="WHAT NEEDS A LOOK" onClose={() => setSeen(null)}>
          {[
            ['Not imported', seen.reasons || []],
            ['Kept when you undid it', (seen.kept || []).map((title) => ({ title, why: '' }))],
          ].map(
            ([title, list]) =>
              list.length > 0 && (
                <div key={title}>
                  <h3>{title}</h3>
                  <ul className="recordList">
                    {list.map((f, i) => (
                      <li key={i}>
                        <div>
                          <b>{f.title}</b>
                          {f.why && <small>{f.why}</small>}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ),
          )}
        </Window>
      )}
    </>
  );
}
