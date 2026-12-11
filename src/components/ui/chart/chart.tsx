/** Agent docs: llms.chart.txt (next to this file). */
import { cc, type SinwanNode } from "sinwan/component";
import { Show } from "sinwan/control-flow";
import { computed } from "sinwan/reactivity";

import { cn } from "../../../lib/utils";
import {
  buildChartStyleCss,
  useChartRoot,
  useChartView,
  type ChartConfig,
  type ChartContainerProps,
  type ChartProps,
} from "./useChart";

export const ChartContainer = cc<ChartContainerProps>((props) => {
  const root = useChartRoot(props);

  return (
    <div
      data-slot="chart"
      data-chart={root.chartId}
      class={cn(
        "relative w-full min-h-[16rem] min-w-0 aspect-video overflow-hidden text-xs",
        props.class,
      )}
      style={props.style}
      oncontextmenu={props.oncontextmenu}
    >
      <ChartStyle id={root.chartId} config={props.config} />
      {props.children}
    </div>
  );
});

/** The chart's color variables as a `<style>`, rebuilt when `config` changes; nothing while it defines no colors. */
export function ChartStyle(props: { id: string; config: ChartConfig }): SinwanNode {
  const css = computed(() => buildChartStyleCss(props.id, props.config));
  return (
    <Show when={Boolean(css.value)}>
      <style>{css.value}</style>
    </Show>
  );
}

export const Chart = cc<ChartProps>((props) => {
  const view = useChartView(props);

  return (
    <div
      data-slot="chart-view"
      class={cn(
        view.nested
          ? "absolute inset-0 size-full min-h-0 min-w-0 overflow-hidden"
          : "relative h-full min-h-[16rem] w-full min-w-0 overflow-hidden",
        props.class,
      )}
      style={props.style}
      oncontextmenu={props.oncontextmenu}
      ref={(el: HTMLElement | null) => {
        view.hostEl.value = el;
      }}
    />
  );
});
