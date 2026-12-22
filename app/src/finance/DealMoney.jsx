// The Payments part of a deal's window: what's invoiced, what arrived and the commission.
import { Plus } from 'lucide-react';
import { Warnings } from '../crm/campaignParts.jsx';
import { money } from '../talent/model.js';
import { EMPTY_COMMISSION, dealFinance, describeTerms, financeWarnings, isConfirmed, paymentStageFor } from './model.js';
import { PaymentList, PercentPicker, SplitFacts } from './parts.jsx';
import { paymentStart } from './PaymentWindow.jsx';

/** deal: as it's saved. stage: what the form says now. */
export default function DealMoney({ deal, stage, crm, notify, isOpenBelow, onOpen, onStage }) {
  const f = dealFinance(deal, crm);
  const suggested = paymentStageFor({ ...deal, stage }, crm.payments);
  return (
    <>
      <Warnings list={financeWarnings(f, crm)} open />
      {suggested && (
        <div className="improvement stageHint">
          <span>
            The payments say <b>{suggested}</b>.
          </span>
          <button type="button" onClick={() => onStage(suggested)}>
            Use this stage
          </button>
        </div>
      )}
      <div className="tabHead">
        <p className="help">
          {f.payments.length
            ? `${money(f.collected, f.currency)} received${f.outstanding ? `, ${money(f.outstanding, f.currency)} waiting` : ''}.`
            : 'Add one payment for the whole deal, or one for each part.'}
        </p>
        <button type="button" onClick={() => onOpen('payment', null, paymentStart(deal, crm))}>
          <Plus size={14} />
          Add payment
        </button>
      </div>
      <PaymentList payments={f.payments} isOpen={isOpenBelow} onOpen={onOpen} />
      <h3>Commission</h3>
      <p className="help">{f.rule ? `${f.rule.from}. ${describeTerms(f.rule.terms, f.currency)}.` : 'No commission rule yet, so nothing is calculated.'}</p>
      <PercentPicker
        terms={f.rule?.terms}
        onPick={(terms) => crm.saveCommission({ ...(f.record || { ...EMPTY_COMMISSION, id: crypto.randomUUID(), dealId: deal.id }), terms, kept: false }, f.record).then(() => notify('Commission saved'), (err) => notify(err.message))}
      />
      {(f.rule || f.record) && <SplitFacts f={f} />}
      {!isConfirmed(deal) && f.rule && <p className="help">Only counted once the contract is signed.</p>}
      {!(f.record && isOpenBelow(f.record.id)) && (
        <p>
          <button type="button" onClick={() => onOpen('commission', f.record, { dealId: deal.id })}>
            {f.record ? 'Open the commission' : 'Set this deal’s commission'}
          </button>
        </p>
      )}
    </>
  );
}
