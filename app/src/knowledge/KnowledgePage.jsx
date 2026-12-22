// Knowledge Base: rules, guidance and notes, always saying whether it's the company's word or Isabelle's.
import { useRef, useState } from 'react';
import { BookOpen, FileUp, Search, Star } from 'lucide-react';
import { sectionsOf } from './context.js';
import { plain } from '../crm/model.js';
import { Chips, attempt } from '../daily/parts.jsx';
import { aboutText } from '../daily/model.js';
import { plural } from '../data.js';
import { Badge, Empty } from '../talent/parts.jsx';
import { ask, shortDate } from '../ui.jsx';
import { packProblem } from './pack.js';
import { CONFLICT, KNOWLEDGE_CATEGORIES, MANAGEMENT, OFFICIAL, entryText, needsReview, snippet, starterEntries, tagsOf } from './model.js';

const VIEWS = [
  ['all', 'Everything', (e) => e.kind !== CONFLICT],
  ['quick', 'Quick reference', (e) => e.quick],
  ['official', 'Official policies', (e) => e.kind === OFFICIAL],
  ['mine', 'My notes', (e) => e.kind === 'My notes'],
  ['advice', 'Recommendations', (e) => e.kind === 'Recommendation'],
  ['favorites', 'Favorites', (e) => e.favorite],
  ['confirm', 'Needs verification', (e) => e.kind === CONFLICT || e.basis === MANAGEMENT],
  ['review', 'To review', (e) => needsReview(e)],
];

/** The questions to ask, from "Suggested clarification" of each entry. */
const questionsFor = (list) =>
  list
    .map((e) => sectionsOf(e.content)['Suggested clarification'])
    .filter(Boolean)
    .map((text, i) => `${i + 1}. ${text}`)
    .join('\n');

export default function KnowledgePage({ crm, data, notify, copy, onOpen, onSaved }) {
  const input = useRef(null);
  /** A prepared knowledge file: says what it would add, and never touches what's already here. */
  async function addFile(file) {
    let content;
    try {
      content = JSON.parse(await file.text());
    } catch {
      return notify('That file couldn’t be read. It has to be a knowledge file (.json).');
    }
    const problem = packProblem(content);
    if (problem) return notify(problem, 8000);
    const say = [['entries', 'entry', 'entries'], ['documents', 'link'], ['templates', 'email template'], ['prompts', 'prompt'], ['workflows', 'workflow'], ['promptVersions', 'new prompt version']].filter(([key]) => content[key]?.length).map(([key, one, many]) => plural(content[key].length, one, many));
    const answer = await ask({ title: `Add “${content.title || file.name}”?`, body: <p>It has {say.join(', ')}. What you already have stays as it is, and nothing is added twice.</p>, actions: [{ value: 'yes', label: 'Add it', tone: 'primary' }] });
    if (!answer) return null;
    return attempt(crm.addPack(content).then(async (done) => (await onSaved(), done)), notify, (n) => `${plural(Object.values(n).reduce((a, b) => a + b, 0), 'thing')} added`);
  }
  const [view, setView] = useState('all');
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const found = crm.knowledge.filter((e) => (!category || e.category === category) && (!query || plain(query).split(/\s+/).every((word) => entryText(e, data).includes(word))));
  const shown = found.filter(VIEWS.find(([id]) => id === view)[2]).sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.title.localeCompare(b.title));
  const used = KNOWLEDGE_CATEGORIES.filter((c) => crm.knowledge.some((e) => e.category === c));
  return (
    <>
      <div className="toolbar panel talentTools">
        <div className="search">
          <Search size={17} />
          <input aria-label="Search the knowledge base" placeholder="Search rules, notes, links…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {used.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <button type="button" title="Add a knowledge file from this computer" onClick={() => input.current.click()}>
          <FileUp size={15} /> Add a file
        </button>
        <input
          ref={input}
          type="file"
          hidden
          accept=".json"
          aria-label="Knowledge file"
          onChange={(e) => {
            if (e.target.files[0]) addFile(e.target.files[0]);
            e.target.value = '';
          }}
        />
      </div>
      <Chips label="Which entries" value={view} options={VIEWS.map(([id, label, test]) => [id, label, found.filter(test).length])} onChange={setView} />
      {view === 'confirm' && shown.length > 0 && (
        <div className="dayHead">
          <p className="help">Two sources that don’t say the same, or something the handbook doesn’t settle. Nothing in your rules, rates or calculations changed: you decide.</p>
          <button type="button" onClick={() => copy(questionsFor(shown), 'Questions copied. Check them and ask your manager yourself.')}>
            Copy the questions
          </button>
        </div>
      )}
      {!shown.length ? (
        <section className="panel">
          <Empty icon={BookOpen} title={crm.knowledge.length ? 'Nothing here' : 'Nothing written down yet'}>
            <p>{crm.knowledge.length ? 'Try another search, category or view.' : 'Keep the rules you look up often, meeting notes and what you’ve learned.'}</p>
            {!crm.knowledge.length && (
              <button type="button" onClick={() => attempt(crm.addEntries(starterEntries()), notify, (n) => `${plural(n, 'entry', 'entries')} added as your notes. Check them and edit what you need.`)}>
                Start with three rules this workspace already uses
              </button>
            )}
          </Empty>
        </section>
      ) : (
        <div className="noteGrid">
          {shown.map((e) => (
            <article className={`panel noteCard${e.kind === OFFICIAL ? ' official' : ''}`} key={e.id}>
              <div className="noteTop">
                <span>{e.category}</span>
                <button
                  type="button"
                  className={`icon star${e.favorite ? ' on' : ''}`}
                  aria-pressed={e.favorite}
                  aria-label={`Favorite: ${e.title}`}
                  onClick={() => attempt(crm.patchEntry(e.id, { favorite: !e.favorite }), notify)}
                >
                  <Star size={15} fill={e.favorite ? 'currentColor' : 'none'} />
                </button>
              </div>
              <button type="button" className="noteMain" onClick={() => onOpen('entry', e)}>
                <h2>{e.title}</h2>
                {e.content && <p>{snippet(e.content.replace(/^#+ .*$/gm, ''))}</p>}
                {aboutText(e, data) && <small>{aboutText(e, data)}</small>}
              </button>
              <div className="noteFoot">
                <Badge value={e.basis || e.kind} />
                {e.internal && <small>Internal</small>}
                <Badge value={needsReview(e) ? 'To review' : e.status} />
                <small>{shortDate(e.updatedAt)}</small>
              </div>
              {tagsOf(e).length > 0 && (
                <div className="chipRow">
                  {tagsOf(e).map((tag) => (
                    <button type="button" key={tag} className="tagButton" onClick={() => setQuery(tag)}>
                      {tag}
                    </button>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </>
  );
}
