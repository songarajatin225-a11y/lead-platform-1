'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  CalendarClock,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  Package,
  PlusCircle,
  Presentation,
  ScrollText,
  Settings,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import type { ExhibitionRow, RoleKey } from '@/lib/database.types';

import { TealLockup, TealMark } from '@/components/brand/TealLogo';
import { SyncBadge } from '@/components/offline/SyncBadge';
import { ExhibitionSelector } from './ExhibitionSelector';
import { useSession, type SessionUser } from '@/lib/client/session';
import { ExhibitionModeToggle } from './ExhibitionModeToggle';

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: RoleKey[];
}

const NAV: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'sales', 'management'] },
  { href: '/leads', label: 'Leads', icon: UsersRound, roles: ['admin', 'sales', 'management'] },
  { href: '/follow-ups', label: 'Follow-ups', icon: CalendarClock, roles: ['admin', 'sales', 'management'] },
  { href: '/reports', label: 'Reports', icon: BarChart3, roles: ['admin', 'management'] },
  { href: '/exhibitions', label: 'Exhibitions', icon: Presentation, roles: ['admin'] },
  { href: '/users', label: 'Users', icon: Users, roles: ['admin'] },
  { href: '/products', label: 'Products', icon: Package, roles: ['admin'] },
  { href: '/audit', label: 'Audit Log', icon: ScrollText, roles: ['admin'] },
  { href: '/settings', label: 'Settings', icon: Settings, roles: ['admin'] },
];

function useIsActive() {
  const pathname = usePathname();
  return (href: string) => pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({
  user,
  exhibitions,
  selectedExhibition,
  onSelectExhibition,
  children,
}: {
  user: SessionUser;
  exhibitions: ExhibitionRow[];
  selectedExhibition: ExhibitionRow | null;
  onSelectExhibition: (id: string) => void;
  children: ReactNode;
}) {
  const isActive = useIsActive();
  const { signOut } = useSession();
  const [moreOpen, setMoreOpen] = useState(false);

  const visibleNav = NAV.filter((item) => item.roles.includes(user.role));
  // Bottom bar carries the four highest-frequency destinations; everything
  // else lives behind "More" so the booth flow stays one tap deep.
  const moreNav = visibleNav.filter(
    (item) => !['/dashboard', '/leads', '/follow-ups'].includes(item.href),
  );

  return (
    <div className="grid-backdrop relative min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      {/* ---------------- desktop sidebar ---------------- */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-ink-700 bg-ink-900/80 lg:flex no-print">
        <div className="flex h-16 items-center border-b border-ink-700 px-5">
          <Link href="/dashboard" className="flex items-center">
            <TealLockup />
          </Link>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
          {visibleNav.map(({ href, label, icon: Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-beam-400/12 text-beam-300'
                    : 'text-mist-500 hover:bg-ink-800 hover:text-mist-100'
                }`}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-ink-700 p-3">
          <Link
            href="/leads/new"
            className="mb-3 flex min-h-11 items-center justify-center gap-2 rounded-lg bg-beam-500 px-4 text-sm font-semibold text-ink-950 transition-colors hover:bg-beam-400"
          >
            <PlusCircle className="size-4" aria-hidden />
            New Lead
          </Link>
          <UserCard user={user} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        {/* ---------------- top bar ---------------- */}
        <header className="sticky top-0 z-30 border-b border-ink-700 bg-ink-950/90 backdrop-blur safe-top no-print">
          <div className="flex h-14 items-center gap-3 px-3 sm:h-16 sm:px-5">
            <Link href="/dashboard" className="lg:hidden">
              <TealMark size={30} />
            </Link>

            <div className="min-w-0 flex-1">
              <ExhibitionSelector
                exhibitions={exhibitions}
                selected={selectedExhibition}
                onSelect={onSelectExhibition}
              />
            </div>

            <SyncBadge compact />
            <ExhibitionModeToggle />

            <div className="hidden lg:block">
              <button
                type="button"
                onClick={() => void signOut()}
                title="Sign out"
                className="flex size-9 items-center justify-center rounded-lg text-mist-500 transition-colors hover:bg-ink-800 hover:text-mist-100"
              >
                <LogOut className="size-4" aria-hidden />
                <span className="sr-only">Sign out</span>
              </button>
            </div>
          </div>
        </header>

        {/* ---------------- page body ---------------- */}
        <main className="relative z-10 flex-1 px-3 pt-4 pb-28 sm:px-5 lg:pb-8">{children}</main>
      </div>

      {/* ---------------- mobile bottom nav ---------------- */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-700 bg-ink-900/95 backdrop-blur safe-bottom lg:hidden no-print">
        <div className="grid grid-cols-5">
          <BottomLink href="/dashboard" label="Home" icon={LayoutDashboard} active={isActive('/dashboard')} />
          <BottomLink href="/leads" label="Leads" icon={UsersRound} active={isActive('/leads')} />

          {/* Centre slot: the primary action, raised and oversized because it
              is the only control most booth staff touch all day. */}
          <Link
            href="/leads/new"
            className="flex flex-col items-center justify-center gap-1 py-2"
            aria-label="Capture new lead"
          >
            <span className="-mt-5 flex size-12 items-center justify-center rounded-full bg-beam-500 text-ink-950 shadow-lg shadow-beam-500/25">
              <PlusCircle className="size-6" aria-hidden />
            </span>
            <span className="text-[10px] font-semibold text-beam-300">New Lead</span>
          </Link>

          <BottomLink
            href="/follow-ups"
            label="Follow-ups"
            icon={CalendarClock}
            active={isActive('/follow-ups')}
          />

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex flex-col items-center justify-center gap-1 py-2.5 text-mist-500"
          >
            <MoreHorizontal className="size-5" aria-hidden />
            <span className="text-[10px] font-medium">More</span>
          </button>
        </div>
      </nav>

      {moreOpen && (
        <MoreSheet
          user={user}
          items={moreNav}
          onClose={() => setMoreOpen(false)}
          onSignOut={() => void signOut()}
        />
      )}
    </div>
  );
}

function BottomLink({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`flex flex-col items-center justify-center gap-1 py-2.5 ${
        active ? 'text-beam-300' : 'text-mist-500'
      }`}
    >
      <Icon className="size-5" aria-hidden />
      <span className="text-[10px] font-medium">{label}</span>
    </Link>
  );
}

function UserCard({ user }: { user: SessionUser }) {
  const roleLabel =
    user.role === 'admin' ? 'Administrator' : user.role === 'management' ? 'Management' : 'Sales / Booth';

  return (
    <div className="flex items-center gap-3 rounded-lg border border-ink-700 bg-ink-850 p-2.5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-beam-400/15 text-xs font-semibold text-beam-300">
        {user.fullName
          .split(' ')
          .map((p: string) => p[0])
          .slice(0, 2)
          .join('')
          .toUpperCase()}
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-mist-100">{user.fullName}</p>
        <p className="truncate text-[11px] text-mist-500">{roleLabel}</p>
      </div>
    </div>
  );
}

function MoreSheet({
  user,
  items,
  onClose,
  onSignOut,
}: {
  user: SessionUser;
  items: NavItem[];
  onClose: () => void;
  onSignOut: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="More">
      <button
        type="button"
        className="absolute inset-0 bg-ink-950/70 backdrop-blur-sm"
        onClick={onClose}
        aria-label="Close menu"
      />
      <div className="absolute inset-x-0 bottom-0 rounded-t-2xl border-t border-ink-700 bg-ink-900 p-4 safe-bottom">
        <div className="mb-3 flex items-center justify-between">
          <UserCard user={user} />
          <button
            type="button"
            onClick={onClose}
            className="flex size-9 items-center justify-center rounded-lg text-mist-500"
          >
            <X className="size-5" aria-hidden />
            <span className="sr-only">Close</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {items.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={onClose}
              className="flex min-h-13 items-center gap-3 rounded-lg border border-ink-700 bg-ink-850 px-3 text-sm font-medium text-mist-100"
            >
              <Icon className="size-4 shrink-0 text-beam-400" aria-hidden />
              {label}
            </Link>
          ))}
        </div>

        <div className="mt-3">
          <button
            type="button"
            onClick={onSignOut}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-ink-700 text-sm font-medium text-mist-500"
          >
            <LogOut className="size-4" aria-hidden />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
