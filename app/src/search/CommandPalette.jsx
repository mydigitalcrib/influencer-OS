// Search and quick commands (Ctrl+K). Type to find anything, arrows to move, Enter to open, and the right arrow (or the
// small button) for what else can be done with a record.
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, BadgeDollarSign, BookOpen, Building2, CalendarDays, CheckCheck, ChevronRight, Clapperboard, Contact, FolderOpen, LayoutDashboard, ListChecks, ListTodo, Mail, Megaphone, MessageSquare, NotebookPen, ReceiptText, ScanSearch, Search, Send, Sparkles, TrendingUp, Users, Zap } from 'lucide-react';
import { useEscape } from '../ui.jsx';
import { KINDS, actionEntry, nextSteps, search, searchIndex } from './model.js';

const ICONS = { command: Zap, page: LayoutDashboard, creator: Users, prospect: ScanSearch, brand: Building2, contact: Contact, deal: BadgeDollarSign, campaign: Megaphone, piece: Clapperboard, outreach: Send, task: ListTodo, event: CalendarDays, approval: CheckCheck, thread: Mail, payment: ReceiptText, report: TrendingUp, research: TrendingUp, template: MessageSquare, prompt: Sparkles, workflow: ListChecks, entry: BookOpen, document: FolderOpen, log: NotebookPen };
const MANY = 500; // more than this and typing another word is quicker

/**
 * data: every list, with prompts, workflows and templates. commands: [{ id, title, say, run, mode }]; pages: [{ id, title, run }].
 * recent: ["deal:id"]. onOpen(open) opens a record; onNew(kind, start) starts one; onPersonalize(prompt).
 */
export default function CommandPalette({ data, commands, pages, recent, onOpen, onNew, onPersonalize, onClose }) {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState(null); // null, 'prompt' (choosing one to fill in), or the entry whose next steps are shown
  const [only, setOnly] = useState(''); // one kind, after "Show all"
  const [at, setAt] = useState(0);
  const input = useRef(null);
  const listBox = useRef(null);
  const id = useId();
  const words = useDeferredValue(query);

  const back = () => {
    setMode(null);
    setOnly('');
    setQuery('');
    setAt(0);
    input.current?.focus();
  };
  useEscape(() => (mode || only ? back() : onClose()));
  useEffect(() => {
    const before = document.activeElement;
    input.current?.focus();
    return () => before?.isConnected && before.focus?.({ preventScroll: true });
  }, []);

  const records = useMemo(() => searchIndex(data), [data]);
  const actions = useMemo(
    () => [...commands.map((c) => ({ ...actionEntry('command', c.id, c.title, '', c.say, c.run), mode: c.mode })), ...pages.map((p) => actionEntry('page', p.id, p.title, p.group, '', p.run))],
    [commands, pages],
  );

  const groups = useMemo(() => {
    if (mode === 'prompt') {
      const prompts = records.filter((r) => r.kind === 'prompt').map((r) => ({ ...r, run: () => onPersonalize(r.open[1]) }));
      if (words.trim()) return search(prompts, words, MANY);
      return [{ kind: 'prompt', label: 'Choose a prompt to fill in', total: prompts.length, items: prompts.slice(0, MANY) }];
    }
    if (mode) {
      const steps = [['Open', null], ...nextSteps(mode).map(([label, kind, start]) => [label, () => onNew(kind, start)])].map(([label, run], i) => ({ ...actionEntry('command', `step-${i}`, label, '', '', run), ...(!run && { open: mode.open }), step: true }));
      const found = steps.filter((s) => !words.trim() || s.text.includes(words.trim().toLowerCase()));
      return found.length ? [{ kind: 'command', label: mode.title, total: found.length, items: found }] : [];
    }
    if (words.trim()) return search([...actions, ...records], words, only ? MANY : 5).filter((g) => !only || g.kind === only);
    const last = recent.map((key) => records.find((r) => r.kind !== 'log' && `${r.open[0]}:${r.open[1].id}` === key)).filter(Boolean).slice(0, 6);
    return [...(last.length ? [{ kind: 'recent', label: 'Opened recently', total: last.length, items: last }] : []), { kind: 'command', label: 'Do something', total: commands.length, items: actions.filter((a) => a.kind === 'command') }];
  }, [words, mode, only, records, actions, recent]);

  const flat = groups.flatMap((g) => g.items);
  const current = Math.min(at, Math.max(0, flat.length - 1));
  useEffect(() => setAt(0), [words, mode, only]);
  useEffect(() => {
    listBox.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [current, groups]);

  function choose(entry) {
    if (!entry) return;
    if (entry.mode) {
      setMode(entry.mode);
      setQuery('');
      input.current?.focus();
      return;
    }
    onClose();
    if (entry.run) entry.run();
    else onOpen(entry.open);
  }
  const more = (entry) => {
    setMode(entry);
    setQuery('');
    input.current?.focus();
  };

  function onKeyDown(e) {
    if (e.nativeEvent.isComposing) return;
    const move = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (move && flat.length) {
      e.preventDefault();
      setAt((current + move + flat.length) % flat.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(flat[current]);
    } else if (e.key === 'ArrowRight' && e.currentTarget.selectionStart === query.length && flat[current] && !mode && nextSteps(flat[current]).length) {
      e.preventDefault();
      more(flat[current]);
    } else if (e.key === 'Backspace' && !query && (mode || only)) back();
    else if (e.key === 'Tab') e.preventDefault(); // everything is reached with the arrows
  }

  let n = -1;
  return createPortal(
    <div className="overlay paletteOverlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="templateModal palette" role="dialog" aria-modal="true" aria-label="Search and quick commands">
        <div className="paletteTop">
          {mode || only ? (
            <button type="button" className="icon" aria-label="Back" onClick={back}>
              <ArrowLeft size={17} />
            </button>
          ) : (
            <Search size={17} aria-hidden="true" />
          )}
          <input
            ref={input}
            role="combobox"
            aria-expanded="true"
            aria-controls={id}
            aria-autocomplete="list"
            aria-activedescendant={flat.length ? `${id}-${current}` : undefined}
            aria-label="Search everything"
            placeholder={mode === 'prompt' ? 'Find a prompt…' : mode ? 'Choose what to do' : 'Find a creator, brand, deal, note… or do something'}
            autoComplete="off"
            spellCheck="false"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
          />
          <button type="button" className="paletteClose" onClick={onClose}>
            Close
          </button>
        </div>
        <div ref={listBox} className="paletteList" id={id} role="listbox" aria-label="Results">
          {groups.map((g) => (
            <div key={g.kind} role="group" aria-label={g.label}>
              <div className="paletteGroup">
                <span>{g.label}</span>
                {!mode && !only && g.total > g.items.length && (
                  <button type="button" tabIndex={-1} onClick={() => setOnly(g.kind)}>
                    Show all {g.total}
                  </button>
                )}
              </div>
              {g.items.map((entry) => {
                n += 1;
                const i = n;
                const Icon = ICONS[entry.kind];
                const canDo = !mode && nextSteps(entry).length > 0;
                return (
                  <div key={entry.key} id={`${id}-${i}`} role="option" aria-selected={i === current} className="paletteItem" onMouseMove={() => i !== at && setAt(i)} onClick={() => choose(entry)}>
                    <Icon size={16} aria-hidden="true" />
                    <span>
                      <b>{entry.title}</b>
                      {entry.sub && <small>{entry.sub}</small>}
                    </span>
                    {g.kind === 'recent' && <em>{KINDS[entry.kind]}</em>}
                    {canDo && (
                      <button
                        type="button"
                        tabIndex={-1}
                        className="icon"
                        aria-label={`More for ${entry.title}`}
                        title="More (right arrow)"
                        onClick={(e) => {
                          e.stopPropagation();
                          more(entry);
                        }}
                      >
                        <ChevronRight size={15} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
          {!flat.length && (
            <p className="paletteNone" role="status">
              Nothing matches “{query.trim()}”. Private notes and commissions aren’t searched.
            </p>
          )}
        </div>
        <div className="paletteFoot" aria-hidden="true">
          <span>↑↓ move</span>
          <span>Enter opens</span>
          <span>→ more</span>
          <span>Esc closes</span>
        </div>
      </section>
    </div>,
    document.body,
  );
}
