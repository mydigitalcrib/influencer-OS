// Small rules for what moves and shines. No React, no saved data: only how things look.

/** The stage with the most items (the first one, if there's a tie), or ''. counts: Map stage → how many. */
export const busiest = (stages, counts) => stages.reduce((best, name) => ((counts.get(name) || 0) > (counts.get(best) || 0) ? name : best), '');

// Stages at the end of each list that aren't a step ahead, so nothing celebrates them.
const NOT_AHEAD = ['Declined', 'Review later', 'Closed', 'No response', 'Do not contact', 'Lost', 'Cancelled', 'Changes requested', 'Revision requested'];
export const isAhead = (stages, from, to) => stages.includes(from) && !NOT_AHEAD.includes(to) && !NOT_AHEAD.includes(from) && stages.indexOf(to) > stages.indexOf(from);

/**
 * What changed stage between two looks at a board: { id, to, ahead }. Several at once are a filter, an import or another window, not her
 * moving a card, so they're left alone.
 */
export function movedCard(stages, before, after) {
  const moved = [...after].filter(([id, stage]) => before.has(id) && before.get(id) !== stage);
  if (moved.length !== 1) return null;
  const [id, to] = moved[0];
  return { id, to, ahead: isAhead(stages, before.get(id), to) };
}

/** A name always gets the same colour, one of `many`. */
export const colourOf = (name, many = 6) => [...String(name || '').trim().toLowerCase()].reduce((sum, ch) => (sum * 31 + ch.codePointAt(0)) % 9973, 7) % many;

/** "Oak & Fern" → "OF", "Tobblo" → "To". */
export function shortName(name) {
  const words = String(name || '').match(/[\p{L}\p{N}]+/gu) || [];
  if (!words.length) return '?';
  if (words.length === 1) return [...words[0]].slice(0, 2).join('');
  return words.slice(0, 2).map((word) => [...word][0].toUpperCase()).join('');
}
