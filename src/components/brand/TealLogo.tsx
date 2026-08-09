import Image from 'next/image';

/**
 * Single point of truth for TEAL brand marks.
 *
 * Both files under /public/brand are placeholders. Dropping the official
 * artwork in at the same paths re-brands every surface — login, header,
 * dashboard, capture form, confirmation, reports, mobile nav and settings —
 * with no code change.
 */

export function TealLogo({
  className = '',
  width = 132,
  height = 35,
  priority = false,
}: {
  className?: string;
  width?: number;
  height?: number;
  priority?: boolean;
}) {
  return (
    <Image
      src="/brand/teal-logo.svg"
      alt="TEAL — Titan Engineering & Automation Limited"
      width={width}
      height={height}
      priority={priority}
      className={`text-mist-100 ${className}`}
    />
  );
}

export function TealMark({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <Image
      src="/brand/teal-mark.svg"
      alt="TEAL"
      width={size}
      height={size}
      className={`rounded-[22%] ${className}`}
    />
  );
}

/** Logo plus product wordmark, used on the login screen and app header. */
export function TealLockup({
  stacked = false,
  showSubtitle = true,
}: {
  stacked?: boolean;
  showSubtitle?: boolean;
}) {
  if (stacked) {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <TealLogo width={168} height={45} priority />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-mist-100">
            TEAL <span className="text-beam-400">LeadConnect</span>
          </h1>
          {showSubtitle && (
            <p className="mt-1 text-sm text-mist-500">Exhibition Lead Management Platform</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <TealLogo width={104} height={28} priority />
      <span className="hidden h-6 w-px bg-ink-700 sm:block" aria-hidden />
      <span className="hidden text-sm font-semibold tracking-tight text-mist-300 sm:block">
        LeadConnect
      </span>
    </div>
  );
}
