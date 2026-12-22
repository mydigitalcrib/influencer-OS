// The automations Isabelle described, added once. The three she said are running are "Reported active"; the app hasn't
// checked any of them. The rest are plans.
const WEEKDAYS = [1, 2, 3, 4, 5];
const auto = (slug, name, tool, status, details) => ({ id: `starter-auto-${slug}`, name, tool, status, ...details });
const FROM_FILE = 'Save the result as a CSV file and open it in the Import Center, or leave it in its import folder.';

export const starterAutomations = () => [
  auto('macro-creators', 'Macro Creator Discovery', 'ChatGPT', 'Reported active', {
    description: 'Looks for macro creators who could join My Digital Crib, checked against your search criteria.',
    days: WEEKDAYS,
    time: '08:00',
    promptId: 'starter-daily-creator-discovery',
    workflowId: 'starter-flow-creator-discovery',
    importType: 'creator-discovery',
    inputs: 'Niches, market, minimum followers, and the creators you already have.',
    output: 'Up to 10 new creators a day, as a CSV file.',
    instructions: FROM_FILE,
  }),
  auto('trends-creator-1', 'Creator Weekly Trends 1', 'ChatGPT', 'Reported active', {
    description: 'The week’s trends for your first creator’s report.',
    days: [5],
    time: '08:00',
    promptId: 'starter-weekly-trend-research',
    workflowId: 'starter-flow-weekly-trend-report',
    inputs: 'Her audience and topics, and the last report.',
    output: 'A research document with sources, for her weekly report site.',
    instructions: 'The report goes to the creator’s own site, never to the template.',
  }),
  auto('trends-creator-2', 'Creator Weekly Trends 2', 'ChatGPT', 'Reported active', {
    description: 'The week’s trends for your second creator’s report.',
    days: [5],
    time: '08:00',
    promptId: 'starter-weekly-trend-research',
    workflowId: 'starter-flow-weekly-trend-report',
    inputs: 'Their audience and topics, and the last report.',
    output: 'A research document with sources, for their weekly report site.',
    instructions: 'The report goes to the creator’s own site, never to the template.',
  }),
  auto('gmail-drafts', 'Gmail Auto-Drafts', 'ChatGPT', 'Planned', {
    description: 'Reads the emails that need an answer and suggests one. It never sends anything.',
    promptId: 'starter-gmail-draft',
    importType: 'gmail-updates',
    inputs: 'The emails you choose.',
    output: 'A list of conversations with a suggested reply for each.',
    instructions: 'You read, correct and send every reply yourself in Gmail.',
  }),
  auto('brand-discovery', 'Daily Brand Discovery', 'ChatGPT', 'Planned', {
    description: 'Finds brands that fit your creators, with the source for each one.',
    promptId: 'starter-daily-brand-discovery',
    workflowId: 'starter-flow-daily-brand-outreach',
    importType: 'brand-research',
    inputs: 'The creators you’re pitching, their categories and the brands you already have.',
    output: 'New brands with their website and why they fit, as a CSV file.',
    instructions: FROM_FILE,
  }),
  auto('apollo', 'Apollo Contact Processing', 'Codex', 'Planned', {
    description: 'Cleans the contacts you export from Apollo and takes out the repeated ones.',
    promptId: 'starter-apollo-csv',
    workflowId: 'starter-flow-daily-brand-outreach',
    importType: 'apollo-contacts',
    inputs: 'A CSV you exported from Apollo yourself.',
    output: 'One clean CSV file of contacts.',
    instructions: FROM_FILE,
  }),
  auto('daily-update', 'Daily Workspace Update', 'Claude Code', 'Planned', {
    description: 'Prepares the day’s changes as files, for you to check and import.',
    promptId: 'starter-daily-os-update',
    workflowId: 'starter-flow-daily-os-update',
    inputs: 'What happened today: emails, deals and approvals.',
    output: 'Files for the Import Center. It never edits your saved data directly.',
  }),
  auto('report-publishing', 'Weekly Report Publishing', 'Claude Code', 'Planned', {
    description: 'Builds and checks each weekly report site.',
    promptId: 'starter-trend-report-publishing',
    workflowId: 'starter-flow-weekly-trend-report',
    inputs: 'The finished research of the week.',
    output: 'The report, ready for you to look at.',
    instructions: 'Nothing is published until you say yes to that report.',
  }),
];
