"use client";

import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import type { DayMetric } from "@/lib/demo";
import { formatAxisMoney } from "@/lib/utils/format";
import { chartAxisTick, chartColors, chartTooltip } from "@/lib/charts/theme";

export function PerformanceChart({ data, summary, labels }: { data: DayMetric[]; summary: string; labels: { revenue: string; spend: string } }) {
  return (
    <figure className="h-72 w-full">
      <figcaption className="sr-only">{summary}</figcaption>
      {/* Charts read left to right; in a right to left page the axis labels would flip onto the plot. */}
      <div dir="ltr" className="h-full w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <defs>
            <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={chartColors.revenue} stopOpacity={0.5} />
              <stop offset="100%" stopColor={chartColors.revenue} stopOpacity={0} />
            </linearGradient>
            <linearGradient id="spd" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={chartColors.spend} stopOpacity={0.35} />
              <stop offset="100%" stopColor={chartColors.spend} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
          <XAxis dataKey="date" tick={chartAxisTick} tickFormatter={(d) => String(d).slice(5)} minTickGap={28} />
          <YAxis tick={chartAxisTick} tickFormatter={(v) => formatAxisMoney(Number(v))} />
          <Tooltip {...chartTooltip} />
          <Area type="monotone" dataKey="revenue" stroke={chartColors.revenue} strokeWidth={2} fill="url(#rev)" name={labels.revenue} />
          <Area type="monotone" dataKey="spend" stroke={chartColors.spend} strokeWidth={2} fill="url(#spd)" name={labels.spend} />
        </AreaChart>
      </ResponsiveContainer>
      </div>
    </figure>
  );
}
