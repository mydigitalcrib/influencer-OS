import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  DatabaseBackup,
  ChevronRight,
  CircleCheck,
  Download,
  Gamepad2,
  Moon,
  Plus,
  Search,
  Sun,
  TriangleAlert,
  Upload,
  Clock3,
  Columns3,
  Users,
} from 'lucide-react';
import { lastBackupAt, needsBackup } from './backup.js';
import SecurityPanel, { useLock } from './Lock.jsx';
import { getFileStatus, onExternalChange, onFileStatus } from './fileSync.js';
import { EMPTY_EVENT, creatorItems, dueReminders, eventLabel, formatDate, formatTime, newEvent, sampleEvents, validateEvent } from './calendar.js';
import { trendReportTemplate } from './content/trendReport.js';
import { GlassBackdrop } from './motion.jsx';
import { FOCUS_MINUTES, FocusPill, keepFocus, moreTime, newFocus, savedFocus } from './focus.jsx';
import Notebook from './pixel/Notebook.jsx';
import PointerLight from './alive/PointerLight.jsx';
import { CozyDesk, CozyGlow, CozyShelf } from './pixel/Cozy.jsx';
import { DEFAULT_APPEARANCE, applyAppearance, computeAppearance, loadAppearance, resolveMode, saveAppearance } from './appearance.js';

const darkQuery = () => window.matchMedia?.('(prefers-color-scheme: dark)');
import { applyImportPlan, creatorsToCsv, downloadCsv, planImport } from './csv.js';
import { SIGNING_DECKS_PAGE } from './decks.js';
import { PricingNotes } from './Pricing.jsx';
import { PricingPanel } from './pricing/PricingPage.jsx';
import { EMPTY_ESTIMATE } from './pricing/model.js';
import { PRICING_CALCULATOR_PAGE } from './rates.js';
import {
  CALL_GUIDE_URL,
  EARLY_STAGES,
  EMPTY_CREATOR,
  FILTERS,
  MIN_FOLLOWERS_LABEL,
  ONBOARDING_LINK,
  PARTNERED_LINK,
  UNDER_MIN_FILTER,
  formatFollowers,
  isDue,
  isUnderMinimum,
  missingDetails,
  plural,
  sampleCreators,
  searchText,
  stageOf,
  today,
  validateWorkflow,
  withDefaults,
} from './data.js';
import { deleteEvent, loadWorkspace, saveImport, saveRecord } from './storage.js';
import { APPROVALS, AUTOMATIONS, BRANDS, CALENDAR, CAMPAIGNS, COMMISSIONS, CONTACTS, DEALS, DELIVERABLES, DISCOVERY, DOCUMENTS, FINANCE, IMPORTS, INBOX, INSIGHTS, KNOWLEDGE, MENU_PAGES, MY_DAY, ONBOARDING, OUTREACH, PAGES, PAYMENTS, PERFORMANCE, PIPELINE, PROMPTS, REVENUE, ROSTER, TASKS, TEMPLATES, TREND_REPORT, WAITING_FOR, WORKFLOWS, GROUPS, pageFromHash, pageLabel, slugFor } from './nav.js';
import Cabinet from './cabinet/Cabinet.jsx';
import Tutorial from './tutorial/Tutorial.jsx';
import QuickActions from './QuickActions.jsx';
import FocusRoom from './daily/FocusRoom.jsx';
import { QuestionHost, Segmented, ask, download } from './ui.jsx';
import { loadUiPrefs, saveUiPrefs } from './uiPrefs.js';
import { copiedMessage } from './prompts/copied.js';
import { startersToInstall, useLibrary } from './prompts/library.js';
import { fileNameFor, toJson, toMarkdown, toTxt } from './prompts/model.js';
import { knownBrands } from './prompts/variables.js';
import { AddedCell, AddedHeading } from './talent/AddedDate.jsx';
import { isArchived, sortByAdded, withoutMonths } from './talent/added.js';
import AddedMonths, { ArchivedToggle } from './talent/AddedMonths.jsx';
import { linkedCount } from './talent/store.js';
import { useWorkspaceRecords } from './workspaceRecords.js';
import { businessItems, calendarStatus, dealDue, outreachDue, outreachSettings } from './crm/model.js';
import { crmWindow } from './crm/stack.js';
import { campaignItems, isRunning, pieceDue } from './crm/campaigns.js';
import { financeItems, overdueReminders, paymentDue } from './finance/model.js';
import { creatorGmail, gmailAccount } from './daily/gmail.js';
import { approvalLate, dailyItems, dayPlan, inThreadView } from './daily/model.js';
import { newAutomation } from './automations/model.js';
import { automationsToInstall } from './automations/store.js';
import { listFolder } from './imports/folder.js';
import { ACCEPT, MAX_FILE } from './imports/read.js';
import './imports/imports.css';
import { reportLate } from './reports/model.js';
import { allTemplates, newTemplate } from './templates/model.js';
import './reports/reports.css';
import { NoticesWindow, useDesktopNotices } from './overview/Notices.jsx';
import OverviewPage from './overview/OverviewPage.jsx';
import { notices as findNotices } from './overview/notices.js';
import './overview/overview.css';
import { withRecent } from './search/model.js';
import {
  InsightsPage,
  CommandPalette,
  CalendarPage,
  EventEditor,
  CreatorProfile,
  CrmWindows,
  MyDayPage,
  TasksPage,
  InboxPage,
  ApprovalsPage,
  WaitingPage,
  RosterPage,
  DiscoveryPage,
  PipelinePage,
  ChecklistsPage,
  RelationshipWindow,
  BrandsPage,
  ContactsPage,
  OutreachPage,
  DealsPage,
  CampaignsPage,
  DeliverablesPage,
  FinancePage,
  RevenuePage,
  CommissionsPage,
  PaymentsPage,
  ReportsPage,
  PerformancePage,
  KnowledgePage,
  DocumentsPage,
  TemplatesPage,
  PromptsPage,
  PromptEditor,
  PersonalizePrompt,
  BulkGenerate,
  ImportPrompts,
  LibrarySettings,
  WorkflowsPage,
  AutomationsPage,
  ImportCenterPage,
  ImportReview,
  ImportDialog,
  Personalize,
  BackupPanel,
  PageGuard,
  preloadPages,
} from './pages.jsx';
import { fullName, onRoster, openChecklist } from './talent/model.js';
import { Badge } from './talent/parts.jsx';
import { BrandWarnings } from './talent/BrandsTab.jsx';
import { confirmStage } from './talent/stage.jsx';
import { corporateOf, holdStages, stageProblem } from './corporate/model.js';
import './corporate/corporate.css';
import { asDifferent, doubtful } from './talent/discovery.js';

const TREND_PROMPT_ID = 'starter-weekly-trend-report-system';

const HEADINGS = {
  [CALENDAR]: ['My calendar.', 'Plan your week, from creator outreach to brand pitches.'],
  [TREND_REPORT]: ['From research to their inbox.', 'Every weekly report by stage, with the research behind it.'],
  [PERFORMANCE]: ['How it’s going, in numbers.', 'A creator’s growth and content results for any period, from what you’ve saved.'],
  [KNOWLEDGE]: ['Everything you shouldn’t have to ask twice.', 'Rules, guidance and notes, always saying whose word it is.'],
  [DOCUMENTS]: ['Every file, one search away.', 'Agreements, briefs, media kits and company links, wherever they’re saved.'],
  Pricing: ['Fair rates, made simple.', 'Recommended rates from a creator’s average views, ready for your next brand conversation.'],
  Overview: ['Good talent. Great possibilities.', 'What needs you today, what’s coming, and where everything stands.'],
  [INSIGHTS]: ['What’s working.', 'Your pitches, deals and revenue, with the numbers behind every percentage.'],
  Creators: ['Your creator network.', 'Discover, review, and nurture your next great partnerships.'],
  'Follow-ups': ['Keep the conversation going.', 'Every relationship deserves a thoughtful next step.'],
  [TEMPLATES]: ['The right words, ready to go.', 'Emails for every moment, in English and Spanish.'],
  [PROMPTS]: ['Your prompts, ready to use.', 'Everything you ask ChatGPT, Claude and Codex, filled in from your own records.'],
  [WORKFLOWS]: ['One step at a time.', 'Your repeatable processes, each step with its prompt and tool.'],
  [ROSTER]: ['The people you work with.', 'Everyone you manage, with what needs your attention first.'],
  [DISCOVERY]: ['Find who’s next.', 'Creators worth a closer look, checked against what you’re looking for.'],
  [PIPELINE]: ['From hello to signed.', 'Every creator by stage. Drag a card, or choose its next stage.'],
  [ONBOARDING]: ['Good beginnings, careful endings.', 'A clear list of steps for every creator who joins or leaves.'],
  [BRANDS]: ['Brands worth knowing.', 'Every brand and agency, with its people, history and what comes next.'],
  [CONTACTS]: ['The right person to write to.', 'Your contacts at brands and agencies.'],
  [OUTREACH]: ['Good pitches, sent on time.', 'Every brand you’re writing to, with the next follow-up. You send each email yourself.'],
  [DEALS]: ['From first offer to paid.', 'Every deal by stage, with what still needs checking.'],
  [CAMPAIGNS]: ['From signed to delivered.', 'Every campaign with its content, next deadline and rights.'],
  [DELIVERABLES]: ['Every piece of content.', 'What’s due, what the brand is reviewing, and what’s live.'],
  [FINANCE]: ['Where the money stands.', 'What’s agreed, invoiced, paid and yours, from your own deals.'],
  [REVENUE]: ['What your deals bring in.', 'Signed, invoiced and paid, by month, creator, brand or source.'],
  [COMMISSIONS]: ['Your part of every deal.', 'Worked out from the rules you write, and what has reached you.'],
  [PAYMENTS]: ['Invoices, followed to the end.', 'What’s due, what’s late and what arrived.'],
  [MY_DAY]: ['Your day, in one place.', 'What’s late, what’s for today and what’s coming, from everything you’ve saved.'],
  [INBOX]: ['Every conversation, answered.', 'The emails that matter, with where each one is and what comes next.'],
  [TASKS]: ['What needs doing.', 'Your tasks, linked to the creator, brand or deal they’re about.'],
  [APPROVALS]: ['Get the yes in writing.', 'What needs an answer, from whom, and what they said.'],
  [AUTOMATIONS]: ['Work that does itself.', 'What ChatGPT, Claude and Codex do for you, and when.'],
  [IMPORTS]: ['Bring it in safely.', 'Open a file, check what would change, and save only what you want.'],
  [WAITING_FOR]: ['In someone else’s hands.', 'Everything that depends on other people, with how long it’s been.'],
};
const BUSINESS_PAGES = { [BRANDS]: ['brand', 'Add brand'], [CONTACTS]: ['contact', 'Add contact'], [OUTREACH]: ['outreach', 'New outreach'], [DEALS]: ['deal', 'Add deal'], [CAMPAIGNS]: ['deal', 'Add deal'], [PAYMENTS]: ['payment', 'Add payment'], [MY_DAY]: ['task', 'Add task', () => ({ due: today() })], [TASKS]: ['task', 'Add task'], [TREND_REPORT]: ['report', 'Add report'], [KNOWLEDGE]: ['entry', 'Add entry'], [DOCUMENTS]: ['document', 'Add document', () => ({ date: today() })], [INBOX]: ['thread', 'Add email'], [APPROVALS]: ['approval', 'Add approval', () => ({ requestedOn: today() })], [WAITING_FOR]: ['task', 'Add something', () => ({ waitingFor: 'Creator', waitingSince: today() })] };
// [kind, button text, what a new one starts with]
const NO_BUTTON = ['Overview', INSIGHTS, IMPORTS, PERFORMANCE, DELIVERABLES, FINANCE, REVENUE, COMMISSIONS];
const TRACKED_CHANGES = ['approval', 'outreach', 'followUp', 'owner', 'fit', 'bookingStatus', 'engagementRate', 'handoffStatus', 'partnerStatus', 'representation', 'priority', 'contractRenewal', 'nextAction'];
const TRACKED_PARTS = { calls: 'Call notes updated', preferences: 'Brand preferences updated', exclusivities: 'Exclusivities updated', score: 'Score updated', contractInfo: 'Contract details updated' };

// Each page has its own address (#/creators, #/follow-ups…, see nav.js) so refresh, back and shared links work.
/** Today's date, kept right when the workspace stays open past midnight. */
function useDay() {
  const [day, setDay] = useState(today);
  useEffect(() => {
    const check = () => setDay(today());
    const timer = setInterval(check, 60_000);
    window.addEventListener('focus', check);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', check);
    };
  }, []);
  return day;
}
const viewFromHash = () => pageFromHash(window.location.hash);
const defaultFilterFor = (view) => (view === 'Follow-ups' ? 'Follow-up needed' : 'All creators');

export default function App() {
  const lib = useLibrary(); // prompts, workflows and their actions
  const talent = useWorkspaceRecords(); // everything linked to creators and brands (rates, deals…), and its actions
  const [prefs, setPrefs] = useState(loadUiPrefs); // folded menu groups, favorite pages, card or list view
  const changePrefs = (patch) => setPrefs((p) => ({ ...p, ...patch }));
  const firstPrefs = useRef(true);
  useEffect(() => {
    if (firstPrefs.current) firstPrefs.current = false;
    else saveUiPrefs(prefs);
  }, [prefs]);
  const [editingPrompt, setEditingPrompt] = useState(null); // { prompt } (null prompt = a new one)
  const [personalizing, setPersonalizing] = useState(null); // { prompt, start, creator }
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [focus, setFocusTime] = useState(savedFocus); // see focus.jsx
  const [focusOpen, setFocusOpen] = useState(false);
  const [bulkPrompt, setBulkPrompt] = useState(null);
  const [promptWindow, setPromptWindow] = useState(''); // 'import' | 'settings'
  const [inbox, setInbox] = useState(null); // files waiting in the import folder
  const [reviewing, setReviewing] = useState(null); // { file, start }: the file open in the Import Center
  const [editingAutomation, setEditingAutomation] = useState(null); // { record, isNew }
  const importInput = useRef(null); // { automation } while choosing a file for it
  const [workflowAsk, setWorkflowAsk] = useState({ tab: 'workflows' });
  const [creators, setCreators] = useState([]);
  const templates = useMemo(() => allTemplates(talent.templates), [talent.templates]);
  const [sampleMode, setSampleMode] = useState(false);
  const [view, setView] = useState(viewFromHash);
  const [filter, setFilter] = useState(() => defaultFilterFor(viewFromHash()));
  const [query, setQuery] = useState('');
  const [addedOrder, setAddedOrder] = useState(''); // '', 'newest' or 'oldest'
  const [nicheFilter, setNicheFilter] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [draft, setDraft] = useState(null); // creator open in the drawer
  const [draftBase, setDraftBase] = useState(null); // the same creator as it was when opened
  const [draftTab, setDraftTab] = useState('');
  const [windows, setWindows] = useState([]); // open brands, contacts, outreach and deals, the front one last
  const [relating, setRelating] = useState(null); // { creator, start }: the My Roster window
  const [choosing, setChoosing] = useState(false); // the "choose a creator" window of the page you're on
  const [discoveryStart, setDiscoveryStart] = useState(''); // a list of the review queue to open with
  const [tasksStart, setTasksStart] = useState(''); // a list of the Crib HQ updates to open with
  const [checklistKind, setChecklistKind] = useState('onboarding');
  const [editingTemplate, setEditingTemplate] = useState(null); // { record, isNew }
  const [events, setEvents] = useState([]); // calendar items
  const [eventDraft, setEventDraft] = useState(null); // { value, isNew, base }
  const [eventError, setEventError] = useState('');
  const [backupOpen, setBackupOpen] = useState(false);
  const [lastBackup, setLastBackup] = useState(lastBackupAt);
  const [dataVersion, setDataVersion] = useState(0); // bumps after a restore so pages reload their settings
  const [securityOpen, setSecurityOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false); // Ctrl+K
  const [noticesOpen, setNoticesOpen] = useState(null); // { rule }
  const [tutorial, setTutorial] = useState(''); // see tutorial/Tutorial.jsx
  const lock = useLock();
  const [fileStatus, setFileStatus] = useState(getFileStatus);
  useEffect(() => onFileStatus(setFileStatus), []);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [importErrors, setImportErrors] = useState([]);
  const [importPlan, setImportPlan] = useState(null); // { plan, fileName } waiting for confirmation
  const [toast, setToast] = useState('');
  const [formError, setFormError] = useState('');
  const [estimate, setEstimate] = useState(EMPTY_ESTIMATE); // on the Pricing page
  const [appearance, setAppearance] = useState(loadAppearance);
  const [personalizeOpen, setPersonalizeOpen] = useState(false);
  const [appearanceError, setAppearanceError] = useState('');
  const [systemDark, setSystemDark] = useState(() => !!darkQuery()?.matches);
  const mode = resolveMode(appearance.mode, systemDark);
  const look = useMemo(() => computeAppearance(appearance, mode), [appearance, mode]);

  // Follow the device's light/dark setting when "Match my device" is chosen.
  useEffect(() => {
    const query = darkQuery();
    if (!query) return undefined;
    const onChange = (e) => setSystemDark(e.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  // Apply the chosen colours to the whole page and remember them.
  useEffect(() => applyAppearance(look), [look]);
  useEffect(() => {
    try {
      saveAppearance(appearance);
      setAppearanceError('');
    } catch {
      setAppearanceError('This image is too big to keep after you close the page. Try a smaller image.');
    }
  }, [appearance]);
  const fileInput = useRef(null);
  const toastTimer = useRef(null);
  const viewRef = useRef(view);

  const showToast = (message, ms = 4000) => {
    clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(''), ms);
  };

  const checkInbox = useCallback(() => listFolder().then(setInbox), []);
  useEffect(() => {
    checkInbox();
    window.addEventListener('focus', checkInbox);
    return () => window.removeEventListener('focus', checkInbox);
  }, []);
  /** After an import: creators are kept apart from the other records, so they're read again. */
  const refreshRecords = async () => setCreators((await loadWorkspace()).creators.map(withDefaults));

  async function load() {
    setLoading(true);
    try {
      const data = await loadWorkspace();
      lib.adopt(data);
      talent.adopt(data);
      setCreators(data.creators.map(withDefaults));
      setEvents(data.events.map((e) => ({ ...EMPTY_EVENT, ...e })));
      setLoadError('');
      // Starter prompts and workflows: each is added once, ever (see prompts/library.js).
      const { STARTERS, AUTOMATION_STARTERS } = await import('./starters.js');
      const todo = startersToInstall(data.settings, STARTERS);
      if (todo.prompts.length || todo.workflows.length)
        await lib.installStarters(STARTERS).catch((err) => showToast(`The starter prompts weren’t added yet. ${err.message}`, 8000));
      if (automationsToInstall(data.settings, AUTOMATION_STARTERS).length)
        await talent.installAutomations(AUTOMATION_STARTERS).catch((err) => showToast(`The automations weren’t added yet. ${err.message}`, 8000));
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load().then(preloadPages);
  }, []);

  // Another window or browser saved something: show it here too.
  useEffect(
    () =>
      onExternalChange(({ conflicts }) => {
        setAppearance(loadAppearance());
        setPrefs(loadUiPrefs());
        load();
        if (conflicts.length)
          showToast(`${plural(conflicts.length, 'detail')} changed in two windows at once. The one saved first was kept, and a copy of the other is in Backup & restore.`, 10000);
      }),
    [],
  );

  // Coming back from "Forgot your password? → Erase": go straight to restoring a backup.
  useEffect(() => {
    if (lock.startup !== 'erased') return;
    lock.clearStartup();
    setBackupOpen(true);
    showToast('Workspace erased. Restore your backup file to get your data back.', 8000);
  }, [lock.startup]);

  /** After a restore or undo: reload data, look and calendar settings without leaving the page. */
  function afterRestore(message) {
    setBackupOpen(false);
    setSampleMode(false);
    setAppearance(loadAppearance());
    setPrefs(loadUiPrefs());
    setLastBackup(lastBackupAt());
    setDataVersion((v) => v + 1);
    load();
    showToast(message, 6000);
  }

  function goTo(nextView, nextFilter = defaultFilterFor(nextView)) {
    if (nextView !== viewRef.current) window.scrollTo(0, 0);
    viewRef.current = nextView;
    setView(nextView);
    setFilter(nextFilter);
    setQuery('');
    setNicheFilter('');
    setOwnerFilter('');
    setImportErrors([]);
    setChoosing(false);
    setDiscoveryStart('');
    setTasksStart('');
    const hash = `#/${slugFor(nextView)}`;
    if (window.location.hash !== hash) window.location.hash = hash;
  }

  // Back/forward buttons and pasted links.
  useEffect(() => {
    const onHashChange = () => {
      const next = viewFromHash();
      if (next !== viewRef.current) goTo(next);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Escape closes whichever panel is open.
  useEffect(() => {
    if (!personalizeOpen && !eventDraft && !backupOpen && !securityOpen && !importPlan) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape' || busy) return;
      setPersonalizeOpen(false);
      setEventDraft(null);
      setBackupOpen(false);
      setSecurityOpen(false);
      setImportPlan(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [personalizeOpen, eventDraft, backupOpen, securityOpen, importPlan, busy]);

  // Ctrl+K (Cmd+K on a Mac) searches from anywhere, except over an open window: what's written there would be left behind.
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'k') return;
      e.preventDefault();
      if (document.querySelector('.palette')) setSearchOpen(false);
      else if (document.querySelector('[aria-modal="true"]')) showToast('Close this window first, then search.');
      else setSearchOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // The browser tab says where you are, and after moving to another page the keyboard starts from its title.
  const heading = useRef(null);
  useEffect(() => {
    document.title = `${pageLabel(view)} · My Digital Crib OS`;
    if (document.activeElement === document.body) heading.current?.focus({ preventScroll: true });
  }, [view]);

  const samples = useMemo(() => (sampleMode ? sampleCreators() : []), [sampleMode]);
  const list = sampleMode ? samples : creators;

  // ---- My calendar ----
  const sampleCalendar = useMemo(() => (sampleMode ? sampleEvents() : []), [sampleMode]);
  const calendarEvents = sampleMode ? sampleCalendar : events;
  const dealDates = useMemo(() => (sampleMode ? [] : [...businessItems(talent), ...campaignItems({ ...talent, creators }), ...financeItems(talent), ...dailyItems({ ...talent, creators })]), [sampleMode, talent, creators]);
  const tracked = useMemo(() => new Map(talent.outreach.filter((o) => o.eventId).map((o) => [o.eventId, { ...o, status: calendarStatus(o, talent.deals) }])), [talent.outreach, talent.deals]);
  const { outreachDay } = outreachSettings(talent.settings);
  const todayOpenCount = [...calendarEvents, ...creatorItems(list), ...dealDates].filter((e) => e.date === today() && !e.done).length;

  /** Saves a calendar item (used by the editor, drag and drop, done ticks and status changes). */
  async function saveEvent(item, { fromEditor = false, base = events.find((e) => e.id === item.id) } = {}) {
    if (sampleMode) {
      showToast('Sample preview is read-only. Switch to My workspace to plan your own week.');
      return false;
    }
    const problem = validateEvent(item);
    if (problem) {
      if (fromEditor) setEventError(problem);
      else showToast(problem);
      return false;
    }
    try {
      await saveRecord('event', item, { base });
      setEvents((all) => (all.some((e) => e.id === item.id) ? all.map((e) => (e.id === item.id ? item : e)) : [...all, item]));
      return true;
    } catch (err) {
      if (fromEditor) setEventError(err.message);
      else showToast(err.message);
      return false;
    }
  }

  async function removeEvent(item) {
    if (sampleMode || !window.confirm(`Delete “${eventLabel(item)}” from your calendar?`)) return;
    try {
      await deleteEvent(item.id);
      setEvents((all) => all.filter((e) => e.id !== item.id));
      setEventDraft(null);
      showToast('Removed from your calendar');
    } catch (err) {
      setEventError(err.message);
    }
  }

  /** Dragging a creator follow-up to another day changes the follow-up date on their profile. */
  async function moveFollowUp(creatorId, date) {
    if (sampleMode) {
      showToast('Sample preview is read-only. Switch to My workspace to plan your own week.');
      return;
    }
    const creator = creators.find((c) => c.id === creatorId);
    if (!creator || creator.followUp === date) return;
    const record = {
      ...creator,
      followUp: date,
      history: [`${new Date().toISOString()} | followUp: ${creator.followUp || '—'} → ${date} (calendar)`, ...(creator.history || [])].slice(0, 100),
    };
    try {
      await saveRecord('creator', record, { base: creator });
      setCreators((all) => all.map((c) => (c.id === record.id ? record : c)));
      showToast(`Follow-up with ${creator.firstName} moved to ${formatDate(date, { weekday: 'long', month: 'short', day: 'numeric' })}`);
    } catch (err) {
      showToast(err.message);
    }
  }

  /** Opens a window (the kinds are in crm/CrmWindows.jsx) or a creator's profile. Without a record it's a new one, with `start` filled in. */
  const openBusiness = (kind, record = null, start = {}, tab = '') => {
    if (kind === 'creator') return openCreator(record, { tab });
    if (record && !['verify', 'prepare', 'update', 'guidance', 'respond'].includes(kind)) remember(kind, record);
    return setWindows((all) => [...all, crmWindow(kind, record, start, tab)]);
  };
  const remember = (kind, record) => setPrefs((p) => ({ ...p, recent: withRecent(p.recent, kind, record.id) }));
  const openEvent = (event) => {
    setEventError('');
    setEventDraft({ value: { ...event }, isNew: false, base: event });
  };
  /** From My Day and the like: [kind, record, tab]. */
  /** Opens the review queue or the Crib HQ updates with the list that a figure counts. */
  const setFocus = (next) => {
    keepFocus(next);
    setFocusTime(next);
    if (!next) setFocusOpen(false);
  };
  /** Changes the one in progress as it is by then: time may be up while a thought is being saved. */
  const changeFocus = (change) =>
    setFocusTime((f) => {
      const next = f && { ...f, ...change(f) };
      keepFocus(next);
      return next;
    });
  const focusTime = {
    focus,
    start: (minutes, x) => {
      setFocus(newFocus(minutes, x));
      setFocusOpen(true);
    },
    open: () => setFocusOpen(true),
  };
  const toggleFocus = () => {
    setFocus(focus ? null : newFocus());
    showToast(focus ? 'Focus time stopped' : `${FOCUS_MINUTES} quiet minutes. The time left is at the top`);
  };
  const openCorporate = (page, start) => {
    goTo(page === 'tasks' ? TASKS : DISCOVERY);
    (page === 'tasks' ? setTasksStart : setDiscoveryStart)(start);
  };
  const openRecord = (kind, record, third) => (record ? openBusiness(kind, record, {}, typeof third === 'string' ? third : '') : openBusiness(kind, null, third));
  const openDate = ({ source, recordId, creatorId, pieceIds }) => {
    if (['follow-up', 'call', 'exclusivity'].includes(source)) return openCreator(creators.find((c) => c.id === creatorId));
    if (source === 'campaign') {
      const piece = pieceIds.length === 1 && talent.deliverables.find((p) => p.id === pieceIds[0]);
      const campaign = talent.campaigns.find((c) => c.id === recordId);
      return piece ? openBusiness('piece', piece) : campaign && openBusiness('campaign', campaign);
    }
    const record = talent[{ deal: 'deals', payment: 'payments', outreach: 'outreach', task: 'tasks', thread: 'threads', approval: 'approvals', report: 'reports' }[source]].find((x) => x.id === recordId);
    return record && openBusiness(source, record);
  };
  function moveDate(item, date) {
    if (item.locked) return showToast('This date can’t be moved here. Open it to change it.');
    const when = formatDate(date, { weekday: 'long', month: 'short', day: 'numeric' });
    if (item.source === 'follow-up') return moveFollowUp(item.creatorId, date);
    if (item.source === 'task') return talent.moveTask(item.recordId, { due: date }).then(() => showToast(`Moved to ${when}`), (err) => showToast(err.message));
    if (item.source === 'report') return talent.patchReport(item.recordId, { due: date }).then(() => showToast(`Moved to ${when}`), (err) => showToast(err.message));
    if (item.source === 'campaign') return talent.movePieceDates(item.pieceIds, item.field, date).then(() => showToast(`Deadline moved to ${when}`), (err) => showToast(err.message));
    const save = { deal: talent.patchDeal, payment: talent.patchPayment, outreach: talent.patchOutreach, thread: talent.patchThread, approval: talent.patchApproval }[item.source];
    return save(item.recordId, item.source === 'thread' ? { followUp: date } : { nextFollowUp: date }).then(
      () => showToast(`Follow-up moved to ${when}`),
      (err) => showToast(err.message),
    );
  }

  function addToCalendar(date, type) {
    if (sampleMode) setSampleMode(false);
    setEventError('');
    setEventDraft({ value: newEvent(date, type, outreachDay), isNew: true });
  }

  // Reminders: checked every 30 seconds while the workspace is open (any page).
  useEffect(() => {
    const SHOWN_KEY = 'my-digital-crib-os:reminders-shown:v1';
    const check = () => {
      let shown = {};
      try {
        shown = JSON.parse(localStorage.getItem(SHOWN_KEY) || '{}');
      } catch {
        shown = {};
      }
      const due = dueReminders([...events, ...creatorItems(creators), ...dealDates, ...overdueReminders(talent)], new Date(), shown);
      if (!due.length) return;
      due.forEach(({ event, key }) => {
        shown[key] = Date.now();
        const when = event.time ? formatTime(event.time) : event.date === today() ? 'today' : formatDate(event.date, { weekday: 'short', month: 'short', day: 'numeric' });
        const label = event.type === 'brand-outreach' ? `${event.brand} for ${event.creatorName}` : eventLabel(event);
        showToast(`Reminder: ${label} · ${when}`);
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification(`Reminder: ${label}`, { body: `${when}${event.notes ? ` · ${event.notes}` : ''}`, tag: key });
          } catch {
            /* some browsers only allow notifications from a service worker */
          }
        }
      });
      // forget reminders older than two days
      const cutoff = Date.now() - 2 * 86_400_000;
      Object.keys(shown).forEach((k) => shown[k] < cutoff && delete shown[k]);
      try {
        localStorage.setItem(SHOWN_KEY, JSON.stringify(shown));
      } catch {
        /* not critical */
      }
    };
    check();
    const timer = setInterval(check, 30_000);
    return () => clearInterval(timer);
  }, [events, creators, dealDates, talent]);

  const nicheNames = [...new Set(list.map((c) => c.niche).filter(Boolean))].sort();
  const nicheCounts = nicheNames
    .map((name) => ({ name, count: list.filter((c) => c.niche === name).length }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const dueList = list.filter(isDue);

  const runningCampaigns = new Set(talent.campaigns.filter(isRunning).map((c) => c.id));
  const duePieces = talent.deliverables.filter((p) => runningCampaigns.has(p.campaignId) && pieceDue(p)).length;
  const everything = useMemo(() => ({ ...talent, creators, events }), [talent, creators, events]);
  const day = useDay();
  const plan = useMemo(() => dayPlan(everything, day), [everything, day]);
  const pressing = { overdue: plan.overdue.length, today: plan.today.filter((x) => x.kind !== 'meeting').length };
  const lateApprovals = talent.approvals.filter((a) => approvalLate(a)).length;
  const waitingFiles = inbox?.files?.length || 0;
  const allNotices = useMemo(() => (loading ? [] : findNotices(everything, { files: waitingFiles, day, all: true })), [everything, waitingFiles, day, loading]);
  const notices = useMemo(() => (loading ? [] : findNotices(everything, { files: waitingFiles, day })), [everything, waitingFiles, day, loading]);
  useDesktopNotices(notices, prefs.desktopNotices && !loading, () => setNoticesOpen({ rule: '' }));
  const openNotice = (n) => {
    setNoticesOpen(null);
    if (n.page) goTo(n.page);
    else openRecord(...n.open);
  };
  const openPlanned = (x) => (x.task ? openRecord('task', x.task) : x.event ? openEvent(x.event) : x.open ? openRecord(...x.open) : openDate(x.item));
  const badges = useMemo(
    () => ({
      [MY_DAY]: { count: pressing.overdue + pressing.today, title: 'Late or for today' },
      [INBOX]: { count: talent.threads.filter((t) => inThreadView(t, 'reply')).length, title: 'Need a reply' },
      [APPROVALS]: { count: lateApprovals, title: 'Late' },
      [PIPELINE]: { count: dueList.length, title: 'Follow-ups due now' },
      [TREND_REPORT]: { count: talent.reports.filter((r) => reportLate(r)).length, title: 'Late' },
      [CALENDAR]: { count: todayOpenCount, title: 'Open items today' },
      [WORKFLOWS]: { count: lib.workflowRuns.filter((run) => run.status === 'active' && !run.archived).length, title: 'In progress' },
      [OUTREACH]: { count: talent.outreach.filter((o) => outreachDue(o, talent)).length, title: 'Follow-ups due' },
      [DEALS]: { count: talent.deals.filter((d) => dealDue(d)).length, title: 'Follow-ups due' },
      [DELIVERABLES]: { count: duePieces, title: 'Due now' },
      [PAYMENTS]: { count: talent.payments.filter((p) => paymentDue(p)).length, title: 'Late or to follow up' },
      [ONBOARDING]: { count: creators.filter((c) => openChecklist(talent.checklists, c.id)).length, title: 'In progress' },
      [IMPORTS]: { count: waitingFiles, title: 'Files waiting in your folder' },
    }),
    [waitingFiles, dueList.length, todayOpenCount, lib.workflowRuns, creators, talent, plan, lateApprovals],
  );

  function matches(c) {
    const q = query.trim().toLowerCase();
    return (
      (filter === 'All creators' ||
        (filter === 'Missing information' && missingDetails(c).length > 0) ||
        (filter === UNDER_MIN_FILTER && isUnderMinimum(c)) ||
        (filter === 'Follow-up needed' && (isDue(c) || stageOf(c) === filter)) ||
        (filter === 'Not yet contacted' && EARLY_STAGES.includes(stageOf(c))) ||
        c.approval === filter ||
        stageOf(c) === filter ||
        c.fit === filter ||
        (filter === 'Crib Partner referral' && ['Ready to send', 'Sent'].includes(c.partnerStatus))) &&
      (!nicheFilter || c.niche === nicheFilter) &&
      (!ownerFilter || c.owner === ownerFilter) &&
      (!q || searchText(c).includes(q))
    );
  }
  const hiddenMonths = (months) => changePrefs({ hiddenMonths: months });
  const everyone = list.filter(matches);
  const found = view === 'Creators' && !prefs.showArchived && !query.trim() ? everyone.filter((c) => !isArchived(c)) : everyone; // a search looks at everyone
  const filtered = view === 'Creators' ? sortByAdded(withoutMonths(found, prefs.hiddenMonths), addedOrder) : found;

  /** Opens a profile. `tab` shows one part of it; `start` fills in a new creator. */
  function openCreator(c, { tab = '', start = {} } = {}) {
    setFormError('');
    setDraftTab(tab);
    if (c && creators.some((x) => x.id === c.id)) remember('creator', c);
    const value = c ? withDefaults(c) : { ...EMPTY_CREATOR, ...start, id: crypto.randomUUID(), history: [] };
    setDraftBase(c ? value : null);
    setDraft(value);
  }

  /** A creator saved somewhere other than the profile form: show it, and keep what's being typed in an open profile. */
  function creatorSaved(saved) {
    const next = withDefaults(saved);
    setCreators((all) => all.map((c) => (c.id === next.id ? next : c)));
    if (draft?.id !== next.id) return;
    const changed = Object.keys(next).filter((key) => JSON.stringify(next[key]) !== JSON.stringify(draftBase?.[key]));
    setDraftBase(next);
    setDraft((d) => d && { ...d, ...Object.fromEntries(changed.map((key) => [key, next[key]])) });
  }

  /** Saves a creator with a line in their history about what changed. Rejects with a message to show. */
  async function storeCreator(value, { base } = {}) {
    const problem = validateWorkflow(value);
    if (problem) throw new Error(problem);
    const existing = creators.find((c) => c.id === value.id);
    // Nobody moves towards outreach before they're checked in the company's Crib HQ, however the change is made.
    const held = stageProblem(existing || { ...value, outreach: 'Discovered' }, stageOf(value), talent.settings);
    if (held) throw new Error(existing ? held : `${held} Save them as “Discovered” first, then record the check.`);
    const changed = (key) => JSON.stringify(existing[key] ?? '') !== JSON.stringify(value[key] ?? '');
    const summary = existing
      ? [
          ...TRACKED_CHANGES.filter(changed).map((key) => `${key}: ${existing[key] || '—'} → ${value[key] || '—'}`),
          ...Object.entries(TRACKED_PARTS).flatMap(([key, text]) => (changed(key) ? [text] : [])),
        ].join(' · ')
      : 'Creator added';
    const record = { ...value, history: summary ? [`${new Date().toISOString()} | ${summary}`, ...(value.history || [])].slice(0, 100) : value.history };
    await saveRecord('creator', record, { base });
    setCreators((all) => (existing ? all.map((c) => (c.id === record.id ? record : c)) : [record, ...all]));
    // Someone who has just signed or joined: offer to add them to My Roster. Never done without asking.
    const relationship = { Signed: 'Signed Creator', Partnered: 'Partnered Creator' }[record.outreach];
    if (relationship && existing?.outreach !== record.outreach && !onRoster(record)) setRelating({ creator: record, start: relationship });
    return record;
  }

  /** Accounts, followers and views typed on the Pricing page. Resolves to the saved creator, or null. */
  async function saveEstimate(creator, changes) {
    if (sampleMode) {
      showToast('Sample preview is read-only. Switch to My workspace to edit creators.');
      return null;
    }
    try {
      const saved = await storeCreator({ ...creator, ...changes }, { base: creator });
      showToast(`Saved to ${creator.firstName || 'their'}${creator.firstName ? '’s' : ''} profile`);
      return saved;
    } catch (err) {
      showToast(err.message);
      return null;
    }
  }

  async function saveCreator() {
    if (sampleMode) {
      showToast('Sample preview is read-only. Switch to My workspace to add creators.');
      return;
    }
    setBusy(true);
    setFormError('');
    try {
      await storeCreator(draft, { base: draftBase });
      setDraft(null);
      showToast('Creator saved');
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  }

  /** Moves someone along the pipeline from the board or table. */
  async function moveStage(creator, stage) {
    if (!(await confirmStage(creator, stage, { settings: talent.settings, onCheck: () => openBusiness('verify', creator) }))) return;
    try {
      await storeCreator({ ...creator, outreach: stage }, { base: creator });
      showToast(`${fullName(creator)} moved to ${stage}`);
    } catch (err) {
      showToast(err.message, 8000);
      if (stage === 'Call booked') openCreator(creator, { tab: 'recruitment' }); // it needs the calendar details
    }
  }

  async function removeCreator() {
    if (!draft || sampleMode) return;
    const linked = linkedCount(talent, draft.id);
    const answer = await ask({
      title: `Delete ${fullName(draft)}?`,
      body: (
        <p>
          Their profile and history{linked ? `, and ${plural(linked, 'linked record')} (analytics, rates, contact log, files, checklists),` : ''} will be deleted permanently.
          {talent.deals.some((d) => d.creatorId === draft.id) || talent.outreach.some((o) => o.creatorId === draft.id) ? ' Their deals and brand outreach stay, with their name.' : ''}
          {onRoster(draft) ? ' If you only stopped working together, mark them as a former creator instead.' : ''}
        </p>
      ),
      actions: [{ value: 'delete', label: 'Delete permanently', tone: 'danger' }],
    });
    if (answer !== 'delete') return;
    setBusy(true);
    try {
      await talent.deleteCreator(draft.id);
      setCreators((all) => all.filter((c) => c.id !== draft.id));
      setDraft(null);
      showToast('Creator deleted');
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function importCsv(file, { research = false } = {}) {
    if (sampleMode) {
      showToast('Switch to My workspace to import');
      return;
    }
    setImportErrors([]);
    try {
      const plan = planImport(await file.text(), creators, undefined, { research });
      if (plan.errors.length) {
        setImportErrors(plan.errors);
        return;
      }
      if (!plan.newRecords.length && !plan.updates.length && !plan.unclear.length) {
        showToast(plan.unchanged || plan.duplicatesInFile ? 'Nothing to import: everyone in that file is already up to date' : 'No creators found in that file');
        return;
      }
      setImportPlan({ plan, fileName: file.name, doubts: doubtful(plan.newRecords, creators) });
    } catch (err) {
      showToast(err.message);
    }
  }

  /** Saves what the import window confirmed: new creators and/or chosen updates. */
  async function confirmImport(choice) {
    setBusy(true);
    try {
      const plan = applyImportPlan(importPlan.plan, choice);
      const checked = new Map(importPlan.doubts.map(({ record, matches }) => [record.id, matches])); // ticked as a different person
      const first = holdStages(plan.added.map((c) => (checked.has(c.id) ? asDifferent(c, checked.get(c.id)) : c)), creators, talent.settings);
      const second = holdStages(plan.updated, creators, talent.settings);
      const [added, updated, waiting] = [first.records, second.records, first.held + second.held];
      await saveImport(added, updated);
      setImportPlan(null);
      const parts = [added.length && `${plural(added.length, 'creator')} added`, updated.length && `${plural(updated.length, 'creator')} updated`, waiting && `${waiting} kept in an earlier stage until you check them in Crib HQ`].filter(Boolean);
      showToast(parts.join(' · ') || 'Nothing changed');
    } catch (err) {
      showToast(err.message);
    } finally {
      await load();
      setBusy(false);
    }
  }

  /** Copies and says so. Resolves to whether it worked. */
  const copyText = useCallback(
    (text, success, failure = 'Couldn’t copy. Select the text and copy it yourself.', write = (all) => navigator.clipboard.writeText(all)) =>
      write(text).then(
        () => {
          showToast(success, 5000);
          return true;
        },
        () => {
          showToast(failure, 6000);
          return false;
        },
      ),
    [],
  );

  // ---- Prompt Library ----
  const used = (prompt) => !prompt.email && lib.recordUse([prompt.id]).catch(() => {}); // only a statistic: never in the way
  /** Fills in an email template with the same window as prompts. */
  const useTemplate = (template, start) => template && setPersonalizing({ prompt: { ...template, email: true }, start });
  const copyPrompt = async (prompt) => (await copyText(prompt.body, copiedMessage(prompt))) && used(prompt);
  function exportPrompt(what, kind) {
    const several = Array.isArray(what);
    const name = several ? `prompts-${today()}` : fileNameFor(what.title);
    if (kind === 'txt') download(toTxt(what), `${name}.txt`);
    if (kind === 'md') download(toMarkdown(what, lib.promptCategories), `${name}.md`, 'text/markdown');
    if (kind === 'json') download(toJson(several ? what : [what], { versions: lib.promptVersions, categories: lib.promptCategories }), `${name}.json`, 'application/json');
    showToast(several ? `${plural(what.length, 'prompt')} exported` : 'Prompt exported');
  }
  /** Prompts also use a creator's latest analytics and approved rates (see talent/model.js). */
  const withRelated = (c) => ({ ...c, related: { analytics: talent.analytics, rates: talent.rates } });
  const promptCreators = useMemo(() => creators.map(withRelated), [creators, talent.analytics, talent.rates]);
  const brandNames = useMemo(() => {
    const names = new Map([...knownBrands(events), ...talent.brands].map((brand) => [brand.name.trim().toLowerCase(), brand.name.trim()]));
    return [...names.values()].sort((a, b) => a.localeCompare(b));
  }, [events, talent.brands]);

  /** Starts a workflow from a profile or brand request, which closes first (asking when it has unsaved changes). */
  async function startWorkflowFrom(workflow, links, hasUnsaved = false) {
    if (hasUnsaved) {
      const answer = await ask({
        title: 'Leave without saving?',
        body: <p>The changes you made here aren’t saved yet.</p>,
        cancel: 'Stay here',
        actions: [{ value: 'leave', label: 'Leave without saving', tone: 'danger' }],
      });
      if (!answer) return;
    }
    setDraft(null);
    setEventDraft(null);
    setWindows([]);
    goTo(WORKFLOWS);
    setWorkflowAsk({ tab: 'workflows', starting: workflow, links });
  }

  function creatorTable(rows) {
    const mailAccount = gmailAccount(everything);
    return (
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>CREATOR</th>
              {view === 'Creators' && <AddedHeading order={addedOrder} onOrder={setAddedOrder} />}
              <th>NICHE</th>
              <th>FOLLOWERS</th>
              <th>ENGAGEMENT</th>
              <th>FIT</th>
              <th>APPROVAL</th>
              <th>OUTREACH</th>
              <th>OWNER</th>
              <th>FOLLOW-UP</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((c, i) => (
              <tr key={c.id} tabIndex={0} onClick={() => openCreator(c)} onKeyDown={(e) => e.key === 'Enter' && openCreator(c)}>
                <td>
                  <div className="person">
                    <span className={`avatar a${i % 5}`}>
                      {c.firstName?.[0]}
                      {c.lastName?.[0]}
                    </span>
                    <span>
                      <strong>
                        {c.firstName} {c.lastName}
                      </strong>
                      <small>{c.email || 'Email missing'}</small>
                    </span>
                  </div>
                </td>
                {view === 'Creators' && <AddedCell creator={c} />}
                <td>{c.niche || <span className="muted">Not added</span>}</td>
                <td>
                  <strong>{formatFollowers(c.followers)}</strong>
                  {isUnderMinimum(c) && <small className="under">Below minimum</small>}
                </td>
                <td>{c.engagementRate !== '' && c.engagementRate !== undefined ? `${c.engagementRate}%` : '—'}</td>
                <td>
                  <Badge value={c.fit || 'Pending assessment'} />
                </td>
                <td>
                  <Badge value={c.approval} />
                </td>
                <td>
                  <Badge value={stageOf(c)} />
                </td>
                <td>
                  <span className="ownerDot">{c.owner?.[0] || '?'}</span>
                  {c.owner || 'Unassigned'}
                </td>
                <td className={isDue(c) ? 'due' : ''}>
                  {c.followUp || '—'}
                  {isDue(c) && <small>Due now</small>}
                  {view === 'Follow-ups' && creatorGmail(c, mailAccount) && (
                    <a className="outLink" href={creatorGmail(c, mailAccount)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                      Gmail ↗
                    </a>
                  )}
                </td>
                <td>
                  <button className="icon" aria-label={`Edit ${c.firstName}`}>
                    <ChevronRight size={17} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <div className="empty">
            <Users size={28} />
            <h3>{list.length ? 'No creators match these filters' : 'Your next great partnership starts here'}</h3>
            <p>{list.length ? 'Try another search or clear your filters.' : 'Add your first creator or import a CSV to start building your roster.'}</p>
            <button onClick={() => (list.length ? goTo('Creators') : openCreator())}>
              {list.length ? 'Clear filters' : '+ Add your first creator'}
            </button>
          </div>
        )}
      </div>
    );
  }

  const importProblems = importErrors.length > 0 && (
      <div className="error importErrors" role="alert">
        <b>Nothing was imported. Fix {importErrors.length === 1 ? 'this row' : 'these rows'} and try again:</b>
        <ul>
          {importErrors.slice(0, 8).map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
        {importErrors.length > 8 && <p>…and {plural(importErrors.length - 8, 'more row')}.</p>}
        <button onClick={() => setImportErrors([])}>Dismiss</button>
      </div>
    );

  // Quick commands of Ctrl+K. The one that belongs to the page you're on goes first.
  const pageNew = BUSINESS_PAGES[view]?.[0];
  const add = (kind, title, say = '', start) => ({ id: `add-${kind}`, title, say: `new create ${say}`, run: () => openBusiness(kind, null, start) });
  const commands = [
    { id: 'add-creator', title: 'Add creator', say: 'new create talent prospect', run: () => openCreator() },
    add('brand', 'Add brand', 'company agency'),
    add('contact', 'Add contact', 'person email'),
    add('deal', 'Add deal', 'offer negotiation'),
    add('task', 'Add task', 'to do reminder'),
    add('outreach', 'Start brand outreach', 'pitch'),
    add('payment', 'Add payment', 'invoice'),
    add('approval', 'Ask for an approval', '', { requestedOn: today() }),
    add('report', 'Create report', 'trend issue add'),
    add('entry', 'Add to the Knowledge Base', 'note rule'),
    { id: 'respond', title: 'Prepare an AI response', say: 'ai reply email conversation answer', run: () => openBusiness('respond', { id: 'respond' }) },
    { id: 'guidance', title: 'See relevant guidance', say: 'handbook rules help knowledge', run: () => openBusiness('guidance', { id: 'guidance', topics: ['corporate'] }) },
    { id: 'queue', title: 'Check creators in Crib HQ', say: 'verify queue review corporate', run: () => openCorporate('discovery', 'pending') },
    { id: 'updates', title: 'Crib HQ updates', say: 'corporate pending company', run: () => openCorporate('tasks', 'open') },
    { id: 'event', title: 'Add to calendar', say: 'new create meeting event', run: () => addToCalendar(today(), 'task') },
    { id: 'prompt', title: 'Create prompt', say: 'new add ai', run: () => setEditingPrompt({ prompt: null }) },
    { id: 'personalize', title: 'Personalize a prompt', say: 'ai fill in copy', mode: 'prompt' },
    { id: 'import', title: 'Import a file', say: 'csv upload', run: () => goTo(IMPORTS) },
    { id: 'calendar', title: 'Open calendar', say: 'week', run: () => goTo(CALENDAR) },
    { id: 'notices', title: 'See notices', say: 'alerts attention notifications', run: () => setNoticesOpen({ rule: '' }) },
    { id: 'backup', title: 'Backup & restore', say: 'save copy download', run: () => setBackupOpen(true) },
    { id: 'notebook', title: 'Open my notebook', say: 'today day week note write', run: () => setNotebookOpen(true) },
    { id: 'focus', title: focus ? 'Stop the focus time' : 'Focus for 25 minutes', say: 'timer pomodoro coffee', run: toggleFocus },
    { id: 'tutorial', title: 'Play the tutorial', say: 'help learn how guide game levels', run: () => setTutorial('levels') },
    { id: 'look', title: 'Change the look', say: 'personalize theme color background', run: () => setPersonalizeOpen(true) },
    { id: 'mode', title: mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode', say: 'theme', run: () => setAppearance((a) => ({ ...a, mode: mode === 'dark' ? 'light' : 'dark' })) },
    lock.enabled ? { id: 'lock', title: 'Lock now', say: 'password', run: lock.lockNow } : { id: 'lock', title: 'Set a password', say: 'lock security', run: () => setSecurityOpen(true) },
  ].sort((a, b) => Number(b.id === `add-${pageNew}`) - Number(a.id === `add-${pageNew}`));

  const [title, subtitle] = HEADINGS[view];
  const ownPage = ['Overview', INSIGHTS, PROMPTS, WORKFLOWS, ROSTER, DISCOVERY, PIPELINE, ONBOARDING, BRANDS, CONTACTS, OUTREACH, DEALS, CAMPAIGNS, DELIVERABLES, FINANCE, REVENUE, COMMISSIONS, PAYMENTS, MY_DAY, INBOX, TASKS, APPROVALS, WAITING_FOR, AUTOMATIONS, IMPORTS, TREND_REPORT, PERFORMANCE, KNOWLEDGE, DOCUMENTS, TEMPLATES].includes(view); // no general reminders around these
  const trendPrompt = lib.prompts.find((p) => p.id === TREND_PROMPT_ID);
  const masterPrompt = trendPrompt?.body || trendReportTemplate;
  const draftIsSaved = draft ? creators.some((c) => c.id === draft.id) : false;

  return (
    <div className="app">
      <button
        type="button"
        className="skipLink"
        onClick={() => {
          heading.current?.focus();
          heading.current?.scrollIntoView({ block: 'center' });
        }}
      >
        Skip to the page
      </button>
      <div
        className={`backdrop${appearance.background !== 'theme' ? '' : look.pixel ? ' pixelWall' : look.glass ? ' glassBackdrop' : ''}${look.motion ? ' moving' : ''}`}
        style={look.backdrop}
        aria-hidden="true"
      >
        {look.tint && <div className="backdropTint" style={look.tint} />}
        {look.motion && !look.pixel && <GlassBackdrop mode={mode} />}
        {look.motion && look.pixel === 'cozy' && <CozyGlow />}
      </div>
      {look.motion && <PointerLight />}
      <Cabinet
        view={view}
        goTo={(page) => {
          if (page === WORKFLOWS) setWorkflowAsk({ tab: 'workflows' });
          goTo(page);
        }}
        badges={badges}
        prefs={prefs}
        onPrefs={changePrefs}
        lock={lock}
        onBackup={() => setBackupOpen(true)}
        onPersonalize={() => setPersonalizeOpen(true)}
        onSecurity={() => setSecurityOpen(true)}
        onReferrals={() => goTo('Creators', 'Crib Partners referral')}
        withCat={look.pixel === 'cozy'}
        moving={appearance.motion !== false}
      />
      <main>
        <header>
          <span>
            Workspace <ChevronRight size={13} /> <b>{pageLabel(view)}</b>
          </span>
          <div className="headerRight">
            {focus && (
              <FocusPill
                focus={focus}
                page={pageLabel(view)}
                onOpen={focusTime.open}
                onOver={() => {
                  changeFocus(() => ({ over: true }));
                  showToast('Time’s up. Stretch a little');
                }}
              />
            )}
            <button className="searchButton" onClick={() => setSearchOpen(true)} aria-label="Search everything (Ctrl+K)" title="Search everything (Ctrl+K)">
              <Search size={15} />
              <span>Search</span>
              <kbd>Ctrl K</kbd>
            </button>
            <button className="tutorialButton" onClick={() => setTutorial('levels')} aria-label="Tutorial" title="Learn what everything does">
              <Gamepad2 size={15} />
              <span>Tutorial</span>
            </button>
            <button onClick={() => setNoticesOpen({ rule: '' })} aria-label={notices.length ? `Notices: ${notices.length}` : 'Notices: nothing new'} title="What needs your attention">
              <Bell size={15} />
              {notices.length > 0 && <span className="bellCount">{notices.length > 99 ? '99+' : notices.length}</span>}
            </button>
            <button
              className="modeToggle"
              onClick={() => setAppearance((a) => ({ ...a, mode: mode === 'dark' ? 'light' : 'dark' }))}
              aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={mode === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {mode === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button className="private" onClick={() => setSecurityOpen(true)} title="Password & lock settings">
              <i />
              {lock.enabled ? 'Password protected' : 'Private workspace'}
            </button>
            <span className="miniAvatar">I</span>
          </div>
        </header>

        <div className="content" key={view}>
          <PageGuard>
          <Suspense fallback={<p className="pageLoading" role="status">Opening…</p>}>
          <div className="heading">
            <div>
              <div className="eyebrow">MY DIGITAL CRIB OS / {pageLabel(view).toUpperCase()}</div>
              <h1 ref={heading} tabIndex={-1}>
                {title}
              </h1>
              <p>{subtitle}</p>
            </div>
            {look.pixel === 'cozy' && view !== 'Overview' && <CozyShelf group={PAGES.find((page) => page.id === view)?.group} moving={appearance.motion !== false} />}
            {look.pixel === 'cafe' && view !== 'Overview' && <i className="pixelArt" data-group={PAGES.find((page) => page.id === view)?.group} aria-hidden="true" />}
            {view === CALENDAR ? (
              <button className="primary" onClick={() => addToCalendar(today(), 'task')}>
                <Plus size={17} />
                Add to calendar
              </button>
            ) : view === PROMPTS ? (
              <button className="primary" onClick={() => setEditingPrompt({ prompt: null })}>
                <Plus size={17} />
                New prompt
              </button>
            ) : view === WORKFLOWS ? (
              <button className="primary" onClick={() => setWorkflowAsk({ tab: 'workflows', editing: 'new' })}>
                <Plus size={17} />
                New workflow
              </button>
            ) : view === ROSTER ? (
              <button className="primary" onClick={() => setChoosing(true)}>
                <Plus size={17} />
                Add to My Roster
              </button>
            ) : view === DISCOVERY ? (
              <button className="primary" onClick={() => openCreator(null, { tab: 'profile', start: { outreach: 'Discovered', discoveryDate: today() } })}>
                <Plus size={17} />
                Add prospect
              </button>
            ) : view === ONBOARDING ? (
              <button className="primary" onClick={() => setChoosing(true)}>
                <Plus size={17} />
                Start {checklistKind}
              </button>
            ) : view === AUTOMATIONS ? (
              <button className="primary" onClick={() => setEditingAutomation({ record: newAutomation(), isNew: true })}>
                <Plus size={17} />
                Add automation
              </button>
            ) : NO_BUTTON.includes(view) ? null : BUSINESS_PAGES[view] ? (
              <button className="primary" onClick={() => openBusiness(BUSINESS_PAGES[view][0], null, BUSINESS_PAGES[view][2]?.())}>
                <Plus size={17} />
                {BUSINESS_PAGES[view][1]}
              </button>
            ) : view === TEMPLATES ? (
              <button className="primary" onClick={() => setEditingTemplate({ record: newTemplate(), isNew: true })}>
                <Plus size={17} />
                New template
              </button>
            ) : (
              <button
                className="primary"
                onClick={() => {
                  if (sampleMode) setSampleMode(false);
                  openCreator();
                }}
              >
                <Plus size={17} />
                Add creator
              </button>
            )}
          </div>

          {look.pixel === 'cozy' && view === 'Overview' && <CozyDesk mode={mode} moving={appearance.motion !== false} focus={!!focus && !focus.over} onNotebook={() => setNotebookOpen(true)} onFocus={toggleFocus} />}
          {look.pixel === 'cafe' && view === 'Overview' && <div className="pixelScene" aria-hidden="true" />}
          <div className={`modebar${view === 'Overview' || sampleMode ? '' : ' quiet'}`}>
            <div>
              <span className={`liveDot ${sampleMode ? 'sample' : ''}`} />
              {sampleMode ? (
                <>
                  <b>Sample preview</b>
                  <span>Fictional creators · changes are not saved</span>
                </>
              ) : (
                <>
                  <b>My workspace</b>
                  <span>{loading ? 'Loading…' : `${plural(creators.length, 'saved creator')}`}</span>
                </>
              )}
            </div>
            <div className="modebarActions">
              {fileStatus.error && (
                <button className="backupNudge warn" onClick={() => setBackupOpen(true)}>
                  <TriangleAlert size={13} />
                  Not saved to file
                </button>
              )}
              {!sampleMode && needsBackup({ hasData: creators.length > 0 || events.length > 0, lastBackup }) && (
                <button className="backupNudge" onClick={() => setBackupOpen(true)}>
                  <DatabaseBackup size={13} />
                  {lastBackup ? 'Time for a backup' : 'Back up your data'}
                </button>
              )}
            </div>
          </div>

          {loadError && (
            <div className="error">
              {loadError} <button onClick={load}>Retry</button>
            </div>
          )}

          {!ownPage && (
          <div className="rule">
            <span className="ruleIcon">
              <CircleCheck size={18} />
            </span>
            <b>Talent starts at {MIN_FOLLOWERS_LABEL} followers.</b>
            <span>Below the minimum? Keep the connection through Crib Partners.</span>
            <button onClick={() => goTo('Creators', UNDER_MIN_FILTER)}>
              Review eligibility <ArrowRight size={15} />
            </button>
          </div>
          )}

          {view === 'Overview' && (loading ? <p className="pageLoading" role="status">Opening your workspace…</p> : (
            <OverviewPage
              data={everything}
              plan={plan}
              day={day}
              crm={talent}
              notices={notices}
              allNotices={allNotices}
              prefs={prefs}
              onPrefs={changePrefs}
              notify={showToast}
              goTo={goTo}
              onOpen={openRecord}
              onPlan={openPlanned}
              now={focusTime}
              short={prefs.shortPages}
              onShort={(shortPages) => changePrefs({ shortPages })}
              onNotice={openNotice}
              onNotices={(rule) => setNoticesOpen({ rule })}
              onAddCreator={() => openCreator()}
              onImport={() => goTo(IMPORTS)}
              onCorporate={openCorporate}
              onSaveEvent={saveEvent}
              onMoveItem={moveDate}
              nicheCounts={nicheCounts}
              onNiche={(name) => {
                goTo('Creators');
                setNicheFilter(name);
              }}
            />
          ))}
          {view === INSIGHTS && !loading && <InsightsPage data={everything} day={day} prefs={prefs} onPrefs={changePrefs} goTo={goTo} onOpen={openRecord} />}

          {[PIPELINE, 'Creators', 'Follow-ups'].includes(view) && (
            <div className="pageTabs">
              <Segmented label="Recruitment" value={view} options={[[PIPELINE, 'Pipeline', Columns3], ['Creators', 'All creators', Users], ['Follow-ups', dueList.length ? `Follow-ups (${dueList.length})` : 'Follow-ups', Clock3]]} onChange={(page) => goTo(page)} />
            </div>
          )}

          {(view === 'Creators' || view === 'Follow-ups') && (
            <section className="panel database">
              <div className="toolbar">
                <div className="search">
                  <Search size={17} />
                  <input
                    aria-label="Search creators"
                    placeholder="Search names, emails, brands, notes…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <select aria-label="Filter by niche" value={nicheFilter} onChange={(e) => setNicheFilter(e.target.value)}>
                  <option value="">All niches</option>
                  {nicheNames.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
                <select aria-label="Filter by owner" value={ownerFilter} onChange={(e) => setOwnerFilter(e.target.value)}>
                  <option value="">All owners</option>
                  {[...new Set(list.map((c) => c.owner).filter(Boolean))].map((owner) => (
                    <option key={owner}>{owner}</option>
                  ))}
                </select>
                <button onClick={() => downloadCsv(creatorsToCsv(filtered), 'crib-creators.csv')}>
                  <Download size={16} />
                  Export CSV
                </button>
                <button disabled={busy} onClick={() => fileInput.current?.click()}>
                  <Upload size={16} />
                  Import CSV
                </button>
                <input
                  ref={fileInput}
                  hidden
                  type="file"
                  accept=".csv"
                  onChange={(e) => {
                    if (e.target.files?.[0]) importCsv(e.target.files[0]);
                    e.target.value = '';
                  }}
                />
              </div>

              {importProblems}

              <div className="filters">
                {FILTERS.map((name) => (
                  <button key={name} className={filter === name ? 'chosen' : ''} onClick={() => setFilter(name)}>
                    {name}
                  </button>
                ))}
              </div>
              {view === 'Creators' && (
                <>
                  <AddedMonths creators={list} hidden={prefs.hiddenMonths} onHidden={hiddenMonths} />
                  <ArchivedToggle creators={list} shown={prefs.showArchived} onShown={(showArchived) => changePrefs({ showArchived })} />
                </>
              )}
              <div className="resultcount">
                {plural(filtered.length, 'creator')} <span>Click a creator to review their full profile</span>
              </div>
              {creatorTable(filtered)}
            </section>
          )}

          {view === TEMPLATES && !loading && (
            <TemplatesPage crm={talent} templates={templates} editing={editingTemplate} onEdit={setEditingTemplate} onUse={(template) => useTemplate(template)} notify={showToast} copy={copyText} />
          )}

          {view === CALENDAR && (
            <CalendarPage
              key={dataVersion}
              events={calendarEvents}
              creators={list}
              businessItems={dealDates}
              tracked={tracked}
              outreachDay={outreachDay}
              onOpenBusiness={openDate}
              onMoveBusiness={moveDate}
              readOnly={sampleMode}
              notify={showToast}
              onSave={(item) => saveEvent(item)}
              onMoveFollowUp={moveFollowUp}
              onOpenCreator={(c) => openCreator(c)}
              onEdit={(value) => {
                setEventError('');
                const base = calendarEvents.find((e) => e.id === value.id);
                setEventDraft({ value, isNew: !base, base });
              }}
            />
          )}

          {view === ROSTER && <RosterPage creators={creators} talent={talent} choosing={choosing} onChoosing={setChoosing} onRelate={(creator) => setRelating({ creator })} onOpenCreator={(c) => openCreator(c)} />}

          {view === PIPELINE && <PipelinePage creators={list} prefs={prefs} onPrefs={changePrefs} readOnly={sampleMode} onMove={moveStage} onOpenCreator={(c) => openCreator(c, { tab: 'recruitment' })} />}

          {view === DISCOVERY && (
            <>
              {importProblems}
              <DiscoveryPage
                creators={list}
                hiddenMonths={prefs.hiddenMonths}
                onHiddenMonths={hiddenMonths}
                talent={talent}
                start={discoveryStart}
                copy={copyText}
                onCreatorSaved={creatorSaved}
                workflow={lib.workflows.find((w) => w.id === 'starter-flow-creator-discovery' && !w.archived)}
                busy={busy}
                notify={showToast}
                onImport={(file) => importCsv(file, { research: true })}
                onWorkflow={(workflow) => startWorkflowFrom(workflow, {})}
                onOpenCreator={(c, tab = 'recruitment') => openCreator(c, { tab })}
              />
            </>
          )}

          {view === ONBOARDING && (
            <ChecklistsPage
              creators={creators}
              talent={talent}
              kind={checklistKind}
              onKind={setChecklistKind}
              choosing={choosing}
              onChoosing={setChoosing}
              notify={showToast}
              onRelate={(creator) => setRelating({ creator })}
              onOpenCreator={(c) => openCreator(c, { tab: 'profile' })}
            />
          )}

          {view === BRANDS && <BrandsPage crm={talent} creators={creators} onOpen={openBusiness} />}
          {view === CONTACTS && <ContactsPage crm={talent} notify={showToast} onOpen={openBusiness} />}
          {view === OUTREACH && (
            <OutreachPage
              crm={talent}
              creators={creators}
              requests={events.filter((e) => e.type === 'brand-outreach' && !tracked.has(e.id) && !['Deal agreed', 'Declined'].includes(e.status))}
              prefs={prefs}
              onPrefs={changePrefs}
              notify={showToast}
              onOpen={openBusiness}
            />
          )}
          {view === DEALS && <DealsPage crm={talent} creators={creators} prefs={prefs} onPrefs={changePrefs} notify={showToast} onOpen={openBusiness} />}

          {view === CAMPAIGNS && <CampaignsPage crm={talent} creators={creators} notify={showToast} onOpen={openBusiness} onOpenCreator={(c) => openCreator(c, { tab: 'brands' })} />}
          {view === DELIVERABLES && <DeliverablesPage crm={talent} creators={creators} prefs={prefs} onPrefs={changePrefs} notify={showToast} onOpen={openBusiness} />}

          {view === FINANCE && <FinancePage crm={talent} creators={creators} prefs={prefs} onPrefs={changePrefs} notify={showToast} onOpen={openBusiness} goTo={goTo} onCorporate={openCorporate} />}
          {view === REVENUE && <RevenuePage crm={talent} creators={creators} prefs={prefs} onPrefs={changePrefs} />}
          {view === COMMISSIONS && <CommissionsPage crm={talent} creators={creators} notify={showToast} onOpen={openBusiness} />}
          {view === MY_DAY && !loading && (
            <MyDayPage onCorporate={openCorporate}
              now={focusTime}
              short={prefs.shortPages}
              onShort={(shortPages) => changePrefs({ shortPages })}
              data={everything}
              crm={talent}
              notify={showToast}
              copy={copyText}
              goTo={goTo}
              onOpen={openRecord}
              onItem={openDate}
              onMoveItem={moveDate}
              onEvent={openEvent}
              onSaveEvent={saveEvent}
            />
          )}
          {view === TASKS && !loading && <TasksPage key={tasksStart} start={tasksStart} data={everything} crm={talent} notify={showToast} onOpen={openRecord} taskView={prefs.taskView} onTaskView={(taskView) => changePrefs({ taskView })} onFocus={focusTime.start} />}
          {view === INBOX && !loading && <InboxPage data={everything} crm={talent} lib={lib} notify={showToast} copy={copyText} onOpen={openRecord} onPrompt={(prompt) => setPersonalizing({ prompt })} />}
          {view === APPROVALS && !loading && <ApprovalsPage data={everything} crm={talent} creators={creators} notify={showToast} onOpen={openRecord} />}
          {view === WAITING_FOR && !loading && (
            <WaitingPage data={everything} crm={talent} lib={lib} notify={showToast} onOpen={openRecord} onPrompt={(prompt, start) => setPersonalizing({ prompt, start })} onMoveFollowUp={moveFollowUp} />
          )}
          {view === AUTOMATIONS && !loading && (
            <AutomationsPage
              crm={talent}
              lib={lib}
              editing={editingAutomation}
              onEdit={setEditingAutomation}
              notify={showToast}
              onPrompt={(prompt) => setPersonalizing({ prompt })}
              onWorkflow={(workflow) => startWorkflowFrom(workflow, {})}
              onImport={(automation) => {
                importInput.current.automation = automation;
                importInput.current.click();
              }}
            />
          )}
          {view === IMPORTS && !loading && (
            <ImportCenterPage crm={talent} inbox={inbox} onInbox={checkInbox} onReview={setReviewing} onPrompts={() => setPromptWindow('import')} onSaved={refreshRecords} copy={copyText} notify={showToast} />
          )}
          <input
            ref={importInput}
            type="file"
            hidden
            accept={ACCEPT}
            aria-label="Results to import"
            onChange={async (e) => {
              const [file] = e.target.files;
              const { automation } = e.target;
              e.target.value = '';
              if (file?.size > MAX_FILE) showToast('This file is too big (over 5 MB). Split it and import the parts.', 6000);
              else if (file) setReviewing({ file: { name: file.name, text: await file.text() }, start: { type: automation.importType, automationId: automation.id } });
            }}
          />
          {view === PAYMENTS && <PaymentsPage crm={talent} creators={creators} onOpen={openBusiness} />}

          {view === PROMPTS && (
            <PromptsPage
              lib={lib}
              loading={loading}
              prefs={prefs}
              onPrefs={changePrefs}
              notify={showToast}
              onEdit={(prompt) => setEditingPrompt({ prompt })}
              onPersonalize={(prompt) => setPersonalizing({ prompt })}
              onBulk={setBulkPrompt}
              onImport={() => setPromptWindow('import')}
              onSettings={() => setPromptWindow('settings')}
              copyPrompt={copyPrompt}
              exportPrompt={exportPrompt}
            />
          )}

          {view === WORKFLOWS && (
            <WorkflowsPage
              lib={lib}
              loading={loading}
              creators={creators}
              brands={brandNames}
              notify={showToast}
              asked={workflowAsk}
              onAsk={setWorkflowAsk}
              settings={talent.settings}
              onCheck={(c) => openBusiness('verify', c)}
              onUsePrompt={(prompt, start) => setPersonalizing({ prompt, start })}
              onOpenCreator={(c) => openCreator(c)}
            />
          )}

          {view === TREND_REPORT && !loading && (
            <ReportsPage
              crm={talent}
              creators={creators}
              notify={showToast}
              onOpen={openBusiness}
              masterPrompt={masterPrompt}
              masterVersion={trendPrompt?.version}
              onCopyMaster={() => copyText(masterPrompt, 'Master prompt copied', 'Clipboard unavailable; select the text and copy it.')}
              onEditMaster={trendPrompt && (() => setEditingPrompt({ prompt: trendPrompt }))}
            />
          )}
          {view === PERFORMANCE && !loading && <PerformancePage crm={talent} creators={creators} notify={showToast} copy={copyText} onOpen={openBusiness} />}
          {view === KNOWLEDGE && !loading && <KnowledgePage copy={copyText} onSaved={load} crm={talent} data={everything} notify={showToast} onOpen={openBusiness} />}
          {view === DOCUMENTS && !loading && <DocumentsPage crm={talent} data={everything} notify={showToast} onOpen={openBusiness} />}

          {view === 'Pricing' && (
            <>
              <PricingPanel
                creators={creators}
                estimate={estimate}
                onEstimate={setEstimate}
                onSave={saveEstimate}
                onOpen={(c) => openCreator(c)}
                onAdd={(start) => openCreator(null, { tab: 'profile', start: { ...start, outreach: 'Discovered', discoveryDate: today() } })}
              />
              <div className="pricingLower">
                <section className="panel pricingInfo">
                  <PricingNotes />
                </section>
                <section className="panel pricingInfo howTo">
                  <h3>How to use it</h3>
                  <ol>
                    <li>
                      <b>Find the creator</b> by name, @handle or profile link, saved or not.
                    </li>
                    <li>
                      <b>Type the views of their recent posts</b>, 5 to 10 if you can. The average is worked out for you.
                    </li>
                    <li>
                      <b>Read the recommended rate.</b> It updates as you type.
                    </li>
                    <li>
                      <b>Start the negotiation there</b>, then adjust for engagement and extras.
                    </li>
                  </ol>
                  <p className="help">The app can’t read follower or view counts from Instagram, TikTok or YouTube. “Open on…” takes you to the account to check them.</p>
                  <a className="guideLink" href={PRICING_CALCULATOR_PAGE} target="_blank" rel="noreferrer">
                    Open My Digital Crib’s pricing calculator ↗
                  </a>
                </section>
              </div>
            </>
          )}

          {!ownPage && (
          <details className="workspaceGuide">
            <summary>Workspace reference · how this workflow fits together</summary>
            <p>
              <b>Assess:</b> review followers, engagement rate, source/date and creator fit. Talent approval still requires{' '}
              {MIN_FOLLOWERS_LABEL} followers. Fit and approval are separate from outreach stage.
            </p>
            <p>
              <b>Progress:</b> contacted → replied → call booked → call completed → agreement sent → agreement signed. The Recruitment Pipeline
              shows every stage. Use follow-up dates for your next action.
            </p>
            <p>
              <b>Confirm:</b> Google Calendar is the booking source, matched by creator email. Gmail supplies context. A proposed time
              remains pending until confirmed in Calendar. Current checks are manual, not live sync.
            </p>
            <p>
              <b>Discuss:</b> log brand-deal experience, frequency, quoted rates, actual payment, best month, deal source, challenges and
              goals. Agree how My Digital Crib can help and set the next step.
            </p>
            <p>
              <b>Close:</b> signed creators join My Roster here, and Crib HQ through the Onboarding Talent link. Non-signing creators can receive the
              Partnered link. Under-minimum Crib Partners referrals remain a separate path. Both links are in each creator’s “After the
              decision” section.
            </p>
            <p>
              <b>Present:</b> each creator profile suggests a signing deck from their niche, and uses the general Talent deck when the
              niche is unclear. Estimate rates from average views on the Pricing page or in the profile.
            </p>
            <a href={CALL_GUIDE_URL} target="_blank" rel="noreferrer">
              Open full call guide ↗
            </a>{' '}
            <a href={SIGNING_DECKS_PAGE} target="_blank" rel="noreferrer">
              Signing decks ↗
            </a>{' '}
            <a href={PRICING_CALCULATOR_PAGE} target="_blank" rel="noreferrer">
              Pricing calculator ↗
            </a>{' '}
            <a href={ONBOARDING_LINK} target="_blank" rel="noreferrer">
              Onboarding Talent link ↗
            </a>{' '}
            <a href={PARTNERED_LINK} target="_blank" rel="noreferrer">
              Partnered link ↗
            </a>
          </details>
          )}
          {!ownPage && (
          <p className="scopeNote">
            Outreach → call → agreement → My Roster. Crib HQ stays the official record; creators who do not sign can be referred to Crib
            Partner.
          </p>
          )}
          </Suspense>
          </PageGuard>
          <footer className="foot">
            <span>Built for meaningful connections.</span>
            <b>my digital crib os ↗</b>
          </footer>
        </div>
      </main>

      <PageGuard>
      <Suspense fallback={null}>

      {draft && (
        <CreatorProfile
          key={draft.id}
          draft={draft}
          base={draftBase || EMPTY_CREATOR}
          isSaved={draftIsSaved}
          startTab={draftTab}
          readOnly={sampleMode}
          busy={busy}
          error={formError}
          creators={creators}
          talent={talent}
          lib={lib}
          templates={templates}
          notify={showToast}
          copy={copyText}
          onChange={(patch) => setDraft((d) => d && { ...d, ...patch })}
          onSave={saveCreator}
          onDelete={removeCreator}
          onClose={() => setDraft(null)}
          onOpenCreator={(c) => openCreator(c)}
          onOpenBusiness={openBusiness}
          onCreatorSaved={creatorSaved}
          onPrompt={(prompt) => setPersonalizing({ prompt, creator: withRelated(draft), start: { creatorId: draft.id } })}
          onWorkflow={(workflow) => startWorkflowFrom(workflow, { creatorId: draft.id })}
        />
      )}
      {relating && <RelationshipWindow creator={relating.creator} start={relating.start} talent={talent} onDone={creatorSaved} onClose={() => setRelating(null)} />}

      {focus && focusOpen && (
        <FocusRoom
          focus={focus}
          x={Object.values(plan).flat().find((x) => x.id === focus.id)}
          tools={{ crm: talent, notify: showToast, onSaveEvent: saveEvent, onMoveItem: moveDate }}
          onOpen={(x) => {
            setFocusOpen(false);
            openPlanned(x);
          }}
          onParked={() => changeFocus((f) => ({ parked: f.parked + 1 }))}
          onMore={(minutes) => changeFocus((f) => moreTime(f, minutes))}
          onStop={() => setFocus(null)}
          onHide={() => setFocusOpen(false)}
        />
      )}
      {notebookOpen && (
        <Notebook
          data={everything}
          plan={plan}
          day={day}
          crm={talent}
          notify={showToast}
          onPlan={(x) => {
            setNotebookOpen(false);
            openPlanned(x);
          }}
          onOpen={openRecord}
          goTo={(page) => {
            setNotebookOpen(false);
            goTo(page);
          }}
          pages={{ today: MY_DAY, week: CALENDAR }}
          onClose={() => setNotebookOpen(false)}
        />
      )}
      <CrmWindows
        stack={windows}
        crm={talent}
        creators={creators}
        lib={lib}
        notify={showToast}
        copy={copyText}
        onOpen={openBusiness}
        onOpenCreator={(c) => {
          setWindows([]);
          openCreator(c);
        }}
        onCreatorSaved={creatorSaved}
        onPrompt={(prompt, start) => setPersonalizing({ prompt, start })}
        onWorkflow={startWorkflowFrom}
        templates={templates}
        onTemplate={(t) => useTemplate(t, {})}
        onEmail={(id, start) => useTemplate(templates.find((t) => t.id === id), start)}
        onClose={(key) => setWindows((all) => all.filter((w) => w.key !== key))}
      />


      {importPlan && (
        <ImportDialog
          plan={importPlan.plan}
          fileName={importPlan.fileName}
          doubts={importPlan.doubts}
          busy={busy}
          onConfirm={confirmImport}
          onClose={() => !busy && setImportPlan(null)}
        />
      )}

      {securityOpen && (
        <SecurityPanel
          onClose={() => setSecurityOpen(false)}
          notify={showToast}
          onOpenBackup={() => {
            setSecurityOpen(false);
            setBackupOpen(true);
          }}
        />
      )}

      {backupOpen && (
        <BackupPanel
          lastBackup={lastBackup}
          onBackedUp={setLastBackup}
          onRestored={afterRestore}
          onClose={() => setBackupOpen(false)}
          notify={showToast}
        />
      )}

      {eventDraft && (
        <EventEditor
          value={eventDraft.value}
          isNew={eventDraft.isNew}
          creators={list}
          outreachDay={outreachDay}
          tracked={tracked.get(eventDraft.value.id)}
          readOnly={sampleMode}
          error={eventError}
          busy={busy}
          quickActions={
            !sampleMode && (
              <>
              <BrandWarnings creator={creators.find((c) => c.id === eventDraft.value.creatorId)} brand={eventDraft.value.brand} />
              {!eventDraft.isNew && eventDraft.base?.type === 'brand-outreach' && (tracked.has(eventDraft.value.id) || !['Deal agreed', 'Declined'].includes(eventDraft.base.status)) && (
                <button type="button" onClick={() => talent.outreachFromEvent(eventDraft.value.id).then((o) => openBusiness('outreach', o), (err) => setEventError(err.message))}>
                  {tracked.has(eventDraft.value.id) ? 'Open in Brand Outreach' : 'Follow it in Brand Outreach'}
                </button>
              )}
              <QuickActions
                kind="brand"
                onOpen={openBusiness}
                about={{ id: eventDraft.value.id, creatorId: eventDraft.value.creatorId, brandName: eventDraft.value.brand }}
                lib={lib}
                onPrompt={(prompt) => setPersonalizing({ prompt, start: { creatorId: eventDraft.value.creatorId, brandName: eventDraft.value.brand, extra: { niche: eventDraft.value.niche } } })}
                onWorkflow={(workflow) =>
                  startWorkflowFrom(workflow, { creatorId: eventDraft.value.creatorId, brandName: eventDraft.value.brand }, JSON.stringify(eventDraft.value) !== JSON.stringify(eventDraft.base))
                }
              />
              </>
            )
          }
          onChange={(value) => setEventDraft((d) => d && { ...d, value })}
          onSave={async (value) => {
            setEventError('');
            if (await saveEvent(value, { fromEditor: true, base: eventDraft.base })) {
              showToast(eventDraft.isNew ? 'Added to your calendar' : 'Calendar item saved');
              setEventDraft(null);
            }
          }}
          onDelete={() => removeEvent(eventDraft.value)}
          onClose={() => setEventDraft(null)}
        />
      )}

      {personalizeOpen && (
        <Personalize
          value={appearance}
          mode={mode}
          error={appearanceError}
          onChange={(patch) => setAppearance((a) => ({ ...a, ...patch }))}
          onReset={() => setAppearance({ ...DEFAULT_APPEARANCE })}
          onClose={() => setPersonalizeOpen(false)}
        />
      )}

      {editingPrompt && (
        <PromptEditor
          key={editingPrompt.prompt?.id || 'new'}
          prompt={editingPrompt.prompt}
          lib={lib}
          notify={showToast}
          copyPrompt={copyPrompt}
          exportPrompt={exportPrompt}
          personalize={(prompt) => setPersonalizing({ prompt })}
          onOpen={(prompt) => setEditingPrompt({ prompt })}
          onClose={() => setEditingPrompt(null)}
        />
      )}
      {bulkPrompt && (
        <BulkGenerate prompt={bulkPrompt} crm={talent} creators={promptCreators} brands={brandNames} savedVariables={lib.promptVariables} copy={copyText} onCopied={used} onClose={() => setBulkPrompt(null)} />
      )}
      {personalizing && (
        <PersonalizePrompt
          prompt={personalizing.prompt}
          start={personalizing.start}
          // From a profile, what's on screen counts, even before saving it.
          creators={personalizing.creator ? [personalizing.creator, ...promptCreators.filter((c) => c.id !== personalizing.creator.id)] : promptCreators}
          brands={brandNames}
          crm={talent}
          savedVariables={lib.promptVariables}
          copy={copyText}
          onCopied={used}
          onCheck={(c) => {
            setPersonalizing(null);
            openBusiness('verify', c);
          }}
          onClose={() => setPersonalizing(null)}
        />
      )}
      {reviewing && <ImportReview {...reviewing} data={everything} crm={talent} notify={showToast} onSaved={refreshRecords} onClose={(saved) => {
        setReviewing(null);
        if (saved) checkInbox();
      }} />}
      {promptWindow === 'import' && <ImportPrompts lib={lib} notify={showToast} onClose={() => setPromptWindow('')} />}
      {noticesOpen && (
        <NoticesWindow
          list={notices}
          all={allNotices}
          start={noticesOpen.rule}
          crm={talent}
          day={day}
          desktop={prefs.desktopNotices}
          onDesktop={(desktopNotices) => changePrefs({ desktopNotices })}
          notify={showToast}
          onOpen={openNotice}
          onClose={() => setNoticesOpen(null)}
        />
      )}
      {searchOpen && (
        <CommandPalette
          data={{ ...everything, templates, prompts: lib.prompts, workflows: lib.workflows }}
          commands={commands}
          pages={MENU_PAGES.map((page) => ({ id: page.id, title: pageLabel(page.id), group: GROUPS.find((g) => g.id === page.group).label, run: () => goTo(page.id) }))}
          recent={prefs.recent}
          onOpen={([kind, record, tab]) => {
            if (kind === 'event') openEvent(record);
            else if (kind === 'prompt') setEditingPrompt({ prompt: record });
            else if (kind === 'template') useTemplate(record);
            else if (kind === 'workflow') startWorkflowFrom(record, {});
            else openRecord(kind, record, tab);
          }}
          onNew={(kind, start) => openBusiness(kind, null, start)}
          onPersonalize={(prompt) => setPersonalizing({ prompt })}
          onClose={() => setSearchOpen(false)}
        />
      )}
      {promptWindow === 'settings' && <LibrarySettings lib={lib} notify={showToast} onClose={() => setPromptWindow('')} />}
      </Suspense>
      </PageGuard>
      <QuestionHost />
      {!loading && !loadError && <Tutorial open={tutorial} onOpen={setTutorial} view={view} goTo={goTo} moving={appearance.motion !== false} />}

      {toast && (
        <div className="toast" role="status">
          <CircleCheck size={18} />
          {toast}
        </div>
      )}
    </div>
  );
}
