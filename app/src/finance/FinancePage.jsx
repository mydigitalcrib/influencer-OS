// Financial Overview: where the money stands today, what happened in a period, and what needs a look.
import { useMemo, useState } from 'react';
import { Settings2, TriangleAlert, Wallet } from 'lucide-react';
import { creatorLabel, dealTitle } from '../crm/model.js';
import { plural, today } from '../data.js';
import { COMMISSIONS, PAYMENTS, REVENUE, pageLabel } from '../nav.js';
import { money } from '../talent/model.js';
import { Badge, Empty } from '../talent/parts.jsx';
import FinanceSettings from './FinanceSettings.jsx';
import { EARN_WHEN, financeReport, financeSettings, financeWarnings, hasTerms, periodRange, proposals, rangeText } from './model.js';
import IfClosed from './IfClosed.jsx';
import InOrvaneOs from './InOrvaneOs.jsx';
import MoneyPath from './MoneyPath.jsx';
import { Card, PeriodPicker } from './parts.jsx';

export default function FinancePage({ crm, creators, prefs, onPrefs, notify, onOpen, goTo, onCorporate }) {
  const [settings, setSettings] = useState('');
  const day = today();
  const finance = financeSettings(crm.settings);
  const { period } = prefs;
  const report = useMemo(() => financeReport(crm, periodRange(period, day), day), [crm, period, day]);
  const toCheck = useMemo(() => report.all.map((f) => ({ f, list: financeWarnings(f, crm, day) })).filter((x) => x.list.length), [report, crm, day]);
  const open = useMemo(() => proposals(crm), [crm]);
  const everything = useMemo(() => ({ ...crm, creators }), [crm, creators]);
  const [all, setAll] = useState(false);
  const [allOpen, setAllOpen] = useState(false);
  const { now } = report;
  const rule = hasTerms(finance.general) || hasTerms(finance.inbound) || hasTerms(finance.outbound) || Object.values(finance.creators).some(hasTerms);
  const noRule = rule ? '—' : 'No rule yet';
  const card = (label, totals, help, more) => <Card key={label} label={label} totals={totals} finance={finance} help={help} {...more} />;
  return (
    <>
      {!rule && (
        <section className="panel requests ruleAsk">
          <div>
            <h2>Add your commission rule</h2>
            <p className="help">Nothing is assumed. Write the percentages from your agreement and your commissions are worked out from there.</p>
          </div>
          <button type="button" onClick={() => setSettings('rules')}>
            Add the rule
          </button>
        </section>
      )}

      <div className="financeHead">
        <h2>Right now</h2>
        <button type="button" onClick={() => setSettings('rules')}>
          <Settings2 size={14} />
          Money settings
        </button>
      </div>
      <MoneyPath all={report.all} finance={finance} day={day} creators={creators} onOpen={onOpen} />
      <div className="moneyGrid four">
        {card('Weighted pipeline', now.weighted, report.withoutOdds ? `${plural(report.withoutOdds, 'deal')} left out: no chance set for the stage` : 'By the chance of each stage', { none: Object.keys(finance.odds).length ? '—' : 'Not set up' })}
        {card('Late payments', now.overdue, 'Past the due date', { warn: true })}
        {card('Commission expected', now.expected, 'On signed deals, not earned yet', { none: noRule })}
        {card('Commission to collect', now.pending, 'Earned, not received yet', { none: noRule })}
        {open.length > 0 && <IfClosed list={open} noRule={!rule} />}
      </div>

      <InOrvaneOs data={everything} crm={crm} day={day} notify={notify} onOpen={onOpen} onAll={() => onCorporate('tasks', 'open')} />

      {open.length > 0 && (
        <section className="panel requests proposals">
          <h2>Proposals, not closed yet</h2>
          <p className="help">
            These are only proposals, so they don’t count as revenue or commission until the contract is signed.
          </p>
          <ul className="recordList">
            {(allOpen ? open : open.slice(0, 8)).map(({ deal, offer, low, high }) => (
              <li key={deal.id}>
                <div>
                  <b>
                    {creatorLabel(deal, creators) || 'No creator yet'} <span>· {dealTitle(deal)}</span>
                  </b>
                  <small>{[offer ? `${offer.what}: ${money(offer.amount, offer.currency)}` : 'No amount noted yet', deal.stage].join(' · ')}</small>
                  <Badge value="Proposal" />
                </div>
                <div className="potential">
                  <small>If you close it</small>
                  <b>{low === null ? (offer ? 'No rule yet' : 'Unknown') : rangeText(low, high, offer.currency)}</b>
                </div>
                <button type="button" onClick={() => onOpen('deal', deal)}>
                  Open
                </button>
              </li>
            ))}
          </ul>
          {open.length > 8 && !allOpen && (
            <button type="button" className="textButton" onClick={() => setAllOpen(true)}>
              Show all {open.length}
            </button>
          )}
        </section>
      )}

      <div className="financeHead">
        <h2>In a period</h2>
        <PeriodPicker value={period} onChange={(next) => onPrefs({ period: next })} />
      </div>
      <div className="moneyGrid">
        {card('Confirmed revenue', report.period.confirmed, 'Value of the deals signed')}
        {card('Invoiced', report.period.invoiced, 'By invoice date')}
        {card('Paid by brands', report.period.collected, 'By the date it arrived')}
        {card('Commission earned', report.period.earned, EARN_WHEN.find(([id]) => id === finance.earnWhen)[1], { none: noRule })}
        {card('Commission received', report.period.received, 'What reached you')}
      </div>
      <p className="financeMore">
        In detail:
        {[REVENUE, COMMISSIONS, PAYMENTS].map((page) => (
          <button type="button" key={page} className="textButton" onClick={() => goTo(page)}>
            {pageLabel(page)}
          </button>
        ))}
      </p>
      {(report.undated > 0 || report.withoutAmount > 0 || (rule && report.withoutRule > 0)) && (
        <p className="help financeNote">
          Not counted:{' '}
          {[
            report.undated && `${plural(report.undated, 'signed deal')} without a signing date`,
            report.withoutAmount && `${plural(report.withoutAmount, 'signed deal')} without an agreed amount`,
            rule && report.withoutRule && `the commission of ${plural(report.withoutRule, 'deal')} without a rule or percentage`,
          ]
            .filter(Boolean)
            .join(', ')}
          .
        </p>
      )}

      {toCheck.length > 0 ? (
        <section className="panel requests">
          <h2>
            <TriangleAlert size={15} /> To check
          </h2>
          <ul className="recordList">
            {(all ? toCheck : toCheck.slice(0, 8)).map(({ f, list }) => (
              <li key={f.deal.id}>
                <div>
                  <b>
                    {dealTitle(f.deal)} <span>· {creatorLabel(f.deal, creators) || 'No creator yet'}</span>
                  </b>
                  {list.map((text) => (
                    <small key={text}>{text}</small>
                  ))}
                </div>
                <button type="button" onClick={() => onOpen('deal', f.deal, {}, 'money')}>
                  Open
                </button>
              </li>
            ))}
          </ul>
          {toCheck.length > 8 && !all && (
            <button type="button" className="textButton" onClick={() => setAll(true)}>
              Show all {toCheck.length}
            </button>
          )}
        </section>
      ) : (
        !crm.deals.length && (
          <section className="panel">
            <Empty icon={Wallet} title="No deals yet">
              <p>These figures come from your deals and their payments, so they fill in as you add them.</p>
            </Empty>
          </section>
        )
      )}
      {settings && <FinanceSettings crm={crm} creators={creators} startTab={settings} notify={notify} onClose={() => setSettings('')} />}
    </>
  );
}
