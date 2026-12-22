// The made-up people and companies of the demonstration. None of them exists: every handle ends in ".demo" and every
// address uses ".example", a domain reserved for examples that nobody can register.
import { EMPTY_CREATOR } from '../data.js';
import { CHECKS, CLEAR, EMPTY_CORPORATE, MINE, OTHER, APPROVAL, PENDING, UNCLEAR, SIGNED as IS_SIGNED } from '../corporate/model.js';
import { EMPTY_BRAND, EMPTY_CONTACT } from '../crm/model.js';

const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const slug = (text) => plain(text).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// [key, first, last, niche, country, city, main platform, Instagram, TikTok, YouTube, engagement, stage, relationship, added days ago, check]
const CREATORS = [
  // My Roster
  ['mara', 'Mara', 'Ellwick', 'Home & Interiors', 'United Kingdom', 'Bristol', 'Instagram', 612000, 284000, 0, 4.6, 'Signed', 'Signed Creator', 340, 'signed'],
  ['theo', 'Theo', 'Vanterpool', 'Technology', 'United States', 'Austin', 'YouTube', 198000, 341000, 873000, 5.2, 'Signed', 'Signed Creator', 310, 'signed'],
  ['priya', 'Priya', 'Nandakar', 'Food', 'United Kingdom', 'Leeds', 'TikTok', 405000, 1240000, 96000, 6.8, 'Signed', 'Signed Creator', 285, 'signed'],
  ['jonas', 'Jonas', 'Feldmark', 'Travel', 'Germany', 'Hamburg', 'Instagram', 734000, 188000, 251000, 3.9, 'Signed', 'Signed Creator', 240, 'signed'],
  ['celeste', 'Celeste', 'Odumare', 'Beauty', 'United States', 'Atlanta', 'TikTok', 522000, 968000, 0, 7.1, 'Signed', 'Signed Creator', 205, 'signed'],
  ['wren', 'Wren', 'Halloway', 'Fitness', 'Canada', 'Vancouver', 'Instagram', 447000, 392000, 118000, 5.5, 'Signed', 'Signed Creator', 160, 'signed'],
  ['idris', 'Idris', 'Calloran', 'Books & Culture', 'United Kingdom', 'Edinburgh', 'TikTok', 143000, 486000, 0, 8.3, 'Signed', 'Signed Creator', 96, 'signed'],
  ['lucia', 'Lucía', 'Marbella', 'Family', 'Spain', 'Valencia', 'Instagram', 389000, 210000, 0, 5.9, 'Agreement signed', 'Pending Onboarding', 41, 'signed'],
  ['dario', 'Dario', 'Pellestrini', 'Food', 'Italy', 'Bologna', 'Instagram', 268000, 154000, 0, 4.1, 'Partnered', 'Partnered Creator', 190, 'signed'],
  ['nell', 'Nell', 'Abernash', 'Gardening & DIY', 'United Kingdom', 'York', 'YouTube', 121000, 0, 402000, 4.8, 'Partnered', 'Partnered Creator', 130, 'signed'],
  // In conversation
  ['sana', 'Sana', 'Whitlow', 'Lifestyle', 'United States', 'Chicago', 'Instagram', 515000, 230000, 0, 4.9, 'Agreement sent', '', 38, 'mine'],
  ['caleb', 'Caleb', 'Ostrander', 'Comedy', 'United States', 'Denver', 'TikTok', 164000, 1105000, 0, 9.2, 'Pending final approval', '', 33, 'mine'],
  ['yuki', 'Yuki', 'Tanemori', 'Travel', 'Canada', 'Toronto', 'YouTube', 287000, 176000, 518000, 5.1, 'Call completed', '', 29, 'mine'],
  ['bianca', 'Bianca', 'Solcedo', 'Fashion', 'United States', 'Miami', 'Instagram', 672000, 318000, 0, 3.7, 'Call booked', '', 24, 'mine'],
  ['rowan', 'Rowan', 'Tilbrook', 'Food', 'United Kingdom', 'Cardiff', 'TikTok', 96000, 604000, 0, 7.7, 'Call booked', '', 21, 'mine'],
  ['amara', 'Amara', 'Fenwick', 'Family', 'United Kingdom', 'London', 'Instagram', 352000, 141000, 0, 5.4, 'Replied', '', 18, 'mine'],
  ['felix', 'Felix', 'Marchetti', 'Technology', 'United States', 'Seattle', 'YouTube', 88000, 205000, 447000, 4.4, 'Replied', '', 17, 'clear'],
  ['odette', 'Odette', 'Larkmoor', 'Books & Culture', 'Canada', 'Montreal', 'TikTok', 132000, 377000, 0, 8.8, 'Follow-up needed', '', 26, 'clear'],
  ['kofi', 'Kofi', 'Brightwater', 'Fitness', 'United Kingdom', 'Manchester', 'Instagram', 491000, 268000, 0, 6.1, 'Follow-up needed', '', 23, 'clear'],
  ['ines', 'Inês', 'Carvalhosa', 'Travel', 'Portugal', 'Porto', 'Instagram', 326000, 97000, 0, 4.3, 'Contacted', '', 15, 'clear'],
  ['harlan', 'Harlan', 'Quillfeather', 'Gardening & DIY', 'United States', 'Portland', 'YouTube', 74000, 0, 391000, 5.0, 'Contacted', '', 14, 'clear'],
  ['mina', 'Mina', 'Sorensdal', 'Beauty', 'Denmark', 'Aarhus', 'TikTok', 218000, 562000, 0, 6.4, 'Contacted', '', 12, 'clear'],
  ['jude', 'Jude', 'Pemberlake', 'Pets', 'United States', 'Nashville', 'TikTok', 145000, 833000, 0, 9.6, 'Contacted', '', 11, 'clear'],
  // Being prepared
  ['selah', 'Selah', 'Overmyer', 'Home & Interiors', 'United States', 'Savannah', 'Instagram', 578000, 122000, 0, 4.0, 'Approved for outreach', '', 10, 'clear'],
  ['tobias', 'Tobias', 'Renquist', 'Food', 'Canada', 'Halifax', 'Instagram', 301000, 266000, 0, 5.7, 'Approved for outreach', '', 9, 'clear'],
  ['zadie', 'Zadie', 'Okonedo-Marsh', 'Fashion', 'United Kingdom', 'Brighton', 'TikTok', 254000, 709000, 0, 7.0, 'Pending manager approval', '', 9, 'approval'],
  ['emrys', 'Emrys', 'Coldwater', 'Travel', 'United Kingdom', 'Swansea', 'Instagram', 412000, 65000, 0, 3.8, 'Qualified', '', 8, 'clear'],
  ['noemi', 'Noemi', 'Castellar', 'Lifestyle', 'United States', 'San Diego', 'Instagram', 339000, 301000, 0, 5.3, 'Qualified', '', 7, 'pending'],
  ['august', 'August', 'Lindqvist', 'Technology', 'Sweden', 'Malmö', 'YouTube', 51000, 0, 288000, 4.7, 'Qualified', '', 6, ''],
  ['talia', 'Talia', 'Greystone', 'Family', 'United States', 'Boise', 'TikTok', 187000, 455000, 0, 6.6, 'Researching', '', 5, ''],
  ['rafa', 'Rafa', 'Montclair', 'Comedy', 'United States', 'Phoenix', 'TikTok', 78000, 912000, 0, 8.1, 'Researching', '', 5, 'other'],
  ['ingrid', 'Ingrid', 'Vossberg', 'Fitness', 'Norway', 'Bergen', 'Instagram', 295000, 83000, 0, 4.5, 'Researching', '', 4, 'unclear'],
  ['malik', 'Malik', 'Dunmore', 'Food', 'United States', 'New Orleans', 'TikTok', 162000, 688000, 0, 7.4, 'Discovered', '', 3, ''],
  ['saoirse', 'Saoirse', 'Kilbride', 'Books & Culture', 'Ireland', 'Galway', 'TikTok', 59000, 331000, 0, 9.0, 'Discovered', '', 2, ''],
  ['petra', 'Petra', 'Novakova', 'Home & Interiors', 'Czechia', 'Brno', 'Instagram', 447000, 38000, 0, 3.6, 'Discovered', '', 2, ''],
  ['dex', 'Dex', 'Arlington', 'Technology', 'Canada', 'Ottawa', 'YouTube', 42000, 113000, 356000, 5.8, 'Discovered', '', 1, ''],
  ['juniper', 'Juniper', 'Ashcombe', 'Pets', 'United Kingdom', 'Norwich', 'Instagram', 263000, 219000, 0, 6.9, 'Discovered', '', 0, ''],
  // Not going ahead for now
  ['corin', 'Corin', 'Blaketon', 'Lifestyle', 'United Kingdom', 'Bath', 'Instagram', 281000, 44000, 0, 2.1, 'Review later', '', 52, 'clear'],
  ['vera', 'Vera', 'Lindholm', 'Fashion', 'Sweden', 'Uppsala', 'Instagram', 508000, 91000, 0, 2.9, 'Declined', '', 60, 'clear'],
  ['otis', 'Otis', 'Farrowby', 'Music', 'United States', 'Memphis', 'TikTok', 6200, 7900, 0, 7.5, 'Closed', '', 48, ''],
];

const AFTER = { Contacted: ['Contacted'], 'Follow-up needed': ['Contacted', 'Follow-up needed'], Replied: ['Contacted', 'Replied'], 'Call booked': ['Contacted', 'Replied', 'Call booked'], 'Call completed': ['Contacted', 'Call booked', 'Call completed'] };
const LANGUAGE = { Spain: 'Spanish, English', Italy: 'Italian, English', Germany: 'German, English', Portugal: 'Portuguese, English', Denmark: 'Danish, English', Sweden: 'Swedish, English', Norway: 'Norwegian, English', Czechia: 'Czech, English' };
const NEXT = {
  sana: ['Ask if she has questions about the agreement', 1],
  caleb: ['Get the final yes from Nadia', 3],
  yuki: ['Send the summary of the call', 0],
  bianca: ['Prepare the call: rates and past brand work', 2],
  rowan: ['Prepare the call', 3],
  amara: ['Offer two times for a call', 1],
  felix: ['Answer the question about exclusivity', 1],
  odette: ['Second follow-up, short and kind', -1],
  kofi: ['Second follow-up with a new idea', 1],
  ines: ['First follow-up', 2],
  harlan: ['First follow-up', 3],
  mina: ['First follow-up', 4],
  jude: ['First follow-up', 5],
};
const NOTES = {
  mara: 'Films on weekdays only. Loves slow, warm renovation stories.',
  theo: 'Needs samples at least three weeks before the shoot.',
  priya: 'Vegetarian. No alcohol brands.',
  jonas: 'Often travelling: agree dates early.',
  celeste: 'Only cruelty-free brands.',
  wren: 'No supplements or weight-loss products.',
  idris: 'Prefers long-term partnerships to one-off posts.',
  lucia: 'Bilingual content works best. Children are never shown.',
  dario: 'Partnered: open to campaigns that fit his kitchen.',
  nell: 'Partnered: busiest between March and June.',
  sana: 'Warm call. She wants fewer, better brand deals.',
  caleb: 'Great fit. Wants help turning down poor offers.',
};
const PREFS = {
  mara: { dreamBrands: 'Hearthline\nLumenfold', industries: 'Home, paint, lighting, textiles', avoid: 'Fast furniture', content: 'Her address is never shown', previous: 'Hearthline\nPaperwren' },
  theo: { dreamBrands: 'Nimbus Audio\nVoltari', industries: 'Audio, laptops, cameras, home tech', avoid: 'Gambling, crypto', competitors: 'One headphone brand at a time' },
  priya: { dreamBrands: 'Saffron & Rye\nCopperpan', industries: 'Cookware, pantry, groceries', personal: 'Vegetarian', avoid: 'Meat, alcohol', previous: 'Marlow’s' },
  jonas: { dreamBrands: 'Trailmark\nRove', industries: 'Luggage, outdoor, rail travel', ethical: 'No wildlife attractions' },
  celeste: { dreamBrands: 'Velure\nGlasswing', industries: 'Skincare, make-up, haircare', ethical: 'Cruelty-free only', declined: 'Lashora' },
  wren: { dreamBrands: 'Strivo', industries: 'Sportswear, healthy snacks, wearables', avoid: 'Supplements, diet products' },
  idris: { dreamBrands: 'Paperwren\nInkwell Books', industries: 'Books, stationery, coffee', content: 'Reviews are always his own opinion' },
  lucia: { dreamBrands: 'Tobblo\nBrixette', industries: 'Family, home, days out', content: 'Children are never shown' },
};
const SCORE = [['engagement', 20], ['views', 20], ['commercial', 20], ['audience', 15], ['content', 15], ['representation', 10]];

export function demoCreators({ d, at }) {
  return CREATORS.map(([key, firstName, lastName, niche, country, city, main, ig, tt, yt, er, stage, relationship, added, check], i) => {
    const handle = `${plain(firstName)}.${slug(lastName).replace(/-/g, '')}.demo`;
    const early = ['Discovered', 'Researching', 'Qualified'].includes(stage);
    const followers = { Instagram: ig, TikTok: tt, YouTube: yt }[main];
    const views = (n, share) => (n && !(early && i % 3 === 0) ? String(Math.round((n * share) / 100) * 100) : '');
    const checked = -Math.max(0, Math.min(added, 3 + (i % 9)));
    const state = { signed: IS_SIGNED, mine: MINE, clear: CLEAR, approval: APPROVAL, pending: PENDING, other: OTHER, unclear: UNCLEAR }[check];
    const all = Object.fromEntries(CHECKS.map(([id]) => [id, true]));
    const steps = AFTER[stage] || (relationship || early || ['Closed', 'Declined', 'Review later'].includes(stage) ? [stage] : ['Approved for outreach', stage]);
    const move = (to, n) => `${at(-(relationship ? Math.round(added * 0.8) : Math.round((added * (steps.length - n)) / (steps.length + 1))), 11 + (n % 5))} | outreach: ${n ? steps[n - 1] : 'Discovered'} → ${to}`;
    const history = [...(stage === 'Discovered' ? [] : steps.map(move)).reverse(), `${at(-added, 9)} | Creator added`];
    const [nextAction, days] = NEXT[key] || ['', null];
    const under = stage === 'Closed';
    return {
      ...EMPTY_CREATOR,
      id: `demo-creator-${key}`,
      firstName,
      lastName,
      publicName: `${firstName} ${lastName}`,
      email: early && i % 4 === 0 ? '' : `hello@${slug(`${firstName} ${lastName}`)}.example`,
      niche,
      country,
      city,
      languages: LANGUAGE[country] || 'English',
      followers: String(followers),
      followersInstagram: ig ? String(ig) : '',
      followersTiktok: tt ? String(tt) : '',
      followersYoutube: yt ? String(yt) : '',
      viewsInstagram: views(ig, 0.16),
      viewsTiktok: views(tt, 0.21),
      viewsYoutube: views(yt, 0.12),
      primaryPlatform: main,
      engagementRate: String(er),
      engagementSource: 'Likes + comments ÷ followers, last 12 posts',
      engagementDate: d(checked),
      instagram: ig ? `https://www.instagram.com/${handle}` : '',
      tiktok: tt ? `https://www.tiktok.com/@${handle}` : '',
      youtube: yt ? `https://www.youtube.com/@${handle}` : '',
      website: relationship ? `https://${slug(`${firstName} ${lastName}`)}.example` : '',
      mediaKitUrl: relationship ? `https://decks.mydigitalcrib.example/media-kits/${key}` : '',
      representation: early ? 'Unknown' : 'No agency listed publicly',
      lastPost: d(checked - (i % 5)),
      discoveryDate: d(-added),
      discoverySource: ['Instagram suggestions', 'TikTok search', 'Creator referral', 'YouTube search'][i % 4],
      researchSources: `https://www.instagram.com/${handle}`,
      verifiedDate: d(checked),
      priority: ['High', 'Medium', 'High', 'Medium', 'Low'][i % 5],
      fit: relationship || ['mine', 'clear', 'approval'].includes(check) ? 'Good fit' : under ? 'Not a fit' : 'Pending assessment',
      approval: under ? 'Crib Partners referral' : stage === 'Declined' ? 'Declined' : early || stage === 'Pending manager approval' || stage === 'Review later' ? 'Needs review' : 'Approved',
      reason: under ? 'Below the follower minimum for now' : early ? '' : 'Consistent views and a clear, friendly voice',
      outreach: stage,
      relationship,
      relationshipStart: relationship ? d(-Math.round(added * 0.8)) : '',
      contractInfo: relationship === 'Signed Creator' ? 'Standard management agreement, 12 months' : '',
      contractRenewal: relationship === 'Signed Creator' ? d({ mara: 34, theo: 71 }[key] || 365 - Math.round(added * 0.8)) : '',
      priorities: relationship ? 'Two long-term brand partners this season' : '',
      nextAction,
      followUp: days === null ? '' : d(days),
      bookingStatus: stage === 'Call booked' ? 'Call booked' : 'Pending scheduling',
      calendarStart: { bianca: `${d(2)}T15:00`, rowan: `${d(3)}T12:30` }[key] || '',
      calendarChecked: stage === 'Call booked' ? d(0) : '',
      notes: NOTES[key] || (early ? '' : 'Clear, steady content. Worth a conversation.'),
      preferences: PREFS[key] || {},
      exclusivities: key === 'theo' ? [{ id: 'demo-exc-theo', brand: 'Nimbus Audio', category: 'Headphones', until: d(26), notes: 'From the autumn campaign' }] : [],
      score: check && !under ? Object.fromEntries(SCORE.map(([name, max], n) => [name, { points: String(Math.round(max * (0.66 + ((i * 7 + n * 5) % 11) / 32))), evidence: n < 4 ? 'Checked on the last 12 public posts' : '' }])) : {},
      corporate: state
        ? {
            ...EMPTY_CORPORATE,
            state,
            status: { signed: relationship === 'Partnered Creator' ? 'Partnered' : 'Represented', mine: 'In conversation', other: 'In conversation' }[check] || '',
            manager: check === 'signed' || check === 'mine' ? 'Isabelle' : '',
            ownership: { signed: 'Isabelle', mine: 'Isabelle', clear: 'Nobody has them', other: 'Another manager', unclear: 'Unclear' }[check] || '',
            inTalksManager: check === 'mine' ? 'Isabelle' : check === 'other' ? 'Tom' : '',
            inTalksSince: check === 'mine' ? d(-Math.round(added * 0.6)) : '',
            checks: ['mine', 'clear', 'signed'].includes(check) ? all : { searched: true, handles: true },
            verifiedOn: d(-(i % 9)),
            verifiedAt: at(-(i % 9), 10),
            verifiedBy: 'Isabelle',
            source: 'Crib HQ, Creator Database (simulated)',
          }
        : {},
      history,
      createdAt: at(-added, 9),
      updatedAt: at(-Math.min(added, i % 6), 12),
    };
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// [key, name, industry, categories, based in, status, priority, what they do, added days ago]
const BRANDS = [
  ['hearthline', 'Hearthline', 'Home', 'Paint, wallpaper', 'Bristol, United Kingdom', 'Existing relationship', 'High', 'Low-odour paint in quiet colours.', 260],
  ['nimbus', 'Nimbus Audio', 'Technology', 'Headphones, speakers', 'Portland, United States', 'Existing relationship', 'High', 'Repairable headphones and speakers.', 250],
  ['saffron', 'Saffron & Rye', 'Food', 'Spices, pantry', 'London, United Kingdom', 'Existing relationship', 'High', 'Small-batch spice blends and pantry staples.', 230],
  ['trailmark', 'Trailmark', 'Travel', 'Luggage, backpacks', 'Munich, Germany', 'Existing relationship', 'High', 'Lifetime-repair bags for rail and trail.', 210],
  ['velure', 'Velure', 'Beauty', 'Skincare', 'New York, United States', 'Existing relationship', 'High', 'Fragrance-free skincare.', 200],
  ['strivo', 'Strivo', 'Sportswear', 'Running, training', 'Toronto, Canada', 'Existing relationship', 'High', 'Running and training clothes.', 150],
  ['paperwren', 'Paperwren', 'Stationery', 'Notebooks, planners', 'Edinburgh, United Kingdom', 'Existing relationship', 'Medium', 'Recycled notebooks and planners.', 140],
  ['copperpan', 'Copperpan', 'Home', 'Cookware', 'Lyon, France', 'In contact', 'High', 'Cookware made to be handed down.', 70],
  ['lumenfold', 'Lumenfold', 'Home', 'Lighting', 'Copenhagen, Denmark', 'In contact', 'Medium', 'Folding paper lamps.', 62],
  ['voltari', 'Voltari', 'Technology', 'Chargers, power banks', 'Austin, United States', 'In contact', 'High', 'Small, fast chargers.', 58],
  ['glasswing', 'Glasswing', 'Beauty', 'Make-up', 'Los Angeles, United States', 'In contact', 'High', 'Light make-up in refillable cases.', 54],
  ['tobblo', 'Tobblo', 'Family', 'Toys', 'Rotterdam, Netherlands', 'In contact', 'Medium', 'Wooden building toys.', 49],
  ['rove', 'Rove', 'Travel', 'Luggage', 'Chicago, United States', 'In contact', 'Medium', 'Light cabin suitcases.', 45],
  ['inkwell', 'Inkwell Books', 'Publishing', 'Book subscription', 'Dublin, Ireland', 'In contact', 'Medium', 'A monthly surprise novel.', 40],
  ['pantryfox', 'Pantry Fox', 'Food', 'Recipe boxes', 'Boston, United States', 'In contact', 'Medium', 'Recipe boxes with no leftovers.', 36],
  ['marlows', 'Marlow’s', 'Food', 'Sauces', 'Manchester, United Kingdom', 'In contact', 'Medium', 'Everyday sauces and dressings.', 31],
  ['fernday', 'Fernday', 'Garden', 'Seeds, tools', 'Kent, United Kingdom', 'Researching', 'Medium', 'Seed kits for balconies.', 22],
  ['linden', 'Linden & Loom', 'Home', 'Bedding', 'Porto, Portugal', 'Researching', 'High', 'Linen bedding woven to order.', 18],
  ['brixette', 'Brixette', 'Family', 'Toys', 'Billund, Denmark', 'Researching', 'Medium', 'Large building bricks for small hands.', 14],
  ['oatwell', 'Oatwell', 'Food', 'Breakfast', 'Vancouver, Canada', 'New', 'Medium', 'Oat bars and granola.', 9],
  ['kindpaw', 'Kindpaw', 'Pets', 'Pet food', 'Denver, United States', 'New', 'Medium', 'Fresh food for dogs.', 6],
  ['solstice', 'Solstice Rail', 'Travel', 'Rail travel', 'Zurich, Switzerland', 'New', 'High', 'Night trains across Europe.', 3],
  ['lashora', 'Lashora', 'Beauty', 'Lashes', 'Miami, United States', 'Previously declined', '', 'False lashes. Not cruelty-free.', 120],
  ['quickspin', 'Quickspin Bets', 'Gambling', 'Betting', '', 'Not a fit', '', 'Betting. Outside every creator’s limits.', 95],
];
const TITLES = [['Influencer Marketing Manager', 'Marketing', 'Manager'], ['Head of Partnerships', 'Partnerships', 'Head'], ['Brand Manager', 'Marketing', 'Manager'], ['PR & Social Lead', 'Communications', 'Lead'], ['Creator Partnerships Specialist', 'Marketing', 'Specialist']];
const CONTACTS = [
  ['hearthline', 'Edith', 'Marlowe-Finch'], ['nimbus', 'Garrett', 'Winslade'], ['saffron', 'Anoushka', 'Devereaux'], ['trailmark', 'Lennart', 'Brandvold'], ['velure', 'Simone', 'Achterberg'],
  ['strivo', 'Desmond', 'Kingsley-Roe'], ['paperwren', 'Isla', 'Macrae-Bell'], ['copperpan', 'Mathilde', 'Rousselin'], ['lumenfold', 'Asger', 'Holmstrand'], ['voltari', 'Renata', 'Figueroa-Lane'],
  ['glasswing', 'Camille', 'Hartsough'], ['tobblo', 'Joost', 'Verhaegen'], ['rove', 'Bridget', 'Stannard'], ['inkwell', 'Cormac', 'Dunleavy'], ['pantryfox', 'Leona', 'Whitcombe'],
  ['marlows', 'Harriet', 'Penhallow'], ['fernday', 'Barnaby', 'Thistlewood'], ['linden', 'Beatriz', 'Salgueiro'], ['strivo', 'Mireille', 'Dufresne'], ['nimbus', 'Tamsin', 'Oakhurst'],
];
const site = (name) => `${slug(name.replace(/’/g, ''))}.example`;

export const demoBrands = ({ at }) =>
  BRANDS.map(([key, name, industry, categories, headquarters, status, priority, description, added]) => ({
    ...EMPTY_BRAND,
    id: `demo-brand-${key}`,
    name,
    website: `https://${site(name)}`,
    industry,
    categories,
    headquarters,
    markets: 'United States, United Kingdom, Europe',
    instagram: `https://www.instagram.com/${slug(name).replace(/-/g, '')}.demo`,
    description,
    influencerActivity: status === 'Not a fit' ? '' : 'Works with creators through the year, mostly Reels and short videos.',
    status,
    priority,
    sources: `https://${site(name)}/press`,
    doNotContact: status === 'Not a fit',
    doNotContactReason: status === 'Not a fit' ? 'Gambling: no creator accepts it.' : '',
    notes: status === 'Existing relationship' ? 'Kind, clear team. Answers within two days.' : '',
    createdAt: at(-added, 10),
    updatedAt: at(-Math.min(added, 8), 10),
  }));

export const demoContacts = ({ at }) =>
  CONTACTS.map(([brand, firstName, lastName], i) => {
    const [, name, , , headquarters] = BRANDS.find(([key]) => key === brand);
    const [jobTitle, department, seniority] = TITLES[i % TITLES.length];
    return {
      ...EMPTY_CONTACT,
      id: `demo-contact-${i}`,
      firstName,
      lastName,
      jobTitle,
      department,
      seniority,
      company: name,
      brandId: `demo-brand-${brand}`,
      website: `https://${site(name)}`,
      email: `${slug(firstName)}@${site(name)}`,
      emailStatus: i % 7 === 6 ? 'Guessed' : 'Verified',
      country: headquarters.split(', ')[1] || '',
      source: 'Made-up contact',
      createdAt: at(-(30 + i * 9), 11),
      updatedAt: at(-(i % 12), 11),
    };
  });
