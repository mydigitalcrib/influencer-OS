import raw from './weekly-trend-report.txt?raw';

// The weekly trend report template, shown as-is for copying. Edit weekly-trend-report.txt to update it.
export const trendReportTemplate = raw.replace(/\r\n/g, '\n').trimEnd();
