// What moves and shines: the path of stages, the card that changes stage, and the covers of the brands.
import { check, finish } from './helpers.mjs';
/** Every part has to be true. */
const all = (name, parts) => check(name, parts, parts.map(() => true));
const { busiest, colourOf, isAhead, movedCard, shortName } = await import('../src/alive/model.js');
const { DEAL_STAGES, OUTREACH_STAGES, isLost } = await import('../src/crm/model.js');
const { STAGES } = await import('../src/data.js');

all('the path starts at the stage with the most, the first one if there’s a tie', [busiest(['A', 'B', 'C'], new Map([['A', 1], ['B', 3], ['C', 3]])) === 'B', busiest(['A'], new Map()) === '']);
all('a step ahead is celebrated', [isAhead(DEAL_STAGES, 'Negotiating', 'Contract signed'), isAhead(STAGES, 'Replied', 'Call booked'), isAhead(OUTREACH_STAGES, 'Interested', 'Converted to deal')]);
all('going back, losing or closing isn’t', [
  !isAhead(DEAL_STAGES, 'Contract signed', 'Negotiating'),
  DEAL_STAGES.filter((stage) => isLost({ stage })).every((stage) => !isAhead(DEAL_STAGES, 'Negotiating', stage)),
  ['Declined', 'Review later', 'Closed'].every((stage) => !isAhead(STAGES, 'Replied', stage)),
  ['Declined', 'No response', 'Do not contact'].every((stage) => !isAhead(OUTREACH_STAGES, 'Sent', stage)),
  !isAhead(DEAL_STAGES, 'Lost', 'Cancelled'),
]);
const before = new Map([['1', 'Replied'], ['2', 'Replied'], ['3', 'Replied']]);
all('the card she moved is found', [JSON.stringify(movedCard(STAGES, before, new Map([...before, ['2', 'Call booked']]))) === JSON.stringify({ id: '2', to: 'Call booked', ahead: true })]);
all('a filter, an import or several changes at once move nothing on screen', [
  movedCard(STAGES, before, new Map([['1', 'Replied']])) === null,
  movedCard(STAGES, before, new Map([...before, ['9', 'Signed']])) === null,
  movedCard(STAGES, before, new Map([...before, ['1', 'Signed'], ['2', 'Signed']])) === null,
]);
all('a brand keeps its colour and letters', [colourOf('Tobblo') === colourOf(' tobblo '), [0, 1, 2, 3, 4, 5].includes(colourOf('Ñandú & Co')), colourOf('') >= 0, shortName('Tobblo') === 'To', shortName('Oak & Fern') === 'OF', shortName('') === '?', shortName('L’Été') === 'LÉ']);
finish();
