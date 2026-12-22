// Prompts and workflows that fit what you're looking at, one click away.
// They point at starter prompts by id, so your edited versions are the ones used; a prompt you archived or
// deleted just isn't offered. The edu- ones arrive with a knowledge file, so they may not be there.
import { BookOpen, ListChecks, WandSparkles } from 'lucide-react';

const FOR = {
  creator: {
    prompts: [
      ['edu-p-qualification', 'Are they worth contacting?'],
      ['starter-commercial-fit', 'Check commercial fit'],
      ['edu-p-recruit-email', 'Write the first email'],
      ['edu-p-signing-call', 'Prepare the call'],
      ['starter-daily-brand-discovery', 'Find brands'],
      ['starter-pitch-generation', 'Write a pitch'],
      ['starter-follow-up', 'Write a follow-up'],
      ['starter-creator-weekly-update', 'Weekly update'],
      ['starter-weekly-trend-research', 'Research trends'],
    ],
    workflows: [['starter-flow-daily-brand-outreach', 'Start brand outreach']],
  },
  brand: {
    prompts: [
      ['starter-brand-compatibility', 'Check the fit'],
      ['starter-brand-legitimacy', 'Check they’re real'],
      ['edu-p-brand-contacts', 'Who to look for'],
      ['starter-apollo-search-filters', 'Find contacts in Apollo'],
      ['starter-pitch-generation', 'Write a pitch'],
      ['starter-follow-up', 'Write a follow-up'],
      ['starter-inbound-deal-analysis', 'Review an offer'],
    ],
    workflows: [['starter-flow-inbound-brand-deal', 'Start a brand deal']],
  },
  outreach: {
    prompts: [
      ['starter-brand-compatibility', 'Check the fit'],
      ['starter-apollo-search-filters', 'Find contacts in Apollo'],
      ['starter-pitch-generation', 'Write the pitch'],
      ['starter-follow-up', 'Write a follow-up'],
    ],
    workflows: [['starter-flow-daily-brand-outreach', 'Start brand outreach']],
  },
  deal: {
    prompts: [
      ['starter-inbound-deal-analysis', 'Analyze the offer'],
      ['starter-rate-negotiation', 'Prepare a counteroffer'],
      ['starter-pricing-strategy', 'Plan the price'],
      ['starter-usage-rights-negotiation', 'Review usage rights'],
      ['starter-exclusivity-negotiation', 'Review exclusivity'],
      ['starter-deal-summary', 'Summary for the creator'],
      ['starter-approval-request', 'Ask for approval'],
      ['starter-campaign-checklist', 'Campaign checklist'],
      ['starter-payment-follow-up', 'Ask about payment'],
    ],
    workflows: [['starter-flow-inbound-brand-deal', 'Start a brand deal']],
  },
  campaign: {
    prompts: [
      ['starter-campaign-brief-analysis', 'Summarize the brief'],
      ['starter-campaign-checklist', 'Make a checklist'],
      ['starter-creator-instructions', 'Instructions for the creator'],
      ['starter-content-approval-request', 'Ask for approval'],
      ['starter-campaign-report', 'Performance report'],
    ],
    workflows: [],
  },
  piece: {
    prompts: [
      ['starter-creator-instructions', 'Instructions for the creator'],
      ['starter-content-approval-request', 'Ask for approval'],
      ['starter-campaign-report', 'Performance report'],
    ],
    workflows: [],
  },
  payment: {
    prompts: [['starter-payment-follow-up', 'Ask about payment']],
    workflows: [],
  },
};

/** What the training may help with in each place (see knowledge/context.js). */
const TOPICS = { creator: ['recruitment', 'call'], brand: ['brands', 'scam', 'outreach'], outreach: ['outreach'], deal: ['inbound', 'negotiation'], campaign: ['campaign'], piece: ['campaign'], payment: ['campaign'] };

/** kind: 'creator' | 'brand' | 'outreach' | 'deal' | 'campaign' | 'piece' (a deliverable) | 'payment'. onPrompt(prompt) and onWorkflow(workflow) open them with the current record.
 * about: { id, creatorId, brandName, dealId, topics } for the guidance, opened with onOpen. */
export default function QuickActions({ kind, lib, onPrompt, onWorkflow, onOpen, about }) {
  const pick = (list, records) => list.map(([id, label]) => [records.find((item) => item.id === id && !item.archived), label]).filter(([item]) => item);
  const prompts = pick(FOR[kind].prompts, lib.prompts);
  const workflows = pick(FOR[kind].workflows, lib.workflows);
  if (!prompts.length && !workflows.length && !onOpen) return null;
  return (
    <section className="quickActions" aria-label="Quick actions">
      <h3>Quick actions</h3>
      <div>
        {onOpen && (
          <button type="button" className="guidanceButton" onClick={() => onOpen('guidance', { topics: TOPICS[kind], ...about, id: `guidance-${about?.id || kind}` })}>
            <BookOpen size={13} />
            Relevant guidance
          </button>
        )}
        {onOpen && ['brand', 'deal'].includes(kind) && (
          <button type="button" onClick={() => onOpen('respond', { ...about, id: `respond-${about?.id || kind}` })}>
            <WandSparkles size={13} />
            Prepare an AI response
          </button>
        )}
        {prompts.map(([prompt, label]) => (
          <button type="button" key={prompt.id} title={prompt.title} onClick={() => onPrompt(prompt)}>
            <WandSparkles size={13} />
            {label}
          </button>
        ))}
        {onWorkflow &&
          workflows.map(([workflow, label]) => (
            <button type="button" key={workflow.id} title={workflow.title} onClick={() => onWorkflow(workflow)}>
              <ListChecks size={13} />
              {label}
            </button>
          ))}
      </div>
      <small className="help">Opens a prompt filled in with this record, for you to check and copy. Nothing is sent.</small>
    </section>
  );
}
