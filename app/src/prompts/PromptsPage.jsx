import { useMemo, useState } from 'react';
import { Archive, ArchiveRestore, Copy, CopyPlus, FileDown, FileUp, LayoutGrid, List, Pencil, Pin, PinOff, Search, Settings2, Sparkles, Star, Trash2, Users, WandSparkles } from 'lucide-react';
import { plural, today } from '../data.js';
import { ActionMenu, Segmented, ask, shortDate } from '../ui.jsx';
import { SORTS, allCategories, allTags, categoryName, findPrompts, usageStats } from './model.js';

const SCOPES = [
  ['all', 'All prompts'],
  ['favorites', 'Favorites'],
  ['pinned', 'Pinned'],
  ['recent', 'Recently used'],
  ['archive', 'Archive'],
];
const NOTHING = {
  favorites: ['No favorites yet', 'Use the star on a prompt to keep it here.'],
  pinned: ['Nothing pinned yet', 'Pin a prompt from its “More actions” menu to keep it at the top.'],
  recent: ['Nothing used yet', 'Prompts you copy or personalize show up here.'],
  archive: ['The archive is empty', 'Archived prompts keep their history and can be restored any time.'],
};

/** The Prompt Library page. Windows (editor, personalize…) are opened through the on… functions. */
export default function PromptsPage({ lib, loading, prefs, onPrefs, notify, onEdit, onPersonalize, onBulk, onImport, onSettings, copyPrompt, exportPrompt }) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState('all');
  const [categoryId, setCategoryId] = useState('');
  const [tag, setTag] = useState('');
  const [tool, setTool] = useState('');
  const { prompts, promptCategories } = lib;
  const sort = prefs.promptSort;

  const filters = { query, scope, categoryId, tag, tool, sort, categories: promptCategories };
  const shown = findPrompts(prompts, filters);
  const filtering = !!(query.trim() || categoryId || tag || tool);
  const pinnedFirst = scope === 'all' && !filtering ? shown.filter((p) => p.pinned) : [];
  const rest = pinnedFirst.length ? shown.filter((p) => !p.pinned) : shown;

  const active = prompts.filter((p) => !p.archived);
  const usedCategories = useMemo(() => {
    const used = new Set(prompts.map((p) => p.categoryId));
    return allCategories(promptCategories).filter((category) => used.has(category.id));
  }, [prompts, promptCategories]);
  const tools = [...new Set(active.flatMap((p) => [p.tool, ...(p.altTools || [])]))].sort();
  const stats = usageStats(prompts, today());

  const clear = () => {
    setQuery('');
    setCategoryId('');
    setTag('');
    setTool('');
  };
  const run = (work, message) => async () => {
    try {
      await work();
      if (message) notify(message);
    } catch (err) {
      notify(err.message);
    }
  };
  async function remove(p) {
    const answer = await ask({
      title: `Delete “${p.title}” for good?`,
      body: <p>The prompt and all its earlier versions will be deleted. This can’t be undone, except by restoring a backup.</p>,
      actions: [{ value: 'yes', label: 'Delete for good', tone: 'danger' }],
    });
    if (answer) run(() => lib.deletePrompt(p.id), 'Prompt deleted')();
  }

  const menuFor = (p) => [
    { label: 'Edit', icon: Pencil, onSelect: () => onEdit(p) },
    { label: 'Duplicate', icon: CopyPlus, onSelect: run(() => lib.duplicatePrompt(p.id), 'Prompt duplicated') },
    { label: p.pinned ? 'Unpin' : 'Pin to top', icon: p.pinned ? PinOff : Pin, onSelect: run(() => lib.patchPrompt(p.id, { pinned: !p.pinned })) },
    { label: 'One prompt per creator', icon: Users, onSelect: () => onBulk(p) },
    { label: 'Export as text (.txt)', icon: FileDown, onSelect: () => exportPrompt(p, 'txt') },
    { label: 'Export as Markdown (.md)', icon: FileDown, onSelect: () => exportPrompt(p, 'md') },
    { label: 'Export as JSON (.json)', icon: FileDown, onSelect: () => exportPrompt(p, 'json') },
    p.archived
      ? { label: 'Restore from archive', icon: ArchiveRestore, onSelect: run(() => lib.patchPrompt(p.id, { archived: false }), 'Prompt restored') }
      : { label: 'Archive', icon: Archive, onSelect: run(() => lib.patchPrompt(p.id, { archived: true }), 'Prompt archived') },
    p.archived && { label: 'Delete for good', icon: Trash2, danger: true, onSelect: () => remove(p) },
  ];

  const star = (p) => (
    <button
      type="button"
      className={`icon star${p.favorite ? ' on' : ''}`}
      aria-pressed={p.favorite}
      aria-label={p.favorite ? `Remove ${p.title} from favorites` : `Add ${p.title} to favorites`}
      title={p.favorite ? 'Remove from favorites' : 'Add to favorites'}
      onClick={run(() => lib.patchPrompt(p.id, { favorite: !p.favorite }))}
    >
      <Star size={16} />
    </button>
  );
  const used = (p) => (p.lastUsedAt ? `Used ${shortDate(p.lastUsedAt)}` : 'Not used yet');

  const card = (p) => (
    <article key={p.id} className="panel promptCard">
      <div className="promptTop">
        <span className="toolBadge" data-tool={p.tool}>{p.tool}</span>
        {p.pinned && <Pin size={13} className="pinMark" aria-label="Pinned" />}
        {star(p)}
      </div>
      <h2>
        <button type="button" onClick={() => onEdit(p)}>
          {p.title}
        </button>
      </h2>
      <p>{p.description || 'No description yet.'}</p>
      <div className="promptTags">
        <button type="button" onClick={() => setCategoryId(p.categoryId)} title="Show this category">
          {categoryName(p.categoryId, promptCategories)}
        </button>
        {(p.tags || []).slice(0, 4).map((item) => (
          <button type="button" key={item} onClick={() => setTag(item)} title="Show this tag">
            #{item}
          </button>
        ))}
        {p.tags?.length > 4 && <small>+{p.tags.length - 4}</small>}
      </div>
      <small className="promptDates">
        {used(p)} · Edited {shortDate(p.updatedAt)}
      </small>
      <div className="promptActions">
        <button type="button" onClick={() => copyPrompt(p)}>
          <Copy size={14} />
          Copy
        </button>
        <button type="button" className="strong" onClick={() => onPersonalize(p)}>
          <WandSparkles size={14} />
          Personalize
        </button>
        <ActionMenu label={`More actions for ${p.title}`} items={menuFor(p)} />
      </div>
    </article>
  );
  const row = (p) => (
    <div key={p.id} className="promptRow">
      {star(p)}
      <button type="button" className="promptRowMain" onClick={() => onEdit(p)}>
        <b>
          {p.pinned && <Pin size={12} aria-label="Pinned" />} {p.title}
        </b>
        <small>
          {p.tool} · {categoryName(p.categoryId, promptCategories)} · {used(p)}
        </small>
      </button>
      <button type="button" className="icon" aria-label={`Copy ${p.title}`} title="Copy" onClick={() => copyPrompt(p)}>
        <Copy size={15} />
      </button>
      <button type="button" className="icon" aria-label={`Personalize ${p.title}`} title="Personalize" onClick={() => onPersonalize(p)}>
        <WandSparkles size={15} />
      </button>
      <ActionMenu label={`More actions for ${p.title}`} items={menuFor(p)} />
    </div>
  );
  const listOf = (items) => (prefs.promptView === 'list' ? <section className="panel promptRows">{items.map(row)}</section> : <div className="promptGrid">{items.map(card)}</div>);

  return (
    <>
      <section className="panel promptTools">
        <div className="toolbar">
          <div className="search">
            <Search size={17} />
            <input aria-label="Search prompts" placeholder="Search titles, text, tags…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <select aria-label="Category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">All categories</option>
            {usedCategories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <select aria-label="AI tool" value={tool} onChange={(e) => setTool(e.target.value)}>
            <option value="">All tools</option>
            {tools.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <select aria-label="Tag" value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="">All tags</option>
            {allTags(prompts).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <select aria-label="Sort by" value={sort} onChange={(e) => onPrefs({ promptSort: e.target.value })}>
            {SORTS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <Segmented
            label="View"
            value={prefs.promptView}
            onChange={(promptView) => onPrefs({ promptView })}
            options={[
              ['cards', 'Cards', LayoutGrid],
              ['list', 'List', List],
            ]}
          />
          <ActionMenu
            label="More library actions"
            items={[
              { label: 'Import prompts', icon: FileUp, onSelect: onImport },
              shown.length > 0 && { label: `Export ${plural(shown.length, 'prompt')} shown`, icon: FileDown, onSelect: () => exportPrompt(shown, 'json') },
              { label: 'Categories and variables', icon: Settings2, onSelect: onSettings },
            ]}
          />
        </div>
        <div className="filters">
          {SCOPES.map(([id, label]) => (
            <button key={id} type="button" className={scope === id ? 'chosen' : ''} aria-pressed={scope === id} onClick={() => setScope(id)}>
              {label}
            </button>
          ))}
        </div>
        <div className="resultcount">
          {plural(shown.length, 'prompt')}
          {filtering && (
            <button type="button" className="textButton" onClick={clear}>
              Clear filters
            </button>
          )}
          <span>
            {stats.total
              ? `Used ${plural(stats.week, 'time')} this week, ${stats.month} in 30 days${stats.top[0] ? ` · Most used: ${stats.top[0].title}` : ''}`
              : 'Copy or personalize a prompt to start your usage stats'}
          </span>
        </div>
      </section>

      {pinnedFirst.length > 0 && (
        <>
          <h3 className="listHeading">Pinned</h3>
          {listOf(pinnedFirst)}
          {rest.length > 0 && <h3 className="listHeading">All prompts</h3>}
        </>
      )}
      {rest.length > 0 && listOf(rest)}
      {!shown.length && !loading && (
        <section className="panel empty">
          <Sparkles size={28} />
          {filtering ? (
            <>
              <h3>No prompts match</h3>
              <p>Try other words, or clear the filters.</p>
              <button type="button" onClick={clear}>
                Clear filters
              </button>
            </>
          ) : scope !== 'all' ? (
            <>
              <h3>{NOTHING[scope][0]}</h3>
              <p>{NOTHING[scope][1]}</p>
              <button type="button" onClick={() => setScope('all')}>
                See all prompts
              </button>
            </>
          ) : (
            <>
              <h3>Your library is empty</h3>
              <p>Write your first prompt, or import the ones you already have.</p>
              <button type="button" onClick={() => onEdit(null)}>
                + New prompt
              </button>
            </>
          )}
        </section>
      )}
    </>
  );
}

