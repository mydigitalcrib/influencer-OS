// The commission of one deal: which rule it uses, how the money is shared, and what has reached Isabelle.
import { creatorLabel, dealTitle } from '../crm/model.js';
import { HistoryList } from '../crm/parts.jsx';
import { money } from '../talent/model.js';
import { Badge, Field, RecordWindow } from '../talent/parts.jsx';
import { commissionStatus, dealFinance, describeTerms, financeSettings, hasTerms, termsFor } from './model.js';
import { PercentPicker, ReceiptRows, SplitFacts, TermsFields } from './parts.jsx';

export default function CommissionWindow({ record, isNew, crm, creators, notify, isOpenBelow, onOpen, onClose }) {
  const deal = crm.deals.find((d) => d.id === record.dealId);
  if (!deal) return null;
  const finance = financeSettings(crm.settings);
  return (
    <RecordWindow
      eyebrow="COMMISSION"
      title={[dealTitle(deal), creatorLabel(deal, creators)].filter(Boolean).join(' for ')}
      className="wide crmWindow"
      noValidate
      value={record}
      isNew={isNew}
      onSave={async (value) => {
        await crm.saveCommission(value, isNew ? null : record);
        notify('Commission saved');
      }}
      onClose={onClose}
    >
      {(value, change) => {
        const f = dealFinance(deal, { ...crm, commissions: [value] });
        const shared = termsFor(deal, null, finance);
        const own = value.terms !== null;
        return (
          <>
            <div className="tabHead">
              <p className="help">
                {f.rule ? `${f.rule.from}. ${describeTerms(f.rule.terms, deal.currency)}.` : 'No rule yet, so nothing is calculated. Add one below, or one for every deal in Commission rules.'}
              </p>
              <Badge value={commissionStatus(f)} />
            </div>
            <PercentPicker terms={f.rule?.terms} onPick={(terms) => change({ terms, kept: false })} />
            <SplitFacts f={f} />
            {f.value === null && <p className="help">The deal has no agreed amount yet.</p>}

            <h3>Rule</h3>
            <Field field={{ key: 'own', label: 'This deal has its own rule', type: 'checkbox' }} value={own} onChange={({ own: on }) => change({ terms: on ? { ...(shared?.terms || {}) } : null, kept: false })} />
            {value.kept && <p className="help">It kept the rule it was signed with when you changed the general one.</p>}
            {own ? (
              <>
                <TermsFields terms={value.terms} currency={deal.currency} example={f.value || 1000} deductions={f.value ? f.deductions : 0} onChange={(terms) => change({ terms, kept: false })} />
                <div className="formgrid">
                  <Field field={{ key: 'note', label: 'Why it’s different', full: true }} value={value.terms.note} onChange={({ note }) => change({ terms: { ...value.terms, note } })} />
                </div>
              </>
            ) : (
              !hasTerms(shared?.terms) && <p className="help">There isn’t a general rule to use.</p>
            )}

            <h3>Deductions</h3>
            <div className="formgrid">
              <Field field={{ key: 'deductions', label: `Amount (${deal.currency})`, type: 'number', placeholder: '0' }} value={value.deductions} onChange={change} />
              <Field field={{ key: 'deductionsNote', label: 'What for', placeholder: 'Production costs, fees…' }} value={value.deductionsNote} onChange={change} />
            </div>

            <h3>Commission you received</h3>
            <p className="help">In {deal.currency}, like the deal. If it arrived in another currency, write that in the note.</p>
            <ReceiptRows receipts={value.receipts} currency={deal.currency} left={f.pending} notePlaceholder="Arrived as…" onChange={(receipts) => change({ receipts })} />
            {f.pending > 0 && <p className="help">{money(f.pending, deal.currency)} is earned and hasn’t arrived yet.</p>}

            <div className="formgrid">
              <Field field={{ key: 'notes', label: 'Notes', type: 'textarea', rows: 2 }} value={value.notes} onChange={change} />
            </div>
            {!isOpenBelow(deal.id) && (
              <button type="button" className="textButton" onClick={() => onOpen('deal', deal, {}, 'money')}>
                Open the deal
              </button>
            )}
            {!isNew && (
              <>
                <h3>History</h3>
                <HistoryList history={record.history} />
              </>
            )}
          </>
        );
      }}
    </RecordWindow>
  );
}
