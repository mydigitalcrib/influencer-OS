import { useMemo, useState } from 'react';
import { Check, Copy, Download, Search } from 'lucide-react';
import { corporateValues, gateFor, isRecruitment } from '../corporate/model.js';
import { plural } from '../data.js';
import { firstChoice } from '../knowledge/Guidance.jsx';
import { buildContext, topicsOf } from '../knowledge/context.js';
import { ActionMenu, Window, ask, download } from '../ui.jsx';
import { PrivateTag, VariableInput } from './fields.jsx';
import { fileNameFor } from './model.js';
import { creatorValues, describeVariable, detectVariables, fillTemplate, missingVariables, resolveVariables } from './variables.js';

const fullName = (c) => [c.firstName, c.lastName].filter(Boolean).join(' ') || 'Unnamed creator';

/** One personalized prompt per chosen creator, to copy or download. Nothing is sent anywhere. */
export default function BulkGenerate({ prompt, crm, creators: everyone, brands, savedVariables, copy, onCopied, onClose }) {
  // Recruiting: only people already cleared in the company's Orvane OS can be chosen.
  const recruiting = isRecruitment(prompt);
  const creators = useMemo(() => (recruiting ? everyone.filter((c) => gateFor(c, crm.settings).open) : everyone), [recruiting, everyone, crm.settings]);
  const heldBack = everyone.length - creators.length;
  const [chosen, setChosen] = useState([]);
  const [query, setQuery] = useState('');
  const [shared, setShared] = useState({});
  const [included, setIncluded] = useState({});
  const [copiedId, setCopiedId] = useState('');

  const names = useMemo(() => detectVariables(prompt.body), [prompt.body]);
  const info = useMemo(() => Object.fromEntries(names.map((name) => [name, describeVariable(name, { prompt, saved: savedVariables })])), [names, prompt, savedVariables]);
  const fromProfile = useMemo(() => new Set([...Object.keys(creatorValues({})), ...Object.keys(corporateValues({}, {}))]), []);
  const sorted = useMemo(() => [...creators].sort((a, b) => fullName(a).localeCompare(fullName(b))), [creators]);
  const shown = sorted.filter((c) => [fullName(c), c.niche].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const guidance = useMemo(() => {
    const first = firstChoice(crm.knowledge, topicsOf(prompt));
    return buildContext(first.ids.map((id) => crm.knowledge.find((e) => e.id === id)).filter(Boolean), { ...first, size: 'compact', documents: crm.documents }).values;
  }, [crm.knowledge, crm.documents, prompt]);
  const defaults = resolveVariables(names, { prompt, saved: savedVariables, extra: guidance });
  const allowed = (name) => !info[name].sensitive || included[name];

  const results = sorted
    .filter((c) => chosen.includes(c.id))
    .map((creator) => {
      const resolved = resolveVariables(names, { prompt, creator, saved: savedVariables, extra: { ...guidance, ...corporateValues(creator, crm.settings) } });
      const values = Object.fromEntries(names.filter(allowed).map((name) => [name, (fromProfile.has(name) ? undefined : shared[name]) ?? resolved[name]?.value ?? '']));
      return { id: creator.id, name: fullName(creator), text: fillTemplate(prompt.body, values), missing: missingVariables(prompt.body, values) };
    });
  const incomplete = results.filter((item) => item.missing.length);

  const toggle = (id) => setChosen((all) => (all.includes(id) ? all.filter((item) => item !== id) : [...all, id]));
  const allShown = shown.length > 0 && shown.every((c) => chosen.includes(c.id));

  async function confirmBlanks(list) {
    const withBlanks = list.filter((item) => item.missing.length);
    if (!withBlanks.length) return true;
    const labels = [...new Set(withBlanks.flatMap((item) => item.missing))].map((name) => info[name].label);
    return (
      (await ask({
        title: `${plural(withBlanks.length, 'prompt')} with blanks`,
        body: <p>Still missing: {labels.join(', ')}. They stay in the text as placeholders.</p>,
        cancel: 'Keep editing',
        actions: [{ value: 'go', label: 'Continue anyway' }],
      })) === 'go'
    );
  }

  const joined = () => results.map((item) => `===== ${item.name} =====\n\n${item.text}`).join('\n\n\n');
  async function copyOne(item) {
    if ((await confirmBlanks([item])) && (await copy(item.text, `Prompt for ${item.name} copied`))) {
      setCopiedId(item.id);
      onCopied?.(prompt);
    }
  }
  async function copyAll() {
    if ((await confirmBlanks(results)) && (await copy(joined(), `${plural(results.length, 'prompt')} copied`))) onCopied?.(prompt);
  }
  const save = (kind) => async () => {
    if (!(await confirmBlanks(results))) return;
    const name = `${fileNameFor(prompt.title)}-${results.length}-creators`;
    if (kind === 'txt') download(joined(), `${name}.txt`);
    if (kind === 'md') download(results.map((item) => `# ${item.name}\n\n${item.text}`).join('\n\n---\n\n'), `${name}.md`, 'text/markdown');
    if (kind === 'json')
      download(
        JSON.stringify({ app: 'influencer-os', format: 'generated-prompts', version: 1, prompt: prompt.title, generatedAt: new Date().toISOString(), results: results.map((item) => ({ creator: item.name, text: item.text, missing: item.missing })) }, null, 2),
        `${name}.json`,
        'application/json',
      );
    onCopied?.(prompt);
  };

  return (
    <Window
      className="wide"
      eyebrow="ONE PROMPT PER CREATOR"
      title={prompt.title}
      onClose={onClose}
      footer={
        <>
          <span className={`copyStatus${incomplete.length ? ' warn' : ''}`} role="status">
            {results.length ? `${plural(results.length, 'prompt')} ready${incomplete.length ? `, ${incomplete.length} with blanks` : ''}` : 'Choose at least one creator'}
          </span>
          {results.length > 0 && (
            <ActionMenu
              className=""
              label="Download"
              items={[
                { label: 'Text file (.txt)', onSelect: save('txt') },
                { label: 'Markdown (.md)', onSelect: save('md') },
                { label: 'JSON (.json)', onSelect: save('json') },
              ]}
            >
              <Download size={15} />
              Download
            </ActionMenu>
          )}
          <button type="button" className="primary" disabled={!results.length} onClick={copyAll}>
            <Copy size={16} />
            Copy all
          </button>
        </>
      }
    >
      <div className="twoPanes">
        <div className="pane">
          <div className="paneHead">
            <b>Creators</b>
            <button type="button" className="textButton" disabled={!shown.length} onClick={() => setChosen((all) => (allShown ? all.filter((id) => !shown.some((c) => c.id === id)) : [...new Set([...all, ...shown.map((c) => c.id)])]))}>
              {allShown ? 'Clear these' : `Select ${query ? 'these' : 'all'} (${shown.length})`}
            </button>
          </div>
          <div className="search">
            <Search size={16} />
            <input aria-label="Search creators" placeholder="Search by name or niche…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          {heldBack > 0 && <p className="warnText">{plural(heldBack, 'creator')} not shown: check them in Orvane OS first, in Creator Discovery.</p>}
          <div className="pickList">
            {shown.map((c) => (
              <label key={c.id} className="checkRow">
                <input type="checkbox" checked={chosen.includes(c.id)} onChange={() => toggle(c.id)} />
                <span>{fullName(c)}</span>
                <small>{c.niche}</small>
              </label>
            ))}
            {!shown.length && <p className="help">{heldBack && !creators.length ? 'Nobody is cleared to contact yet.' : creators.length ? 'No creators match that search.' : 'Add creators first, then come back to generate prompts for them.'}</p>}
          </div>
          <div className="variableList">
            {names
              .filter((name) => !fromProfile.has(name) || info[name].sensitive)
              .map((name) => {
                const item = info[name];
                const id = `shared-${name}`;
                return (
                  <div key={name} className="variableField">
                    <div className="variableHead">
                      <label htmlFor={id}>{item.label}</label>
                      {item.sensitive && <PrivateTag />}
                      <small>{fromProfile.has(name) ? 'From each profile' : 'Same for everyone'}</small>
                    </div>
                    {!fromProfile.has(name) && (
                      <VariableInput
                        id={id}
                        info={item}
                        brands={brands}
                        value={shared[name] ?? defaults[name]?.value ?? ''}
                        onChange={(value) => {
                          setShared((all) => ({ ...all, [name]: value }));
                          if (item.sensitive) setIncluded((all) => ({ ...all, [name]: !!value.trim() }));
                        }}
                      />
                    )}
                    {item.sensitive && (
                      <label className="checkRow">
                        <input
                          id={fromProfile.has(name) ? id : undefined}
                          type="checkbox"
                          checked={!!included[name]}
                          onChange={(e) => {
                            const { checked } = e.target;
                            setIncluded((all) => ({ ...all, [name]: checked }));
                          }}
                        />
                        Include this in every prompt
                      </label>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
        <div className="pane previewPane">
          <div className="paneHead">
            <b>Exactly what will be copied</b>
          </div>
          {!results.length && <p className="help">Each creator’s prompt appears here.</p>}
          {results.map((item) => (
            <details key={item.id} className="bulkResult" open={results.length === 1}>
              <summary>
                <b>{item.name}</b>
                {item.missing.length > 0 && <small className="warnText">Missing: {item.missing.map((name) => info[name].label).join(', ')}</small>}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    copyOne(item);
                  }}
                >
                  {copiedId === item.id ? <Check size={14} /> : <Copy size={14} />}
                  {copiedId === item.id ? 'Copied' : 'Copy'}
                </button>
              </summary>
              <pre className="promptPreview">{item.text}</pre>
            </details>
          ))}
        </div>
      </div>
    </Window>
  );
}
