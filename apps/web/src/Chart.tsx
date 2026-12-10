import { useEffect, useRef } from "react";
import { createChart, type IChartApi, type ISeriesApi, type CandlestickData, type UTCTimestamp } from "lightweight-charts";
import { splitFilmWindows, type Candle } from "@gdl/shared/candles";

const FILM_WINDOWS = [1, 2, 3, 4] as const;

export function ChartPanel({ candles }: { candles: Candle[] }) {
  const refs = useRef<Array<HTMLDivElement | null>>([]);
  const apis = useRef<Array<{ chart: IChartApi; series: ISeriesApi<"Candlestick"> } | null>>([]);
  const candlesRef = useRef(candles);
  candlesRef.current = candles;

  useEffect(() => {
    const tone = readTone();
    const clean: Array<() => void> = [];
    let cancelled = false;

    FILM_WINDOWS.forEach((_, i) => {
      const el = refs.current[i];
      if (!el) return;

      let mounting = false;
      const mount = () => {
        if (cancelled || apis.current[i] || mounting) return;
        if (el.clientWidth < 2 || el.clientHeight < 2) return;
        mounting = true;
        el.replaceChildren();
        const chart = createChart(el, {
          layout: { background: { color: tone.window }, textColor: tone.ink, attributionLogo: false },
          grid: {
            vertLines: { color: tone.grid },
            horzLines: { color: tone.grid },
          },
          rightPriceScale: { visible: false, borderVisible: false },
          leftPriceScale: { visible: false },
          timeScale: { visible: false, borderVisible: false, barSpacing: 6, minBarSpacing: 1, rightOffset: 2 },
          crosshair: {
            vertLine: { visible: false, labelVisible: false },
            horzLine: { visible: false, labelVisible: false },
          },
          handleScroll: false,
          handleScale: false,
          width: el.clientWidth,
          height: el.clientHeight,
        });
        const series = chart.addCandlestickSeries({
          upColor: tone.up,
          downColor: tone.down,
          borderVisible: false,
          wickUpColor: tone.up,
          wickDownColor: tone.down,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        apis.current[i] = { chart, series };
        mounting = false;
        paint(apis.current, refs.current, candlesRef.current);
      };

      const ro = new ResizeObserver(() => {
        mount();
        const api = apis.current[i];
        if (!api) return;
        api.chart.applyOptions({ width: el.clientWidth, height: el.clientHeight });
        paint(apis.current, refs.current, candlesRef.current);
      });
      ro.observe(el);
      mount();
      const frame = requestAnimationFrame(mount);
      clean.push(() => {
        cancelAnimationFrame(frame);
        ro.disconnect();
        apis.current[i]?.chart.remove();
        apis.current[i] = null;
      });
    });

    return () => {
      cancelled = true;
      clean.forEach((fn) => fn());
    };
  }, []);

  useEffect(() => {
    paint(apis.current, refs.current, candles);
  }, [candles]);

  return (
    <>
      {FILM_WINDOWS.map((n, i) => (
        <div
          key={n}
          className={`r-film-window r-film-window-${n}`}
          ref={(el) => {
            refs.current[i] = el;
          }}
        />
      ))}
    </>
  );
}

function readTone() {
  const css = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    window: read("--window", "#121212"),
    ink: read("--chart-ink", "#c8c4c0"),
    up: read("--candle-up", "#f4f1ee"),
    down: read("--candle-down", "#b7b1ac"),
    grid: read("--candle-grid", "rgba(255,255,255,0.08)"),
  };
}

function paint(
  apis: Array<{ chart: IChartApi; series: ISeriesApi<"Candlestick"> } | null>,
  hosts: Array<HTMLDivElement | null>,
  candles: Candle[],
): void {
  const rows = seriesData(candles);
  const parts = splitFilmWindows(rows, apis.length || 4);
  const range = displayRange(rows);
  const fmt = priceFormat(rows);
  parts.forEach((part, i) => {
    const api = apis[i];
    if (!api) return;
    const el = hosts[i];
    const width = el?.clientWidth ?? 0;
    if (width >= 2) api.chart.applyOptions({ width, height: el?.clientHeight || 80 });
    const spacing = part.length <= 1 ? 8 : Math.max(2, Math.min(12, (Math.max(width, 40) - 8) / part.length));
    api.chart.timeScale().applyOptions({ barSpacing: spacing, minBarSpacing: 1, rightOffset: 2 });
    api.series.applyOptions({
      priceFormat: fmt,
      autoscaleInfoProvider: () => (range ? { priceRange: { minValue: range.min, maxValue: range.max } } : null),
    });
    api.series.setData(part);
    if (part.length > 1) api.chart.timeScale().fitContent();
    else if (part.length === 1) api.chart.timeScale().setVisibleLogicalRange({ from: -3, to: 4 });
  });
}

function priceFormat(rows: CandlestickData[]): { type: "price"; precision: number; minMove: number } {
  const sample = rows.map((r) => r.close).filter((v) => v > 0).sort((a, b) => a - b)[Math.floor(rows.length / 2)] ?? 1;
  const mag = Math.floor(Math.log10(sample));
  const precision = Math.min(12, Math.max(2, 4 - mag));
  return { type: "price", precision, minMove: 10 ** -precision };
}

function displayRange(rows: CandlestickData[]): { min: number; max: number } | null {
  if (!rows.length) return null;
  const closes = rows.map((r) => r.close).filter((v) => v > 0).sort((a, b) => a - b);
  const mid = closes[Math.floor(closes.length / 2)] ?? 0;
  if (!(mid > 0)) return null;
  const lows = rows.map((r) => r.low).filter((v) => v >= mid / 8 && v <= mid * 8);
  const highs = rows.map((r) => r.high).filter((v) => v >= mid / 8 && v <= mid * 8);
  const lo = Math.min(...lows);
  const hi = Math.max(...highs);
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return null;
  if (hi <= lo) {
    const pad = Math.max(lo * 0.04, 10 ** (Math.floor(Math.log10(lo || 1)) - 2));
    return { min: lo - pad, max: lo + pad };
  }
  const pad = (hi - lo) * 0.12;
  return { min: lo - pad, max: hi + pad };
}

function seriesData(rows: Candle[]): CandlestickData[] {
  const byTime = new Map<number, CandlestickData>();
  for (const c of rows) {
    const raw = Number(c.time);
    if (!Number.isFinite(raw)) continue;
    const time = (raw > 1e12 ? Math.floor(raw / 1000) : Math.floor(raw)) as UTCTimestamp;
    const open = Number(c.open);
    const high = Number(c.high);
    const low = Number(c.low);
    const close = Number(c.close);
    if (![open, high, low, close].every((n) => Number.isFinite(n) && n > 0)) continue;
    byTime.set(time, { time, open, high, low, close });
  }
  return [...byTime.values()].sort((a, b) => Number(a.time) - Number(b.time));
}
