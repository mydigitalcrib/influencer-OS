// The made-up work of the demonstration: outreach, deals, campaigns, money, daily tasks, reports and the rest.
import { EMPTY_EVENT, addDays, startOfWeek } from '../calendar.js';
import { EMPTY_PIECE, atPieceStage, campaignFromDeal } from '../crm/campaigns.js';
import { EMPTY_DEAL, EMPTY_OFFER, EMPTY_OUTREACH, FROM_BRAND, FROM_US } from '../crm/model.js';
import { EMPTY_APPROVAL, EMPTY_COMPANY, EMPTY_TASK, EMPTY_THREAD } from '../daily/model.js';
import { EMPTY_COMMISSION, EMPTY_PAYMENT, EMPTY_TERMS } from '../finance/model.js';
import { EMPTY_DOCUMENT, EMPTY_ENTRY } from '../knowledge/model.js';
import { EMPTY_REPORT, EMPTY_RESEARCH, REQUIREMENTS } from '../reports/model.js';
import { APPROVED, fullName, newChecklist, CHECKLISTS } from '../talent/model.js';
import { EMPTY_RUN } from '../automations/model.js';
import { HANDBOOK } from './handbook.js';

/** The agency keeps 15% and the manager 30% of that. Invented for the demonstration. */
const TERMS = { ...EMPTY_TERMS, agencyType: 'percent', agencyValue: '15', managerType: 'agency', managerValue: '30' };
const cents = (n) => Math.round(n * 100) / 100;

// [key, creator, brand, campaign, stage, who wrote first, offer, asking, agreed, currency, content, days since it started, next action, days until it]
const DEALS = [
  ['spring', 'mara', 'hearthline', 'The quiet hallway', 'Paid', 'Inbound', 4200, 5600, 5200, 'GBP', [['Instagram Reel', 2], ['Instagram Story package', 1]], 236],
  ['studio', 'theo', 'nimbus', 'Studio on a desk', 'Paid', 'Outbound', 7800, 9800, 9000, 'USD', [['YouTube integration', 1], ['TikTok video', 1]], 214],
  ['spice', 'priya', 'saffron', 'Ten-minute masala', 'Paid', 'Inbound', 5000, 7000, 6400, 'USD', [['TikTok video', 3]], 188],
  ['sleeper', 'jonas', 'trailmark', 'One bag, five cities', 'Paid', 'Outbound', 6200, 8200, 7600, 'USD', [['Instagram Reel', 2], ['YouTube Shorts', 1]], 159],
  ['barrier', 'celeste', 'velure', 'Seven calm nights', 'Paid', 'Inbound', 8000, 10500, 9800, 'USD', [['TikTok video', 2], ['Instagram Reel', 1]], 131],
  ['tenk', 'wren', 'strivo', 'First ten kilometres', 'Paid', 'Outbound', 6000, 8400, 7800, 'USD', [['Instagram Reel', 2], ['Instagram Story package', 1]], 104],
  ['planner', 'idris', 'paperwren', 'A year of reading', 'Partially paid', 'Outbound', 3400, 4800, 4400, 'USD', [['TikTok video', 2]], 76],
  ['pasta', 'dario', 'saffron', 'Sunday sauce', 'Invoiced', 'Inbound', 2600, 3400, 3200, 'USD', [['Instagram Reel', 1], ['Instagram carousel', 1]], 68],
  ['earcups', 'theo', 'nimbus', 'Fix it, keep it', 'In production', 'Inbound', 9500, 12500, 11800, 'USD', [['Dedicated YouTube video', 1], ['YouTube Shorts', 2]], 40, 'Check the first draft', 1],
  ['snow', 'jonas', 'trailmark', 'Winter by rail', 'Approved', 'Outbound', 7000, 9200, 8600, 'USD', [['Instagram Reel', 1], ['Instagram Story package', 1]], 45, 'Confirm the posting time', 2],
  ['retinol', 'celeste', 'glasswing', 'Colour that lasts', 'Content submitted', 'Outbound', 8800, 11000, 10200, 'USD', [['TikTok video', 2]], 34, 'Ask for feedback on the drafts', 3],
  ['easypace', 'wren', 'strivo', 'New year, easy pace', 'Contract signed', 'Inbound', 7200, 9600, 8900, 'USD', [['Instagram Reel', 2]], 27, 'Send the concept', 3],
  ['lamps', 'mara', 'lumenfold', 'Light for long evenings', 'Contract pending', 'Outbound', 4800, 6400, 6000, 'USD', [['Instagram Reel', 1], ['Instagram carousel', 1]], 22, 'Ask for the final contract', 1],
  ['copper', 'priya', 'copperpan', 'One pan, all week', 'Negotiating', 'Outbound', 5500, 8000, '', 'USD', [['TikTok video', 2], ['Instagram Reel', 1]], 19, 'Send a smaller package', 2],
  ['charge', 'theo', 'voltari', 'Desk with one cable', 'Pending creator approval', 'Inbound', 7600, 9000, '', 'USD', [['TikTok video', 1], ['YouTube integration', 1]], 13, 'Wait for his answer about the dates', 1],
  ['novel', 'idris', 'inkwell', 'The book you didn’t choose', 'Interested', 'Outbound', '', 4200, '', 'USD', [['TikTok video', 2]], 11, 'Send reading dates', 2],
  ['cabin', 'jonas', 'rove', 'Cabin only', 'Negotiating', 'Inbound', 5200, 7800, '', 'USD', [['Instagram Reel', 2]], 9, 'Answer about usage rights', 0],
  ['blocks', 'lucia', 'tobblo', 'Rainy Sunday city', 'Pitch sent', 'Outbound', '', 4600, '', 'USD', [['Instagram Reel', 1]], 6, 'Follow up', 3],
  ['lash', 'celeste', 'lashora', 'Lash week', 'Lost', 'Inbound', 6000, '', '', 'USD', [['TikTok video', 1]], 118],
  ['basil', 'nell', 'fernday', 'Balcony in a box', 'Lead identified', 'Outbound', '', '', '', 'USD', [['YouTube integration', 1]], 3, 'Find the right contact', 2],
];
const PAID_AFTER = 62; // days from the start of a deal to the last payment

// [creator, brand, stage, idea, days since the first message, days until the next follow-up]
const OUTREACH = [
  ['mara', 'linden', 'Ready to pitch', 'One bedroom, three moods, the same linen', 4, null],
  ['nell', 'fernday', 'Researching', 'A salad garden on a fire escape', 3, null],
  ['lucia', 'brixette', 'Contact identified', 'Building the city we live in', 5, null],
  ['wren', 'oatwell', 'Draft prepared', 'What I eat before an easy run', 2, null],
  ['jonas', 'solstice', 'Draft prepared', 'Asleep in Zurich, awake in Rome', 1, null],
  ['priya', 'pantryfox', 'Sent', 'Five dinners, nothing in the bin', 5, 2],
  ['celeste', 'glasswing', 'Converted to deal', 'Colour that survives a double shift', 41, null],
  ['theo', 'voltari', 'Converted to deal', 'A desk with a single cable', 20, null],
  ['dario', 'marlows', 'First follow-up', 'The sauce my nonna would allow', 9, 1],
  ['idris', 'inkwell', 'Interested', 'Reading a book with the cover hidden', 14, 2],
  ['mara', 'copperpan', 'Second follow-up', 'A kitchen corner that earns its space', 15, 3],
  ['lucia', 'tobblo', 'Sent', 'A rainy Sunday city made of wood', 6, 3],
  ['wren', 'trailmark', 'Replied', 'Run there, hike back', 12, 1],
  ['nell', 'hearthline', 'No response', 'Painting old pots for spring', 48, null],
  ['theo', 'rove', 'Declined', 'The bag that fits a studio', 55, null],
  ['jonas', 'inkwell', 'Sent', 'Novels for night trains', 3, 4],
];

const SOCIAL = { Instagram: ['followersInstagram', 'viewsInstagram', 'instagram'], TikTok: ['followersTiktok', 'viewsTiktok', 'tiktok'], YouTube: ['followersYoutube', 'viewsYoutube', 'youtube'] };
const AUDIENCE = { Food: 'Home cooks who plan the week', Technology: 'People choosing their next device', Travel: 'Weekend travellers who like trains', Beauty: 'Sensitive skin and simple routines', Family: 'Parents of young children' };

const RATES = {
  mara: [['Instagram Reel', '', 3200, 2900, 2500], ['Instagram Story package', '3 stories', 1100, 950, 800], ['Paid usage rights', '30 days', 900, 800, 650]],
  theo: [['Dedicated YouTube video', '', 9500, 8800, 7800], ['YouTube integration', '60 seconds', 5600, 5200, 4600], ['TikTok video', '', 3400, 3100, 2700], ['Exclusivity', 'Headphones, 30 days', 1500, 1300, 1000]],
  priya: [['TikTok video', '', 2900, 2600, 2200], ['Instagram Reel', '', 2700, 2400, 2000], ['Spark Ads', '30 days', 800, 700, 600]],
  jonas: [['Instagram Reel', '', 3900, 3600, 3100], ['YouTube Shorts', '', 1400, 1200, 1000]],
  celeste: [['TikTok video', '', 4300, 4000, 3500], ['Instagram Reel', '', 3600, 3300, 2900], ['Whitelisting', '30 days', 1200, 1000, 850]],
  wren: [['Instagram Reel', '', 3300, 3000, 2600], ['Instagram static post', '', 1600, 1400, 1200]],
  idris: [['TikTok video', '', 2200, 2000, 1700], ['UGC', '', 900, 800, 650]],
};

export function demoWork(creators, brands, contacts, { d, at }) {
  const person = (key) => creators.find((c) => c.id === `demo-creator-${key}`);
  const brand = (key) => brands.find((b) => b.id === `demo-brand-${key}`);
  const contactAt = (key) => contacts.find((c) => c.brandId === `demo-brand-${key}`);
  const withCreator = (key) => (key ? { creatorId: person(key).id, creatorName: fullName(person(key)) } : {});
  const withBrand = (key) => (key ? { brandId: brand(key).id, brandName: brand(key).name } : {});
  const saved = (record, from, until = 0) => ({ ...record, createdAt: at(-from, 10), updatedAt: at(-until, 12) });
  const mail = (id) => `https://mail.google.com/mail/#all/demo-${id}`;

  // ---- deals, campaigns, content, payments and commissions ----
  const deals = [];
  const campaigns = [];
  const deliverables = [];
  const payments = [];
  const commissions = [];
  for (const [i, [key, creator, brandKey, campaign, stage, direction, offer, asking, agreed, currency, content, started, nextAction = '', nextIn]] of DEALS.entries()) {
    const signedAgo = started - 16;
    const isSigned = !!agreed && stage !== 'Contract pending';
    const done = ['Paid', 'Partially paid', 'Invoiced'].includes(stage);
    const contact = contactAt(brandKey);
    const posting = done ? -(started - 34) : { snow: 4, retinol: 9, earcups: 16, easypace: 24, lamps: 30 }[key] ?? 35;
    const offers = [
      offer && { direction: FROM_BRAND, amount: String(offer), at: at(-started + 2, 10), outcome: asking ? 'Countered' : 'Declined', notes: asking ? 'First figure from the brand.' : 'Not cruelty-free, so it was declined.' },
      asking && { direction: FROM_US, amount: String(asking), at: at(-started + 4, 15), outcome: agreed ? 'Countered' : 'Waiting', notes: 'With 30 days of usage included.' },
      agreed && { direction: FROM_BRAND, amount: String(agreed), at: at(-started + 8, 11), outcome: 'Accepted', notes: 'Agreed with one round of changes.' },
    ].filter(Boolean);
    const deal = saved(
      {
        ...EMPTY_DEAL,
        id: `demo-deal-${key}`,
        ...withCreator(creator),
        ...withBrand(brandKey),
        contactId: contact?.id || '',
        campaign,
        direction,
        source: direction === 'Inbound' ? 'Brand wrote to us' : 'My research',
        stage,
        gmailUrl: mail(`deal-${key}`),
        currency,
        initialOffer: offer ? String(offer) : '',
        asking: asking ? String(asking) : '',
        counter: agreed ? String(agreed) : '',
        agreed: agreed ? String(agreed) : '',
        signedOn: isSigned ? d(-signedAgo) : '',
        items: content.map(([item, qty], n) => ({ id: `demo-item-${key}-${n}`, item, qty: String(qty), detail: '' })),
        itemsConfirmed: isSigned,
        platforms: [...new Set(content.map(([item]) => item.split(' ').find((w) => ['Instagram', 'TikTok', 'YouTube'].includes(w))))].join(', '),
        brief: `Show ${brand(brandKey).name} as part of an ordinary day, in the creator’s own words.`,
        usageRights: agreed ? 'Organic use on the brand’s own channels' : 'To be discussed',
        usageDuration: agreed ? '30 days' : '',
        exclusivity: agreed ? (key === 'earcups' ? 'Yes' : 'None') : 'Not discussed',
        exclusivityCategory: key === 'earcups' ? 'Headphones' : '',
        exclusivityFrom: key === 'earcups' ? d(-20) : '',
        exclusivityUntil: key === 'earcups' ? d(46) : '',
        revisions: agreed ? '1 round' : '',
        postingFrom: d(posting - 5),
        postingTo: d(posting),
        contentDue: d(posting - 10),
        paymentTerms: agreed ? 'Net 30' : '',
        contractRef: isSigned ? `Agreement MDC-${1040 + i}` : '',
        contractReview: isSigned ? 'Reviewed' : agreed ? 'Waiting for review' : 'No contract yet',
        creatorApproval: agreed ? 'Approved' : stage === 'Pending creator approval' ? 'Waiting' : 'Not asked',
        managementApproval: isSigned ? 'Approved' : agreed ? 'Waiting' : 'Not asked',
        nextAction,
        nextFollowUp: nextIn === undefined ? '' : d(nextIn),
        lostReason: stage === 'Lost' ? 'The products are tested on animals' : '',
        outreachId: { retinol: 'demo-outreach-6', charge: 'demo-outreach-7' }[key] || '',
        negotiations: offers.map((x, n) => ({ ...EMPTY_OFFER, id: `demo-offer-${key}-${n}`, currency, ...x })),
        history: [`${at(-Math.min(started - 1, { Paid: Math.max(2, started - PAID_AFTER) }[stage] ?? 2), 12)} | Stage: ${agreed ? 'Negotiating' : 'Interested'} → ${stage}`, `${at(-started, 10)} | Added at Interested`],
      },
      started,
      done ? Math.max(1, started - PAID_AFTER) : 2,
    );
    deals.push(deal);

    if (isSigned) {
      let n = 0;
      const made = campaignFromDeal(deal, () => `demo-${n++ ? `piece-${key}-${n - 1}` : `campaign-${key}`}`);
      campaigns.push(
        saved(
          {
            ...made.campaign,
            approvers: fullName(contact),
            status: done ? 'Completed' : key === 'easypace' ? 'Planning' : 'Active',
            startDate: d(-signedAgo + 2),
            objectives: 'Show the product being used, not explained.',
            keyMessages: 'Made to last\nEasy to live with',
            requirements: 'Show the product in the first five seconds\nUse the paid partnership label',
            prohibited: 'No comparisons with other brands',
            hashtags: `#${campaign.replace(/[^a-z]/gi, '')} #ad`,
            disclosure: 'Paid partnership label and #ad at the start',
            briefUrl: `https://decks.mydigitalcrib.example/briefs/${key}`,
            history: [...(done ? [`${at(-(started - 43), 13)} | Status: Active → Completed`] : []), `${at(-signedAgo, 13)} | Created from the signed deal`],
          },
          signedAgo,
          done ? started - 43 : 2,
        ),
      );
      made.pieces.forEach((piece, p) => {
        const live = d(posting - p);
        let next = { ...EMPTY_PIECE, ...piece, publishOn: live, submitDue: d(posting - 10 - p), draftDue: d(posting - 14 - p), analyticsDue: d(posting + 7), music: 'Commercial licence confirmed', disclosure: 'Paid partnership label' };
        const newId = () => `demo-round-${key}-${p}`;
        const step = (to, ago) => (next = atPieceStage(next, to, d(-ago), newId));
        const since = done ? started - 34 : 0;
        if (done || key === 'snow') {
          step('Sent to brand', done ? since + 9 : 5);
          step('Approved', done ? since + 5 : 1);
          if (key === 'snow' && p) step('Scheduled', 1);
        }
        if (done) {
          step('Published', since + p);
          step('Results sent', Math.max(1, since - 7));
          const seen = Math.round((Number(person(creator)[{ TikTok: 'followersTiktok', YouTube: 'followersYoutube' }[piece.platform] || 'followersInstagram']) || 90000) * (0.17 + ((i * 3 + p * 5) % 9) / 60));
          next = {
            ...next,
            url: `https://www.instagram.com/p/demo-${key}-${p}`,
            usageUntil: d(posting - p + 30),
            metrics: { views: String(seen), reach: String(Math.round(seen * 0.82)), likes: String(Math.round(seen * 0.061)), comments: String(Math.round(seen * 0.0042)), shares: String(Math.round(seen * 0.0065)), saves: String(Math.round(seen * 0.011)), clicks: String(Math.round(seen * 0.0052)) },
          };
        }
        if (key === 'retinol') step('Sent to brand', 3 - p);
        if (key === 'earcups') step(p ? 'Not started' : 'In production', 3);
        next.rounds = next.rounds.map((r) => ({ ...r, link: `https://decks.mydigitalcrib.example/drafts/${key}-${p + 1}`, feedback: r.outcome ? 'Lovely. Approved as it is.' : '' }));
        deliverables.push(saved({ ...next, history: [`${at(-Math.min(signedAgo, since || 2), 12)} | Stage: In production → ${next.stage}`] }, signedAgo, 1));
      });
    }

    if (done) {
      const invoiced = started - 36;
      const halves = key === 'planner' ? [agreed / 2, agreed / 2] : [agreed];
      halves.forEach((amount, p) => {
        const paid = stage === 'Paid' || (key === 'planner' && !p);
        const on = -(p ? 12 : invoiced);
        payments.push(
          saved(
            {
              ...EMPTY_PAYMENT,
              id: `demo-payment-${key}-${p}`,
              dealId: deal.id,
              currency,
              label: halves.length > 1 ? ['First half', 'Second half'][p] : 'Full payment',
              invoiceNumber: `MDC-${2210 + i * 2 + p}`,
              invoiceDate: d(on),
              terms: 'Net 30',
              dueDate: d(on + 30),
              amount: String(amount),
              receipts: paid ? [{ id: `demo-receipt-${key}-${p}`, date: d(on + 26), amount: String(amount), note: 'Bank transfer' }] : [],
              nextFollowUp: paid ? '' : d(key === 'pasta' ? 2 : 8),
              history: [`${at(on, 14)} | Invoice added`],
            },
            -on,
            paid ? Math.max(1, -on - 26) : 1,
          ),
        );
      });
      const base = stage === 'Paid' ? agreed : 0;
      if (base)
        commissions.push(
          saved({ ...EMPTY_COMMISSION, id: `demo-commission-${key}`, dealId: deal.id, receipts: started > 110 ? [{ id: `demo-commission-receipt-${key}`, date: d(-(started - PAID_AFTER - 10)), amount: String(cents(base * 0.15 * 0.3)), note: 'Monthly settlement' }] : [], history: [`${at(-(started - PAID_AFTER), 15)} | Commission added`] }, started - PAID_AFTER, 1),
        );
    }
  }

  // ---- brand outreach ----
  const outreach = OUTREACH.map(([creator, brandKey, stage, concept, ago, nextIn], i) => {
    const contact = contactAt(brandKey);
    const sent = !['Researching', 'Contact identified', 'Ready to pitch', 'Draft prepared'].includes(stage);
    const name = brand(brandKey).name;
    return saved(
      {
        ...EMPTY_OUTREACH,
        id: `demo-outreach-${i}`,
        ...withCreator(creator),
        ...withBrand(brandKey),
        contactId: stage === 'Researching' ? '' : contact?.id || '',
        direction: 'Outbound',
        source: i % 3 ? 'My research' : 'Creator request',
        stage,
        priority: ['High', 'Medium', 'Medium'][i % 3],
        concept,
        compatibility: `${person(creator).niche} audience, and an idea that needs no script.`,
        subject: `${person(creator).firstName} × ${name}: ${concept.toLowerCase()}`,
        pitch: stage === 'Researching' ? '' : `Hi ${contact?.firstName || 'there'},\n\nI look after ${fullName(person(creator))}. We have a small idea for ${name}: ${concept.toLowerCase()}.\n\nWould you like to see a one-page outline?\n\nBest,\nIsabelle`,
        gmailUrl: sent ? mail(`pitch-${i}`) : '',
        preparedOn: ['Researching', 'Contact identified', 'Ready to pitch'].includes(stage) ? '' : d(-ago - 1),
        sentOn: sent ? d(-ago) : '',
        firstFollowUpOn: sent && ago > 8 && !['Replied', 'Interested', 'Declined', 'Converted to deal'].includes(stage) ? d(-ago + 5) : '',
        secondFollowUpOn: ['Second follow-up', 'No response'].includes(stage) ? d(-ago + 11) : '',
        lastResponse: ['Replied', 'Interested', 'Declined', 'Converted to deal'].includes(stage) ? d(-Math.max(1, ago - 7)) : '',
        nextFollowUp: nextIn === null ? '' : d(nextIn),
        dealId: { 6: 'demo-deal-retinol', 7: 'demo-deal-charge' }[i] || '',
        history: [`${at(-Math.max(0, ago - 7), 12)} | Stage: ${sent ? 'Draft prepared' : 'Researching'} → ${stage}`, `${at(-ago - 2, 10)} | Added at Researching`],
      },
      ago + 2,
      Math.min(ago, 3),
    );
  });

  // ---- social numbers: one check a month for everyone on the roster ----
  const roster = creators.filter((c) => c.relationship);
  const analytics = roster.flatMap((c, i) =>
    Object.entries(SOCIAL).flatMap(([platform, [followers, views, link]]) =>
      !Number(c[followers])
        ? []
        : [6, 5, 4, 3, 2, 1, 0].map((month) => {
            const grown = 1 - month * (0.011 + ((i * 5 + platform.length) % 7) / 420);
            const count = Math.round(Number(c[followers]) * grown);
            const watched = Math.round(Number(c[views]) * (1 - month * 0.018 + (((month + i) % 3) - 1) * 0.03));
            const ago = month * 30 + (i === 6 ? 34 : 2 + (i % 5));
            return saved(
              {
                id: `demo-analytics-${c.id.slice(13)}-${platform}-${month}`,
                creatorId: c.id,
                platform,
                date: d(-ago),
                username: `@${c[link].split('/').at(-1).replace('@', '')}`,
                url: c[link],
                followers: String(count),
                avgViews: String(watched),
                avgLikes: String(Math.round(watched * 0.064)),
                avgComments: String(Math.round(watched * 0.0045)),
                avgReach: String(Math.round(watched * 0.86)),
                engagementRate: String(Math.round((Number(c.engagementRate) - month * 0.06 + ((month + i) % 2) * 0.1) * 10) / 10),
                method: 'Likes + comments ÷ followers, last 12 posts',
                audience: AUDIENCE[c.niche] || 'Curious adults who save posts for later',
                ages: '18–24: 21%, 25–34: 46%, 35–44: 22%',
                genders: 'Women 63%, men 35%, other 2%',
                topCountries: `${c.country} 48%, United States 17%, Canada 7%`,
                topCities: c.city,
                source: 'Creator’s screenshot (made up)',
              },
              ago,
              ago,
            );
          }),
    ),
  );

  const rates = Object.entries(RATES).flatMap(([key, list]) =>
    list.map(([item, detail, asking, preferred, minimum], i) =>
      saved({ id: `demo-rate-${key}-${i}`, creatorId: person(key).id, item, detail, currency: 'USD', effectiveDate: d(-60), asking: String(asking), preferred: String(preferred), minimum: String(minimum), previous: '', status: i === list.length - 1 && key === 'wren' ? 'Waiting for approval' : APPROVED, notes: '' }, 60, 20),
    ),
  );

  // ---- conversations and files ----
  const TALKS = [
    ['mara', 'Call', 3, 'Plans for spring', 'She wants two long projects instead of five small ones.', 'Which brand goes first', 4],
    ['theo', 'Email', 2, 'Dates for the headphone video', 'He can film next week and needs the second sample.', '', null],
    ['priya', 'Meeting', 6, 'Monthly check-in', 'Happy with the pace. Would love a cookware partner.', '', null],
    ['jonas', 'Message', 1, 'Train tickets', 'Tickets are booked. He will send the route tonight.', '', null],
    ['celeste', 'Call', 5, 'Feedback on the drafts', 'She prefers natural light in both videos.', '', null],
    ['wren', 'Email', 9, 'New year campaign', 'Likes the idea and asked for fewer Stories.', 'Final number of Stories', 3],
    ['idris', 'Meeting', 17, 'Autumn review', 'His best month so far. We talked about longer partnerships.', '', null],
    ['lucia', 'Call', 4, 'Welcome call', 'We went through the checklist and her limits.', '', null],
    ['dario', 'Email', 12, 'Sunday sauce results', 'The brand was very happy with the saves.', '', null],
    ['nell', 'Message', 20, 'Spring ideas', 'She is planning a balcony series.', '', null],
    ['sana', 'Call', 8, 'First conversation', 'Clear goals. She asked good questions about the agreement.', 'Whether she signs', 1],
    ['yuki', 'Call', 1, 'First conversation', 'Two past deals, both by email. Looking for steady help.', '', null],
  ];
  const communications = TALKS.map(([key, type, ago, title, summary, decision, nextIn], i) =>
    saved({ id: `demo-talk-${i}`, ...withCreator(key), type, date: d(-ago), title, summary, link: type === 'Email' ? mail(`talk-${i}`) : '', decision, followUp: nextIn === null ? '' : d(nextIn), resolved: false }, ago, ago),
  );
  const file = (id, type, title, more = {}) => saved({ ...EMPTY_DOCUMENT, id: `demo-doc-${id}`, type, title, date: d(-30), link: `https://decks.mydigitalcrib.example/files/${id}`, linkStatus: 'Works', verifiedOn: d(-12), ...more }, 30, 12);
  const documents = [
    ...roster.map((c) => file(`kit-${c.id.slice(13)}`, 'Media kit', `${fullName(c)}: media kit`, { creatorId: c.id, creatorName: fullName(c), marks: ['External'] })),
    ...roster.slice(0, 7).map((c) => file(`agreement-${c.id.slice(13)}`, 'Agreement', `${fullName(c)}: management agreement`, { creatorId: c.id, creatorName: fullName(c), marks: ['Internal'] })),
    ...campaigns.slice(-4).map((c) => file(`brief-${c.id.slice(14)}`, 'Campaign brief', `${c.brandName}: ${c.name}`, { creatorId: c.creatorId, creatorName: c.creatorName, brandId: c.brandId, brandName: c.brandName, campaignId: c.id, dealId: c.dealId })),
    file('my-digital-crib-os', 'Company link', 'Crib HQ', { link: 'https://os.mydigitalcrib.example', area: 'Company systems', purpose: 'The company’s creator database, in this made-up example.', marks: ['Frequently used', 'Requires login'], favorite: true }),
    file('academy', 'Company link', 'Crib Academy', { link: 'https://academy.mydigitalcrib.example', area: 'Learning', purpose: 'Short lessons for talent managers.', marks: ['Requires login'] }),
    file('partners', 'Company link', 'Crib Partners sign-up', { link: 'https://partners.mydigitalcrib.example/creator', area: 'Creators', purpose: 'For creators who are still growing.', marks: ['External', 'Frequently used'] }),
    file('decks', 'Company link', 'Signing decks', { link: 'https://academy.mydigitalcrib.example/signing-decks', area: 'Creators', purpose: 'One presentation for each kind of creator.', marks: ['External'] }),
  ];
  const ticked = (list, count, ago) => ({ ...list, items: list.items.map((item, n) => (n < count ? { ...item, done: true, doneAt: at(-Math.max(1, ago - n), 12) } : item)) });
  const checklist = (key, ago, count) => {
    const list = ticked(newChecklist(person(key).id, 'onboarding', CHECKLISTS.onboarding, new Date(at(-ago, 10))), count, ago);
    const all = count === list.items.length;
    return { ...list, id: `demo-checklist-${key}`, items: list.items.map((item, n) => ({ ...item, id: `demo-check-${key}-${n}` })), createdAt: at(-ago, 10), updatedAt: at(-1, 10), completedAt: all ? at(-(ago - 18), 12) : '' };
  };
  const checklists = [checklist('lucia', 9, 7), checklist('idris', 74, CHECKLISTS.onboarding.length)];

  // ---- the day: tasks, emails and approvals ----
  const task = (id, title, due, more = {}) => saved({ ...EMPTY_TASK, id: `demo-task-${id}`, title, due: due === null ? '' : d(due), history: [`${at(-3, 9)} | Added`], ...more }, 3, 1);
  const about = (creator, brandKey, dealKey) => ({ ...withCreator(creator), ...withBrand(brandKey), dealId: dealKey ? `demo-deal-${dealKey}` : '' });
  const tasks = [
    task(1, 'Send Priya the smaller package for Copperpan', 0, { priority: 'High', ...about('priya', 'copperpan', 'copper'), steps: [{ id: 's1', text: 'Take out the Reel', done: true }, { id: 's2', text: 'Check the new total', done: false }, { id: 's3', text: 'Write it in two lines', done: false }] }),
    task(2, 'Look at Theo’s first draft', 0, { priority: 'High', ...about('theo', 'nimbus', 'earcups') }),
    task(3, 'Offer Amara two times for a call', 1, { priority: 'Medium', ...about('amara') }),
    task(4, 'Remind Saffron & Rye about the invoice', -1, { priority: 'High', ...about('dario', 'saffron', 'pasta') }),
    task(5, 'Ask Jonas for his posting time', 1, { ...about('jonas', 'trailmark', 'snow') }),
    task(6, 'Prepare the call with Bianca', 1, { priority: 'Medium', ...about('bianca') }),
    task(7, 'Collect Lucía’s analytics', 2, { ...about('lucia'), waitingFor: 'Analytics', waitingWho: 'Lucía Marbella', waitingSince: d(-3) }),
    task(8, 'Choose three brands for Idris', 3, { ...about('idris') }),
    task(9, 'Plan the week', 5, { repeat: 'weekly', priority: 'Low' }),
    task(10, 'Read the new usage rights guide', null, { priority: 'Low' }),
    task(11, 'Update Wren’s media kit', 4, { ...about('wren') }),
    task(12, 'Final contract from Lumenfold', 1, { ...about('mara', 'lumenfold', 'lamps'), waitingFor: 'Contract', waitingWho: 'Asger Holmstrand', waitingSince: d(-4) }),
    ...['Thank Paperwren for the first payment', 'Send Celeste’s drafts to Glasswing', 'Book the welcome call with Lucía', 'Check Kofi in Crib HQ'].map((title, i) => task(20 + i, title, -i, { done: true, doneAt: at(i ? -i : 0, 9) })),
  ];
  const EMAILS = [
    ['copper', 'priya', 'copperpan', 'Priya × Copperpan: a smaller package?', 'Needs reply', 'Them', 0, 'They love the idea. The budget is below the first offer and they ask for a smaller version.', 'Send two videos without the Reel', true],
    ['cabin', 'jonas', 'rove', 'Usage rights for “Cabin only”', 'Needs reply', 'Them', 1, 'They would like to use the videos in adverts for three months.', 'Answer with a price for each month', false],
    ['retinol', 'celeste', 'glasswing', 'Drafts: Colour that lasts', 'Waiting for response', 'Us', 3, 'Both drafts were sent. Waiting for their comments.', 'Ask for feedback', false],
    ['charge', 'theo', 'voltari', 'Dates for “Desk with one cable”', 'Awaiting creator approval', 'Them', 2, 'The brand proposes the second week of next month.', 'Confirm with Theo', false],
    ['lamps', 'mara', 'lumenfold', 'Contract, second version', 'Contract', 'Us', 4, 'We asked them to add an end date to the usage rights.', 'Ask for the final version', false],
    ['pasta', 'dario', 'saffron', 'Invoice for “Sunday sauce”', 'Payment', 'Us', 6, 'The invoice was sent. Their finance team is checking it.', 'Friendly reminder', false],
    ['novel', 'idris', 'inkwell', 'A book with a hidden cover', 'Negotiating', 'Them', 2, 'They are interested and want to know the reading dates.', 'Send two dates', false],
    ['snow', 'jonas', 'trailmark', 'Approved: Winter by rail', 'No action needed', 'Them', 1, 'Both pieces were approved.', '', false],
  ];
  const threads = EMAILS.map(([dealKey, creator, brandKey, subject, stage, lastFrom, ago, summary, nextAction, urgent], i) => {
    const contact = contactAt(brandKey);
    return saved(
      {
        ...EMPTY_THREAD,
        id: `demo-thread-${i}`,
        subject,
        sender: lastFrom === 'Them' ? `${fullName(contact)} <${contact.email}>` : 'Isabelle Marsh <isabelle@mydigitalcrib.example>',
        recipient: lastFrom === 'Them' ? 'Isabelle Marsh <isabelle@mydigitalcrib.example>' : `${fullName(contact)} <${contact.email}>`,
        gmailUrl: mail(`thread-${i}`),
        gmailThreadId: `demo-thread-${i}`,
        lastEmail: d(-ago),
        lastFrom,
        stage,
        urgent,
        summary,
        suggestion: stage === 'Needs reply' ? `Hi ${contact.firstName},\n\nThank you for your message. ${nextAction}: I’ll have it ready for you tomorrow.\n\nBest,\nIsabelle` : '',
        draft: i === 0 ? 'Saved in Gmail' : 'No draft',
        draftOn: i === 0 ? d(0) : '',
        nextAction,
        followUp: { 'Waiting for response': d(2), Contract: d(6), Payment: d(7) }[stage] || (i === 1 ? d(0) : ''),
        ...about(creator, brandKey, dealKey),
        source: 'Example email',
        history: [`${at(-ago - 2, 10)} | Added`],
      },
      ago + 2,
      ago,
    );
  });
  const APPROVALS = [
    ['Zadie Okonedo-Marsh: can I write to her?', 'Creator recruitment', 'Nadia', 6, 2, 'zadie', '', '', 'Waiting', 'Strong videos and a loyal audience.'],
    ['Caleb Ostrander: final yes', 'Agreement authorization', 'Nadia', 3, 3, 'caleb', '', '', 'Waiting', 'The call went very well.'],
    ['Voltari: posting dates', 'Campaign acceptance', 'Creator', 2, 1, 'theo', 'voltari', 'charge', 'Waiting', 'Second week of next month.'],
    ['Colour that lasts: two drafts', 'Content approval', 'Brand', 3, 6, 'celeste', 'glasswing', '', 'Waiting', 'Both videos, first version.'],
    ['Lumenfold: contract', 'Contract approval', 'Tom', 4, 7, 'mara', 'lumenfold', '', 'Changes requested', 'Add an end date to the usage rights.'],
    ['Winter by rail: both pieces', 'Content approval', 'Brand', 5, null, 'jonas', 'trailmark', 'snow', 'Approved', 'Reel and Stories.'],
    ['Strivo: new year fee', 'Rate approval', 'Creator', 14, null, 'wren', 'strivo', 'easypace', 'Approved', 'Two Reels.'],
  ];
  const approvals = APPROVALS.map(([title, type, from, ago, nextIn, creator, brandKey, dealKey, status, info], i) =>
    saved({ ...EMPTY_APPROVAL, id: `demo-approval-${i}`, title, type, from, requestedOn: d(-ago), deadline: nextIn === null ? '' : d(nextIn + 1), nextFollowUp: nextIn === null ? '' : d(nextIn), status, priority: i < 2 ? 'High' : '', info, ...about(creator, brandKey, dealKey), decision: status === 'Approved' ? 'Yes, go ahead.' : '', decidedOn: status === 'Approved' ? d(-ago + 3) : '', history: [`${at(-ago, 10)} | Asked`] }, ago, 1),
  );
  const company = [['creator', person('mara')], ['creator', person('theo')], ['deal', deals[0]], ['deal', deals[8]]].map(([kind, record], i) =>
    saved({ ...EMPTY_COMPANY, id: `${kind}:${record.id}`, kind, recordId: record.id, name: kind === 'creator' ? fullName(record) : `${record.brandName} · ${record.campaign}`, status: i % 2 ? 'Pending corporate update' : 'Updated in Crib HQ', url: 'https://os.mydigitalcrib.example', confirmedOn: i % 2 ? '' : d(-5), pending: i % 2 ? 'New dates' : '' }, 10, 2),
  );

  // ---- calendar: this week and next ----
  const monday = startOfWeek(d(0));
  const event = (id, n, type, title, more = {}) => saved({ ...EMPTY_EVENT, id: `demo-event-${id}`, type, title, date: addDays(monday, n), done: addDays(monday, n) < d(0), ...more }, 7, 1);
  const wish = (id, n, creator, brandName, status, notes) => event(id, n, 'brand-outreach', '', { creatorId: person(creator).id, creatorName: fullName(person(creator)), niche: person(creator).niche, brand: brandName, status, notes, done: false });
  const events = [0, 7].flatMap((w) => [
    event(`plan-${w}`, w, 'task', 'Plan the week', { time: '09:00', duration: 30 }),
    event(`team-${w}`, w, 'meeting', 'Weekly team meeting', { time: '10:00', duration: 45, reminder: '15' }),
    event(`scout-${w}`, w + 1, 'creator-outreach', 'Look for new creators', { time: '09:30', duration: 90 }),
    event(`checks-${w}`, w + 1, 'creator-outreach', 'Checks and first messages', { time: '14:00', duration: 60 }),
    event(`content-${w}`, w + 2, 'task', 'Content reviews', { time: '10:00', duration: 60 }),
    event(`calls-${w}`, w + 3, 'meeting', w ? 'Roster check-ins' : 'Check-in with Priya', { time: '11:00', duration: 45, reminder: '15' }),
    event(`follow-${w}`, w + 3, 'follow-up', 'Kind follow-ups', { time: '15:00', duration: 45 }),
    event(`pitch-${w}`, w + 4, 'brand-pitch', 'Write three pitches', { time: '09:30', duration: 90 }),
    event(`report-${w}`, w + 4, 'task', 'Weekly trend reports', { time: '14:00', duration: 90 }),
  ]);
  events.push(wish('wish-1', 4, 'mara', 'Linden & Loom', 'Requested', 'She already sleeps in their linen.'), wish('wish-2', 4, 'wren', 'Oatwell', 'Contacted', 'For the morning run videos.'), wish('wish-3', 11, 'idris', 'Paperwren', 'Replied', 'Another planner next year.'), wish('wish-4', 11, 'jonas', 'Solstice Rail', 'Requested', 'A night train story.'));

  // ---- reports, research and automations ----
  const FINDINGS = [
    ['Quiet “day in the life” videos with no voice', 'Trend', 'Instagram', 'Home & Interiors', 5, 'Verified', ['mara'], 'Long, calm shots with only room sound are being saved more than usual.'],
    ['People ask how much time a recipe really takes', 'Audience conversation', 'TikTok', 'Food', 4, 'Verified', ['priya', 'dario'], 'The most repeated question under quick dinner videos.'],
    ['Night trains as the holiday itself', 'Trend', 'YouTube', 'Travel', 6, 'Partly verified', ['jonas'], 'More journeys filmed from the inside, fewer lists of places.'],
    ['Repair instead of replace', 'Idea', 'YouTube', 'Technology', 8, 'Verified', ['theo'], 'Viewers enjoy seeing one part changed at a time.'],
    ['Slow running, said out loud', 'Trend', 'TikTok', 'Fitness', 3, 'Partly verified', ['wren'], 'Creators share an easy pace without apologising for it.'],
    ['Blind book picks', 'Opportunity', 'TikTok', 'Books & Culture', 7, 'Verified', ['idris'], 'A natural fit for book subscriptions.'],
    ['Barrier-first skincare', 'Audience conversation', 'TikTok', 'Beauty', 9, 'Verified', ['celeste'], 'Questions about using fewer products, not more.'],
    ['Soft piano loops under recipes', 'Sound', 'Instagram', 'Food', 2, 'Not checked', ['priya'], 'Heard often this week. The licence isn’t checked.'],
  ];
  const research = FINDINGS.map(([title, kind, platform, niche, ago, evidence, who, summary], i) =>
    saved({ ...EMPTY_RESEARCH, id: `demo-finding-${i}`, title, kind, summary, platform, niche, region: 'United States and United Kingdom', seenOn: d(-ago), evidence, checkedOn: evidence === 'Not checked' ? '' : d(-ago + 1), sources: `https://reports.mydigitalcrib.example/sources/${i + 1}`, limits: 'Made up for this demonstration.', creatorIds: who.map((key) => person(key).id) }, ago, ago),
  );
  const checks = (n) => Object.fromEntries(REQUIREMENTS.slice(0, n).map(([id]) => [id, true]));
  const REPORTS = [
    ['mara', '14', 'Delivered', -11, 7, 'She used two of the ideas the same week.'], ['priya', '9', 'Delivered', -9, 7, 'Loved the sounds section.'],
    ['mara', '15', 'Published', 0, 7, ''], ['jonas', '6', 'Fact-checking', 1, 5, ''], ['priya', '10', 'Writing', 2, 3, ''], ['theo', '4', 'Researching', 4, 1, ''], ['idris', '3', 'Planned', 6, 0, ''],
  ];
  const reports = REPORTS.map(([key, issueNumber, stage, due, ticks, feedback], i) => {
    const out = ['Delivered', 'Published'].includes(stage);
    return saved(
      {
        ...EMPTY_REPORT,
        id: `demo-report-${i}`,
        title: '',
        ...withCreator(key),
        niche: person(key).niche,
        audience: AUDIENCE[person(key).niche] || 'People who love a warm home',
        issueNumber,
        start: d(due - 8),
        end: d(due - 2),
        stage,
        due: d(due),
        researchDate: ticks ? d(due - 2) : '',
        evidence: out ? 'Verified' : ticks > 2 ? 'Partly verified' : 'Not checked',
        checks: checks(ticks),
        researchIds: research.filter((r) => r.creatorIds.includes(person(key).id)).map((r) => r.id),
        publishedUrl: out ? `https://reports.mydigitalcrib.example/${key}/${issueNumber}` : '',
        publishedOn: out ? d(Math.min(0, due - 1)) : '',
        deliveredOn: stage === 'Delivered' ? d(due) : '',
        feedback,
      },
      9 - Math.min(8, due),
      1,
    );
  });
  const run = (id, automation, ago, result = 'Worked', note = '') => saved({ ...EMPTY_RUN, id: `demo-run-${id}`, automationId: `starter-auto-${automation}`, on: d(-ago), result, note }, ago, ago);
  const automationRuns = [run(1, 'macro-creators', 1, 'Worked', '8 new creators'), run(2, 'macro-creators', 2, 'Worked', '6 new creators'), run(3, 'macro-creators', 5, 'Had a problem', 'Two rows had no link'), run(4, 'trends-creator-1', 4), run(5, 'trends-creator-2', 4)];
  const imports = [['creators-found.csv', 'creator-discovery', 1, 8, 0, 0], ['brand-ideas.csv', 'brand-research', 6, 3, 2, 1], ['contacts-clean.csv', 'apollo-contacts', 9, 12, 0, 0]].map(([name, type, ago, added, updated, missed], i) =>
    saved({ id: `demo-import-${i}`, at: at(-ago, 9), file: name, hash: `demo-${i}`, type, automationId: '', added, updated, missed, reasons: missed ? [{ title: 'Row 5', why: 'It has no website.' }] : [], undo: null, undoneAt: '' }, ago, ago),
  );

  const knowledge = HANDBOOK.map(([title, category, kind, tags, quick, content], i) =>
    saved({ ...EMPTY_ENTRY, id: `demo-guide-${i}`, title, category, kind, tags, content, quick, source: kind === 'My notes' ? 'My notes' : 'Crib Academy, handbook (made up)', status: kind === 'To decide' ? 'Not checked' : 'Verified', checkedOn: kind === 'To decide' ? '' : d(-(i % 20)), basis: { 'Official policy': 'Explicit company instruction', Recommendation: 'Training recommendation' }[kind] || (kind === 'To decide' ? 'Requires management confirmation' : ''), favorite: i < 3 }, 90 - i, i % 20),
  );

  const settings = { finance: { general: TERMS, inbound: null, outbound: null, creators: {}, earnWhen: 'paid', odds: { 'Pitch sent': '10', Interested: '25', Negotiating: '50', 'Pending creator approval': '60', 'Pending management approval': '70', 'Contract pending': '85' }, currencies: [], base: 'USD', fx: [{ id: 'demo-fx', currency: 'GBP', base: 'USD', rate: '1.3', date: d(-20) }] }, corporate: { osUrl: 'https://os.mydigitalcrib.example', dailyGoal: 5 } };

  return { deals, campaigns, deliverables, payments, commissions, outreach, analytics, rates, communications, documents, checklists, tasks, threads, approvals, company, events, reports, research, automationRuns, imports, knowledge, settings };
}
