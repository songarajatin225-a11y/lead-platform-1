'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function Pagination({
  page,
  pageSize,
  total,
}: {
  page: number;
  pageSize: number;
  total: number;
}) {
  const pathname = usePathname();
  const params = useSearchParams();

  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;

  const href = (p: number) => {
    const next = new URLSearchParams(params.toString());
    next.set('page', String(p));
    return `${pathname}?${next.toString()}`;
  };

  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  return (
    <nav className="mt-4 flex items-center justify-between gap-3 no-print" aria-label="Pagination">
      <p className="text-xs text-mist-500">
        {first.toLocaleString('en-IN')}–{last.toLocaleString('en-IN')} of{' '}
        {total.toLocaleString('en-IN')}
      </p>

      <div className="flex items-center gap-2">
        <PageLink href={href(page - 1)} disabled={page <= 1} label="Previous">
          <ChevronLeft className="size-4" aria-hidden />
        </PageLink>
        <span className="text-xs tabular-nums text-mist-500">
          {page} / {pages}
        </span>
        <PageLink href={href(page + 1)} disabled={page >= pages} label="Next">
          <ChevronRight className="size-4" aria-hidden />
        </PageLink>
      </div>
    </nav>
  );
}

function PageLink({
  href,
  disabled,
  label,
  children,
}: {
  href: string;
  disabled: boolean;
  label: string;
  children: React.ReactNode;
}) {
  const className =
    'flex size-10 items-center justify-center rounded-lg border border-ink-600 bg-ink-850 text-mist-300';

  if (disabled) {
    return (
      <span className={`${className} opacity-40`} aria-disabled>
        {children}
        <span className="sr-only">{label}</span>
      </span>
    );
  }

  return (
    <Link href={href} className={className}>
      {children}
      <span className="sr-only">{label}</span>
    </Link>
  );
}
