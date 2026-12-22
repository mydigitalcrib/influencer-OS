// The demonstration is cut off from the outside: every link to another site (Gmail, Google Calendar, a profile, a signing
// deck, an AI tool…) opens a small local page that says what the real system would open. Nothing is sent or visited.
const HERE = ['blob:', 'data:'];

/** The local page for a link that leaves the app, or '' when it stays here. */
export function insteadOf(href, here = window.location.href) {
  let url;
  try {
    url = new URL(href, here);
  } catch {
    return '';
  }
  if (HERE.includes(url.protocol) || url.origin === new URL(here).origin) return '';
  const to = url.hostname || url.protocol.replace(':', ''); // only the site's name: never the text inside a link
  return new URL(`demo-link.html?to=${encodeURIComponent(to)}`, here).href;
}

export function keepLinksInside(target = window) {
  const stop = (e) => {
    const link = e.target?.closest?.('a[href]');
    const instead = link && insteadOf(link.href);
    if (!instead) return;
    e.preventDefault();
    if (e.button === 2) return;
    target.open(instead, '_blank', 'noopener');
  };
  // Before anything else hears the click, but the app's own buttons still work: only the link's destination changes.
  target.addEventListener('click', stop, true);
  target.addEventListener('auxclick', stop, true);
}
