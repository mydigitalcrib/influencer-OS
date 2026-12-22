// The tutorial's levels: every page of the menu is explained, and progress is kept and read back safely. Run with: npm test
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({ root: new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), logLevel: 'silent', server: { middlewareMode: true, hmr: false }, appType: 'custom', optimizeDeps: { noDiscovery: true } });
const { LEVELS, TUTORIAL_KEY, levelOf, loadTutorial, nextLevel, pawId, pawsOf, rankOf, saveTutorial } = await server.ssrLoadModule('/src/tutorial/levels.js');
const { MENU_PAGES } = await server.ssrLoadModule('/src/nav.js');

let failed = 0;
const check = (name, actual, expected) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `\n   got:      ${JSON.stringify(actual)}\n   expected: ${JSON.stringify(expected)}`}`);
};
const memory = (start) => {
  const kept = new Map(start === undefined ? [] : [[TUTORIAL_KEY, start]]);
  return { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
};

const stops = LEVELS.flatMap((level) => level.stops.map((stop) => ({ ...stop, key: pawId(level, stop) })));
const pages = new Set(stops.map((stop) => stop.page).filter(Boolean));
check('every page of the menu has a stop', MENU_PAGES.map((page) => page.id).filter((id) => !pages.has(id)), []);
check('and no stop goes to a page that isn’t there', [...pages].filter((id) => !MENU_PAGES.some((page) => page.id === id)), []);
check('no stop is repeated', new Set(stops.map((stop) => stop.key)).size, stops.length);
check('every stop says what it’s for and where to look', stops.filter((stop) => !stop.say || !stop.look).map((stop) => stop.key), []);
check('every mission is complete', stops.filter((stop) => stop.mission && !(stop.mission.ask && stop.mission.do && stop.mission.won)).map((stop) => stop.key), []);
check('short enough to read at a glance', stops.filter((stop) => stop.say.length > 170 || (stop.mission?.ask.length || 0) > 90).map((stop) => stop.key), []);

const all = pawsOf({ paws: [] })[1];
check('a paw print for each mission', all, stops.filter((stop) => stop.mission).length);
const start = loadTutorial(memory());
check('it starts from nothing', start, { seen: false, done: [], paws: [], at: null });
check('damaged progress starts again', [loadTutorial(memory('{oops')), loadTutorial(memory('{"done":"x","paws":[1],"at":{"level":"gone","stop":0}}'))], [start, start]);
const shelf = memory();
saveTutorial({ seen: true, done: ['day'], paws: ['day/desk', 'day/now'], at: { level: 'people', stop: 1 } }, shelf);
const kept = loadTutorial(shelf);
check('progress is kept', kept, { seen: true, done: ['day'], paws: ['day/desk', 'day/now'], at: { level: 'people', stop: 1 } });
check('paw prints of one level', pawsOf(kept, levelOf('day')), [2, 6]);
check('a stop that no longer exists isn’t continued', loadTutorial(memory('{"at":{"level":"day","stop":99}}')).at, null);
check('the next level skips the finished ones and goes round', [nextLevel({ done: ['day', 'people'] }, 'day').id, nextLevel({ done: ['people'] }, 'powers').id, nextLevel({ done: LEVELS.map((l) => l.id) }, 'day')], ['brands', 'day', null]);
check('the rank depends on the paw prints', [rankOf({ paws: stops.map((s) => s.key) }), rankOf({ paws: [] })], ['Keeper of the library', 'Friend of the library']);

const tutorial = readFileSync(new URL('../src/tutorial/Tutorial.jsx', import.meta.url), 'utf8');
check('it never asks anything of the internet', /fetch\(|https?:\/\//.test(tutorial), false);

await server.close();
if (failed) process.exitCode = 1;
