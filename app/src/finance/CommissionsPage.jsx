// Commissions: what each signed deal means for Isabelle, earned and received, from the rules she wrote.
import { useMemo, useState } from 'react';
import { BadgePercent, Settings2 } from 'lucide-react';
import { creatorLabel, dealTitle } from '../crm/model.js';
import { plural, today } from '../data.js';
import { money } from '../talent/model.js';
import { Badge, Empty } from '../talent/parts.jsx';
import FinanceSettings from './FinanceSettings.jsx';
import { commissionStatus, describeTerms, financeReport, financeSettings, hasTerms, isConfirmed, signedDate } from './model.js';
import { Card } from './parts.jsx';

const SHOW = [
  ['open', 'Not received yet'],
  ['To collect', 'To collect'],
  ['Expected', 'Expected'],
  ['Received', 'Received'],
  ['Choose the %', 'Percentage to choose'],
  ['No rule', 'No rule'],
  ['all', 'All signed deals'],
];

export default function CommissionsPage({ crm, creators, notify, onOpen }) {
  const [show, setShow] = useState('open');
  const [settings, setSettings] = useState(false);
  const day = today();
  const finance = financeSettings(crm.settings);
  const report = useMemo(() => financeReport(crm, ['', ''], day), [crm, day]);
  const all = report.all.filter((f) => isConfirmed(f.deal) || f.received || f.earned).map((f) => ({ f, status: commissionStatus(f) }));
  const shown = all
    .filter((x) => show === 'all' || (show === 'open' ? x.status !== 'Received' : x.status === show))
    .sort((a, b) => Number(b.status === 'To collect') - Number(a.status === 'To collect') || signedDate(b.f.deal).localeCompare(signedDate(a.f.deal)));
  const rules = [
    ['Every deal', finance.general],
    ['Inbound', finance.inbound],
    ['Outbound', finance.outbound],
  ].filter(([, terms]) => hasTerms(terms));
  const special = Object.values(finance.creators).filter(hasTerms).length;
  const say = (amount, f) => (amount === null ? <span className="muted">Unknown</span> : money(amount, f.currency));
  return (
    <>
      <section className="panel requests ruleAsk">
        <div>
          <h2>{rules.length || special ? 'Your rules' : 'Add your commission rule'}</h2>
          {rules.map(([label, terms]) => (
            <p className="help" key={label}>
              <b>{label}.</b> {describeTerms(terms)}
            </p>
          ))}
          {special > 0 && <p className="help">{plural(special, 'creator')} with their own rule.</p>}
          {!rules.length && !special && <p className="help">Nothing is assumed. Write the percentages from your agreement and each deal is worked out from there.</p>}
        </div>
        <button type="button" onClick={() => setSettings(true)}>
          <Settings2 size={14} />
          {rules.length || special ? 'Change rules' : 'Add the rule'}
        </button>
      </section>
      <div className="moneyGrid">
        <Card label="Expected" totals={report.now.expected} finance={finance} help="On signed deals, not earned yet" />
        <Card label="To collect" totals={report.now.pending} finance={finance} help="Earned, not received yet" />
        <Card label="Earned" totals={report.period.earned} finance={finance} help="Since the start" />
        <Card label="Received" totals={report.period.received} finance={finance} help="Since the start" />
      </div>
      <div className="toolbar panel talentTools">
        <select aria-label="Which commissions" value={show} onChange={(e) => setShow(e.target.value)}>
          {SHOW.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {!shown.length ? (
        <section className="panel">
          <Empty icon={BadgePercent} title={all.length ? 'Nothing here' : 'No signed deals yet'}>
            <p>{all.length ? 'Choose “All signed deals” to see the rest.' : 'Commissions appear once a deal’s contract is signed.'}</p>
          </Empty>
        </section>
      ) : (
        <section className="panel database">
          <div className="resultcount">{plural(shown.length, 'deal')}</div>
          <div className="tablewrap">
            <table className="moneyTable">
              <thead>
                <tr>
                  <th>DEAL</th>
                  <th>VALUE</th>
                  <th>CREATOR’S SHARE</th>
                  <th>AGENCY</th>
                  <th>YOURS</th>
                  <th>EARNED</th>
                  <th>RECEIVED</th>
                  <th>STATUS</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(({ f, status }) => {
                  const open = () => onOpen('commission', f.record, { dealId: f.deal.id });
                  return (
                    <tr key={f.deal.id} tabIndex={0} onClick={open} onKeyDown={(e) => e.key === 'Enter' && open()}>
                      <td>
                        <strong>{dealTitle(f.deal)}</strong>
                        <small>{creatorLabel(f.deal, creators)}</small>
                      </td>
                      <td>{say(f.value, f)}</td>
                      <td>{say(f.creator, f)}</td>
                      <td>{say(f.agency, f)}</td>
                      <td>
                        <strong>{say(f.manager, f)}</strong>
                      </td>
                      <td>{f.earned ? money(f.earned, f.currency) : '—'}</td>
                      <td>{f.received ? money(f.received, f.currency) : '—'}</td>
                      <td>
                        <Badge value={status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {settings && <FinanceSettings crm={crm} creators={creators} notify={notify} onClose={() => setSettings(false)} />}
    </>
  );
}
