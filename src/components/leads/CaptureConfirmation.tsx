'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CalendarPlus, CheckCircle2, CloudOff, Eye, PlusCircle } from 'lucide-react';
import { getSupabase } from '@/lib/supabase/client';
import { useSync } from '@/components/offline/SyncProvider';
import { Button } from '@/components/ui/form';
import { Field, PriorityBadge, ScoreDial } from '@/components/ui/display';
import type { Priority } from '@/lib/database.types';

interface CaptureSummary {
  client_uuid: string;
  full_name: string;
  company_name: string;
  score: number;
  priority: Priority;
  owner: string;
  next_action: string | null;
}

export function CaptureConfirmation() {
  const router = useRouter();
  const { online, pending } = useSync();

  const [summary, setSummary] = useState<CaptureSummary | null>(null);
  const [leadCode, setLeadCode] = useState<string | null>(null);
  const [leadId, setLeadId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem('teal.last_capture');
      if (raw) setSummary(JSON.parse(raw) as CaptureSummary);
    } catch {
      /* nothing to show */
    }
  }, []);

  // The lead code is assigned by the database, so it only exists once the row
  // has synced. Poll briefly rather than blocking the confirmation screen.
  useEffect(() => {
    if (!summary || !online || leadCode) return;

    let cancelled = false;
    let attempts = 0;

    const poll = async () => {
      attempts += 1;
      try {
        const { data } = await getSupabase()
          .from('leads')
          .select('id, lead_code')
          .eq('client_uuid', summary.client_uuid)
          .maybeSingle();

        if (!cancelled && data) {
          setLeadCode(data.lead_code);
          setLeadId(data.id);
          return;
        }
      } catch {
        /* offline mid-poll — the badge already tells the user */
      }
      if (!cancelled && attempts < 8) setTimeout(poll, 1500);
    };

    void poll();
    return () => {
      cancelled = true;
    };
  }, [summary, online, leadCode]);

  if (!summary) {
    return (
      <div className="py-16 text-center">
        <p className="text-sm text-mist-500">No recent capture to show.</p>
        <Link href="/leads/new/" className="mt-3 inline-block text-sm font-medium text-beam-300">
          Capture a lead
        </Link>
      </div>
    );
  }

  return (
    <div className="py-4">
      <div className="flex flex-col items-center text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-ok-500/12">
          <CheckCircle2 className="size-9 text-ok-500" aria-hidden />
        </span>
        <h1 className="mt-4 text-xl font-semibold tracking-tight text-mist-100">
          Lead Successfully Captured
        </h1>

        {leadCode ? (
          <p className="mt-1.5 font-mono text-sm tracking-wider text-beam-300">{leadCode}</p>
        ) : (
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-warm-500">
            <CloudOff className="size-3.5" aria-hidden />
            {online
              ? 'Assigning lead ID…'
              : `Saved on this device — ID assigned when ${pending > 1 ? `${pending} leads sync` : 'it syncs'}`}
          </p>
        )}
      </div>

      <div className="mt-6 rounded-[var(--radius-card)] border border-ink-700 bg-ink-850/80 p-4">
        <div className="flex items-center gap-4">
          <ScoreDial score={summary.score} size={72} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold text-mist-100">{summary.full_name}</p>
            <p className="truncate text-sm text-mist-500">{summary.company_name}</p>
            <div className="mt-2">
              <PriorityBadge priority={summary.priority} />
            </div>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-ink-700 pt-4">
          <Field label="Assigned Owner" value={summary.owner} />
          <Field label="Next Action" value={summary.next_action} />
        </dl>
      </div>

      <div className="mt-5 space-y-2">
        {/* Primary action is capturing the next lead: at a booth this screen is
            passed through dozens of times a day and almost never dwelt on. */}
        <Button
          size="lg"
          className="w-full"
          onClick={() => {
            router.push('/leads/new/');
          }}
        >
          <PlusCircle className="size-5" aria-hidden />
          Capture Another Lead
        </Button>

        <div className="grid grid-cols-2 gap-2">
          <Link
            href={leadId ? `/leads/detail/?id=${leadId}` : '/leads/'}
            className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-ink-600 bg-ink-800 text-sm font-medium text-mist-100"
          >
            <Eye className="size-4" aria-hidden />
            View Lead
          </Link>
          <Link
            href={leadId ? `/leads/detail/?id=${leadId}#follow-up` : '/follow-ups/'}
            className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-ink-600 bg-ink-800 text-sm font-medium text-mist-100"
          >
            <CalendarPlus className="size-4" aria-hidden />
            Add Follow-up
          </Link>
        </div>
      </div>
    </div>
  );
}
