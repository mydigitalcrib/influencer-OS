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

/** The card the key goes to (0 is the one at the back), or -1 for the front of the drawer, below them all. */
export function cardSteps(count, at, key) {
  if (key === 'ArrowUp') return at < 0 ? count - 1 : Math.max(0, at - 1);
  return at >= count - 1 ? -1 : at + 1;
}

/** Where the cat sits: over the drawer it's looking at. Everything in pixels from the left. */
export function catSpot({ left, width, room, cat }) {
  return Math.round(Math.max(0, Math.min(room - cat, left + width / 2 - cat / 2)));
}
