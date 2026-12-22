import { onCLS, onFCP, onINP, onLCP, onTTFB, type Metric } from 'web-vitals';

export type RumRating = 'good' | 'needs-improvement' | 'poor';

export interface RumEntry {
  name: Metric['name'];
  value: number;
  rating: RumRating;
  path: string;
  ts: number;
}

declare global {
  interface Window {
    __NEVANTA_RUM__?: RumEntry[];
  }
}

const MAX_BUFFER = 50;

function recordMetric(metric: Metric): void {
  const entry: RumEntry = {
    name: metric.name,
    value: Math.round(metric.name === 'CLS' ? metric.value * 1000 : metric.value) / (metric.name === 'CLS' ? 1000 : 1),
    rating: metric.rating,
    path: window.location.pathname,
    ts: Date.now(),
  };

  if (!window.__NEVANTA_RUM__) {
    window.__NEVANTA_RUM__ = [];
  }
  window.__NEVANTA_RUM__.push(entry);
  if (window.__NEVANTA_RUM__.length > MAX_BUFFER) {
    window.__NEVANTA_RUM__.shift();
  }

  const endpoint = import.meta.env.VITE_RUM_ENDPOINT as string | undefined;
  if (!endpoint) return;

  const send = () => {
    try {
      const body = JSON.stringify(entry);
      if (navigator.sendBeacon) {
        navigator.sendBeacon(endpoint, new Blob([body], { type: 'application/json' }));
      } else {
        void fetch(endpoint, { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } });
      }
    } catch {
      // Never impact UX from telemetry
    }
  };

  if ('requestIdleCallback' in window) {
    (window as Window & { requestIdleCallback: (cb: () => void) => void }).requestIdleCallback(send);
  } else {
    setTimeout(send, 0);
  }
}

export function initRum(): void {
  if (typeof window === 'undefined') return;
  onLCP(recordMetric);
  onINP(recordMetric);
  onCLS(recordMetric);
  onFCP(recordMetric);
  onTTFB(recordMetric);
}
