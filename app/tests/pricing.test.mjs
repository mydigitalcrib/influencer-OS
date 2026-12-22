// Finding someone for an estimate on the Pricing page, and what is saved from it.
import { check, finish } from './helpers.mjs';
const m = await import('../src/pricing/model.js');

const ana = { id: 'a', firstName: 'Ána', lastName: 'Example', instagram: 'https://www.instagram.com/ana.ex', followers: '120000' };
const bob = { id: 'b', firstName: 'Bob', lastName: 'Anatole', tiktok: 'https://www.tiktok.com/@bobt/', primaryPlatform: 'TikTok', followers: '5000', viewsTiktok: '900' };
const all = [bob, ana];
const ids = (text) => m.findCreators(all, text).map((c) => c.id);
const read = (...args) => { const r = m.readAccount(...args); return r && [r.field, r.handle, r.link]; };

check('handle in a box', read('@ana.ex', 'tiktok'), ['tiktok', 'ana.ex', 'https://www.tiktok.com/@ana.ex']);
check('handle with no platform', read('ana.ex'), ['', 'ana.ex', '']);
check('link', read('https://www.instagram.com/ana.ex/?hl=en'), ['instagram', 'ana.ex', 'https://www.instagram.com/ana.ex']);
check('TikTok video belongs to its author', read('https://www.tiktok.com/@bobt/video/123'), ['tiktok', 'bobt', 'https://www.tiktok.com/@bobt']);
check('YouTube channel keeps its capitals', read('youtube.com/channel/UCabC'), ['youtube', 'UCabC', 'https://www.youtube.com/channel/UCabC']);
check('a post is not a person', read('https://www.instagram.com/reel/XYZ/'), null);
check('a link in the wrong box', read('https://www.instagram.com/ana.ex', 'tiktok'), null);
check('two words', read('ana example'), null);

check('name without its accent, and the start first', ids('ana'), ['a', 'b']);
check('handle', ids('@bobt'), ['b']);
check('full name', ids('ana example'), ['a']);
check('link to a saved account', ids('https://instagram.com/Ana.Ex'), ['a']);
check('same handle on another platform is not them', [ids('https://tiktok.com/@ana.ex'), !!m.ownerOf(all, m.readAccount('https://tiktok.com/@ana.ex'))], [[], false]);

const e = m.estimateFor(ana);
check('main followers', [e.followersInstagram, e.followersTiktok], ['120000', '']);
check('nothing changed', [m.estimateChanges(ana, e), m.estimateChanges(bob, m.estimateFor(bob))], [{}, {}]);
check('only what changed', m.estimateChanges(ana, { ...e, viewsInstagram: '8000', tiktok: '@anatt' }), { viewsInstagram: '8000', tiktok: 'https://www.tiktok.com/@anatt' });
check('main followers change both', m.estimateChanges(ana, { ...e, followersInstagram: '130000' }), { followersInstagram: '130000', followers: '130000' });
check('emptied boxes and bad handles save nothing', m.estimateChanges(bob, { ...m.estimateFor(bob), viewsTiktok: '', tiktok: 'two words', followersTiktok: '-5' }), {});
check('a new creator', m.estimateStart({ ...m.EMPTY_ESTIMATE, youtube: '@new', followersYoutube: '9000', viewsYoutube: '100' }), { youtube: 'https://www.youtube.com/@new', viewsYoutube: '100', followersYoutube: '9000', primaryPlatform: 'YouTube', followers: '9000' });
check('share of followers', [m.viewShare('8000', '120000'), m.viewShare('', '10'), m.viewShare('5', '')], ['6.7%', '', '']);
const avg = (text) => { const r = m.averageViews(text); return [r.count, r.average, r.unread]; };
check('average of posts', avg('12.4K 8,900 15K'), [3, 12100, []]);
check('Spanish counts and lines', avg('12,4 mil\n1,2 M'), [2, 606200, []]);
check('commas between posts', [avg('1000, 2000,3000'), avg('900,1100,40')], [[3, 2000, []], [3, 680, []]]);
check('nothing yet, or not a number', [avg(''), avg('100 abc')], [[0, null, []], [1, 100, ['abc']]]);
finish();
