import { useMemo, useState } from 'react';
import { Check, Copy, TriangleAlert } from 'lucide-react';
import { brandValues, contactName, contactValues, dealTitle, dealValues, findBrand } from '../crm/model.js';
import { clarificationText, corporateValues, gateFor, isRecruitment, needsReview, OTHER, corporateOf } from '../corporate/model.js';
import { GateNotice } from '../corporate/parts.jsx';
import { updatesFor } from '../corporate/updates.js';
import { plural } from '../data.js';
import { GuidancePicker, firstChoice } from '../knowledge/Guidance.jsx';
import { KNOWLEDGE_VARIABLES, buildContext, topicsOf } from '../knowledge/context.js';
import { BrandWarnings } from '../talent/BrandsTab.jsx';
import EmailPreview from '../templates/EmailPreview.jsx';
import { writeEmail } from '../templates/links.js';
import { Window, ask } from '../ui.jsx';
import { PrivateTag, VariableInput } from './fields.jsx';
import { describeVariable, detectVariables, fillTemplate, missingVariables, resolveVariables, splitTemplate } from './variables.js';

const fullName = (c) => [c.firstName, c.lastName].filter(Boolean).join(' ');

/**
 * Fills in a prompt's variables and copies the result. An email template works too: { email: true, subject }. The saved prompt never changes.
 * start: { creatorId, brandName, contactId, brand, deal, extra, campaign } preselects records; brand and deal can be ones still being
 * edited; `campaign` holds a campaign's values, which win over its deal's. brands: the names to offer. crm: saved brands, contacts and deals. onCopied(prompt) runs after copying.
 */
export default function PersonalizePrompt({ prompt, start = {}, creators, brands, crm, savedVariables, copy, onCopied, onCheck, onClose }) {
  const [creatorId, setCreatorId] = useState(start.creatorId || '');
  const [brandName, setBrandName] = useState(start.brandName || '');
  const [contactId, setContactId] = useState(start.contactId || '');
  const [deal, setDeal] = useState(start.deal || null);
  const [typed, setTyped] = useState({}); // what you typed over the saved values
  const [included, setIncluded] = useState({}); // private variables you chose to include
  const [copied, setCopied] = useState(false);
  const asksGuidance = KNOWLEDGE_VARIABLES.some((name) => prompt.body.includes(name));
  const [guidance, setGuidance] = useState(() => (asksGuidance ? firstChoice(crm.knowledge, topicsOf(prompt)) : { ids: [], size: 'compact', internal: false }));

  const names = useMemo(() => detectVariables(`${prompt.subject || ''}\n${prompt.body}`), [prompt.subject, prompt.body]);
  const info = useMemo(() => Object.fromEntries(names.map((name) => [name, describeVariable(name, { prompt, saved: savedVariables })])), [names, prompt, savedVariables]);
  const sorted = useMemo(() => [...creators].sort((a, b) => fullName(a).localeCompare(fullName(b))), [creators]);
  const creator = creators.find((c) => c.id === creatorId);
  const uses = (group) => names.some((name) => info[name].group === group);
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const brand = start.brand && same(start.brand.name, brandName) ? start.brand : findBrand(brandName, crm.brands);
  const contacts = crm.contacts.filter((c) => c.id === contactId || (brand && c.brandId === brand.id));
  const deals = crm.deals.filter((d) => d.id === deal?.id || ((!creatorId || d.creatorId === creatorId) && brand && d.brandId === brand.id));
  // Only what belongs to the records on screen: another brand or creator brings its own details.
  const untouched = creatorId === (start.creatorId || '') && same(brandName, start.brandName || '');
  const context = useMemo(() => buildContext(guidance.ids.map((id) => crm.knowledge.find((e) => e.id === id)).filter(Boolean), { ...guidance, documents: crm.documents }), [guidance, crm.knowledge, crm.documents]);
  const pending = creator && names.includes('corporateUpdateRequired') ? updatesFor('creator', creator.id, { ...crm, creators }).filter((u) => u.open).map((u) => u.action) : [];
  const corporate = creator ? { ...corporateValues(creator, crm.settings), corporateUpdateRequired: pending.join('; ') || 'Nothing pending' } : {};
  const extra = { ...context.values, ...corporate, ...(untouched ? start.extra : {}), ...brandValues(brand), ...contactValues(contacts.find((c) => c.id === contactId)), ...dealValues(deal), ...(untouched && deal?.id === start.deal?.id ? start.campaign : {}) };

  const resolved = resolveVariables(names, { prompt, creator, brandName, saved: savedVariables, extra });
  const valueOf = (name) => typed[name] ?? resolved[name]?.value ?? '';
  const values = Object.fromEntries(names.filter((name) => !info[name].sensitive || included[name]).map((name) => [name, valueOf(name)]));
  const missing = missingVariables(`${prompt.subject || ''}\n${prompt.body}`, values);
  const privateIn = names.filter((name) => info[name].sensitive && included[name] && valueOf(name).trim());
  const result = [fillTemplate(prompt.body, values), !asksGuidance && !prompt.email && context.values.relevantKnowledge && `## Company guidance\nLines marked as company instruction are rules; the rest is advice. If something needs confirmation, say so.\n\n${context.values.relevantKnowledge}`].filter(Boolean).join('\n\n');
  const subject = fillTemplate(prompt.subject || '', values);

  // Recruiting someone waits until they're checked in the company's Orvane OS, also when their name was only typed.
  const who = creator || creators.find((c) => fullName(c) && same(fullName(c), valueOf('creatorName')));
  const held = !!who && isRecruitment(prompt) && !gateFor(who, crm.settings).open;

  /** Another creator: nothing typed or included for the last one carries over. */
  function chooseCreator(id) {
    setCreatorId(id);
    if (deal && deal.creatorId !== id) setDeal(null);
    setTyped((all) => Object.fromEntries(Object.entries(all).filter(([name]) => info[name].group !== 'Creator' && !info[name].sensitive)));
    setIncluded({});
    setCopied(false);
  }
  /** Another brand: its own contact, deal and details, and nothing private from the last one. */
  function chooseBrand(name) {
    const keep = (all) => Object.fromEntries(Object.entries(all).filter(([key]) => !['Brand', 'Deal'].includes(info[key].group)));
    if (!same(name, brandName)) setContactId('');
    if (deal && !same(deal.brandName, name)) setDeal(null);
    setBrandName(name);
    setTyped(keep);
    setIncluded(keep);
    setCopied(false);
  }
  function type(name, value) {
    if (name === 'brandName') return chooseBrand(value);
    setTyped((all) => ({ ...all, [name]: value }));
    if (info[name].sensitive) setIncluded((all) => ({ ...all, [name]: !!value.trim() })); // typing it in is choosing it
    return setCopied(false);
  }
  const reset = (name) => {
    setTyped(({ [name]: _, ...rest }) => rest);
    setCopied(false);
  };

  async function copyResult() {
    if (held) return;
    if (missing.length) {
      const answer = await ask({
        title: `${plural(missing.length, 'blank')} still to fill in`,
        body: (
          <>
            <p>{prompt.email ? 'These stay as {{blanks}} in the email. Fill them in before you send it:' : 'These stay in the text as placeholders, so the AI tool won’t have them:'}</p>
            <ul>
              {missing.map((name) => (
                <li key={name}>{info[name].label}</li>
              ))}
            </ul>
          </>
        ),
        cancel: 'Keep editing',
        actions: [{ value: 'copy', label: 'Copy anyway' }],
      });
      if (answer !== 'copy') return;
    }
    if (await copy(result, missing.length ? 'Copied, with some blanks left' : prompt.email ? 'Email copied. Paste it in Gmail and send it yourself.' : 'Personalized prompt copied', undefined, prompt.email ? writeEmail : undefined)) {
      setCopied(true);
      onCopied?.(prompt);
    }
  }

  return (
    <Window
      className="wide personalizePrompt"
      eyebrow={prompt.email ? 'FILL IN THE EMAIL' : 'PERSONALIZE PROMPT'}
      title={prompt.title}
      onClose={onClose}
      footer={
        <>
          <span className={`copyStatus${missing.length ? ' warn' : ''}`} role="status">
            {missing.length ? <TriangleAlert size={14} /> : <Check size={14} />}
            {missing.length ? `${plural(missing.length, 'blank')} left` : 'Everything is filled in'}
            {privateIn.length > 0 && <b> · Includes private details: {privateIn.map((name) => info[name].label).join(', ')}</b>}
          </span>
          <button type="button" onClick={onClose}>
            {copied ? 'Done' : 'Cancel'}
          </button>
          <button type="button" className="primary" disabled={held} onClick={copyResult}>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? 'Copied' : prompt.email ? 'Copy email' : 'Copy prompt'}
          </button>
        </>
      }
    >
      <div className="twoPanes">
        <div className="pane">
          {names.length > 0 && (
            <div className="formgrid recordPickers">
              <label>
                Creator
                <select value={creatorId} onChange={(e) => chooseCreator(e.target.value)}>
                  <option value="">{creators.length ? 'No creator chosen' : 'No creators saved yet'}</option>
                  {sorted.map((c) => (
                    <option key={c.id} value={c.id}>
                      {fullName(c) || 'Unnamed creator'}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Brand
                <input
                  list="personalize-brands"
                  value={brandName}
                  placeholder={brands.length ? 'Choose or type a brand' : 'Type a brand'}
                  onChange={(e) => chooseBrand(e.target.value)}
                />
                <datalist id="personalize-brands">
                  {brands.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </label>
              {contacts.length > 0 && names.some((name) => name.startsWith('contact')) && (
                <label>
                  Contact
                  <select
                    value={contactId}
                    onChange={(e) => {
                      setContactId(e.target.value);
                      setIncluded(({ contactEmail: _, ...rest }) => rest);
                      setCopied(false);
                    }}
                  >
                    <option value="">No contact chosen</option>
                    {contacts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {contactName(c)}
                        {c.doNotContact ? ' (do not contact)' : ''}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {deals.length > 0 && uses('Deal') && (
                <label>
                  Deal
                  <select
                    value={deal?.id || ''}
                    onChange={(e) => {
                      setDeal(deals.find((d) => d.id === e.target.value) || null);
                      setIncluded({});
                      setCopied(false);
                    }}
                  >
                    <option value="">No deal chosen</option>
                    {deals.map((d) => (
                      <option key={d.id} value={d.id}>
                        {dealTitle(d)} · {d.stage}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}
          {!names.length && <p className="help">There’s nothing to fill in here. It’s ready to copy as it is.</p>}
          {prompt.email && (prompt.approval || prompt.considerations) && <p className="help">{[prompt.considerations, prompt.approval && `Approval: ${prompt.approval}`].filter(Boolean).join(' ')}</p>}
          {creator && brandName.trim() && <BrandWarnings creator={creator} brand={brandName.trim()} />}
          {who && isRecruitment(prompt) && (
            <GateNotice creator={who} settings={crm.settings} onCheck={onCheck && (() => onCheck(who))}>
              {(corporateOf(who).state === OTHER || needsReview(who)) && (
                <button type="button" onClick={() => copy(clarificationText(who), 'Message copied. Check it and send it yourself on Slack.')}>
                  Copy a question for the team
                </button>
              )}
            </GateNotice>
          )}
          {!prompt.email && crm.knowledge.length > 0 && (
            <details className="moreDetails" open={asksGuidance}>
              <summary>Company guidance{guidance.ids.length > 0 && ` (${guidance.ids.length})`}</summary>
              <GuidancePicker
                entries={crm.knowledge}
                value={guidance}
                note={asksGuidance ? '' : 'Optional: it goes at the end of the prompt.'}
                onChange={(next) => {
                  setGuidance(next);
                  setCopied(false);
                }}
              />
            </details>
          )}
          <div className="variableList">
            {names.filter((name) => !KNOWLEDGE_VARIABLES.includes(name) || missing.includes(name)).map((name) => {
              const item = info[name];
              const value = valueOf(name);
              const isMissing = missing.includes(name);
              const id = `variable-${name}`;
              return (
                <div key={name} className={`variableField${isMissing ? ' missing' : ''}`}>
                  <div className="variableHead">
                    <label htmlFor={id}>{item.label}</label>
                    {item.sensitive && <PrivateTag />}
                    <small>
                      {item.sensitive && value.trim() && !included[name] ? (
                        'Left out'
                      ) : typed[name] !== undefined ? (
                        resolved[name] && typed[name] !== resolved[name].value ? (
                          <button type="button" onClick={() => reset(name)}>
                            Use saved value
                          </button>
                        ) : (
                          'Typed by you'
                        )
                      ) : (
                        resolved[name]?.source || 'Missing'
                      )}
                    </small>
                  </div>
                  <VariableInput id={id} info={item} value={value} brands={brands} creators={sorted.map(fullName)} onChange={(next) => type(name, next)} placeholder="Type it here" />
                  {item.sensitive && value.trim() && (
                    <label className="checkRow">
                      <input
                        type="checkbox"
                        checked={!!included[name]}
                        onChange={(e) => {
                          const { checked } = e.target;
                          setIncluded((all) => ({ ...all, [name]: checked }));
                          setCopied(false);
                        }}
                      />
                      Include this in the copied {prompt.email ? 'email' : 'prompt'}
                    </label>
                  )}
                  {item.help && <small className="help">{item.help}</small>}
                </div>
              );
            })}
          </div>
        </div>
        <div className="pane previewPane">
          <div className="paneHead">
            <b>Exactly what will be copied</b>
            <small>{result.length.toLocaleString('en-US')} characters</small>
          </div>
          {subject && !held && (
            <p className="mailSubject">
              <span>
                <small>Subject</small>
                {subject}
              </span>
              <button type="button" onClick={() => copy(subject, 'Subject copied')}>
                <Copy size={14} /> Copy subject
              </button>
            </p>
          )}
          {held ? (
            <p className="help">Off until this creator is cleared in Orvane OS. Nothing to copy yet.</p>
          ) : (
          <pre className="promptPreview" tabIndex={0} aria-label={prompt.email ? 'Completed email' : 'Completed prompt'}>
            {prompt.email ? <EmailPreview text={prompt.body} values={values} info={info} /> : splitTemplate(prompt.body, values).map((piece, i) =>
              piece.text !== undefined ? (
                piece.text
              ) : piece.value !== undefined ? (
                <mark key={i} className={info[piece.name].sensitive ? 'private' : 'filled'}>
                  {piece.value}
                </mark>
              ) : (
                <mark key={i} className="blank">
                  {piece.raw}
                </mark>
              ),
            )}
            {result.slice(fillTemplate(prompt.body, values).length)}
          </pre>
          )}
        </div>
      </div>
    </Window>
  );
}
