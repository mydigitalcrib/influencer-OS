// The open business windows, one on top of another: a brand can open its deal, and closing the deal goes back to the brand.
// Each entry of the stack is { key, kind, record, isNew, tab }; record is how it was when it was opened.
import BrandWindow from './BrandWindow.jsx';
import { ContactWindow } from './ContactsPage.jsx';
import CampaignWindow from './CampaignWindow.jsx';
import DealWindow from './DealWindow.jsx';
import OutreachWindow from './OutreachWindow.jsx';
import PieceWindow from './PieceWindow.jsx';
import PrepareWindow from '../corporate/PrepareWindow.jsx';
import UpdateWindow from '../corporate/UpdateWindow.jsx';
import VerifyWindow from '../corporate/VerifyWindow.jsx';
import { ApprovalWindow, CompanyWindow, TaskWindow, ThreadWindow } from '../daily/windows.jsx';
import CommissionWindow from '../finance/CommissionWindow.jsx';
import PaymentWindow from '../finance/PaymentWindow.jsx';
import { GuidanceWindow } from '../knowledge/Guidance.jsx';
import RespondWindow from '../knowledge/RespondWindow.jsx';
import { DocumentWindow, EntryWindow } from '../knowledge/windows.jsx';
import { ReportWindow, ResearchWindow } from '../reports/windows.jsx';

const KINDS = {
  brand: BrandWindow,
  contact: ContactWindow,
  outreach: OutreachWindow,
  deal: DealWindow,
  campaign: CampaignWindow,
  piece: PieceWindow,
  payment: PaymentWindow,
  commission: CommissionWindow,
  task: TaskWindow,
  thread: ThreadWindow,
  approval: ApprovalWindow,
  company: CompanyWindow,
  report: ReportWindow,
  research: ResearchWindow,
  entry: EntryWindow,
  document: DocumentWindow,
  verify: VerifyWindow,
  update: UpdateWindow,
  prepare: PrepareWindow,
  guidance: GuidanceWindow,
  respond: RespondWindow,
};

export default function CrmWindows({ stack, onClose, ...shared }) {
  return stack.map(({ key, kind, record, isNew, tab }, i) => {
    const Kind = KINDS[kind];
    // A record that's already open underneath is changed there, so two copies can't disagree.
    const isOpenBelow = (id) => stack.slice(0, i).some((w) => w.record.id === id);
    return <Kind key={key} record={record} isNew={isNew} startTab={tab} isOpenBelow={isOpenBelow} onClose={() => onClose(key)} {...shared} />;
  });
}
