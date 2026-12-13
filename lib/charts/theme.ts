// Chart colors read from the theme tokens in app/globals.css, so charts follow
// the light and dark themes instead of always using dark theme values.
const token = (name: string, alpha?: number) =>
  alpha === undefined ? `rgb(var(--${name}))` : `rgb(var(--${name}) / ${alpha})`;

export const chartColors = {
  revenue: token("forge"),
  spend: token("cyan"),
  roas: token("forge"),
  marker: token("forge", 0.5),
  grid: token("text", 0.08),
  axis: token("text-dim"),
} as const;

export const chartAxisTick = { fontSize: 11, fill: chartColors.axis } as const;

export const chartTooltip = {
  contentStyle: {
    background: token("surface"),
    border: `1px solid ${token("border")}`,
    borderRadius: 12,
    fontSize: 12,
    color: token("text"),
  },
  labelStyle: { color: token("text-dim") },
  cursor: { stroke: token("border") },
} as const;
