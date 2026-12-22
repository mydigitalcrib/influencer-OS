import { plural } from '../data.js';
import { detectVariables } from './variables.js';

/** Says how many blanks a prompt has, for the message after copying it as it is. */
export const copiedMessage = (prompt) => {
  const blanks = detectVariables(prompt.body).length;
  return blanks ? `Copied with ${plural(blanks, 'blank')} to fill in. Use Personalize to fill them first.` : 'Prompt copied';
};
