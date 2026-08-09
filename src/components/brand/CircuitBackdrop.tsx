/**
 * Decorative backdrop for the login / landing screen.
 *
 * Deliberately restrained: PCB traces, a wafer notch circle, a laser beam
 * axis and an automation motion path — enough to read as precision
 * engineering without becoming illustration. Purely presentational, hidden
 * from assistive tech, and static (no animation) so it costs nothing on a
 * mid-range Android phone.
 */
export function CircuitBackdrop({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`pointer-events-none absolute inset-0 size-full ${className}`}
      viewBox="0 0 800 800"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
      focusable="false"
    >
      <defs>
        <linearGradient id="beamFade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#00C2B8" stopOpacity="0" />
          <stop offset="50%" stopColor="#00C2B8" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#00C2B8" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="waferGlow" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#00C2B8" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#00C2B8" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* PCB traces */}
      <g stroke="#1E2B3D" strokeWidth="1.5" fill="none">
        <path d="M-20 140 H180 L220 180 H420 L460 140 H840" />
        <path d="M-20 300 H120 L160 260 H360 L400 300 H620 L660 340 H840" />
        <path d="M-20 620 H240 L280 580 H520 L560 620 H840" />
        <path d="M120 -20 V120 L160 160 V360 L120 400 V820" />
        <path d="M640 -20 V200 L600 240 V520 L640 560 V820" />
      </g>

      {/* via pads */}
      <g fill="#243449">
        {[
          [180, 140],
          [420, 180],
          [160, 260],
          [400, 300],
          [660, 340],
          [280, 580],
          [560, 620],
          [120, 400],
          [600, 240],
        ].map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="4" />
        ))}
      </g>

      {/* wafer + notch */}
      <circle cx="620" cy="640" r="150" fill="url(#waferGlow)" />
      <circle cx="620" cy="640" r="150" fill="none" stroke="#1E2B3D" strokeWidth="1.5" />
      <circle cx="620" cy="640" r="110" fill="none" stroke="#16202F" strokeWidth="1" />
      <path d="M604 492 L620 512 L636 492" fill="none" stroke="#1E2B3D" strokeWidth="1.5" />

      {/* laser beam axis + focal point */}
      <path d="M0 452 H800" stroke="url(#beamFade)" strokeWidth="1.5" />
      <circle cx="400" cy="452" r="3" fill="#00C2B8" opacity="0.7" />
      <circle cx="400" cy="452" r="12" fill="none" stroke="#00C2B8" strokeWidth="1" opacity="0.25" />

      {/* automation motion path */}
      <path
        d="M150 720 Q 300 660 420 720 T 700 700"
        fill="none"
        stroke="#1E2B3D"
        strokeWidth="1.5"
        strokeDasharray="6 8"
      />
    </svg>
  );
}
