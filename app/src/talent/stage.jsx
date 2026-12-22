// The question before a creator's stage records a real decision. Used by the profile and by the pipeline.
import { stageProblem } from '../corporate/model.js';
import { CONFIRM_STAGES, stageOf } from '../data.js';
import { ask } from '../ui.jsx';
import { fullName } from './model.js';

/**
 * Asks before recording a stage that stands for a real decision. Someone who hasn't been looked up in the company's Orvane OS
 * can't move towards outreach: onCheck opens that check. Resolves to whether to go ahead.
 */
export async function confirmStage(creator, stage, { settings, onCheck } = {}) {
  const problem = stageProblem(creator, stage, settings);
  if (problem) {
    const go = await ask({
      title: `Check ${fullName(creator) || 'them'} in Orvane OS first`,
      body: <p>{problem}</p>,
      actions: onCheck ? [{ value: 'check', label: 'Record the check', tone: 'primary' }] : [],
    });
    if (go === 'check') onCheck();
    return false;
  }
  const question = CONFIRM_STAGES[stage];
  if (!question || stageOf(creator) === stage) return true;
  const answer = await ask({
    title: question,
    body: <p>{`${fullName(creator)} will be marked “${stage}”. This only records it here: nothing is approved, signed or sent for you.`}</p>,
    actions: [{ value: 'yes', label: `Yes, mark as ${stage.toLowerCase()}`, tone: 'primary' }],
  });
  return answer === 'yes';
}
