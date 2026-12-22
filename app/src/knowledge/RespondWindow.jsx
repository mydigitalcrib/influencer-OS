// The window for "Prepare AI Response": choose the records, paste the conversation, pick the guidance and copy the prompt.
import { useMemo, useState } from 'react';
import { Check, Copy, TriangleAlert } from 'lucide-react';
import { gateFor } from '../corporate/model.js';
import { GateNotice } from '../corporate/parts.jsx';
import { dealTitle, findBrand } from '../crm/model.js';
import { CreatorSelect } from '../crm/parts.jsx';
import { Window } from '../ui.jsx';
import { GuidancePicker, firstChoice } from './Guidance.jsx';
import { buildContext } from './context.js';
import { SCENARIOS, responsePrompt } from './respond.js';

export default function RespondWindow({ record, crm, creators, copy, onOpen, onClose }) {
  const given = crm.deals.find((d) => d.id === record.dealId);
  const [scenario, setScenario] = useState(record.scenario || (given ? 'negotiate' : 'inbound'));
  const [creatorId, setCreatorId] = useState(record.creatorId || given?.creatorId || '');
  const [brandName, setBrandName] = useState(record.brandName || given?.brandName || '');
  const [dealId, setDealId] = useState(given?.id || '');
  const [threadId, setThreadId] = useState(record.threadId || '');
  const [conversation, setConversation] = useState(() => textOf(crm.threads.find((t) => t.id === record.threadId)));
  const [goal, setGoal] = useState(record.goal || '');
  const [rates, setRates] = useState(false);
  const [guidance, setGuidance] = useState(() => firstChoice(crm.knowledge, SCENARIOS.find(([id]) => id === scenario)[2]));
  const [copied, setCopied] = useState(false);
  const creator = creators.find((c) => c.id === creatorId);
  const deal = crm.deals.find((d) => d.id === dealId);
  const context = useMemo(() => buildContext(guidance.ids.map((id) => crm.knowledge.find((e) => e.id === id)).filter(Boolean), { ...guidance, documents: crm.documents }), [guidance, crm.knowledge, crm.documents]);
  const result = responsePrompt({ scenario, creator, brand: findBrand(brandName, crm.brands), brandName, deal, conversation, goal, context, rates, settings: crm.settings });
  const held = scenario === 'recruit' && creator && !gateFor(creator, crm.settings).open;
  const edit = (set) => (value) => {
    set(value);
    setCopied(false);
  };
  const deals = crm.deals.filter((d) => (!creatorId || d.creatorId === creatorId) && (!brandName.trim() || d.brandName.toLowerCase() === brandName.trim().toLowerCase()));
  return (
    <Window
      className="wide personalizePrompt"
      eyebrow="PREPARE AN AI RESPONSE"
      title={SCENARIOS.find(([id]) => id === scenario)[1]}
      onClose={onClose}
      footer={
        <>
          <span className={`copyStatus${conversation.trim() ? '' : ' warn'}`} role="status">
            {conversation.trim() ? <Check size={14} /> : <TriangleAlert size={14} />}
            {conversation.trim() ? 'Ready to copy' : 'Paste the conversation first'}
            {(rates || guidance.internal) && <b> · Holds private details</b>}
          </span>
          <button type="button" onClick={onClose}>
            {copied ? 'Done' : 'Cancel'}
          </button>
          <button type="button" className="primary" disabled={held} onClick={async () => setCopied(!!(await copy(result.text, 'Prompt copied. Paste it in Claude or ChatGPT.')))}>
            {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Copied' : 'Copy prompt'}
          </button>
        </>
      }
    >
      <div className="twoPanes">
        <div className="pane">
          <div className="formgrid">
            <label className="full">
              What do you need?
              <select
                value={scenario}
                onChange={(e) => {
                  setScenario(e.target.value);
                  setGuidance((g) => ({ ...firstChoice(crm.knowledge, SCENARIOS.find(([id]) => id === e.target.value)[2], g.size), internal: g.internal }));
                  setCopied(false);
                }}
              >
                {SCENARIOS.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <CreatorSelect value={creatorId} creators={creators} onChange={(id) => { setCreatorId(id); if (deal && deal.creatorId !== id) setDealId(''); setRates(false); setCopied(false); }} />
            <label>
              Brand or agency
              <input list="respond-brands" value={brandName} onChange={(e) => { setBrandName(e.target.value); if (deal && deal.brandName !== e.target.value) setDealId(''); setCopied(false); }} />
              <datalist id="respond-brands">
                {crm.brands.map((b) => (
                  <option key={b.id} value={b.name} />
                ))}
              </datalist>
            </label>
            <label>
              Deal
              <select value={dealId} onChange={(e) => { const d = crm.deals.find((x) => x.id === e.target.value); setDealId(e.target.value); if (d) { setCreatorId(d.creatorId); setBrandName(d.brandName); } setRates(false); setCopied(false); }}>
                <option value="">No deal</option>
                {deals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {dealTitle(d)} · {d.stage}
                  </option>
                ))}
              </select>
            </label>
            {crm.threads.length > 0 && (
              <label>
                Saved email
                <select value={threadId} onChange={(e) => { setThreadId(e.target.value); if (e.target.value) edit(setConversation)(textOf(crm.threads.find((t) => t.id === e.target.value))); }}>
                  <option value="">None, I’ll paste it</option>
                  {crm.threads.filter((t) => !t.archived).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.subject || t.sender || 'No subject'}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="full">
              The conversation
              <textarea rows={7} value={conversation} placeholder="Paste the emails here. They stay in this window and aren’t saved." onChange={(e) => edit(setConversation)(e.target.value)} />
            </label>
            <label className="full">
              What do you want to achieve?
              <input value={goal} placeholder="Optional: raise the fee, buy time, say no nicely…" onChange={(e) => edit(setGoal)(e.target.value)} />
            </label>
            {deal && (
              <label className="checkRow full">
                <input type="checkbox" checked={rates} onChange={(e) => edit(setRates)(e.target.checked)} />
                Include my minimum and approved rates, for the internal analysis only
              </label>
            )}
          </div>
          {scenario === 'recruit' && creator && <GateNotice creator={creator} settings={crm.settings} onCheck={() => onOpen('verify', creator)} />}
          {result.missing.length > 0 && <p className="warnText">Not saved yet: {result.missing.join(', ')}. The prompt says so.</p>}
          <h3>Company guidance</h3>
          <GuidancePicker entries={crm.knowledge} value={guidance} onChange={edit(setGuidance)} />
        </div>
        <div className="pane previewPane">
          <div className="paneHead">
            <b>Exactly what will be copied</b>
            <small>{result.text.length.toLocaleString('en-US')} characters</small>
          </div>
          {held ? <p className="help">Off until this creator is cleared in Orvane OS.</p> : <pre className="promptPreview" tabIndex={0} aria-label="Prompt">{result.text}</pre>}
        </div>
      </div>
    </Window>
  );
}

/** Only what was saved of an email: this app never holds the whole conversation. */
const textOf = (t) => (t ? [t.subject && `Subject: ${t.subject}`, t.sender && `From: ${t.sender}`, t.summary].filter(Boolean).join('\n') : '');
