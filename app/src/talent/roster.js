// What a creator's book in My Roster says about their work. Everything comes from what's already saved.
import { contentNeeds } from '../crm/campaigns.js';
import { WAITING, isOpen, onTheTable } from '../crm/model.js';
import { today } from '../data.js';
import { attention, fullName, isActive } from './model.js';

/** { needs, open: how many open deals, money: { USD: 1200 }, next: the next date noted, or '' } */
export function rosterFacts(c, talent, day = today()) {
  const mine = (list = []) => list.filter((x) => x.creatorId === c.id);
  const open = mine(talent.deals).filter(isOpen);
  const money = {};
  for (const offer of open.map(onTheTable).filter(Boolean)) money[offer.currency] = Math.round(((money[offer.currency] || 0) + offer.amount) * 100) / 100;
  const dates = [c.followUp, ...open.map((d) => d.nextFollowUp), ...mine(talent.outreach).filter((o) => WAITING.includes(o.stage)).map((o) => o.nextFollowUp)].filter(Boolean).sort();
  return { needs: [...attention(c, talent, day), ...contentNeeds(c.id, talent, day)], open: open.length, money, next: isActive(c) ? dates[0] || '' : '' };
}

/** The ones that need something first, then by name. list: [{ c, facts }] */
export const byNeed = (list) => [...list].sort((a, b) => Number(b.facts.needs.length > 0) - Number(a.facts.needs.length > 0) || fullName(a.c).localeCompare(fullName(b.c)));
