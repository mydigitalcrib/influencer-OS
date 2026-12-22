// Money settings: commission rules, the chance of each deal stage, and currencies with typed exchange rates.
import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { DEAL_STAGES, reached } from '../crm/model.js';
import { Tabs } from '../crm/parts.jsx';
import { plural, today } from '../data.js';
import { fullName, known } from '../talent/model.js';
import { Field, RecordWindow } from '../talent/parts.jsx';
import { EARN_WHEN, EMPTY_TERMS, currencyList, financeSettings } from './model.js';
import { TermsFields } from './parts.jsx';

const OPEN_STAGES = DEAL_STAGES.filter((stage) => !['Lost', 'Cancelled'].includes(stage) && !reached({ stage }, 'Contract signed'));
const codes = (text) => [...new Set(text.toUpperCase().split(/[\s,;]+/).filter(Boolean))];

export default function FinanceSettings({ crm, creators, startTab = 'rules', notify, onClose }) {
  const [tab, setTab] = useState(startTab);
  const saved = financeSettings(crm.settings);
  async function save({ id, currencyText, ...value }) {
    const currencies = codes(currencyText);
    if (currencies.some((code) => !/^[A-Z]{3}$/.test(code))) throw new Error('Write each currency as its three-letter code, like MXN.');
    const { kept } = await crm.saveFinance({ ...value, currencies, odds: Object.fromEntries(Object.entries(value.odds).filter(([, percent]) => known(percent))) });
    notify(kept ? `Saved. ${plural(kept, 'signed deal')} kept the earlier rule.` : 'Saved', 6000);
  }
  return (
    <RecordWindow eyebrow="FINANCE" title="Money settings" className="wide crmWindow" noValidate isNew value={{ id: 'finance-settings', ...saved, currencyText: saved.currencies.join(', ') }} onSave={save} onClose={onClose}>
      {(value, change) => {
        const optional = (key, label) => (
          <div key={key}>
            <Field field={{ key, label, type: 'checkbox' }} value={value[key] !== null} onChange={({ [key]: on }) => change({ [key]: on ? { ...EMPTY_TERMS, ...value.general } : null })} />
            {value[key] && <TermsFields terms={value[key]} onChange={(terms) => change({ [key]: terms })} />}
          </div>
        );
        const setCreator = (id, terms) => change({ creators: { ...value.creators, [id]: terms } });
        const currencies = currencyList({ finance: { ...value, currencies: codes(value.currencyText).filter((c) => c.length === 3) } }, value.base);
        const setRate = (index, patch) => change({ fx: value.fx.map((x, i) => (i === index ? { ...x, ...patch } : x)) });
        return (
          <>
            <Tabs
              label="Money settings"
              value={tab}
              onChange={setTab}
              tabs={[
                ['rules', 'Commission rules'],
                ['odds', 'Pipeline chances'],
                ['currencies', 'Currencies'],
              ]}
            />
            {tab === 'rules' && (
              <>
                <p className="help">Write the percentages from your own agreement. A new rule is for deals you sign from now on: signed deals that already have a rule keep it.</p>
                <h3>For every deal</h3>
                <TermsFields terms={value.general} onChange={(general) => change({ general })} />
                <div className="formgrid">
                  <Field field={{ key: 'earnWhen', label: 'When you earn it', type: 'select', options: EARN_WHEN }} value={value.earnWhen} onChange={change} />
                </div>
                <h3>Exceptions</h3>
                {optional('inbound', 'A different rule for inbound deals')}
                {optional('outbound', 'A different rule for outbound deals')}
                {Object.entries(value.creators).map(([id, terms]) => (
                  <div key={id} className="offerForm">
                    <div className="roundHead">
                      <b>{fullName(creators.find((c) => c.id === id) || { firstName: 'Deleted creator' })}</b>
                      <button
                        type="button"
                        className="icon"
                        aria-label="Remove this creator’s rule"
                        title="Remove"
                        onClick={() => change({ creators: Object.fromEntries(Object.entries(value.creators).filter(([key]) => key !== id)) })}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <TermsFields terms={terms} onChange={(next) => setCreator(id, next)} />
                  </div>
                ))}
                <select aria-label="Add a rule for one creator" value="" onChange={(e) => setCreator(e.target.value, { ...EMPTY_TERMS, ...value.general })}>
                  <option value="" disabled>
                    Add a rule for one creator…
                  </option>
                  {[...creators]
                    .filter((c) => !value.creators[c.id])
                    .sort((a, b) => fullName(a).localeCompare(fullName(b)))
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {fullName(c)}
                      </option>
                    ))}
                </select>
              </>
            )}
            {tab === 'odds' && (
              <>
                <p className="help">Optional. How likely a deal at each stage is to be signed. It’s only used for the weighted pipeline, and stages without a number are left out.</p>
                <div className="formgrid oddsGrid">
                  {OPEN_STAGES.map((stage) => (
                    <Field key={stage} field={{ key: stage, label: `${stage} (%)`, type: 'number', placeholder: 'Not set', max: 100 }} value={value.odds[stage]} onChange={(patch) => change({ odds: { ...value.odds, ...patch } })} />
                  ))}
                </div>
              </>
            )}
            {tab === 'currencies' && (
              <>
                <div className="formgrid">
                  <Field field={{ key: 'currencyText', label: 'Other currencies you use', placeholder: 'MXN, BRL' }} value={value.currencyText} onChange={change} />
                  <Field field={{ key: 'base', label: 'Show one total in', type: 'select', options: [['', 'Don’t combine'], ...currencies.map((c) => [c, c])] }} value={value.base} onChange={change} />
                </div>
                <p className="help">Every amount always stays in its own currency. A combined total uses only the rates you type here, and always shows their date.</p>
                {value.base && (
                  <>
                    <h3>Exchange rates</h3>
                    <div className="itemRows rateRows">
                      {value.fx.map(
                        (x, i) =>
                          x.base === value.base && (
                            <div key={x.id}>
                              <span>1</span>
                              <select aria-label="Currency" value={x.currency} onChange={(e) => setRate(i, { currency: e.target.value })}>
                                <option value="" disabled>
                                  Currency
                                </option>
                                {currencies
                                  .filter((c) => c !== value.base)
                                  .map((c) => (
                                    <option key={c}>{c}</option>
                                  ))}
                              </select>
                              <span>=</span>
                              <input type="number" step="any" min="0" aria-label={`Rate in ${value.base}`} placeholder="Rate" value={x.rate} onChange={(e) => setRate(i, { rate: e.target.value })} />
                              <span>{value.base} on</span>
                              <input type="date" aria-label="Date of the rate" value={x.date} onChange={(e) => setRate(i, { date: e.target.value })} />
                              <button type="button" className="icon" aria-label="Remove this rate" title="Remove" onClick={() => change({ fx: value.fx.filter((_, j) => j !== i) })}>
                                <Trash2 size={15} />
                              </button>
                            </div>
                          ),
                      )}
                      <button type="button" onClick={() => change({ fx: [...value.fx, { id: crypto.randomUUID(), currency: '', base: value.base, rate: '', date: today() }] })}>
                        <Plus size={14} />
                        Add a rate
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </>
        );
      }}
    </RecordWindow>
  );
}
