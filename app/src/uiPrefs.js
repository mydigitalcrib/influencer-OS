// How the menu and lists are arranged: collapsed groups, favorite pages, card or list view, sorting.
// Nothing private, so it's saved on its own (like the look) and works before unlocking.

export const UI_PREFS_KEY = 'my-digital-crib-os:ui-prefs:v1';
const DEFAULTS = { collapsed: [], favorites: [], promptView: 'cards', promptSort: 'recent', pipelineView: 'board', outreachView: 'board', dealView: 'board', pieceView: 'board', period: { id: 'year', from: '', to: '' }, overviewPeriod: { id: 'month', from: '', to: '' }, recent: [], desktopNotices: false, hiddenMonths: [], showArchived: false, shortPages: true, taskView: 'notes' };

export function loadUiPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(UI_PREFS_KEY) || '{}') || {};
    const prefs = { ...DEFAULTS, ...saved };
    if (!Array.isArray(prefs.collapsed)) prefs.collapsed = [];
    if (!Array.isArray(prefs.favorites)) prefs.favorites = [];
    if (!Array.isArray(prefs.recent)) prefs.recent = [];
    if (!Array.isArray(prefs.hiddenMonths)) prefs.hiddenMonths = [];
    if (!Array.isArray(prefs.hiddenPipelineMonths)) prefs.hiddenPipelineMonths = [...prefs.hiddenMonths]; // Recruitment has its own
    return prefs;
  } catch {
    return { ...DEFAULTS, hiddenPipelineMonths: [] };
  }
}

export function saveUiPrefs(prefs) {
  try {
    localStorage.setItem(UI_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* only an arrangement: not critical */
  }
}
