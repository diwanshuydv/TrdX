"use client";

import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineStyle,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type SeriesMarker,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { chartTheme, colors } from "@/lib/design/tokens";
import { cn } from "@/lib/cn";
import type { Candle } from "@/lib/types/domain";

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

export type ChartMarkerKind = "buy" | "sell" | "exit-profit" | "exit-loss" | "stop";

export interface ChartMarker {
  id: string;
  time: number;
  kind: ChartMarkerKind;
  text?: string;
}

export type PriceLineKind = "entry" | "stop" | "target" | "custom";

export interface ChartPriceLine {
  id: string;
  price: number;
  kind: PriceLineKind;
  title?: string;
  color?: string;
}

export interface CandleChartHandle {
  /** Replace all data (e.g. on scenario load or reset). */
  setData: (candles: Candle[]) => void;
  /** Append a new bar or update the last bar while streaming. */
  update: (candle: Candle) => void;
  setMarkers: (markers: ChartMarker[]) => void;
  setPriceLines: (lines: ChartPriceLine[]) => void;
  fitContent: () => void;
  scrollToRealTime: () => void;
}

export interface CandleChartProps {
  className?: string;
  precision?: number;
  /** When set, the time axis shows elapsed time from this origin instead of clock time. */
  timeOrigin?: number;
  showVolume?: boolean;
  /** Right-edge whitespace, in bars, so streaming candles have room. */
  rightOffset?: number;
  barSpacing?: number;
  ref?: Ref<CandleChartHandle>;
  onReady?: (handle: CandleChartHandle) => void;
}

/* ------------------------------------------------------------------ */

const ts = (t: number) => t as UTCTimestamp;

function elapsedLabel(time: Time, origin: number): string {
  const t = typeof time === "number" ? time : 0;
  const secs = Math.max(0, t - origin);
  const m = Math.floor(secs / 60);
  const h = Math.floor(m / 60);
  return h > 0 ? `T+${h}h${String(m % 60).padStart(2, "0")}` : `T+${m}m`;
}

function toMarker(m: ChartMarker): SeriesMarker<Time> {
  switch (m.kind) {
    case "buy":
      return { id: m.id, time: ts(m.time), position: "belowBar", shape: "arrowUp", color: colors.profit, text: m.text ?? "BUY" };
    case "sell":
      return { id: m.id, time: ts(m.time), position: "aboveBar", shape: "arrowDown", color: colors.loss, text: m.text ?? "SELL" };
    case "exit-profit":
      return { id: m.id, time: ts(m.time), position: "aboveBar", shape: "circle", color: colors.profit, text: m.text };
    case "exit-loss":
      return { id: m.id, time: ts(m.time), position: "belowBar", shape: "circle", color: colors.loss, text: m.text };
    case "stop":
      return { id: m.id, time: ts(m.time), position: "aboveBar", shape: "square", color: colors.loss, text: m.text ?? "SL" };
  }
}

const LINE_STYLE: Record<PriceLineKind, { color: string; style: LineStyle; title: string }> = {
  entry: { color: chartTheme.entry, style: LineStyle.Solid, title: "ENTRY" },
  stop: { color: chartTheme.stop, style: LineStyle.Dashed, title: "SL" },
  target: { color: chartTheme.target, style: LineStyle.Dashed, title: "TP" },
  custom: { color: colors.info, style: LineStyle.Dotted, title: "" },
};

export function CandleChart({
  className,
  precision = 2,
  timeOrigin,
  showVolume = true,
  rightOffset = 6,
  barSpacing = 7,
  ref,
  onReady,
}: CandleChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const volumeRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const markersRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
  const linesRef = useRef<IPriceLine[]>([]);
  const onReadyRef = useRef(onReady);
  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  const handleRef = useRef<CandleChartHandle>({
    setData: (candles) => {
      candleRef.current?.setData(
        candles.map((c) => ({ time: ts(c.time), open: c.open, high: c.high, low: c.low, close: c.close })),
      );
      volumeRef.current?.setData(
        candles.map((c) => ({
          time: ts(c.time),
          value: c.volume,
          color: c.close >= c.open ? chartTheme.volumeUp : chartTheme.volumeDown,
        })),
      );
    },
    update: (c) => {
      candleRef.current?.update({ time: ts(c.time), open: c.open, high: c.high, low: c.low, close: c.close });
      volumeRef.current?.update({
        time: ts(c.time),
        value: c.volume,
        color: c.close >= c.open ? chartTheme.volumeUp : chartTheme.volumeDown,
      });
    },
    setMarkers: (markers) => {
      const sorted = markers.slice().sort((a, b) => a.time - b.time);
      markersRef.current?.setMarkers(sorted.map(toMarker));
    },
    setPriceLines: (lines) => {
      const series = candleRef.current;
      if (!series) return;
      for (const l of linesRef.current) series.removePriceLine(l);
      linesRef.current = lines.map((l) => {
        const s = LINE_STYLE[l.kind];
        return series.createPriceLine({
          price: l.price,
          color: l.color ?? s.color,
          lineWidth: 1,
          lineStyle: s.style,
          axisLabelVisible: true,
          title: l.title ?? s.title,
        });
      });
    },
    fitContent: () => chartRef.current?.timeScale().fitContent(),
    scrollToRealTime: () => chartRef.current?.timeScale().scrollToRealTime(),
  });

  useImperativeHandle(ref, () => handleRef.current, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const fontFamily = getComputedStyle(document.body).fontFamily;
    const minMove = Number((1 / 10 ** precision).toFixed(precision));

    const chart = createChart(el, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: chartTheme.background },
        textColor: chartTheme.text,
        fontFamily,
        fontSize: 11,
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: chartTheme.grid },
        horzLines: { color: chartTheme.grid },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: chartTheme.crosshair, labelBackgroundColor: colors.surface3, style: LineStyle.Dashed },
        horzLine: { color: chartTheme.crosshair, labelBackgroundColor: colors.surface3, style: LineStyle.Dashed },
      },
      rightPriceScale: {
        borderColor: colors.line,
        scaleMargins: { top: 0.08, bottom: showVolume ? 0.24 : 0.08 },
      },
      timeScale: {
        borderColor: colors.line,
        timeVisible: true,
        secondsVisible: false,
        rightOffset,
        barSpacing,
        fixLeftEdge: true,
        ...(timeOrigin !== undefined
          ? { tickMarkFormatter: (time: Time) => elapsedLabel(time, timeOrigin) }
          : {}),
      },
      localization: {
        priceFormatter: (p: number) => p.toFixed(precision),
        ...(timeOrigin !== undefined ? { timeFormatter: (time: Time) => elapsedLabel(time, timeOrigin) } : {}),
      },
      handleScale: { axisPressedMouseMove: { time: true, price: true } },
    });

    const candles = chart.addSeries(CandlestickSeries, {
      upColor: chartTheme.up,
      downColor: chartTheme.down,
      borderVisible: false,
      wickUpColor: chartTheme.up,
      wickDownColor: chartTheme.down,
      priceLineColor: colors.mid,
      priceLineStyle: LineStyle.Dotted,
      priceFormat: { type: "price", precision, minMove },
    });

    let volume: ISeriesApi<"Histogram"> | null = null;
    if (showVolume) {
      volume = chart.addSeries(HistogramSeries, {
        priceFormat: { type: "volume" },
        priceScaleId: "",
        lastValueVisible: false,
        priceLineVisible: false,
      });
      volume.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    }

    chartRef.current = chart;
    candleRef.current = candles;
    volumeRef.current = volume;
    markersRef.current = createSeriesMarkers(candles, []);
    linesRef.current = [];
    onReadyRef.current?.(handleRef.current);

    return () => {
      markersRef.current = null;
      candleRef.current = null;
      volumeRef.current = null;
      chartRef.current = null;
      linesRef.current = [];
      chart.remove();
    };
  }, [precision, timeOrigin, showVolume, rightOffset, barSpacing]);

  return <div ref={containerRef} className={cn("relative h-full w-full", className)} />;
}
