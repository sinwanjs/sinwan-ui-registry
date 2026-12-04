/** Agent docs: llms.sidebar.txt (next to this file). */
import {
  getRawProps,
  inject,
  onMounted,
  onUnmounted,
  provide,
  type InjectionKey,
  type SinwanNode,
} from "sinwan/component";
import {
  computed,
  effect,
  resolve,
  signal,
  untrack,
  type Computed,
  type Signal,
} from "sinwan/reactivity";

import { useIsMobile } from "../../../hooks/use-mobile";
import { DialogKey } from "sinwan-ui-core/overlay";
import type { ButtonProps } from "../button";

const SIDEBAR_COOKIE_NAME = "sidebar_state";
const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;
const SIDEBAR_WIDTH = "16rem";
export const SIDEBAR_WIDTH_MOBILE = "18rem";
const SIDEBAR_WIDTH_ICON = "3rem";
const SIDEBAR_KEYBOARD_SHORTCUT = "b";

export type SidebarState = "expanded" | "collapsed";

export type SidebarContext = {
  state: () => SidebarState;
  /** Whether the desktop sidebar is open (follows a controlled `open`). Change it with `setOpen`. */
  open: Computed<boolean>;
  setOpen: (open: boolean) => void;
  openMobile: Signal<boolean>;
  setOpenMobile: (open: boolean) => void;
  isMobile: () => boolean;
  toggleSidebar: () => void;
};

export type SidebarProviderProps = JSX.IntrinsicElements["div"] & {
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: SinwanNode;
};

/** A `div` style object (CSS properties and `--custom` properties), from Sinwan's JSX types. */
type DivStyleObject = Extract<NonNullable<JSX.IntrinsicElements["div"]["style"]>, { [property: `--${string}`]: unknown }>;

export type SidebarRootReturn = {
  context: SidebarContext;
  style: Computed<DivStyleObject>;
  rest: Omit<
    SidebarProviderProps,
    "defaultOpen" | "open" | "onOpenChange" | "class" | "style" | "children"
  >;
};

export type SidebarTriggerProps = ButtonProps;

export type SidebarTriggerReturn = {
  rest: Omit<SidebarTriggerProps, "class" | "onclick" | "children">;
  onClick: NonNullable<SidebarTriggerProps["onclick"]>;
  /** The trigger's `aria-expanded`: the mobile sheet on mobile, else the sidebar. */
  expanded: Computed<boolean>;
};

export type SidebarMenuButtonTooltip =
  | string
  | { children?: SinwanNode; class?: string };

export type SidebarMenuButtonOptions = {
  isActive?: boolean;
  tooltip?: SidebarMenuButtonTooltip;
};

export type SidebarMenuButtonReturn = {
  active: Computed<boolean>;
  tooltip: { children?: SinwanNode; class?: string } | null;
  tooltipVisible: Computed<boolean>;
};

export type SidebarSheetSyncProps = { open: boolean };

export type SidebarMenuSkeletonReturn = {
  style: Record<string, string>;
};

const SidebarKey: InjectionKey<SidebarContext> = Symbol("sinwan-ui.sidebar");

function persistSidebarOpen(open: boolean): void {
  try {
    document.cookie = `${SIDEBAR_COOKIE_NAME}=${open}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}`;
  } catch {
    /* ignore */
  }
  try {
    localStorage.setItem(SIDEBAR_COOKIE_NAME, String(open));
  } catch {
    /* ignore */
  }
}

/** An element (checked without `instanceof`, which fails across windows/realms). */
function isElement(target: EventTarget | null): target is Element {
  return target !== null && "nodeType" in target && target.nodeType === 1;
}

/** True when a key event comes from a place that takes text (Ctrl/⌘+B is bold there). */
function isTypingTarget(target: EventTarget | null): boolean {
  if (!isElement(target)) return false;
  return (
    target.closest(
      'input, textarea, select, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]',
    ) !== null
  );
}

function readPersistedOpen(fallback: boolean): boolean {
  try {
    const stored = localStorage.getItem(SIDEBAR_COOKIE_NAME);
    if (stored === "true") return true;
    if (stored === "false") return false;
  } catch {
    /* ignore */
  }
  return fallback;
}

/**
 * Sidebar open state, persistence, keyboard shortcut, and context without
 * default styles. Call from a provider component; children use `useSidebar()`.
 */
export function useSidebarRoot(props: SidebarProviderProps): SidebarRootReturn {
  const {
    defaultOpen: _defaultOpen,
    open: _openProp,
    onOpenChange: _onOpenChange,
    class: _className,
    style: _style,
    children: _children,
    ...rest
  } = getRawProps(props);

  const isMobile = useIsMobile();
  const openMobile = signal(false);
  const _open = signal(props.open ?? readPersistedOpen(props.defaultOpen ?? true));
  // A controlled `open` wins; `_open` holds the uncontrolled state.
  const open = computed(() => props.open ?? _open.value);

  const setOpen = (value: boolean) => {
    // Uncontrolled: always update the internal signal. Controlled (`open` set):
    // the parent owns state via onOpenChange; do not write _open here.
    if (props.open === undefined) {
      _open.value = value;
    }
    props.onOpenChange?.(value);
    persistSidebarOpen(value);
  };

  const setOpenMobile = (value: boolean) => {
    openMobile.value = value;
  };

  const toggleSidebar = () => {
    if (isMobile()) {
      setOpenMobile(!openMobile.value);
    } else {
      setOpen(!open.value);
    }
  };

  const parentSidebar = inject<SidebarContext | undefined>(SidebarKey, undefined);

  onMounted(() => {
    if (parentSidebar) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === SIDEBAR_KEYBOARD_SHORTCUT &&
        (event.metaKey || event.ctrlKey) &&
        !event.defaultPrevented &&
        !isTypingTarget(event.target)
      ) {
        event.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    onUnmounted(() => window.removeEventListener("keydown", handleKeyDown));
  });

  const context: SidebarContext = {
    state: () => (open.value ? "expanded" : "collapsed"),
    open,
    setOpen,
    openMobile,
    setOpenMobile,
    isMobile,
    toggleSidebar,
  };
  provide(SidebarKey, context);

  const style = computed<DivStyleObject>(() => {
    // A reactive style (signal, getter) is read here; a string style is not merged.
    const userStyle = resolve(props.style);
    return {
      "--sidebar-width": SIDEBAR_WIDTH,
      "--sidebar-width-icon": SIDEBAR_WIDTH_ICON,
      ...(typeof userStyle === "object" && userStyle !== null ? userStyle : {}),
    };
  });

  return { context, style, rest };
}

/**
 * Inject the sidebar context. Must be used under a provider that called
 * `useSidebarRoot` (or the default `<SidebarProvider />`).
 */
export function useSidebar(): SidebarContext {
  const context = inject(SidebarKey);
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider.");
  }
  return context;
}

/**
 * Drive the enclosing mobile sheet's open state from `props.open`. Call from
 * a component rendered inside the sheet root.
 */
export function useSidebarSheetSync(props: SidebarSheetSyncProps): void {
  const api = inject(DialogKey);
  if (api) {
    effect(() => {
      const next = Boolean(props.open);
      if (untrack(() => api.open.value) !== next) api.setOpen(next);
    });
  }
}

/** Trigger click handler: runs the consumer `onclick`, then toggles the sidebar. */
export function useSidebarTrigger(
  props: SidebarTriggerProps,
): SidebarTriggerReturn {
  const { toggleSidebar, isMobile, open, openMobile } = useSidebar();
  const {
    class: _className,
    onclick: _onclick,
    children: _children,
    ...rest
  } = getRawProps(props);

  const onClick: NonNullable<SidebarTriggerProps["onclick"]> = (event) => {
    const handler = props.onclick;
    if (typeof handler === "function") handler(event);
    toggleSidebar();
  };

  return {
    rest,
    onClick,
    expanded: computed(() => (isMobile() ? openMobile.value : open.value)),
  };
}

/** Active state and collapsed-only tooltip visibility for a menu button. */
export function useSidebarMenuButton(
  props: SidebarMenuButtonOptions,
): SidebarMenuButtonReturn {
  const { isMobile, state } = useSidebar();
  const tooltip = props.tooltip;

  return {
    // Read live `props.isActive` so controlled/asChild nav stays reactive.
    active: computed(() => Boolean(resolve(props.isActive))),
    tooltip: !tooltip
      ? null
      : typeof tooltip === "string"
        ? { children: tooltip }
        : tooltip,
    tooltipVisible: computed(() => state() === "collapsed" && !isMobile()),
  };
}

/** Random skeleton text width, fixed for the lifetime of the component. */
export function useSidebarMenuSkeleton(): SidebarMenuSkeletonReturn {
  return {
    style: { "--skeleton-width": `${Math.floor(Math.random() * 40) + 50}%` },
  };
}
