// Knowledge Base, Documents & Links, and email templates.
import { check, fakeStorage, finish } from './helpers.mjs';
fakeStorage();
const k = await import('../src/knowledge/model.js');
const { knowledgeChanges: c } = await import('../src/knowledge/store.js');
const { changes: talent } = await import('../src/talent/store.js');
const m = await import('../src/templates/model.js');
const { STARTER_TEMPLATES } = await import('../src/templates/starters.js');
const { templateChanges: tc } = await import('../src/templates/store.js');
const { detectVariables } = await import('../src/prompts/variables.js');
const { emptyWorkspace } = await import('../src/schema.js');
const { withDefaults } = await import('../src/data.js');
const fails = (work) => {
  try {
    work();
    return '';
  } catch (err) {
    return err.message;
  }
};
const data = { ...emptyWorkspace(), creators: [withDefaults({ id: 'c1', firstName: 'Ana', lastName: 'Sol', mediaKitUrl: 'https://kit.com/ana', portfolio: 'ask her' })] };

// ---- knowledge ----
const entry = { ...k.EMPTY_ENTRY, id: 'e1', title: 'Minimum', tags: 'rates, usage ,rates', content: 'x' };
check('official or verified needs a source', [fails(() => c.saveEntry(data, { ...entry, kind: k.OFFICIAL })), fails(() => c.saveEntry(data, { ...entry, status: 'Verified' })), fails(() => c.saveEntry(data, { ...entry, title: '' }))], ['An official policy needs its source: who said it, or the document it’s in.', 'Write where you checked it before marking it as verified.', 'Give it a title.']);
const e = c.saveEntry(data, { ...entry, source: 'Team call', status: 'Verified' });
check('verified notes the day, tags are tidy', [!!e.checkedOn, e.tags], [true, 'rates, usage']);
check('what needs another look', [k.needsReview({ ...entry, reviewOn: '2026-12-01' }, '2026-12-01'), k.needsReview({ ...entry, reviewOn: '2026-12-02' }, '2026-12-01'), k.needsReview({ ...entry, status: 'Out of date' }, '2026-12-01')], [true, false, true]);
check('the suggested ones are her notes, never official, and come once', [c.addEntries(data, k.starterEntries()), c.addEntries(data, k.starterEntries()), data.knowledge.filter((i) => i.id.startsWith('starter')).every((i) => i.kind === 'My notes' && i.status === 'Not checked')], [3, 0, true]);
check('a short preview without Markdown', k.snippet('## Hi\n\n- **one** [site](https://a.com)'), 'Hi one site');

// ---- documents ----
const doc = { ...k.EMPTY_DOCUMENT, id: 'd1', title: 'Agreement', creatorId: 'c1' };
check('a document needs a link or a place', [fails(() => c.saveDocument(data, doc)), fails(() => c.saveDocument(data, { ...doc, link: 'x y' }))], ['Add its link, or where it’s saved.', 'The link isn’t a web address.']);
c.saveDocument(data, { ...doc, place: 'Drive' });
c.saveDocument(data, { ...doc, id: 'd2', place: 'Drive', brandId: 'b1' });
check('links kept elsewhere, only real ones', k.linksElsewhere(data).map((x) => [x.type, x.link]), [['Media kit', 'https://kit.com/ana']]);
talent.deleteCreator(data, 'c1');
check('deleting a creator keeps files that are also a brand’s', data.documents.map((d) => d.id), ['d2']);

// ---- email templates ----
check('every category has English and Spanish', m.TEMPLATE_CATEGORIES.filter((x) => x !== 'Other').filter((x) => !m.LANGUAGES.every((l) => STARTER_TEMPLATES.some((t) => t.category === x && t.language === l))), []);
check('valid, unique and without em dashes', [new Set(STARTER_TEMPLATES.map((t) => t.id)).size === STARTER_TEMPLATES.length, STARTER_TEMPLATES.filter((t) => /—/.test(t.subject + t.body)).length, STARTER_TEMPLATES.filter((t) => !m.TONES.includes(t.tone) || !m.RECIPIENTS.includes(t.recipient) || !t.subject).length], [true, 0, 0]);
check('the same blanks in both languages', STARTER_TEMPLATES.filter((t) => t.id.endsWith('-es')).filter((t) => {
  const en = m.starterOf(t.id.slice(0, -3));
  const names = (x) => JSON.stringify([...detectVariables(`${x.subject}\n${x.body}`)].sort());
  return names(en) !== names(t);
}).map((t) => t.id), []);
const mine = m.allTemplates([{ id: 'tpl-intro', title: 'My intro', body: 'Hey {{firstName}}' }, { id: 'own', title: 'Own', body: 'Yo' }]);
check('templates saved before keep her words and gain a category', [mine.find((t) => t.id === 'tpl-intro').body, mine.find((t) => t.id === 'tpl-intro').category, mine.find((t) => t.id === 'own').category, mine.length], ['Hey {{firstName}}', 'Creator recruitment', 'Other', STARTER_TEMPLATES.length + 1]);
const intro = m.allTemplates([])[0];
const one = tc.saveTemplate(data, { ...intro, body: 'New words' }, intro);
check('the earlier text is kept', [one.versions.length, one.versions[0].body === intro.body], [1, true]);
check('a newer save isn’t overwritten', /another window/.test(fails(() => tc.saveTemplate(data, { ...intro, body: 'Old tab' }, intro))), true);
const two = tc.patchTemplate(data, one.id, { favorite: true });
check('a star isn’t a version', [two.versions.length, two.body], [1, 'New words']);
tc.deleteTemplate(data, one.id);
check('ones that came with the workspace are hidden, not lost', [data.templates.length, data.templates[0].hidden, data.templates[0].body], [1, true, 'New words']);
tc.saveTemplate(data, { ...m.EMPTY_TEMPLATE, id: 'own', title: 'Own', body: 'Yo' });
tc.deleteTemplate(data, 'own');
check('her own ones are deleted', data.templates.length, 1);
check('filled in, with blanks still visible', m.fillForCreator('Hi {{firstName}}, {{ meetingDate }}. {{owner}}', withDefaults({ firstName: 'Ana' })), 'Hi Ana, [meeting date]. Isabelle');
check('from a profile: only ones a creator could get', m.forCreators(m.allTemplates([])).flatMap(([, l]) => l).every((t) => ['Creator', 'Anyone'].includes(t.recipient)), true);
const links = await import('../src/templates/links.js');
const mail = 'Hi **Ana**, see [our <deck>](https://example.com/d?a=1&b=2).\n\nOr https://example.com/x.';
check('an email as plain text', links.toPlain(mail), 'Hi Ana, see our <deck> (https://example.com/d?a=1&b=2).\n\nOr https://example.com/x.');
check('only its words', links.toWords('See [our deck]({{deckLink}})'), 'See our deck');
check('as Gmail gets it', links.toHtml(mail), '<div>Hi <b>Ana</b>, see <a href="https://example.com/d?a=1&amp;b=2">our &lt;deck&gt;</a>.</div><div><br></div><div>Or <a href="https://example.com/x">https://example.com/x</a>.</div>');
check('a missing address stays visible, and only https becomes a link', [links.toHtml('[deck]({{deckLink}})'), links.toPlain('[deck]([signing deck])'), links.toHtml('[x](javascript:alert)').includes('<a')], ['<div>deck ({{deckLink}})</div>', 'deck ([signing deck])', false]);
const got = [];
class Item { constructor(types) { this.types = Object.keys(types); } }
await links.writeEmail(mail, { write: async ([i]) => got.push(i.types), writeText: async (t) => got.push(t) }, Item);
await links.writeEmail('[a](https://b.co)', { write: async () => { throw new Error('no'); }, writeText: async (t) => got.push(t) }, Item);
check('copied with links, or as plain text if that fails', got, [['text/html', 'text/plain'], 'a (https://b.co)']);
finish();
