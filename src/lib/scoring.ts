import type { LeadScoreRuleRow, Priority } from './database.types';

/**
 * Lead scoring. Rules live in the `lead_scores` table so Admin can retune
 * them from Settings without a redeploy; DEFAULT_SCORING_RULES is the
 * fallback used offline, before the rules have synced to the device.
 */

export const SCORING_KEYS = [
  'project_identified',
  'specific_application',
  'poc_requirement',
  'rfq_requirement',
  'timeline_under_3_months',
  'decision_maker',
  'budget_available',
] as const;

export type ScoringKey = (typeof SCORING_KEYS)[number];

export const DEFAULT_SCORING_RULES: Record<ScoringKey, { label: string; points: number }> = {
  project_identified: { label: 'Project identified', points: 15 },
  specific_application: { label: 'Specific application', points: 15 },
  poc_requirement: { label: 'POC requirement', points: 20 },
  rfq_requirement: { label: 'RFQ requirement', points: 20 },
  timeline_under_3_months: { label: 'Timeline < 3 months', points: 15 },
  decision_maker: { label: 'Decision maker', points: 10 },
  budget_available: { label: 'Budget / project value available', points: 5 },
};

/** The lead fields the scorer reads. Kept structural so it works on both
 *  a draft in the capture form and a persisted row. */
export interface ScorableLead {
  project_name?: string | null;
  application?: string | null;
  requirement_description?: string | null;
  requirement_types?: string[] | null;
  project_stage?: string | null;
  timeline?: string | null;
  is_decision_maker?: boolean | null;
  expected_project_value?: number | null;
}

export interface ScoreContribution {
  key: ScoringKey;
  label: string;
  points: number;
  earned: boolean;
}

export interface ScoreResult {
  score: number;
  contributions: ScoreContribution[];
  priority: Priority;
}

function ruleMap(rules?: LeadScoreRuleRow[] | null): Record<string, { label: string; points: number }> {
  if (!rules?.length) return { ...DEFAULT_SCORING_RULES };
  const out: Record<string, { label: string; points: number }> = { ...DEFAULT_SCORING_RULES };
  for (const r of rules) {
    // An inactive rule scores zero rather than disappearing, so the
    // breakdown shown to the salesperson still lists every criterion.
    out[r.key] = { label: r.label, points: r.is_active ? r.points : 0 };
  }
  return out;
}

/** Which criteria a lead satisfies. Pure predicate logic, no scoring weights. */
function evaluate(lead: ScorableLead): Record<ScoringKey, boolean> {
  const reqs = lead.requirement_types ?? [];
  const stage = lead.project_stage ?? '';

  return {
    project_identified: Boolean(lead.project_name?.trim()) || stage === 'Requirement Identified',

    specific_application:
      Boolean(lead.application?.trim()) ||
      (lead.requirement_description?.trim().length ?? 0) >= 20,

    poc_requirement: reqs.includes('POC') || stage === 'POC Required',

    rfq_requirement: stage === 'RFQ Required' || stage === 'Commercial Discussion',

    timeline_under_3_months: lead.timeline === 'Immediate' || lead.timeline === '< 3 Months',

    decision_maker: Boolean(lead.is_decision_maker),

    budget_available: (lead.expected_project_value ?? 0) > 0,
  };
}

/**
 * Priority recommendation derived from the score. The salesperson can always
 * override this — the override is stored in `priority`, the recommendation in
 * `priority_auto`, so we can later measure how often booth staff disagree
 * with the model.
 */
export function recommendPriority(score: number, lead: ScorableLead): Priority {
  const reqs = lead.requirement_types ?? [];
  const stage = lead.project_stage ?? '';

  // An active RFQ or POC is a hot lead regardless of how sparse the rest of
  // the form is — booth staff often save these before finishing data entry.
  const hardHot =
    stage === 'RFQ Required' ||
    stage === 'POC Required' ||
    stage === 'Purchase Approval' ||
    stage === 'Order Expected' ||
    reqs.includes('POC');

  if (hardHot || score >= 65) return 'HOT';
  if (score >= 35) return 'WARM';
  return 'COLD';
}

export function scoreLead(lead: ScorableLead, rules?: LeadScoreRuleRow[] | null): ScoreResult {
  const map = ruleMap(rules);
  const hits = evaluate(lead);

  const contributions: ScoreContribution[] = SCORING_KEYS.map((key) => {
    const rule = map[key] ?? DEFAULT_SCORING_RULES[key];
    return { key, label: rule.label, points: rule.points, earned: hits[key] };
  });

  const raw = contributions.reduce((sum, c) => (c.earned ? sum + c.points : sum), 0);
  // Clamped so that mis-configured admin weights can never produce a score
  // outside 0-100 and break the gauge or the dashboard averages.
  const score = Math.max(0, Math.min(100, Math.round(raw)));

  return { score, contributions, priority: recommendPriority(score, lead) };
}

export function scoreBand(score: number): { label: string; tone: Priority } {
  if (score >= 65) return { label: 'HOT LEAD', tone: 'HOT' };
  if (score >= 35) return { label: 'WARM LEAD', tone: 'WARM' };
  return { label: 'COLD LEAD', tone: 'COLD' };
}
