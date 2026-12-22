// Every list of the workspace apart from creators, calendar and the Prompt Library, with everything that can change them,
// in one place so the pages always agree.
import { automationChanges } from './automations/store.js';
import { campaignChanges } from './crm/campaignStore.js';
import { CRM, changes as crmChanges } from './crm/store.js';
import { corporateChanges } from './corporate/store.js';
import { DAILY, dailyChanges } from './daily/store.js';
import { financeChanges } from './finance/store.js';
import { importChanges } from './imports/store.js';
import { knowledgeChanges } from './knowledge/store.js';
import { useRecords } from './records.js';
import { noticeChanges } from './overview/notices.js';
import { reportChanges } from './reports/store.js';
import { LINKED, changes as talentChanges } from './talent/store.js';
import { templateChanges } from './templates/store.js';

const CHANGES = { ...talentChanges, ...crmChanges, ...campaignChanges, ...financeChanges, ...dailyChanges, ...automationChanges, ...importChanges, ...reportChanges, ...knowledgeChanges, ...templateChanges, ...noticeChanges, ...corporateChanges };
export const useWorkspaceRecords = () => useRecords([...LINKED, ...CRM, ...DAILY, 'automations', 'automationRuns', 'imports', 'reports', 'research', 'knowledge', 'companyUpdates', 'templates', 'settings'], CHANGES);
