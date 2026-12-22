// Email templates: the ones the workspace comes with plus Isabelle's own. A starter is only saved once she changes it.
import { plain } from '../crm/model.js';
import { describeVariable, resolveVariables, splitTemplate, detectVariables } from '../prompts/variables.js';
import { STARTER_TEMPLATES } from './starters.js';

export const TEMPLATE_CATEGORIES = ['Creator recruitment', 'Introductory messages', 'Follow-ups', 'Meeting confirmations', 'Management approvals', 'Agreements', 'Onboarding', 'Offboarding', 'Brand pitches', 'Inbound inquiries', 'Negotiations', 'Usage rights', 'Campaign updates', 'Content approvals', 'Payment reminders', 'Weekly creator updates', 'Professional apologies', 'Out-of-office messages', 'Other'];
export const LANGUAGES = ['English', 'Spanish'];
export const TONES = ['Friendly', 'Warm', 'Professional', 'Direct'];
export const RECIPIENTS = ['Creator', 'Brand', 'Agency', 'Manager', 'Anyone'];
export const KEEP_VERSIONS = 20;

export const EMPTY_TEMPLATE = { id: '', title: '', category: 'Other', language: 'English', tone: 'Friendly', recipient: 'Anyone', subject: '', body: '', favorite: false, hidden: false, versions: [],
  // When and how to use it. Never part of the email.
  scenario: '', needs: '', considerations: '', approval: '', source: '', related: [] };
const starters = new Map(STARTER_TEMPLATES.map((t) => [t.id, t]));
export const isStarter = (id) => starters.has(id);
export const starterOf = (id) => starters.get(id);
const whole = (t) => ({ ...EMPTY_TEMPLATE, ...starters.get(t.id), ...t }); // ones saved before categories existed get theirs

/** Every template, hidden ones included: her version of a starter replaces it. */
export const allTemplates = (saved = []) => [...STARTER_TEMPLATES.map((t) => whole(saved.find((s) => s.id === t.id) || t)), ...saved.filter((s) => !starters.has(s.id)).map(whole)];

const order = (t) => TEMPLATE_CATEGORIES.indexOf(t.category);
export const sortTemplates = (list) => [...list].sort((a, b) => Number(b.favorite) - Number(a.favorite) || order(a) - order(b) || a.language.localeCompare(b.language) || a.title.localeCompare(b.title));
export const templateText = (t) => plain([t.title, t.scenario, t.category, t.subject, t.body, t.recipient, t.language, t.tone].join(' '));
/** The ones that make sense from a creator's profile, grouped: [[category, templates]]. */
export function forCreators(templates) {
  const list = templates.filter((t) => !t.hidden && ['Creator', 'Anyone'].includes(t.recipient));
  return [...TEMPLATE_CATEGORIES].map((category) => [category, sortTemplates(list.filter((t) => t.category === category))]).filter(([, some]) => some.length);
}

/** Filled in for one creator. What isn't known stays visible as [first name]. */
export function fillForCreator(text, creator) {
  const values = resolveVariables(detectVariables(text), { creator });
  return splitTemplate(text, Object.fromEntries(Object.entries(values).map(([name, { value }]) => [name, value])))
    .map((piece) => piece.text ?? piece.value ?? `[${describeVariable(piece.name).label.toLowerCase()}]`)
    .join('');
}

export const newTemplate = () => ({ ...EMPTY_TEMPLATE, id: crypto.randomUUID() });
