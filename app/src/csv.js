// CSV export and import for the creator list.
import { APPROVAL_OPTIONS, EMPTY_CREATOR, INTERNAL_FIELDS, PIPELINE_STAGES, PLATFORM_FOLLOWER_FIELDS, STAGES, VIEW_FIELDS, today, validateWorkflow } from './data.js';
import { DECK_LANGUAGES, findDeck } from './decks.js';

/** Column order used for export, and the columns import understands. Contracts, private notes and the like are left out. */
export const CSV_COLUMNS = Object.keys(EMPTY_CREATOR).filter((key) => key !== 'history' && !INTERNAL_FIELDS.includes(key));

const quote = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;

export function creatorsToCsv(creators) {
  const rows = creators.map((c) =>
    CSV_COLUMNS.map((key) => (key === 'calls' ? JSON.stringify(c.calls || []) : c[key] ?? '')),
  );
  return [CSV_COLUMNS, ...rows].map((row) => row.map(quote).join(',')).join('\r\n');
}

export function downloadCsv(text, filename, type = 'text/csv') {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

/** Splits CSV text into rows of cells. Handles quoted cells, escaped quotes and CRLF line endings. */
export function parseCsv(text, delimiter = ',') {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const endRow = () => {
    row.push(cell);
    if (row.some((value) => value.trim())) rows.push(row);
    row = [];
    cell = '';
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (ch === delimiter && !quoted) {
      row.push(cell);
      cell = '';
    } else if ((ch === '\n' || ch === '\r') && !quoted) {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      endRow();
    } else {
      cell += ch;
    }
  }
  endRow();
  return rows;
}

const squash = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

// Accept the exact field names from Export CSV, plus the labels people type in a spreadsheet.
const HEADER_LOOKUP = Object.fromEntries(CSV_COLUMNS.map((key) => [squash(key), key]));
Object.assign(HEADER_LOOKUP, {
  followercount: 'followers',
  follower: 'followers',
  collaborationdate: 'collabDate',
  followupdate: 'followUp',
  assignedowner: 'owner',
  approvalstatus: 'approval',
  pipelinestage: 'outreach',
  outreachstatus: 'outreach',
  stage: 'outreach',
  engagement: 'engagementRate',
  creatorfit: 'fit',
  decisionreason: 'reason',
  outreachnotes: 'notes',
  emailaddress: 'email',
  instagramviews: 'viewsInstagram',
  averageinstagramviews: 'viewsInstagram',
  avginstagramviews: 'viewsInstagram',
  tiktokviews: 'viewsTiktok',
  averagetiktokviews: 'viewsTiktok',
  avgtiktokviews: 'viewsTiktok',
  youtubeviews: 'viewsYoutube',
  averageyoutubeviews: 'viewsYoutube',
  avgyoutubeviews: 'viewsYoutube',
  language: 'deckLanguage',
  deck: 'deckOverride',
  signingdeck: 'deckOverride',
  instagramurl: 'instagram',
  instagramlink: 'instagram',
  instagramprofile: 'instagram',
  igurl: 'instagram',
  tiktokurl: 'tiktok',
  tiktoklink: 'tiktok',
  tiktokprofile: 'tiktok',
  er: 'engagementRate',
  ersource: 'engagementSource',
  erdate: 'engagementDate',
  erchecked: 'engagementDate',
  instagramhandle: 'instagram',
  instagramusername: 'instagram',
  tiktokhandle: 'tiktok',
  tiktokusername: 'tiktok',
  youtubechannel: 'youtube',
  youtubehandle: 'youtube',
  youtubeurl: 'youtube',
  youtubelink: 'youtube',
  creatorname: 'publicName',
  publiccreatorname: 'publicName',
  instagramfollowers: 'followersInstagram',
  tiktokfollowers: 'followersTiktok',
  youtubefollowers: 'followersYoutube',
  youtubesubscribers: 'followersYoutube',
  publicbusinessemail: 'email',
  businessemail: 'email',
  contactemail: 'email',
  representationstatus: 'representation',
  existingagency: 'agency',
  managementagency: 'agency',
  lastpublicationdate: 'lastPost',
  lastpostdate: 'lastPost',
  previousbrandpartnerships: 'previousPartnerships',
  sources: 'researchSources',
  source: 'researchSources',
  verificationdate: 'verifiedDate',
  lastverified: 'verifiedDate',
  // The prompts ask for “verifiedOn”. Every way a file can say it ends in the same place.
  verifiedon: 'verifiedDate',
  dateverified: 'verifiedDate',
  lastverifiedon: 'verifiedDate',
  checkedon: 'verifiedDate',
  datechecked: 'verifiedDate',
  researchsource: 'researchSources',
  sourceurl: 'researchSources',
  sourcelinks: 'researchSources',
  recruitmentnotes: 'notes',
  platform: 'primaryPlatform',
  mediakit: 'mediaKitUrl',
});
/** In a research file these mean something else: "Language" is the creator's, not the signing deck's. */
const RESEARCH_HEADERS = { language: 'languages', averageviews: '_averageViews', avgviews: '_averageViews', commercialfit: '_commercialFit', recentactivity: '_recentActivity' };

/** The detail a column goes to, or null when the import doesn't use it. */
export const resolveHeader = (header, research) => {
  const key = squash(header); // also drops the invisible mark Excel puts at the start
  return (research && RESEARCH_HEADERS[key]) || HEADER_LOOKUP[key] || null;
};

/**
 * Turns "48,200", "48.200", "12.5K" or "1.2M" into a whole number string.
 * Returns '' for an empty value and null when the value isn't a number.
 */
export function parseFollowers(raw) {
  let s = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/followers?|\s/g, '');
  if (!s) return '';
  let multiplier = 1;
  const suffix = s.match(/[km]$/);
  if (suffix) {
    multiplier = suffix[0] === 'k' ? 1e3 : 1e6;
    s = s.slice(0, -1);
  }
  if (multiplier === 1 && /^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, ''); // thousands separators
  else s = s.replace(',', '.'); // decimal comma, e.g. "1,2k"
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return String(Math.round(Number(s) * multiplier));
}

/** "4.8%", "4,8" → "4.8". Returns '' when empty and null when not a number. */
function parsePercent(raw) {
  const s = String(raw ?? '').trim().replace('%', '').replace(',', '.').trim();
  if (!s) return '';
  return /^\d+(\.\d+)?$/.test(s) ? s : null;
}

/** The Instagram or TikTok account name from a profile link, lowercased ('' if none). */
export function socialHandle(c) {
  for (const link of [c.instagram, c.tiktok]) {
    const match = String(link || '').match(/(?:instagram\.com|tiktok\.com)\/@?([^/?#\s]+)/i);
    if (match) return match[1].toLowerCase();
  }
  return '';
}

/** Account names on every platform: [{ platform, handle }]. */
export function handlesOf(c) {
  const read = (platform, link, pattern) => {
    const handle = String(link || '').match(pattern)?.[1]?.toLowerCase();
    return handle ? [{ platform, handle }] : [];
  };
  return [
    ...read('Instagram', c.instagram, /instagram\.com\/@?([^/?#\s]+)/i),
    ...read('TikTok', c.tiktok, /tiktok\.com\/@?([^/?#\s]+)/i),
    ...read('YouTube', c.youtube, /youtube\.com\/(?:@|c\/|user\/|channel\/)?([^/?#\s]+)/i),
  ];
}

const PROFILE_LINKS = { instagram: 'https://www.instagram.com/', tiktok: 'https://www.tiktok.com/@', youtube: 'https://www.youtube.com/@' };
const LINK_FIELDS = [...Object.keys(PROFILE_LINKS), 'website', 'portfolio', 'mediaKitUrl'];
/** "@name" or "instagram.com/name" → a full link. Anything it can't read is left as it is. */
function asLink(key, value) {
  if (/^https?:\/\//i.test(value)) return value.replace(/^http:/i, 'https:');
  if (/^([\w-]+\.)+[a-z]{2,}\/\S*$/i.test(value) || (!PROFILE_LINKS[key] && /^([\w-]+\.)+[a-z]{2,}$/i.test(value))) return `https://${value}`;
  if (PROFILE_LINKS[key] && /^@?[\w.-]+$/.test(value)) return PROFILE_LINKS[key] + value.replace(/^@/, '');
  return value;
}

/** "No agency found" never becomes "unrepresented": only the exact words "Confirmed unrepresented" say that. */
export function readRepresentation(text) {
  const value = String(text || '').trim().toLowerCase();
  if (!value) return '';
  if (value === 'confirmed unrepresented') return 'Confirmed unrepresented';
  if (/unknown|unclear|unverified|n\/a/.test(value)) return 'Unknown';
  if (/^(no|none|not|independent|self|unrepresented|unsigned)\b/.test(value)) return 'No agency listed publicly';
  return /represented|managed|management|signed|agency|^yes/.test(value) ? 'Represented' : 'Unknown';
}
const DAY_FIELDS = ['discoveryDate', 'verifiedDate', 'lastPost'];

/**
 * Finds who's already known. The same person is: the same account on the same platform, or the same
 * email when one of the two has no social link. Two different accounts that share an email
 * (a studio or manager inbox) count as different creators. The same username on another platform
 * proves nothing: those are added to the list of people to look at (see `doubtful` in talent/discovery.js).
 */
function creatorFinder(creators = []) {
  const byAccount = new Map(); // "TikTok:name" → creators
  const byEmail = new Map(); // email → [{ handle, creator }]
  const accounts = (c) => handlesOf(c).map((h) => `${h.platform}:${h.handle}`);
  const nameOf = (c) => `${c.firstName || ''} ${c.lastName || ''}`.trim().toLowerCase();
  const add = (c) => {
    const [handle] = accounts(c);
    const email = (c.email || '').trim().toLowerCase();
    for (const name of accounts(c)) byAccount.set(name, [...(byAccount.get(name) || []), c]);
    if (email) byEmail.set(email, [...(byEmail.get(email) || []), { handle, creator: c }]);
  };
  /** Everyone this could be, the likeliest only: one is a match, none is someone new, several can't be told apart. */
  const candidates = (c) => {
    const [handle] = accounts(c);
    const email = (c.email || '').trim().toLowerCase();
    const best = (list) => {
      const found = [...new Set(list)];
      if (found.length < 2) return found;
      // More shared accounts first, then the same email, then the same name.
      const points = (x) => accounts(x).filter((name) => accounts(c).includes(name)).length * 4 + (email && email === (x.email || '').trim().toLowerCase() ? 2 : 0) + (nameOf(c) && nameOf(c) === nameOf(x) ? 1 : 0);
      const top = Math.max(...found.map(points));
      return found.filter((x) => points(x) === top);
    };
    const same = accounts(c).flatMap((name) => byAccount.get(name) || []);
    if (same.length) return best(same);
    const seen = (email && byEmail.get(email)) || [];
    return best(seen.filter((s) => !handle || !s.handle).map((s) => s.creator));
  };
  creators.forEach(add);
  return { add, candidates };
}

/** True when two values mean the same thing (same social account, same email in any case). */
function sameValue(key, a, b) {
  if (key === 'instagram' || key === 'tiktok') {
    const handle = (link) => String(link || '').match(/(?:instagram\.com|tiktok\.com)\/@?([^/?#\s]+)/i)?.[1]?.toLowerCase() || String(link || '').trim();
    return handle(a) === handle(b);
  }
  if (key === 'email') return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  return String(a ?? '') === String(b ?? '');
}

/** Columns that can update a creator who's already in the workspace (notes and call notes never are). */
export const UPDATABLE_FIELDS = CSV_COLUMNS.filter((key) => !['id', 'calls', 'notes'].includes(key));
/** Ticked by default when updating existing creators: the numbers that go stale. */
export const DEFAULT_UPDATE_FIELDS = ['engagementRate', 'engagementSource', 'engagementDate', 'followers', ...PLATFORM_FOLLOWER_FIELDS, 'viewsInstagram', 'viewsTiktok', 'viewsYoutube'];

/** What only a research file has: one "average views" number, and commercial fit or activity to keep as notes. */
function readResearch(c, extra, present, problems) {
  const wanted = String(c.primaryPlatform || '').toLowerCase();
  const platform = ['Instagram', 'TikTok', 'YouTube'].find((name) => wanted.includes(name.toLowerCase()));
  if (platform) c.primaryPlatform = platform;
  if (extra._averageViews) {
    const key = { Instagram: 'viewsInstagram', TikTok: 'viewsTiktok', YouTube: 'viewsYoutube' }[platform];
    if (!key) problems.push('“Average views” needs a “Primary platform” (Instagram, TikTok or YouTube)');
    else if (!c[key]) {
      c[key] = extra._averageViews;
      present.push(key);
    }
  }
  c.notes = [c.notes, extra._commercialFit && `Commercial fit: ${extra._commercialFit}`, extra._recentActivity && `Recent activity: ${extra._recentActivity}`].filter(Boolean).join('\n');
  if (!c.firstName && c.publicName) c.firstName = c.publicName;
  if (!present.includes('outreach')) c.outreach = STAGES[0];
}

/** Reads one row into a creator, checking each value. `present` lists the columns that had a value. */
function rowToCreator(columns, cells, importedAt, research) {
  const c = { ...EMPTY_CREATOR, id: crypto.randomUUID(), calls: [], history: [`${importedAt} | Imported from CSV`] };
  const present = [];
  const extra = {};
  columns.forEach((key, col) => {
    if (!key || key === 'id' || key === 'history') return;
    const value = (cells[col] ?? '').trim();
    if (value === '') return;
    if (key.startsWith('_')) {
      extra[key] = value;
      return;
    }
    c[key] = LINK_FIELDS.includes(key) ? asLink(key, value) : key === 'representation' ? readRepresentation(value) : value;
    present.push(key);
  });

  const problems = [];
  for (const key of DAY_FIELDS) c[key] = c[key].replace(/^(\d{4}-\d{2}-\d{2})[T ].*$/, '$1'); // a date with its time
  for (const key of DAY_FIELDS) if (c[key] && (!/^\d{4}-\d{2}-\d{2}$/.test(c[key]) || Number.isNaN(Date.parse(c[key])))) problems.push(`date “${c[key]}” should look like 2026-12-19`);
  if (research) readResearch(c, extra, present, problems);
  const followers = parseFollowers(c.followers);
  if (followers === null) problems.push(`follower count “${c.followers}” isn’t a number`);
  else c.followers = followers;

  for (const key of VIEW_FIELDS) {
    const views = parseFollowers(c[key]);
    if (views === null) problems.push(`average views “${c[key]}” isn’t a number`);
    else c[key] = views;
  }
  for (const key of PLATFORM_FOLLOWER_FIELDS) {
    const count = parseFollowers(c[key]);
    if (count === null) problems.push(`follower count “${c[key]}” isn’t a number`);
    else c[key] = count;
  }
  if (research && !c.followers) {
    // Only a split by platform: the general count is the biggest one.
    const biggest = Math.max(...PLATFORM_FOLLOWER_FIELDS.map((key) => Number(c[key]) || 0));
    if (biggest) {
      c.followers = String(biggest);
      present.push('followers');
    }
  }

  if (c.deckOverride) {
    const deck = findDeck(c.deckOverride);
    // French/German decks are picked with the language column, not here.
    if (deck && !deck.id.startsWith('talent-')) c.deckOverride = deck.id;
    else problems.push(`deck “${c.deckOverride}” isn’t one of the signing decks`);
  }
  const language = DECK_LANGUAGES.find((l) => l.toLowerCase() === String(c.deckLanguage).toLowerCase());
  if (language) c.deckLanguage = language;
  else problems.push(`deck language “${c.deckLanguage}” should be English, French or German`);

  const engagement = parsePercent(c.engagementRate);
  if (engagement === null) problems.push(`engagement rate “${c.engagementRate}” isn’t a number`);
  else c.engagementRate = engagement;

  if (typeof c.calls === 'string') {
    try {
      c.calls = JSON.parse(c.calls);
    } catch {
      problems.push('the calls column isn’t valid (leave it empty or use the value from Export CSV)');
      c.calls = [];
    }
  }
  return { creator: c, present, problems };
}

function statusProblems(c) {
  const problems = [];
  if (!APPROVAL_OPTIONS.includes(c.approval)) problems.push(`approval “${c.approval}” should be one of: ${APPROVAL_OPTIONS.join(', ')}`);
  if (!PIPELINE_STAGES.includes(c.outreach)) problems.push(`stage “${c.outreach}” should be one of: ${PIPELINE_STAGES.join(', ')}`);
  if (!problems.length) {
    const workflow = validateWorkflow(c);
    if (workflow) problems.push(workflow);
  }
  return problems;
}

/**
 * Reads a CSV file and works out what importing it would do, without saving anything:
 * new creators to add, creators already in the workspace whose details the file would change,
 * and any problems. `unclear` lists rows that fit more than one saved creator equally well: they're left out. `research` reads a discovery file (see docs/IMPORT_SCHEMAS.md). If any row has a problem, `errors` lists them and nothing should be imported.
 */
export function planImport(text, existingCreators, importedAt = new Date().toISOString(), { research = false } = {}) {
  const rows = parseCsv(text);
  const columns = (rows.shift() || []).map((header) => resolveHeader(header, research));
  const hasNameColumn = columns.includes('firstName') || (research && columns.includes('publicName'));
  const canMatch = ['email', 'instagram', 'tiktok', 'youtube'].some((key) => columns.includes(key));
  const plan = { newRecords: [], updates: [], unchanged: 0, duplicatesInFile: 0, skippedNoName: [], unclear: [], errors: [], hasNameColumn, fieldCounts: {} };
  if (!hasNameColumn && !canMatch) {
    plan.errors.push('The file needs a first name column, or an email or Instagram column to find creators who are already in your workspace.');
    return plan;
  }

  const existing = creatorFinder(existingCreators);
  const inFile = creatorFinder();

  rows.forEach((cells, index) => {
    const line = index + 2; // +1 for the header, +1 because spreadsheets count from 1
    const { creator, present, problems } = rowToCreator(columns, cells, importedAt, research);
    if (inFile.candidates(creator).length) {
      plan.duplicatesInFile++;
      return;
    }
    const found = existing.candidates(creator);
    if (found.length > 1) {
      plan.unclear.push({ line, name: creator.firstName || creator.publicName || `Row ${line}`, creators: found });
      return;
    }
    const match = found[0];

    if (match) {
      const values = {};
      for (const key of present) if (UPDATABLE_FIELDS.includes(key) && !sameValue(key, match[key], creator[key])) values[key] = creator[key];
      problems.push(...statusProblems({ ...EMPTY_CREATOR, ...match, ...values }));
      if (problems.length) {
        plan.errors.push(`Row ${line}: ${problems.join('; ')}`);
        return;
      }
      inFile.add(creator);
      if (!Object.keys(values).length) {
        plan.unchanged++;
        return;
      }
      plan.updates.push({ existing: match, values });
      Object.keys(values).forEach((key) => (plan.fieldCounts[key] = (plan.fieldCounts[key] || 0) + 1));
      return;
    }

    if (!creator.firstName) {
      if (problems.length) plan.errors.push(`Row ${line}: ${problems.join('; ')}`);
      else plan.skippedNoName.push(line);
      return;
    }
    problems.push(...statusProblems(creator));
    if (problems.length) {
      plan.errors.push(`Row ${line}: ${problems.join('; ')}`);
      return;
    }
    inFile.add(creator);
    if (research) {
      creator.discoveryDate ||= today();
      creator.discoverySource ||= 'Research file';
    }
    plan.newRecords.push(creator);
  });
  return plan;
}

/**
 * Turns a plan into records to save. `skip` lists new creators to leave out. `fields` are the columns allowed to change existing creators.
 * Updating the engagement rate also stamps today's date (and a source, if there is none).
 */
export function applyImportPlan(plan, { addNew = true, skip = [], fields = [], now = new Date(), day = today() } = {}) {
  const stamp = now.toISOString();
  const updated = [];
  for (const { existing, values } of plan.updates) {
    const chosen = Object.fromEntries(Object.entries(values).filter(([key]) => fields.includes(key)));
    if (!Object.keys(chosen).length) continue;
    const record = { ...existing, ...chosen };
    if ('engagementRate' in chosen) {
      if (!('engagementDate' in chosen)) record.engagementDate = day;
      if (!record.engagementSource) record.engagementSource = 'Imported from CSV';
    }
    const summary = Object.keys(chosen)
      .map((key) => `${key}: ${existing[key] || '—'} → ${chosen[key]}`)
      .join(' · ');
    record.history = [`${stamp} | Updated from CSV: ${summary}`, ...(existing.history || [])].slice(0, 100);
    updated.push(record);
  }
  return { added: addNew ? plan.newRecords.filter((c) => !skip.includes(c.id)) : [], updated };
}

/**
 * The original all-or-nothing import check (new creators only), kept for compatibility:
 * creators already in the workspace count as duplicates, and a row without a first name is a problem.
 */
export function prepareImport(text, existingCreators, importedAt = new Date().toISOString()) {
  const plan = planImport(text, existingCreators, importedAt);
  if (!plan.hasNameColumn && !plan.errors.length) {
    return {
      records: [],
      duplicates: 0,
      errors: ['The file needs a first name column (“firstName” or “First name”). Use Export CSV to get a file with every supported column.'],
    };
  }
  const errors = [...plan.errors, ...plan.skippedNoName.map((line) => `Row ${line}: first name is empty`)].sort(
    (a, b) => Number(a.match(/\d+/)?.[0]) - Number(b.match(/\d+/)?.[0]),
  );
  return { records: plan.newRecords, errors, duplicates: plan.updates.length + plan.unchanged + plan.duplicatesInFile + plan.unclear.length };
}
