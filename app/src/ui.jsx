// Shared pieces for windows, menus and questions. Windows opened from here can sit on top of each other:
// Escape and clicks outside only ever close the one in front.
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal, X } from 'lucide-react';

const open = []; // what's open, the front one last

/** Escape closes only the thing in front (and never reaches what's underneath). */
export function useEscape(onEscape) {
  const latest = useRef(onEscape);
  latest.current = onEscape;
  useEffect(() => {
    const me = {};
    open.push(me);
    const onKey = (e) => {
      if (e.key !== 'Escape' || open.at(-1) !== me) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      latest.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      open.splice(open.indexOf(me), 1);
      window.removeEventListener('keydown', onKey, true);
    };
  }, []);
}

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled):not([hidden]), select:not(:disabled), textarea:not(:disabled), summary, [tabindex="0"]';

/** A window over the page. `footer` stays in view while the content scrolls. */
export function Window({ title, eyebrow, onClose, className = '', headActions, footer, children }) {
  const box = useRef(null);
  const pressedOutside = useRef(false);
  const titleId = useId();
  useEscape(onClose);

  useEffect(() => {
    const before = document.activeElement;
    if (!box.current.contains(document.activeElement)) box.current.focus({ preventScroll: true });
    return () => before?.isConnected && before.focus?.({ preventScroll: true });
  }, []);

  /** Tab stays inside the window. */
  function keepFocus(e) {
    if (e.key !== 'Tab') return;
    const items = [...box.current.querySelectorAll(FOCUSABLE)].filter((item) => item.offsetParent !== null);
    if (!items.length) return;
    const [first, last] = [items[0], items.at(-1)];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  return createPortal(
    <div
      className="overlay"
      // Selecting text and letting go outside the window must not close it.
      onMouseDown={(e) => (pressedOutside.current = e.target === e.currentTarget)}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget && pressedOutside.current) onClose();
      }}
    >
      <section ref={box} className={`templateModal window ${className}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} onKeyDown={keepFocus}>
        <div className="drawerHead">
          <div className="windowTitle">
            {eyebrow && <span className="eyebrow">{eyebrow}</span>}
            <h2 id={titleId}>{title}</h2>
          </div>
          <div className="windowActions">
            {headActions}
            <button type="button" className="icon" aria-label="Close" onClick={onClose}>
              <X />
            </button>
          </div>
        </div>
        <div className="windowBody">{children}</div>
        {footer && <div className="drawerFoot">{footer}</div>}
      </section>
    </div>,
    document.body,
  );
}

// ---- questions ----

let showQuestion = null;
/**
 * Asks something and waits: ask({ title, body, actions: [{ value, label, tone }] }) → the chosen value, or null.
 * tone: 'primary' | 'danger'. Cancel is always there.
 */
export const ask = (question) => new Promise((resolve) => (showQuestion ? showQuestion({ ...question, resolve }) : resolve(null)));

export function QuestionHost() {
  const [question, setQuestion] = useState(null);
  const current = useRef(null);
  useEffect(() => {
    showQuestion = (next) => {
      current.current?.resolve(null);
      current.current = next;
      setQuestion(next);
    };
    return () => {
      current.current?.resolve(null);
      showQuestion = null;
    };
  }, []);
  if (!question) return null;
  const answer = (value) => {
    current.current = null;
    setQuestion(null);
    question.resolve(value);
  };
  return (
    <Window title={question.title} className="question" onClose={() => answer(null)}>
      <div className="questionBody">{question.body}</div>
      <div className="questionActions">
        <button type="button" onClick={() => answer(null)}>
          {question.cancel || 'Cancel'}
        </button>
        {question.actions.map(({ value, label, tone }, i) => (
          <button type="button" key={value} className={tone || ''} autoFocus={i === question.actions.length - 1 && tone !== 'danger'} onClick={() => answer(value)}>
            {label}
          </button>
        ))}
      </div>
    </Window>
  );
}

// ---- menus ----

/** A "more actions" button. items: [{ label, icon, onSelect, danger } | false]. */
export function ActionMenu({ label = 'More actions', items, children, className = 'icon' }) {
  const button = useRef(null);
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <button ref={button} type="button" className={className} aria-haspopup="menu" aria-expanded={isOpen} aria-label={children ? undefined : label} title={children ? undefined : label} onClick={() => setOpen(true)}>
        {children || <MoreHorizontal size={17} />}
      </button>
      {isOpen && <MenuList label={label} anchor={button} items={items.filter(Boolean)} onClose={() => setOpen(false)} />}
    </>
  );
}

function MenuList({ label, anchor, items, onClose }) {
  const box = useRef(null);
  const [place, setPlace] = useState({ visibility: 'hidden' });
  useEscape(onClose);
  useLayoutEffect(() => {
    const a = anchor.current.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = box.current;
    const below = a.bottom + 6 + height <= window.innerHeight - 8;
    setPlace({
      left: Math.min(Math.max(8, a.right - width), Math.max(8, window.innerWidth - width - 8)),
      top: Math.max(8, below ? a.bottom + 6 : a.top - height - 6),
    });
    box.current.querySelector('button')?.focus({ preventScroll: true });
    const button = anchor.current;
    return () => button.isConnected && document.activeElement === document.body && button.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const onScroll = (e) => !box.current?.contains(e.target) && onClose();
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onClose);
    };
  }, []);
  function onKeyDown(e) {
    if (e.key === 'Tab') return onClose();
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step) return undefined;
    e.preventDefault();
    const buttons = [...box.current.querySelectorAll('button')];
    return buttons[(buttons.indexOf(document.activeElement) + step + buttons.length) % buttons.length].focus();
  }
  return createPortal(
    <div
      className="menuCatcher"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div ref={box} className="menuList" role="menu" aria-label={label} style={place} onKeyDown={onKeyDown}>
        {items.map(({ label: text, icon: Icon, onSelect, danger }) => (
          <button
            type="button"
            role="menuitem"
            key={text}
            className={danger ? 'danger' : ''}
            onClick={(e) => {
              e.stopPropagation();
              onClose();
              onSelect();
            }}
          >
            {Icon && <Icon size={15} />}
            {text}
          </button>
        ))}
      </div>
    </div>,
    document.body,
  );
}

/** Two or three choices side by side: options [[value, label, Icon?]]. */
export const Segmented = ({ label, value, options, onChange }) => (
  <div className="segmented" role="group" aria-label={label}>
    {options.map(([id, text, Icon]) => (
      <button type="button" key={id} aria-pressed={value === id} title={text} onClick={() => onChange(id)}>
        {Icon && <Icon size={14} />}
        <span>{text}</span>
      </button>
    ))}
  </div>
);

/** A box that saves by itself: shortly after you stop typing, when you leave it, and when it closes. */
export function AutoSaveField({ label, value, onSave, rows = 2, placeholder }) {
  const [text, setText] = useState(value);
  const state = useRef({ text: value, saved: value, timer: 0 });
  const save = useRef(null);
  save.current = () => {
    clearTimeout(state.current.timer);
    if (state.current.text === state.current.saved) return;
    state.current.saved = state.current.text;
    onSave(state.current.text);
  };
  useEffect(() => {
    const leave = () => save.current();
    window.addEventListener('pagehide', leave);
    return () => {
      window.removeEventListener('pagehide', leave);
      leave();
    };
  }, []);
  // Newer text from another window, as long as nothing is being typed here.
  useEffect(() => {
    if (state.current.text !== state.current.saved || value === state.current.saved) return;
    state.current.text = value;
    state.current.saved = value;
    setText(value);
  }, [value]);
  return (
    <label>
      {label}
      <textarea
        rows={rows}
        value={text}
        placeholder={placeholder}
        onBlur={() => save.current()}
        onChange={(e) => {
          setText(e.target.value);
          state.current.text = e.target.value;
          clearTimeout(state.current.timer);
          state.current.timer = setTimeout(() => save.current(), 700);
        }}
      />
    </label>
  );
}

export function download(text, name, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export { shortDate, shortDay } from './data.js';
