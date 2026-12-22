// The menu, a library card cabinet: every page is in a drawer, and the keyboard and the cat know where to go. Run with: npm test
import { readFileSync } from 'node:fs';
import { cardSteps, catSpot, drawerSteps } from '../src/cabinet/model.js';
import { GROUPS, MENU_PAGES } from '../src/nav.js';

let failed = 0;
const check = (name, actual, expected) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `\n   got:      ${JSON.stringify(actual)}\n   expected: ${JSON.stringify(expected)}`}`);
};

const drawers = GROUPS.map((group) => group.id);
check('every page is in a drawer', MENU_PAGES.filter((page) => !drawers.includes(page.group)).map((page) => page.id), []);
check('no drawer is empty', drawers.filter((id) => !MENU_PAGES.some((page) => page.group === id)), []);
check('every card says what its page is for, in one short line', MENU_PAGES.filter((page) => !page.about || page.about.length > 34).map((page) => page.id), []);

const ids = ['a', 'b', 'c'];
check('right goes to the next drawer', drawerSteps(ids, 'a', 'ArrowRight'), 'b');
check('and from the last one, round to the first', drawerSteps(ids, 'c', 'ArrowRight'), 'a');
check('left goes back, round to the last', [drawerSteps(ids, 'b', 'ArrowLeft'), drawerSteps(ids, 'a', 'ArrowLeft')], ['a', 'c']);
check('Home and End go to the ends', [drawerSteps(ids, 'b', 'Home'), drawerSteps(ids, 'b', 'End')], ['a', 'c']);
check('other keys are left alone', [drawerSteps(ids, 'b', 'Tab'), drawerSteps(ids, '', 'ArrowRight')], ['', '']);

check('up from the drawer takes the nearest card', cardSteps(4, -1, 'ArrowUp'), 3);
check('up climbs, and stops at the top', [cardSteps(4, 3, 'ArrowUp'), cardSteps(4, 0, 'ArrowUp')], [2, 0]);
check('down comes back, and ends on the drawer', [cardSteps(4, 2, 'ArrowDown'), cardSteps(4, 3, 'ArrowDown')], [3, -1]);
check('a drawer with one card works too', [cardSteps(1, -1, 'ArrowUp'), cardSteps(1, 0, 'ArrowDown')], [0, -1]);

const seat = { left: 400, width: 200, room: 1280, cat: 96 };
check('the cat sits in the middle of its drawer', catSpot(seat), 452);
check('and never outside the window', [catSpot({ ...seat, left: -60, width: 80 }), catSpot({ ...seat, left: 1240, width: 80 })], [0, 1184]);
check('with the drawer open, it sits to the right of the cards', catSpot({ ...seat, cards: { left: 350, width: 300 } }), 652);
check('or to their left when there’s no room', catSpot({ ...seat, cards: { left: 970, width: 300 } }), 872);

const css = readFileSync(new URL('../src/cabinet/cabinet.css', import.meta.url), 'utf8');
check('nothing in the menu comes from the internet', /https?:/.test(css), false);

console.log(failed ? `\n${failed} check(s) failed` : '\nAll menu checks passed');
process.exit(failed ? 1 : 0);
