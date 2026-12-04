/** Agent docs: llms.slider.txt (next to this file). */
import {
  computed,
  signal,
  type Computed,
  type Signal,
} from "sinwan/reactivity";

export type SliderValue = number | number[];

export type SliderOrientation = "horizontal" | "vertical";

export type SliderProps = {
  class?: string;
  defaultValue?: SliderValue;
  value?: SliderValue;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  orientation?: SliderOrientation;
  onValueChange?: (value: number[]) => void;
  id?: string;
  name?: string;
  /** Names the thumb; with several thumbs each gets "<label> (1 of 2)". */
  "aria-label"?: string;
};

export type UseSliderReturn = {
  min: Computed<number>;
  max: Computed<number>;
  step: Computed<number>;
  orientation: Computed<SliderOrientation>;
  values: Signal<number[]> | Computed<number[]>;
  /** The first value (the only one for a single thumb). */
  primary: Computed<number>;
  /** Where the first value sits, 0–100. */
  percent: Computed<number>;
  /** Where each value sits, 0–100. */
  percents: Computed<number[]>;
  /** Thumb indexes, stable while the number of values does not change. */
  thumbs: Computed<number[]>;
  /** The filled range, 0–100: from the start to a single value, else between the lowest and highest. */
  rangeStart: Computed<number>;
  rangeEnd: Computed<number>;
  /** Sets the first value. */
  commit: (next: number) => void;
  /** Sets value `index`, kept between its neighbours; returns the value applied. */
  commitAt: (index: number, next: number) => number;
};

function toValues(
  value: SliderValue | undefined,
  fallback: SliderValue | undefined,
  min: number,
): number[] {
  const source = value ?? fallback;
  if (Array.isArray(source) && source.length > 0) {
    return source.map((n) => Number(n));
  }
  if (typeof source === "number") return [source];
  return [min];
}

function sameValues(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function snapValue(
  next: number,
  min: number,
  max: number,
  step: number,
): number {
  if (!(step > 0)) {
    return Math.min(max, Math.max(min, next));
  }
  const snapped = Math.round((next - min) / step) * step + min;
  const decimals = String(step).includes(".")
    ? (String(step).split(".")[1]?.length ?? 0)
    : 0;
  const rounded =
    decimals > 0 ? Number(snapped.toFixed(decimals)) : snapped;
  return Math.min(max, Math.max(min, rounded));
}

export function useSlider(props: SliderProps): UseSliderReturn {
  const min = computed(() => props.min ?? 0);
  const max = computed(() => props.max ?? 100);
  const step = computed(() => props.step ?? 1);
  const orientation = computed<SliderOrientation>(
    () => props.orientation ?? "horizontal",
  );
  const valuesLocal = signal(
    toValues(undefined, props.defaultValue, min.value),
  );
  const values =
    "value" in props
      ? computed(() => toValues(props.value, undefined, min.value))
      : valuesLocal;
  const set = (next: number[]) => {
    if (!("value" in props)) valuesLocal.value = next;
  };

  const toPercent = (value: number) =>
    ((value - min.value) / (max.value - min.value || 1)) * 100;
  const primary = computed(() => values.value[0] ?? min.value);
  const percent = computed(() => toPercent(primary.value));
  const percents = computed(() => values.value.map(toPercent));
  // Recomputed on every value change, but equal arrays of indexes keep the
  // thumbs' DOM (a drag is not interrupted).
  const thumbs = computed(() => values.value.map((_, index) => index));
  const rangeStart = computed(() =>
    percents.value.length > 1 ? Math.min(...percents.value) : 0,
  );
  const rangeEnd = computed(() =>
    percents.value.length > 1 ? Math.max(...percents.value) : percent.value,
  );

  const commitAt = (index: number, next: number): number => {
    const current = values.value;
    const low = index > 0 ? (current[index - 1] ?? min.value) : min.value;
    const high =
      index < current.length - 1 ? (current[index + 1] ?? max.value) : max.value;
    const snapped = snapValue(next, min.value, max.value, step.value);
    const applied = Math.min(high, Math.max(low, snapped));
    const nextValues = current.length > 0 ? [...current] : [applied];
    nextValues[index] = applied;
    if (!sameValues(nextValues, current)) set(nextValues);
    props.onValueChange?.(nextValues);
    return applied;
  };

  const commit = (next: number) => {
    commitAt(0, next);
  };

  return {
    min,
    max,
    step,
    orientation,
    values,
    primary,
    percent,
    percents,
    thumbs,
    rangeStart,
    rangeEnd,
    commit,
    commitAt,
  };
}
