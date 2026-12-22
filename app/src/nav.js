// The pages of the workspace and how the menu groups them.
//
// `id` is the page's permanent name: its address comes from it (#/prompt-library), so never rename one.
// Change `label` instead. `about` is what its card in the menu says. Only pages that work belong here: planned modules are in docs/DEVELOPMENT_ROADMAP.md.
import { BadgeDollarSign, BadgePercent, BookOpen, ChartNoAxesColumnIncreasing, ChartNoAxesCombined, ChartSpline, Bot, Building2, Calculator, CalendarDays, CheckCheck, Clapperboard, ClipboardCheck, Clock3, Columns3, Contact, FileInput, FolderOpen, HeartHandshake, Hourglass, LayoutDashboard, ListChecks, ListTodo, Mail, Megaphone, MessageSquare, ReceiptText, ScanSearch, Send, Sparkles, Sun, TrendingUp, Users, Wallet } from 'lucide-react';

export const MY_DAY = 'My Day';
export const CALENDAR = 'My calendar';
export const INBOX = 'Inbox';
export const TASKS = 'Tasks';
export const APPROVALS = 'Approvals';
export const WAITING_FOR = 'Waiting For';
export const TREND_REPORT = 'Weekly trend report';
export const PROMPTS = 'Prompt Library';
export const WORKFLOWS = 'Prompt Workflows';
export const ROSTER = 'My Roster';
export const DISCOVERY = 'Creator Discovery';
export const PIPELINE = 'Recruitment Pipeline';
export const ONBOARDING = 'Onboarding';
export const BRANDS = 'Brand Database';
export const CONTACTS = 'Contacts';
export const OUTREACH = 'Brand Outreach';
export const DEALS = 'Deal Pipeline';
export const CAMPAIGNS = 'Campaigns';
export const DELIVERABLES = 'Deliverables';
export const FINANCE = 'Financial Overview';
export const REVENUE = 'Revenue';
export const COMMISSIONS = 'Commissions';
export const PAYMENTS = 'Payments';
export const AUTOMATIONS = 'Automation Center';
export const IMPORTS = 'Import Center';
export const INSIGHTS = 'Performance Insights';
export const PERFORMANCE = 'Performance Reports';
export const KNOWLEDGE = 'Knowledge Base';
export const DOCUMENTS = 'Documents & Links';
export const TEMPLATES = 'Templates';

export const PAGES = [
  { id: 'Overview', group: 'workspace', icon: LayoutDashboard, about: 'Where everything stands' },
  { id: MY_DAY, group: 'workspace', icon: Sun, about: 'What’s for today' },
  { id: CALENDAR, group: 'workspace', icon: CalendarDays, about: 'Your week' },
  { id: INBOX, group: 'workspace', icon: Mail, hidden: true }, // she answers in Gmail. It still opens at #/inbox; take `hidden` off to bring it back
  { id: TASKS, group: 'workspace', icon: ListTodo, about: 'Things to do' },
  { id: APPROVALS, group: 'workspace', icon: CheckCheck, hidden: true }, // off the menu. It still opens at #/approvals
  { id: WAITING_FOR, group: 'workspace', icon: Hourglass, about: 'What depends on others' },
  { id: ROSTER, group: 'talent', icon: HeartHandshake, about: 'The creators you manage' },
  { id: 'Creators', group: 'talent', icon: Users, hidden: true, under: PIPELINE }, // a tab of the Recruitment Pipeline
  { id: DISCOVERY, group: 'talent', icon: ScanSearch, about: 'Find new creators' },
  { id: PIPELINE, group: 'talent', icon: Columns3, about: 'From found to signed' },
  { id: 'Follow-ups', group: 'talent', icon: Clock3, hidden: true, under: PIPELINE }, // a tab too
  { id: ONBOARDING, group: 'talent', icon: ClipboardCheck, label: 'On & offboarding', hidden: true }, // off the menu. It still opens at #/onboarding; take `hidden` off to bring it back
  { id: BRANDS, group: 'business', icon: Building2, about: 'Companies to work with' },
  { id: CONTACTS, group: 'business', icon: Contact, about: 'The people at those brands' },
  { id: OUTREACH, group: 'business', icon: Send, about: 'Pitches and follow-ups' },
  { id: DEALS, group: 'business', icon: BadgeDollarSign, about: 'Offers, from first to signed' },
  { id: CAMPAIGNS, group: 'business', icon: Megaphone, hidden: true, under: DEALS }, // off the menu, like Deliverables: a deal opens its campaign. Still at #/campaigns
  { id: DELIVERABLES, group: 'business', icon: Clapperboard, hidden: true, under: DEALS },
  { id: FINANCE, group: 'finance', icon: Wallet, about: 'What’s due and what’s paid' },
  { id: REVENUE, group: 'finance', icon: ChartNoAxesCombined, hidden: true }, // the next three are off the menu: Crib HQ keeps that. Financial Overview links to them
  { id: COMMISSIONS, group: 'finance', icon: BadgePercent, hidden: true },
  { id: PAYMENTS, group: 'finance', icon: ReceiptText, hidden: true },
  { id: TREND_REPORT, group: 'intelligence', icon: TrendingUp, label: 'Trend Report Center', about: 'One report a week' },
  { id: INSIGHTS, group: 'intelligence', icon: ChartSpline, about: 'What’s working' },
  { id: PERFORMANCE, group: 'intelligence', icon: ChartNoAxesColumnIncreasing, about: 'How the content did' },
  { id: 'Pricing', group: 'intelligence', icon: Calculator, about: 'What to charge' },
  { id: TEMPLATES, group: 'resources', icon: MessageSquare, label: 'Email templates', about: 'Emails ready to copy' },
  { id: PROMPTS, group: 'resources', icon: Sparkles, about: 'Instructions for AI tools' },
  { id: WORKFLOWS, group: 'resources', icon: ListChecks, about: 'Long jobs, step by step' },
  { id: KNOWLEDGE, group: 'resources', icon: BookOpen, about: 'How things are done here' },
  { id: DOCUMENTS, group: 'resources', icon: FolderOpen, about: 'Every file and link' },
  { id: AUTOMATIONS, group: 'system', icon: Bot, about: 'What runs on its own' },
  { id: IMPORTS, group: 'system', icon: FileInput, about: 'Bring data in, safely' },
];
/** The pages in the menu and the search. */
export const MENU_PAGES = PAGES.filter((page) => !page.hidden);
/** Groups in menu order. System also holds tools that aren't pages (backup, appearance, password). */
export const GROUPS = [
  { id: 'workspace', label: 'Workspace' },
  { id: 'talent', label: 'Talent' },
  { id: 'business', label: 'Business' },
  { id: 'finance', label: 'Finance' },
  { id: 'intelligence', label: 'Intelligence' },
  { id: 'resources', label: 'Resources' },
  { id: 'system', label: 'System' },
];

/** The menu page a page belongs to: itself, or the one it's a tab of. */
export const menuPageOf = (id) => PAGES.find((page) => page.id === id)?.under || id;
export const pageLabel = (id) => PAGES.find((page) => page.id === id)?.label || id;
export const slugFor = (id) => id.toLowerCase().replace(/[^a-z0-9]+/g, '-');
export const pageFromHash = (hash) => PAGES.find((page) => `#/${slugFor(page.id)}` === hash.toLowerCase())?.id || 'Overview';
