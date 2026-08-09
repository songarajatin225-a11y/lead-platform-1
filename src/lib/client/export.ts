'use client';

import { sourceLabel, statusLabel } from '@/lib/constants';
import { queryLeads, type LeadFilters, type LeadWithRelations } from './queries';
import { logExport } from './mutations';

/**
 * Lead export, run in the browser.
 *
 * On a static host there is no server route to build the file, so it is
 * assembled here. The row set is still whatever RLS returns for the signed-in
 * user, so an export can never contain more than that person could already
 * read on screen.
 *
 * ExcelJS is ~700KB, which has no business sitting in the initial bundle for
 * a booth phone that will never tap Export. It is loaded on demand at the
 * moment the button is pressed.
 */

const COLUMNS: { header: string; key: string; width: number }[] = [
  { header: 'Lead ID', key: 'lead_code', width: 20 },
  { header: 'Name', key: 'full_name', width: 24 },
  { header: 'Company', key: 'company_name', width: 30 },
  { header: 'Email', key: 'email', width: 30 },
  { header: 'Phone', key: 'mobile', width: 18 },
  { header: 'Designation', key: 'designation', width: 22 },
  { header: 'Industry', key: 'industry', width: 20 },
  { header: 'Product Interest', key: 'products', width: 40 },
  { header: 'Requirement', key: 'requirement', width: 40 },
  { header: 'Project Stage', key: 'project_stage', width: 22 },
  { header: 'Timeline', key: 'timeline', width: 16 },
  { header: 'Priority', key: 'priority', width: 10 },
  { header: 'Lead Score', key: 'lead_score', width: 12 },
  { header: 'Owner', key: 'owner', width: 22 },
  { header: 'Notes', key: 'notes', width: 50 },
  { header: 'Follow-up Date', key: 'next_follow_up_date', width: 16 },
  { header: 'Status', key: 'status', width: 20 },
  { header: 'Source', key: 'source', width: 18 },
  { header: 'Created Date', key: 'created_at', width: 20 },
];

type Row = Record<string, string | number>;

function toRows(leads: LeadWithRelations[]): Row[] {
  return leads.map((lead) => ({
    lead_code: lead.lead_code,
    full_name: lead.full_name,
    company_name: lead.company_name,
    email: lead.email ?? '',
    mobile: lead.mobile ?? '',
    designation: lead.designation ?? '',
    industry: lead.industries?.name ?? '',
    products:
      lead.lead_products
        ?.map((lp) => lp.products?.name)
        .filter(Boolean)
        .join('; ') ?? '',
    requirement: [lead.requirement_types?.join('; '), lead.requirement_description]
      .filter(Boolean)
      .join(' — '),
    project_stage: lead.project_stage ?? '',
    timeline: lead.timeline ?? '',
    priority: lead.priority,
    lead_score: lead.lead_score,
    owner: lead.users?.full_name ?? '',
    notes: lead.notes ?? '',
    next_follow_up_date: lead.next_follow_up_date ?? '',
    status: statusLabel(lead.status),
    source: sourceLabel(lead.source),
    created_at: new Date(lead.created_at).toISOString().slice(0, 16).replace('T', ' '),
  }));
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoking immediately can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function toCsv(rows: Row[]): string {
  const escape = (v: string | number) => {
    const s = String(v ?? '');
    // Quote anything containing a delimiter, quote or newline, and double
    // inner quotes. Notes routinely contain commas and line breaks.
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  const header = COLUMNS.map((c) => escape(c.header)).join(',');
  const body = rows.map((r) => COLUMNS.map((c) => escape(r[c.key] ?? '')).join(','));

  // BOM so Excel reads UTF-8 correctly — company names carry accented
  // characters and notes contain the ₹ symbol.
  return `﻿${[header, ...body].join('\r\n')}`;
}

export async function exportLeads(
  filters: LeadFilters,
  format: 'csv' | 'xlsx',
): Promise<{ ok: true; rows: number } | { ok: false; error: string }> {
  try {
    // Bounded deliberately: a runaway query on venue wifi is worse than a
    // truncated file, and 10k covers any single exhibition comfortably.
    const { leads } = await queryLeads(filters, { limit: 10_000 });
    const rows = toRows(leads);

    if (rows.length === 0) return { ok: false, error: 'No leads match the current filters.' };

    const stamp = new Date().toISOString().slice(0, 10);

    if (format === 'csv') {
      download(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }), `TEAL-Leads-${stamp}.csv`);
    } else {
      const ExcelJS = (await import('exceljs')).default;

      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'TEAL LeadConnect';
      workbook.created = new Date();

      const sheet = workbook.addWorksheet('Leads', { views: [{ state: 'frozen', ySplit: 1 }] });
      sheet.columns = COLUMNS;
      sheet.addRows(rows);

      const header = sheet.getRow(1);
      header.font = { bold: true, color: { argb: 'FFE6EDF5' } };
      header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B1220' } };
      header.alignment = { vertical: 'middle' };
      header.height = 20;
      sheet.autoFilter = { from: 'A1', to: { row: 1, column: COLUMNS.length } };

      const buffer = await workbook.xlsx.writeBuffer();
      download(
        new Blob([buffer], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }),
        `TEAL-Leads-${stamp}.xlsx`,
      );
    }

    await logExport(rows.length, format);
    return { ok: true, rows: rows.length };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Export failed.' };
  }
}
