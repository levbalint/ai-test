/**
 * Chart colors (light mode). Categorical slots 1–3 in their validated order, the blue/red
 * diverging pair and the chart chrome, from the data-viz reference palette.
 */
export const chartColors = {
  current: '#257de0',
  target: '#f47230',
  after: '#00b894',
  under: '#257de0',
  over: '#ec4647',
  text: '#191919',
  textSecondary: '#666666',
  grid: '#e7e7e7',
  axis: '#c2c2c2',
} as const;

export const chartFont = { fontSize: 12, fill: chartColors.textSecondary } as const;
