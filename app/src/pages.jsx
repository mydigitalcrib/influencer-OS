// Pages and windows, each loaded when it's first needed so the workspace opens quickly. The rest is fetched from this
// computer in the background as soon as the first page is on screen (preloadPages), so moving around never waits.
import { Component, lazy, useState } from 'react';

const loaders = [];
const page = (load, name = 'default') => {
  let ready = null;
  const get = () =>
    load().then((m) => {
      ready = m[name];
      return { default: ready };
    });
  loaders.push(get);
  const Later = lazy(get);
  // Once it's here, it's shown straight away: lazy() alone would flash "Opening…" the first time, even when preloaded.
  return function Page(props) {
    const [Content] = useState(() => ready || Later);
    return <Content {...props} />;
  };
};

export const InsightsPage = page(() => import('./overview/InsightsPage.jsx'));
export const CommandPalette = page(() => import('./search/CommandPalette.jsx'));
export const CalendarPage = page(() => import('./Calendar.jsx'));
export const EventEditor = page(() => import('./Calendar.jsx'), 'EventEditor');
export const CreatorProfile = page(() => import('./talent/CreatorProfile.jsx'));
export const CrmWindows = page(() => import('./crm/CrmWindows.jsx'));
export const MyDayPage = page(() => import('./daily/MyDayPage.jsx'));
export const TasksPage = page(() => import('./daily/TasksPage.jsx'));
export const InboxPage = page(() => import('./daily/InboxPage.jsx'));
export const ApprovalsPage = page(() => import('./daily/ApprovalsPage.jsx'));
export const WaitingPage = page(() => import('./daily/WaitingPage.jsx'));
export const RosterPage = page(() => import('./talent/RosterPage.jsx'));
export const DiscoveryPage = page(() => import('./talent/DiscoveryPage.jsx'));
export const PipelinePage = page(() => import('./talent/PipelinePage.jsx'));
export const ChecklistsPage = page(() => import('./talent/ChecklistsPage.jsx'));
export const RelationshipWindow = page(() => import('./talent/Relationship.jsx'));
export const BrandsPage = page(() => import('./crm/BrandsPage.jsx'));
export const ContactsPage = page(() => import('./crm/ContactsPage.jsx'));
export const OutreachPage = page(() => import('./crm/OutreachPage.jsx'));
export const DealsPage = page(() => import('./crm/DealsPage.jsx'));
export const CampaignsPage = page(() => import('./crm/CampaignsPage.jsx'));
export const DeliverablesPage = page(() => import('./crm/DeliverablesPage.jsx'));
export const FinancePage = page(() => import('./finance/FinancePage.jsx'));
export const RevenuePage = page(() => import('./finance/RevenuePage.jsx'));
export const CommissionsPage = page(() => import('./finance/CommissionsPage.jsx'));
export const PaymentsPage = page(() => import('./finance/PaymentsPage.jsx'));
export const ReportsPage = page(() => import('./reports/ReportsPage.jsx'));
export const PerformancePage = page(() => import('./reports/PerformancePage.jsx'));
export const KnowledgePage = page(() => import('./knowledge/KnowledgePage.jsx'));
export const DocumentsPage = page(() => import('./knowledge/DocumentsPage.jsx'));
export const TemplatesPage = page(() => import('./templates/TemplatesPage.jsx'));
export const PromptsPage = page(() => import('./prompts/PromptsPage.jsx'));
export const PromptEditor = page(() => import('./prompts/PromptEditor.jsx'));
export const PersonalizePrompt = page(() => import('./prompts/PersonalizePrompt.jsx'));
export const BulkGenerate = page(() => import('./prompts/BulkGenerate.jsx'));
export const ImportPrompts = page(() => import('./prompts/ImportPrompts.jsx'));
export const LibrarySettings = page(() => import('./prompts/LibrarySettings.jsx'));
export const WorkflowsPage = page(() => import('./workflows/WorkflowsPage.jsx'));
export const AutomationsPage = page(() => import('./automations/AutomationsPage.jsx'));
export const ImportCenterPage = page(() => import('./imports/ImportCenterPage.jsx'));
export const ImportReview = page(() => import('./imports/ImportReview.jsx'));
export const ImportDialog = page(() => import('./ImportDialog.jsx'));
export const Personalize = page(() => import('./Personalize.jsx'));
export const BackupPanel = page(() => import('./Backup.jsx'));

/** Fetches the rest while nothing else is happening. A page that can't be fetched now is tried again when it's opened. */
export function preloadPages() {
  const idle = window.requestIdleCallback || ((work) => setTimeout(work, 400));
  idle(() => loaders.forEach((load) => load().catch(() => {})));
}

/** If a page can't be fetched (the app was closed or updated meanwhile), say so and offer a reload instead of a blank screen. */
export class PageGuard extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    console.error(error);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="error" role="alert">
        This part couldn’t be opened. Your saved data isn’t affected. Check that the workspace is running, then <button onClick={() => window.location.reload()}>open it again</button>
      </div>
    );
  }
}
