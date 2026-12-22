// The prompts, workflows and automations that come with the app. Only needed once per start, to see if any are missing.
import { starterAutomations } from './automations/starters.js';
import { trendReportTemplate } from './content/trendReport.js';
import { starterPrompts } from './prompts/starters.js';
import { starterWorkflows } from './workflows/starters.js';

export const STARTERS = { prompts: starterPrompts({ trendReport: trendReportTemplate }), workflows: starterWorkflows() };
export const AUTOMATION_STARTERS = starterAutomations();
