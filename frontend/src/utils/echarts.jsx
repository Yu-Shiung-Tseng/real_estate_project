import React, { useEffect, useRef } from "react";
import * as echarts from "echarts/core";
import { LineChart, BarChart, MapChart } from "echarts/charts";
import {
  TitleComponent,
  TooltipComponent,
  GridComponent,
  LegendComponent,
  VisualMapComponent,
  GeoComponent,
  MarkLineComponent,
  MarkAreaComponent,
  AxisPointerComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";

echarts.use([
  LineChart,
  BarChart,
  MapChart,
  TitleComponent,
  TooltipComponent,
  GridComponent,
  LegendComponent,
  VisualMapComponent,
  GeoComponent,
  MarkLineComponent,
  MarkAreaComponent,
  AxisPointerComponent,
  CanvasRenderer,
]);

export { echarts };

export function EChartsBox({ option, style, className = "", notMerge = true, onEvents }) {
  const containerRef = useRef(null);
  const instanceRef = useRef(null);
  const eventsRef = useRef(onEvents);
  eventsRef.current = onEvents;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const chart = echarts.init(el, undefined, { renderer: "canvas" });
    instanceRef.current = chart;

    const resizeObserver = new ResizeObserver(() => {
      if (instanceRef.current && !instanceRef.current.isDisposed()) {
        instanceRef.current.resize();
      }
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      if (!chart.isDisposed()) {
        chart.dispose();
      }
      instanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = instanceRef.current;
    if (!chart || chart.isDisposed() || !option) return;
    chart.setOption(option, { notMerge, lazyUpdate: true });
  }, [option, notMerge]);

  useEffect(() => {
    const chart = instanceRef.current;
    if (!chart || chart.isDisposed() || !onEvents) return undefined;

    const bound = Object.entries(onEvents).map(([eventName, handler]) => {
      const wrapped = (params) => {
        const latest = eventsRef.current?.[eventName];
        if (typeof latest === "function") latest(params, chart);
      };
      chart.on(eventName, wrapped);
      return [eventName, wrapped];
    });

    return () => {
      if (!chart.isDisposed()) {
        bound.forEach(([eventName, wrapped]) => chart.off(eventName, wrapped));
      }
    };
  }, [onEvents]);

  return <div ref={containerRef} style={style} className={className} />;
}

export default EChartsBox;
