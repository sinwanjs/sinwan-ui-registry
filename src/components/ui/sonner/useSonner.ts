/** Agent docs: llms.sonner.txt (next to this file). */
import { inject, onMounted, onUnmounted } from "sinwan/component";
import { batch, computed, effect, signal, type Computed, type Signal } from "sinwan/reactivity";
import { ThemeKey } from "sinwan-ui-core/theme";

import {
  getToasts,
  pauseToastTimer,
  resumeToastTimer,
  subscribeToasts,
  toast,
  type ToastItem,
  type ToastPosition,
  type ToastVariant,
} from "./store";

const DEFAULT_VISIBLE = 3;
const EXIT_MS = 350;
const GAP = 12;
const PEEK = 14;
const SCALE_STEP = 0.05;
const SWIPE_THRESHOLD = 60;

const TOAST_POSITIONS: readonly ToastPosition[] = [
  "top-left",
  "top-center",
  "top-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
];

export type ToasterProps = {
  class?: string;
  position?: ToastPosition;
  variant?: ToastVariant;
  expand?: boolean;
  visibleToasts?: number;
  closeButton?: boolean;
  progress?: boolean;
  toastClass?: string;
};

/** Where one toast sits in its region's stack. */
export type ToastLayout = {
  index: number;
  offset: number;
  height: number;
  frontHeight: number;
  open: boolean;
  hidden: boolean;
};

/** The edge a region grows from: bottom regions stack upward, top regions downward. */
export type ToastSide = "top" | "bottom";

export type ToastCardProps = {
  item: ToastItem;
  layout: ToastLayout;
  side: ToastSide;
  z: number;
  expanded: boolean;
  variant: ToastVariant;
  closeButton: boolean;
  progress: boolean;
  entered: boolean;
  toastClass?: string;
  onMeasure: (item: ToastItem, height: number) => void;
};

export type ToasterState = {
  theme: Computed<string>;
  positions: Computed<ToastPosition[]>;
  regions: Computed<Map<ToastPosition, ToastItem[]>>;
  layouts: Computed<Map<ToastItem, ToastLayout>>;
  expanded: Computed<ReadonlySet<ToastPosition>>;
  paused: Computed<ToastPosition | null>;
  sideOf: (position: ToastPosition) => ToastSide;
  enterRegion: (position: ToastPosition) => void;
  leaveRegion: (position: ToastPosition) => void;
  markSeen: (id: string) => boolean;
  measure: (item: ToastItem, height: number) => void;
};

export type ToastCardState = {
  card: { current: HTMLLIElement | null };
  style: Computed<string>;
  swiping: Signal<boolean>;
  dismissible: Computed<boolean>;
  showProgress: Computed<boolean>;
  onPointerDown: (event: PointerEvent) => void;
  onPointerMove: (event: PointerEvent) => void;
  onPointerEnd: () => void;
  onAction: (event: MouseEvent) => void;
  onCancel: (event: MouseEvent) => void;
  onClose: () => void;
};

/** Layout of a toast not laid out yet (never expected: every rendered toast has one). */
export const FALLBACK_LAYOUT: ToastLayout = {
  index: 0,
  offset: 0,
  height: 0,
  frontHeight: 0,
  open: true,
  hidden: false,
};

function isToastPosition(value: string | null | undefined): value is ToastPosition {
  return TOAST_POSITIONS.some((position) => position === value);
}

/** Stacks one region, newest first: open toasts push older ones back; a closing toast keeps its slot. */
function layoutRegion(
  items: readonly ToastItem[],
  openIds: ReadonlySet<string>,
  heights: ReadonlyMap<ToastItem, number>,
  visible: number,
  into: Map<ToastItem, ToastLayout>,
): void {
  const front = items.findLast((item) => openIds.has(item.id));
  const frontHeight = front ? (heights.get(front) ?? 0) : 0;
  let index = 0;
  let offset = 0;
  for (let i = items.length - 1; i >= 0; i -= 1) {
    const item = items[i]!;
    const open = openIds.has(item.id);
    const height = heights.get(item) ?? 0;
    into.set(item, { index, offset, height, frontHeight, open, hidden: index >= visible });
    if (open) {
      index += 1;
      offset += height + GAP;
    }
  }
}

/** Inline geometry of one toast: entry, collapsed deck, expanded list, swipe and exit. */
function toastStyle(
  layout: ToastLayout,
  side: ToastSide,
  expanded: boolean,
  entered: boolean,
  swipe: number,
  swipedOut: number,
  z: number,
): string {
  const lift = side === "bottom" ? -1 : 1;
  const y = expanded ? layout.offset * lift : layout.index * PEEK * lift;
  const scale = expanded ? 1 : 1 - layout.index * SCALE_STEP;
  const clamped = !expanded && layout.index > 0 && layout.frontHeight > 0;
  const height = clamped ? layout.frontHeight : layout.height;
  let transform = `translate3d(${swipe}px, ${y}px, 0) scale(${scale})`;
  let opacity = layout.hidden ? 0 : Math.max(0, 1 - Math.abs(swipe) / (SWIPE_THRESHOLD * 3));
  if (!entered) {
    transform = `translate3d(0, ${-lift * 100}%, 0) scale(${scale})`;
    opacity = 0;
  } else if (!layout.open) {
    transform = `translate3d(${swipedOut * 110}%, ${y}px, 0) scale(${scale * 0.94})`;
    opacity = 0;
  }
  const sized = height > 0 ? `; height: ${height}px` : "";
  return `transform: ${transform}; opacity: ${opacity}; z-index: ${z}${sized}`;
}

/**
 * Toaster state: mirrors the toast store, keeps closed toasts for their exit,
 * groups them by region, lays out each stack, and pauses timers while a region
 * is hovered or focused. Call during `Toaster` setup.
 */
export function useToaster(props: ToasterProps): ToasterState {
  const themeApi = inject(ThemeKey, undefined);
  // Reactive mirror — created inside cc setup only.
  const open = signal<ToastItem[]>([...getToasts()]);
  const rendered = signal<ToastItem[]>([...getToasts()]);
  const heights = signal<ReadonlyMap<ToastItem, number>>(new Map());
  const interacting = signal<ToastPosition | null>(null);
  const leaveTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const seen = new Set<string>();

  const regionOf = (item: ToastItem): ToastPosition => item.position ?? props.position ?? "bottom-right";
  const theme = computed(() => themeApi?.theme.value ?? "system");
  const openIds = computed(() => new Set(open.value.map((item) => item.id)));
  const regions = computed(() => {
    const map = new Map<ToastPosition, ToastItem[]>();
    for (const item of rendered.value) {
      const position = regionOf(item);
      map.set(position, [...(map.get(position) ?? []), item]);
    }
    return map;
  });
  const positions = computed(() => [...regions.value.keys()]);
  const layouts = computed(() => {
    const result = new Map<ToastItem, ToastLayout>();
    for (const items of regions.value.values()) {
      layoutRegion(items, openIds.value, heights.value, props.visibleToasts ?? DEFAULT_VISIBLE, result);
    }
    return result;
  });

  const setRendered = (next: ToastItem[]) => {
    rendered.value = next;
    const kept = new Set(next);
    heights.value = new Map([...heights.value].filter(([item]) => kept.has(item)));
    const ids = new Set(next.map((item) => item.id));
    for (const id of seen) {
      if (!ids.has(id)) seen.delete(id);
    }
    if (interacting.value !== null && !next.some((item) => regionOf(item) === interacting.value)) {
      interacting.value = null;
    }
  };

  const sync = () => {
    const items = [...getToasts()];
    const pending = new Map(items.map((item) => [item.id, item]));
    const next: ToastItem[] = [];
    for (const item of rendered.value) {
      const current = pending.get(item.id);
      if (current) {
        next.push(current);
        pending.delete(item.id);
        clearTimeout(leaveTimers.get(item.id));
        leaveTimers.delete(item.id);
        continue;
      }
      next.push(item);
      if (!leaveTimers.has(item.id)) {
        leaveTimers.set(
          item.id,
          setTimeout(() => {
            leaveTimers.delete(item.id);
            setRendered(rendered.value.filter((entry) => entry.id !== item.id));
          }, EXIT_MS),
        );
      }
    }
    batch(() => {
      open.value = items;
      setRendered([...next, ...pending.values()]);
    });
  };
  const unsubscribe = subscribeToasts(sync);

  effect(() => {
    const active = interacting.value;
    for (const item of open.value) {
      if (active !== null && regionOf(item) === active) pauseToastTimer(item.id);
      else resumeToastTimer(item.id);
    }
  });

  const expanded = computed<ReadonlySet<ToastPosition>>(() =>
    props.expand ? new Set(positions.value) : new Set(interacting.value === null ? [] : [interacting.value]),
  );
  const paused = computed(() => interacting.value);

  const leaveRegion = (position: ToastPosition) => {
    if (interacting.value === position) interacting.value = null;
  };
  let focusRegion: ToastPosition | null = null;
  const trackFocus = (event: FocusEvent) => {
    const region = event.target instanceof Element ? event.target.closest("[data-slot=toast-region]") : null;
    const position = region?.getAttribute("data-position");
    if (isToastPosition(position)) {
      focusRegion = position;
      interacting.value = position;
      return;
    }
    if (focusRegion !== null) leaveRegion(focusRegion);
    focusRegion = null;
  };
  onMounted(() => document.addEventListener("focusin", trackFocus));
  onUnmounted(() => {
    document.removeEventListener("focusin", trackFocus);
    unsubscribe();
    for (const handle of leaveTimers.values()) clearTimeout(handle);
    leaveTimers.clear();
    for (const item of getToasts()) resumeToastTimer(item.id);
  });

  return {
    theme,
    positions,
    regions,
    layouts,
    expanded,
    paused,
    sideOf: (position) => (position.startsWith("top") ? "top" : "bottom"),
    enterRegion: (position) => {
      interacting.value = position;
    },
    leaveRegion,
    markSeen: (id) => {
      const known = seen.has(id);
      seen.add(id);
      return known;
    },
    measure: (item, height) => {
      if (height > 0) heights.value = new Map(heights.value).set(item, height);
    },
  };
}

/**
 * One toast card: measures it on mount, slides it in, computes its inline
 * geometry, and handles swipe, action, cancel and close. Call during
 * `ToastCard` setup.
 */
export function useToastCard(props: ToastCardProps): ToastCardState {
  const entered = signal(props.entered);
  const swipe = signal(0);
  const swiping = signal(false);
  const swipedOut = signal(0);
  const card: { current: HTMLLIElement | null } = { current: null };
  let drag: { x: number; pointerId: number } | null = null;

  onMounted(() => {
    props.onMeasure(props.item, card.current?.offsetHeight ?? 0);
    entered.value = true;
  });

  const dismissible = computed(() => props.item.dismissible !== false);
  const style = computed(() =>
    toastStyle(props.layout, props.side, props.expanded, entered.value, swipe.value, swipedOut.value, props.z),
  );

  return {
    card,
    style,
    swiping,
    dismissible,
    showProgress: computed(
      () => (props.item.progress ?? props.progress) && props.item.duration > 0 && props.item.type !== "loading",
    ),
    onPointerDown: (event) => {
      if (!dismissible.value || (event.target instanceof Element && event.target.closest("button"))) return;
      drag = { x: event.clientX, pointerId: event.pointerId };
      swiping.value = true;
      card.current?.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event) => {
      if (drag === null || event.pointerId !== drag.pointerId) return;
      swipe.value = event.clientX - drag.x;
    },
    onPointerEnd: () => {
      if (drag === null) return;
      drag = null;
      swiping.value = false;
      if (Math.abs(swipe.value) >= SWIPE_THRESHOLD) {
        swipedOut.value = Math.sign(swipe.value);
        toast.dismiss(props.item.id);
        return;
      }
      swipe.value = 0;
    },
    onAction: (event) => {
      props.item.action?.onClick?.(event);
      if (!event.defaultPrevented) toast.dismiss(props.item.id);
    },
    onCancel: (event) => {
      props.item.cancel?.onClick?.(event);
      toast.dismiss(props.item.id);
    },
    onClose: () => toast.dismiss(props.item.id),
  };
}
