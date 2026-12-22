// How the keyboard moves through the cabinet.

/** The drawer the key goes to, or '' when the key isn't for this. */
export function drawerSteps(ids, at, key) {
  const n = ids.indexOf(at);
  if (n < 0) return '';
  if (key === 'ArrowRight') return ids[(n + 1) % ids.length];
  if (key === 'ArrowLeft') return ids[(n - 1 + ids.length) % ids.length];
  if (key === 'Home') return ids[0];
  if (key === 'End') return ids.at(-1);
  return '';
}

/** The card the key goes to (0 is the one at the back, on top), or -1 for the drawer itself. */
export function cardSteps(count, at, key) {
  if (key === 'ArrowUp') return at < 0 ? count - 1 : Math.max(0, at - 1);
  return at < 0 || at >= count - 1 ? -1 : at + 1;
}

/** Where the cat sits: on the drawer it's looking at, or beside its cards when they're out. Everything in pixels from the left. */
export function catSpot({ left, width, room, cat, cards }) {
  const middle = left + width / 2 - cat / 2;
  if (!cards) return Math.round(Math.max(0, Math.min(room - cat, middle)));
  const right = cards.left + cards.width + 2;
  return Math.round(right + cat <= room ? right : cards.left - cat - 2);
}
