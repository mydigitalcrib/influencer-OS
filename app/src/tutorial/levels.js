// The tutorial, played like a small game: six levels, each with a few stops. No React here; Tutorial.jsx shows it.
//
// A stop goes to a page, says what it's for and asks for one small thing:
//   page     the page it's about (none: it's on every page)
//   look     what the light falls on
//   say      what it's for
//   mission  { ask, do, on, point, won }: what to try, the element it happens on, the event (a click unless it says otherwise), where the
//            arrow points if it isn't the first of those elements, and the answer
import { AUTOMATIONS, BRANDS, CALENDAR, CONTACTS, DEALS, DISCOVERY, DOCUMENTS, FINANCE, IMPORTS, INSIGHTS, KNOWLEDGE, MY_DAY, OUTREACH, PERFORMANCE, PIPELINE, PROMPTS, ROSTER, TASKS, TEMPLATES, TREND_REPORT, WAITING_FOR, WORKFLOWS } from '../nav.js';

export const LEVELS = [
  {
    id: 'day',
    name: 'Your day',
    about: 'Know what to do next',
    stops: [
      {
        id: 'desk',
        page: 'Overview',
        look: '.pixelScene',
        say: 'This is home. In this library it even has a desk, because work should feel like a place you want to be in.',
        mission: { ask: 'Touch something on the desk. The lamp, the window, the candle…', do: '.pixelScene button', point: '.pixelScene [aria-label*="desk lamp"]', won: 'See? Everything here does something.' },
      },
      {
        id: 'now',
        page: 'Overview',
        look: '.nowCard',
        say: 'Too much to do? This card looks at everything and picks one thing. Only one.',
        mission: { ask: 'Not in the mood for that one? Press “Something else”.', do: '.nowOther button', won: 'It gives you another one, and the first one isn’t lost.' },
      },
      {
        id: 'my-day',
        page: MY_DAY,
        look: '.dayLights',
        say: 'Everything for today, from every corner of the app, in one list. Each bulb is one thing, and it lights up when it’s done.',
        mission: { ask: 'Press a bulb to find out what it is.', do: '.dayLights .light', won: 'It opens right there, ready to sort out. The red ones are late.' },
      },
      {
        id: 'calendar',
        page: CALENDAR,
        look: '.plannerHead',
        say: 'Your week. Follow-ups, calls and deal dates get here on their own, next to what you plan yourself.',
        mission: { ask: 'Look at another week with the arrows.', do: '.weekNav button', won: 'You can also drag things from one day to another.' },
      },
      {
        id: 'tasks',
        page: TASKS,
        look: '.quickAdd',
        say: 'For everything you’d otherwise try to remember. Each task becomes a note on the board.',
        mission: { ask: 'Write “Water the plant” and press Enter.', do: '.quickAdd', on: 'submit', won: 'It’s on the board, so it’s out of your head.' },
      },
      {
        id: 'waiting',
        page: WAITING_FOR,
        look: '.candleShelf',
        say: 'What depends on other people. Each candle is an answer you’re waiting for: the shorter it is, the longer it’s been.',
        mission: { ask: 'Press the shortest candle.', do: '.candles .candle', won: 'That’s who to write to first.' },
      },
    ],
  },
  {
    id: 'people',
    name: 'Your people',
    about: 'Find creators and look after them',
    stops: [
      {
        id: 'roster',
        page: ROSTER,
        look: '.rosterGrid',
        say: 'The creators you manage. Each one is a book, and the red bookmark counts what needs you.',
        mission: { ask: 'Open one of the books.', do: '.rosterCard', won: 'Rates, deals, files, notes: everything about one person in one place.' },
      },
      {
        id: 'discovery',
        page: DISCOVERY,
        look: '.dayTabs',
        say: 'Where new creators come in. The app checks each one against what you’re looking for.',
        mission: { ask: 'Press “Check in Crib HQ”.', do: '.dayTabs .segmented button:nth-child(2)', won: 'Nobody gets a message until this check is done. That way two managers never write to the same person.' },
      },
      {
        id: 'pipeline',
        page: PIPELINE,
        look: '.stageTrail',
        say: 'The road from “hello” to “signed”. One book for each stage, and the cat walks to the one you point at.',
        mission: { ask: 'Press a book to jump to that stage.', do: '.trailBook', point: '.trailBook.here', won: 'To move someone, drag their card onto a book.' },
      },
    ],
  },
  {
    id: 'brands',
    name: 'Brands and deals',
    about: 'From the first pitch to a signed deal',
    stops: [
      {
        id: 'brands',
        page: BRANDS,
        look: '.database .filters',
        say: 'Every brand worth knowing: who works there, what happened before and what comes next.',
        mission: { ask: 'Press “High potential”.', do: '.database .filters button', point: '.database .filters button:nth-child(3)', won: 'One press, and only the ones worth your time are left.' },
      },
      {
        id: 'contacts',
        page: CONTACTS,
        look: '.database .toolbar',
        say: 'The right person to write to at each brand.',
        mission: { ask: 'Type a few letters in the search box.', do: '.database .search input', on: 'input', won: 'It searches while you type, by person or by brand.' },
      },
      {
        id: 'outreach',
        page: OUTREACH,
        look: '.letterRack',
        say: 'Every pitch you’ve sent is a letter, kept in the day you’ll follow up. The app never sends anything: that’s always you.',
        mission: { ask: 'Press a letter.', do: '.rackLetter, .rackPlate', won: 'Drag a letter to another day and its follow-up moves with it.' },
      },
      {
        id: 'deals',
        page: DEALS,
        look: '.talentTools',
        say: 'Every deal, from first offer to paid. It tells you what’s missing before you say yes: usage rights, exclusivity, payment dates.',
        mission: { ask: 'Press “One at a time”.', do: '.talentTools button.primary', won: 'Your deals as a pile of cards. Much easier than a wall of columns.' },
      },
    ],
  },
  {
    id: 'results',
    name: 'Money and results',
    about: 'What’s coming in, and what works',
    stops: [
      {
        id: 'finance',
        page: FINANCE,
        look: '.moneyPath',
        say: 'Follow the coins: offered, signed, waiting, paid. Below it is your part of each deal.',
        mission: { ask: 'Press a pile of coins.', do: '.pathStep', won: 'Each pile opens the deals behind it.' },
      },
      {
        id: 'pricing',
        page: 'Pricing',
        look: '.pricingPanel',
        say: 'What should a video cost? Put in the average views and it works out a fair price.',
        mission: { ask: 'Type some views in one of the boxes. Try 50000.', do: '.priceCard input', on: 'input', won: 'There’s your number for the next conversation with a brand.' },
      },
      {
        id: 'reports',
        page: TREND_REPORT,
        look: '.pageTabs',
        say: 'Each creator gets a weekly report with ideas. Here you see which stage each one is at.',
        mission: { ask: 'Open the “Research library”.', do: '.pageTabs button:nth-child(2)', won: 'The research stays here, so no idea is looked up twice.' },
      },
      {
        id: 'insights',
        page: INSIGHTS,
        look: '.panels',
        say: 'What’s working: how many pitches get an answer, and who gives it.',
        mission: { ask: 'Press “Industry”.', do: '.panels .segmented button', point: '.panels .segmented button:nth-child(2)', won: 'Now you know where the next pitch should go.' },
      },
      {
        id: 'performance',
        page: PERFORMANCE,
        look: '.content > .panel:not(.perfTools)',
        say: 'How one creator is growing, for any dates you choose.',
        mission: { ask: 'Choose a creator.', do: '.pickPeople button', won: 'Ready to share with them, or with a brand.' },
      },
    ],
  },
  {
    id: 'library',
    name: 'The library',
    about: 'Everything already written for you',
    stops: [
      {
        id: 'templates',
        page: TEMPLATES,
        look: '.letter',
        say: 'Emails already written, in English and Spanish. You fill in the blanks, copy, and send it yourself.',
        mission: { ask: 'Press “Fill in”.', do: '.letter .deskActions button', won: 'Choose a person and the blanks fill themselves.' },
      },
      {
        id: 'prompts',
        page: PROMPTS,
        look: '.promptCard',
        say: 'What to ask ChatGPT, Claude or Codex, so you never start with an empty box.',
        mission: { ask: 'Press “Personalize”.', do: '.promptCard .promptActions button:nth-child(2)', won: 'It fills the question in with your own creators and brands.' },
      },
      {
        id: 'workflows',
        page: WORKFLOWS,
        look: '.promptCard',
        say: 'Big jobs cut into small steps. Each step brings its own prompt, and it remembers where you stopped.',
      },
      {
        id: 'knowledge',
        page: KNOWLEDGE,
        look: '.talentTools',
        say: 'The answers you’d normally have to ask for. Each one says whether it’s a rule, advice or just a note.',
        mission: { ask: 'Search for “rights”.', do: '.talentTools .search input', on: 'input', won: 'Found it, and nobody had to stop working to answer you.' },
      },
      {
        id: 'documents',
        page: DOCUMENTS,
        look: '.dayChips',
        say: 'Agreements, briefs and links, wherever they’re saved.',
        mission: { ask: 'Press one of the filters.', do: '.dayChips button', point: '.dayChips button:nth-child(2)', won: 'No more digging through folders.' },
      },
    ],
  },
  {
    id: 'powers',
    name: 'Secret powers',
    about: 'Shortcuts, helpers and a change of light',
    stops: [
      {
        id: 'search',
        look: '.searchButton',
        say: 'The fastest way to anywhere. People, brands, deals, pages and actions, all in one box.',
        mission: { ask: 'Press Ctrl K, or the Search button.', do: '.palette', on: 'shows', won: 'From here you can open or add anything.' },
      },
      {
        id: 'notices',
        look: '[aria-label^="Notices"]',
        say: 'The bell watches the dates for you: late payments, contracts about to end, answers that never came.',
        mission: { ask: 'Ring the bell.', do: '[aria-label^="Notices"]', won: 'Leave one for another day, or open it and sort it out.' },
      },
      {
        id: 'light',
        look: '.modeToggle',
        say: 'The library has day and night.',
        mission: { ask: 'Press it and see what happens to the room.', do: '.modeToggle', won: 'Same place, other light. Press it again whenever you like.' },
      },
      {
        id: 'automations',
        page: AUTOMATIONS,
        look: '.dayChips',
        say: 'The jobs ChatGPT, Claude and Codex do for you, and when. Here you check they really did them.',
        mission: { ask: 'Press “In use”.', do: '.dayChips button', point: '.dayChips button:nth-child(2)', won: 'Those are the ones working for you now.' },
      },
      {
        id: 'imports',
        page: IMPORTS,
        look: '.importDrop',
        say: 'Drop a file here to bring in creators, brands or contacts. You see every change first, and nothing is saved until you say so.',
      },
      {
        id: 'personalize',
        look: '.cabinet [data-tool="Personalize"]',
        say: 'You don’t have to live in a library. There are other worlds and colours. This drawer also keeps the backups and the password.',
        mission: { ask: 'Open the System drawer, take “Personalize” and try another look.', do: '.cabinet [data-tool="Personalize"]', won: 'Make it yours. That’s what it’s for.' },
      },
    ],
  },
];

export const TUTORIAL_KEY = 'my-digital-crib-os:tutorial:v1';
const EMPTY = { seen: false, done: [], paws: [], at: null };
const list = (value) => (Array.isArray(value) ? value.filter((x) => typeof x === 'string') : []);

/** seen: the welcome was shown. done: finished levels. paws: missions done ("day/desk"). at: { level, stop } to continue from, or null. */
export function loadTutorial(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(TUTORIAL_KEY)) || {};
    const at = levelOf(saved.at?.level)?.stops[saved.at?.stop] ? { level: saved.at.level, stop: saved.at.stop } : null;
    return { seen: !!saved.seen, done: list(saved.done), paws: list(saved.paws), at };
  } catch {
    return { ...EMPTY };
  }
}
export function saveTutorial(progress, storage = globalThis.localStorage) {
  try {
    storage.setItem(TUTORIAL_KEY, JSON.stringify(progress));
  } catch {
    /* only how far the game got: not critical */
  }
}

export const levelOf = (id) => LEVELS.find((level) => level.id === id);
export const pawId = (level, stop) => `${level.id}/${stop.id}`;
/** [earned, all] of a level, or of the whole game. */
export const pawsOf = (progress, levels = LEVELS) => {
  const all = [levels].flat().flatMap((level) => level.stops.filter((stop) => stop.mission).map((stop) => pawId(level, stop)));
  return [all.filter((id) => progress.paws.includes(id)).length, all.length];
};
/** The next one to play after `id`: the first unfinished one from there on, going round. null: all of them are finished. */
export function nextLevel(progress, id) {
  const from = LEVELS.findIndex((level) => level.id === id) + 1;
  return [...LEVELS.slice(from), ...LEVELS.slice(0, from)].find((level) => !progress.done.includes(level.id)) || null;
}
/** What to call whoever finished it. */
export function rankOf(progress) {
  const [earned, all] = pawsOf(progress);
  if (earned === all) return 'Keeper of the library';
  return earned >= all * 0.6 ? 'Head librarian' : 'Friend of the library';
}
