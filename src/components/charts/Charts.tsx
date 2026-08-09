'use client';

import { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  LabelList,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Table2 } from 'lucide-react';
import {
  AXIS_TEXT,
  FOLLOWUP_FILL,
  GRID,
  PRIORITY_FILL,
  SINGLE,
  TOOLTIP_BG,
  TOOLTIP_BORDER,
} from './palette';

export interface Datum {
  label: string;
  value: number;
}

/* ------------------------------------------------------------------ *
 * Shared chrome
 * ------------------------------------------------------------------ */

/**
 * Every chart is wrapped in this. It supplies the title, and a table view —
 * required so the data is reachable without relying on colour or on reading a
 * plot, and useful on a phone where a 10-category bar chart is cramped.
 */
export function ChartCard({
  title,
  subtitle,
  data,
  valueLabel = 'Leads',
  children,
  height = 220,
}: {
  title: string;
  subtitle?: string;
  data: Datum[];
  valueLabel?: string;
  children: React.ReactNode;
  height?: number;
}) {
  const [showTable, setShowTable] = useState(false);
  const empty = data.length === 0 || data.every((d) => d.value === 0);

  return (
    <section className="print-plain rounded-[var(--radius-card)] border border-ink-700 bg-ink-850/80 p-4">
      <header className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-mist-100">{title}</h3>
          {subtitle && <p className="mt-0.5 text-[11px] text-mist-500">{subtitle}</p>}
        </div>
        {!empty && (
          <button
            type="button"
            onClick={() => setShowTable((v) => !v)}
            aria-pressed={showTable}
            title={showTable ? 'Show chart' : 'Show data table'}
            className={`flex size-8 shrink-0 items-center justify-center rounded-lg border no-print ${
              showTable
                ? 'border-beam-400/50 bg-beam-400/10 text-beam-300'
                : 'border-ink-600 text-mist-500'
            }`}
          >
            <Table2 className="size-3.5" aria-hidden />
            <span className="sr-only">Toggle data table</span>
          </button>
        )}
      </header>

      {empty ? (
        <p className="py-10 text-center text-xs text-ink-500">No data for this selection</p>
      ) : showTable ? (
        <DataTable data={data} valueLabel={valueLabel} />
      ) : (
        <div style={{ height }}>{children}</div>
      )}
    </section>
  );
}

function DataTable({ data, valueLabel }: { data: Datum[]; valueLabel: string }) {
  return (
    <div className="max-h-56 overflow-y-auto">
      <table className="w-full text-left text-xs">
        <thead className="sticky top-0 bg-ink-850 text-mist-500">
          <tr>
            <th className="py-1.5 font-medium">Category</th>
            <th className="py-1.5 text-right font-medium">{valueLabel}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-700">
          {data.map((d) => (
            <tr key={d.label}>
              <td className="py-1.5 text-mist-300">{d.label}</td>
              <td className="py-1.5 text-right tabular-nums text-mist-100">{d.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const tooltipStyle = {
  backgroundColor: TOOLTIP_BG,
  border: `1px solid ${TOOLTIP_BORDER}`,
  borderRadius: 10,
  fontSize: 12,
  color: '#e6edf5',
} as const;

/* ------------------------------------------------------------------ *
 * Forms
 * ------------------------------------------------------------------ */

/** Leads captured over time. One series, so one colour and no legend — the
 *  title names it. */
export function TrendChart({ data }: { data: Datum[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
        <defs>
          <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={SINGLE} stopOpacity={0.35} />
            <stop offset="100%" stopColor={SINGLE} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <XAxis
          dataKey="label"
          tick={{ fill: AXIS_TEXT, fontSize: 11 }}
          axisLine={{ stroke: GRID }}
          tickLine={false}
        />
        <YAxis
          tick={{ fill: AXIS_TEXT, fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          allowDecimals={false}
        />
        <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: GRID }} />
        <Area
          type="monotone"
          dataKey="value"
          name="Leads"
          stroke={SINGLE}
          strokeWidth={2}
          fill="url(#trendFill)"
          dot={{ r: 3, fill: SINGLE, strokeWidth: 0 }}
          activeDot={{ r: 5, stroke: TOOLTIP_BG, strokeWidth: 2 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/**
 * Horizontal bars for a single measure across categories — industry, product,
 * salesperson, funnel stage. Long category names read far better on the y-axis
 * than rotated under an x-axis, which is why these are horizontal.
 */
export function CategoryBars({
  data,
  color = SINGLE,
  colorMap,
}: {
  data: Datum[];
  color?: string;
  colorMap?: Record<string, string>;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout="vertical" margin={{ top: 2, right: 34, bottom: 2, left: 4 }}>
        <XAxis type="number" hide allowDecimals={false} />
        <YAxis
          type="category"
          dataKey="label"
          width={112}
          tick={{ fill: AXIS_TEXT, fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
        <Bar dataKey="value" name="Leads" radius={[0, 4, 4, 0]} barSize={14}>
          {data.map((d) => (
            <Cell key={d.label} fill={colorMap?.[d.label] ?? color} />
          ))}
          {/* Direct labels: the value is the point of the chart, and they also
              serve as the secondary encoding the palette rules require. */}
          <LabelList
            dataKey="value"
            position="right"
            fill={AXIS_TEXT}
            fontSize={11}
            offset={6}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Hot / Warm / Cold split. Identity matters here, so it carries both a legend
 *  and direct labels. */
export function PriorityDonut({ data }: { data: Datum[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="label"
          innerRadius="52%"
          outerRadius="80%"
          paddingAngle={2}
          stroke={TOOLTIP_BG}
          strokeWidth={2}
          label={({ name, value }: { name?: string; value?: number }) =>
            total > 0 && value ? `${name} ${Math.round((value / total) * 100)}%` : ''
          }
          labelLine={false}
          fontSize={11}
        >
          {data.map((d) => (
            <Cell key={d.label} fill={PRIORITY_FILL[d.label] ?? SINGLE} />
          ))}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} />
        <Legend
          verticalAlign="bottom"
          height={24}
          formatter={(value) => <span style={{ color: AXIS_TEXT, fontSize: 11 }}>{value}</span>}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}

/** Follow-up urgency. Bars rather than a donut: four states, and the ordering
 *  (overdue → none) carries meaning a pie would scramble. */
export function FollowUpBars({ data }: { data: Datum[] }) {
  return <CategoryBars data={data} colorMap={FOLLOWUP_FILL} />;
}
