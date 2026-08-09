import type {
  CompanySize,
  CompanyType,
  LeadSourceSlug,
  LeadStatusSlug,
  NextAction,
  Priority,
  ProjectStage,
  RequirementType,
  Timeline,
} from './database.types';

export const APP_NAME = 'TEAL LeadConnect';
export const APP_SUBTITLE = 'Exhibition Lead Management Platform';
export const APP_TAGLINE = 'Capture. Qualify. Connect.';

export const INDUSTRIES = [
  'EMS',
  'Semiconductor',
  'Electronics',
  'Battery / EV',
  'Solar',
  'Automotive',
  'Aerospace',
  'Medical',
  'Consumer Electronics',
  'Industrial Automation',
  'Other',
] as const;

export const COMPANY_TYPES: CompanyType[] = [
  'OEM',
  'EMS',
  'System Integrator',
  'Distributor',
  'Manufacturer',
  'Research / Institute',
  'Startup',
  'Other',
];

export const COMPANY_SIZES: CompanySize[] = ['<50', '50-200', '200-1000', '1000+'];

export const LASER_PRODUCTS = [
  'Laser Marking',
  'Laser Welding',
  'Laser Cutting',
  'PCB Laser Marking',
  'CO₂ Laser PCB Marking',
  'UV Laser Marking',
  'Fiber Laser Marking',
  '3D Laser Marking',
  'Battery Laser Applications',
  'Semiconductor Laser Applications',
  'Custom Laser Application',
] as const;

export const AUTOMATION_PRODUCTS = [
  'Vision Inspection',
  'Robotic Automation',
  'Precision Automation',
  'Special Purpose Machines',
  'Assembly Automation',
  'Testing Automation',
  'Custom Automation',
] as const;

export const REQUIREMENT_TYPES: RequirementType[] = [
  'New Machine',
  'Replacement',
  'Capacity Expansion',
  'Automation Upgrade',
  'POC',
  'Prototype',
  'Production Line',
  'Process Development',
  'Technology Evaluation',
  'Cost Reduction',
  'Other',
];

export const PROJECT_STAGES: ProjectStage[] = [
  'Initial Discussion',
  'Requirement Identified',
  'Technical Discussion',
  'POC Required',
  'RFQ Required',
  'Commercial Discussion',
  'Purchase Approval',
  'Order Expected',
  'Future Opportunity',
];

export const TIMELINES: Timeline[] = [
  'Immediate',
  '< 3 Months',
  '3-6 Months',
  '6-12 Months',
  '> 12 Months',
  'Not Defined',
];

export const PRIORITIES: Priority[] = ['HOT', 'WARM', 'COLD'];

export const PRIORITY_META: Record<
  Priority,
  { label: string; blurb: string; text: string; bg: string; border: string; dot: string }
> = {
  HOT: {
    label: 'HOT',
    blurb: 'Immediate requirement / active project / RFQ / POC',
    text: 'text-hot-500',
    bg: 'bg-hot-500/12',
    border: 'border-hot-500/45',
    dot: 'bg-hot-500',
  },
  WARM: {
    label: 'WARM',
    blurb: 'Genuine interest with defined future requirement',
    text: 'text-warm-500',
    bg: 'bg-warm-500/12',
    border: 'border-warm-500/45',
    dot: 'bg-warm-500',
  },
  COLD: {
    label: 'COLD',
    blurb: 'General enquiry / information / future possibility',
    text: 'text-cold-500',
    bg: 'bg-cold-500/12',
    border: 'border-cold-500/45',
    dot: 'bg-cold-500',
  },
};

export const NEXT_ACTIONS: NextAction[] = [
  'Send Company Profile',
  'Send Technical Datasheet',
  'Arrange Technical Meeting',
  'Arrange POC',
  'Send Quotation',
  'Schedule Plant Visit',
  'Management Discussion',
  'Follow-up Call',
  'Send Email',
];

export const LEAD_STATUSES: { slug: LeadStatusSlug; name: string }[] = [
  { slug: 'new', name: 'New' },
  { slug: 'contacted', name: 'Contacted' },
  { slug: 'technical_discussion', name: 'Technical Discussion' },
  { slug: 'poc', name: 'POC' },
  { slug: 'rfq', name: 'RFQ' },
  { slug: 'quotation', name: 'Quotation' },
  { slug: 'negotiation', name: 'Negotiation' },
  { slug: 'won', name: 'Won' },
  { slug: 'lost', name: 'Lost' },
  { slug: 'future_opportunity', name: 'Future Opportunity' },
];

/** Ordered funnel — Won/Lost/Future sit outside the progression. */
export const FUNNEL_ORDER: LeadStatusSlug[] = [
  'new',
  'contacted',
  'technical_discussion',
  'poc',
  'rfq',
  'quotation',
  'negotiation',
  'won',
];

export const LEAD_SOURCES: { slug: LeadSourceSlug; name: string }[] = [
  { slug: 'booth_staff', name: 'Booth Staff' },
  { slug: 'visitor_qr', name: 'Visitor QR' },
  { slug: 'business_card', name: 'Business Card' },
  { slug: 'exhibition_badge', name: 'Exhibition Badge' },
  { slug: 'website', name: 'Website' },
  { slug: 'referral', name: 'Referral' },
  { slug: 'other', name: 'Other' },
];

export const OWNER_TYPES = [
  'Salesperson',
  'Product Manager',
  'Application Engineer',
  'Business Development',
  'Management',
] as const;

export const FOLLOW_UP_OUTCOMES = [
  { slug: 'completed', name: 'Completed' },
  { slug: 'rescheduled', name: 'Rescheduled' },
  { slug: 'no_response', name: 'No Response' },
  { slug: 'not_interested', name: 'Not Interested' },
] as const;

export const CONSENT_TEXT =
  'I agree to be contacted by TEAL regarding the products, services and solutions discussed during the exhibition.';

export const COUNTRIES = [
  'India',
  'United States',
  'Germany',
  'China',
  'Japan',
  'South Korea',
  'Taiwan',
  'Singapore',
  'Malaysia',
  'Thailand',
  'Vietnam',
  'United Kingdom',
  'France',
  'Italy',
  'Switzerland',
  'Netherlands',
  'Israel',
  'UAE',
  'Other',
];

export function statusLabel(slug: string): string {
  return LEAD_STATUSES.find((s) => s.slug === slug)?.name ?? slug;
}

export function sourceLabel(slug: string): string {
  return LEAD_SOURCES.find((s) => s.slug === slug)?.name ?? slug;
}
