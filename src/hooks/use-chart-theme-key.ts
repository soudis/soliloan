'use client';

import { Chart } from 'chart.js';
import { useEffect, useState } from 'react';

import { chartColorWithAlpha } from '@/lib/dashboard/chart/chart-dataset-colors';

/**
 * Points Chart.js' global text and grid colours at the theme tokens, so ticks, axis titles,
 * legends and grid lines read in light and dark mode. Returns a key that changes with the theme:
 * pass it as the chart's `key` so the canvas is redrawn with the new defaults.
 */
export function useChartThemeKey(): string {
  // Applied during the first client render so the chart is created with the right colours.
  const [themeKey, setThemeKey] = useState(() => (typeof window === 'undefined' ? '' : applyChartThemeDefaults()));

  useEffect(() => {
    setThemeKey(applyChartThemeDefaults());
    // next-themes switches the theme by changing the class on <html>.
    const observer = new MutationObserver(() => setThemeKey(applyChartThemeDefaults()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  return themeKey;
}

function applyChartThemeDefaults(): string {
  const style = getComputedStyle(document.documentElement);
  const text = style.getPropertyValue('--muted-foreground').trim();
  const border = style.getPropertyValue('--border').trim();
  if (text) {
    Chart.defaults.color = text;
  }
  if (border) {
    // Light --border is near-black: 10% matches Chart.js' own grid; dark --border is mid grey and needs more.
    const alpha = document.documentElement.classList.contains('dark') ? 0.25 : 0.1;
    Chart.defaults.borderColor = chartColorWithAlpha(border, alpha);
  }
  return `${text}|${border}`;
}
