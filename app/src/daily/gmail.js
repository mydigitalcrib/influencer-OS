// Links that open Gmail in another tab. The app never connects to Gmail: these are only addresses.
const IS_GMAIL = /^https:\/\/mail\.google\.com\//i;
export const gmailUrl = (url) => (IS_GMAIL.test(url || '') ? url : '');

/** The account her saved links use, so Gmail opens in the right one when she's signed in to several. */
export function gmailAccount({ creators = [], deals = [], outreach = [], threads = [] }) {
  for (const { gmailUrl: url } of [...creators, ...deals, ...outreach, ...threads]) {
    const account = gmailUrl(url) && new URL(url).searchParams.get('authuser');
    if (account) return account;
  }
  return '';
}

/** A creator's saved conversation or, without one, every email with their address. '' when there's neither. */
export function creatorGmail(creator, account = '') {
  if (gmailUrl(creator?.gmailUrl)) return creator.gmailUrl;
  const email = String(creator?.email || '').trim();
  if (!/^[^\s@()]+@[^\s@()]+$/.test(email)) return '';
  return `https://mail.google.com/mail/${account ? `?authuser=${encodeURIComponent(account)}` : ''}#search/${encodeURIComponent(`from:${email} OR to:${email}`)}`;
}
