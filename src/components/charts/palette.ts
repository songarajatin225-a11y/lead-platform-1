/**
 * Chart palette.
 *
 * These are not eyeballed. Every set below was run through the data-viz
 * validator against this app's chart surface (ink-850, #0F1724) and passes the
 * lightness band, chroma floor, CVD separation, normal-vision floor and
 * contrast checks. Changing a hex here means re-running that validation.
 *
 * Two rules the charts in this folder follow:
 *   - Single-measure charts (leads by industry, by product, by salesperson,
 *     the funnel) use ONE colour. Colouring a single series by category encodes
 *     nothing and just spends hues.
 *   - Only charts where identity matters (priority split, follow-up state) get
 *     multiple hues, and those always ship a legend plus direct labels, so
 *     identity never rests on colour alone.
 */

/** Validated categorical order, dark-surface steps. Used when a chart genuinely
 *  needs series identity. Assign in order — never cycle, never generate. */
export const CATEGORICAL = [
  '#3987e5', // blue
  '#d95926', // orange
  '#199e70', // aqua
  '#c98500', // yellow
  '#d55181', // magenta
  '#008300', // green
  '#9085e9', // violet
  '#e66767', // red
] as const;

/** The single hue used for magnitude-only charts. */
export const SINGLE = '#3987e5';

/** Brand accent, reserved for "today"/highlight marks rather than series fill. */
export const ACCENT = '#00c2b8';

/**
 * Priority fills. Deliberately different values from the PRIORITY_META badge
 * colours in constants.ts: those are text/border colours judged on WCAG text
 * contrast, these are area fills judged on the chart lightness band.
 *
 * The amber↔red pair sits in the 6–8 CVD warn band, which is permitted only
 * with secondary encoding — every chart using these renders a legend and a
 * direct value label, so the pair is never distinguished by colour alone.
 */
export const PRIORITY_FILL: Record<string, string> = {
  HOT: '#e34948',
  WARM: '#c98500',
  COLD: '#3987e5',
  Hot: '#e34948',
  Warm: '#c98500',
  Cold: '#3987e5',
};

/** Follow-up urgency. "None set" is intentionally low-chroma — it is an
 *  absence, not a category competing for attention. */
export const FOLLOWUP_FILL: Record<string, string> = {
  Overdue: '#e34948',
  'Due today': '#c98500',
  Upcoming: '#3987e5',
  'None set': '#3d5069',
};

/* Chart chrome — recessive by design, so the marks carry the eye. */
export const GRID = '#1e2b3d';
export const AXIS_TEXT = '#8fa3bc';
export const SURFACE = '#0f1724';
export const TOOLTIP_BG = '#16202f';
export const TOOLTIP_BORDER = '#2b3a50';
