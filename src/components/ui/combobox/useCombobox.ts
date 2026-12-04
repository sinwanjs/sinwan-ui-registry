/** Agent docs: llms.combobox.txt (next to this file). */
import {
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
  signal,
  untrack,
  type Computed,
  type Signal,
} from "sinwan/reactivity";

import { usePartId } from "sinwan-ui-core/core";
import { PopoverKey } from "sinwan-ui-core/overlay";
import { flattenChildren, isSinwanElement } from "sinwan-ui-core/types";

export type ComboboxContext = {
  open: Signal<boolean> | Computed<boolean>;
  setOpen: (value: boolean) => void;
  value: Signal<string> | Computed<string>;
  setValue: (value: string, label?: string) => void;
  clearValue: (close: boolean) => void;
  /** Text of the selected item (registered by the items), else "". */
  label: Computed<string>;
  /** Text of the item with `value`, else "". */
  labelFor: (value: string) => string;
  /** Items report their text here (from their children, then their element). */
  registerLabel: (value: string, text: string) => void;
  query: Signal<string>;
  setQuery: (value: string) => void;
  filtering: Signal<boolean>;
  matchCount: Signal<number>;
  setItemMatch: (id: symbol, matches: boolean) => void;
  clearItemMatch: (id: symbol) => void;
  multiple: boolean;
  values: Signal<string[]> | Computed<string[]>;
  setValues: (values: string[]) => void;
  /** Id of the listbox (`aria-controls`). */
  listId: string;
  /** The listbox element, set by `ComboboxList`. */
  listEl: Signal<HTMLElement | null>;
  /** Value and element id of the highlighted option (keyboard / hover). */
  highlighted: Signal<{ value: string; id: string } | null>;
  /** Moves the highlight over the visible, enabled options. */
  moveHighlight: (to: 1 | -1 | "first" | "selected") => void;
  /** Highlights `to` as soon as the open list is in the page (after an open or a new query). */
  requestHighlight: (to: "first" | "selected") => void;
  /** Picks the highlighted option; false when there is none. */
  pickHighlighted: () => boolean;
};

export type ComboboxProps = {
  children?: SinwanNode;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  multiple?: boolean;
  /** Multiple: the picked values (controlled). */
  values?: string[];
  /** Multiple: the picked values at first (uncontrolled). */
  defaultValues?: string[];
  /** Multiple: called with the next list on every pick or removal. */
  onValuesChange?: (values: string[]) => void;
};

export type ComboboxRootReturn = {
  combobox: ComboboxContext;
  onPopoverOpenChange: (open: boolean) => void;
};

export type ComboboxTriggerReturn = {
  setAnchor: (element: HTMLElement | null) => void;
  toggle: () => void;
  /** ArrowDown / ArrowUp open the list and move the highlight; Enter picks it. */
  onKeyDown: (event: KeyboardEvent) => void;
  open: Signal<boolean> | Computed<boolean>;
  listId: string;
  /** Id of the highlighted option (`aria-activedescendant`). */
  activeId: Computed<string | undefined>;
};

export type ComboboxInputReturn = ComboboxTriggerReturn & {
  display: Computed<string>;
  onInput: (event: Event) => void;
  onFocus: () => void;
};

export type ComboboxItemProps = {
  children?: SinwanNode;
  class?: string;
  value: string;
  disabled?: boolean;
};

export type ComboboxItemReturn = {
  selected: Computed<boolean>;
  matches: Computed<boolean>;
  highlighted: Computed<boolean>;
  /** The option element's id. */
  id: string;
  select: (event: MouseEvent) => void;
  /** Highlights this option (on pointer move). */
  highlight: () => void;
  setItemEl: (element: HTMLElement | null) => void;
};

const ComboboxKey: InjectionKey<ComboboxContext> = Symbol("sinwan-ui.combobox");

function itemValueText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** Text of plain children (strings, numbers, elements around them); "" for anything else. */
function nodeText(node: SinwanNode | undefined): string {
  return flattenChildren(node)
    .map((child) => {
      if (typeof child === "string" || typeof child === "number") return String(child);
      if (isSinwanElement(child)) return nodeText(child.children);
      return "";
    })
    .join("")
    .trim();
}

/** The `value` of an input event's target ("" for anything else). */
function targetValue(target: EventTarget | null): string {
  return target !== null && "value" in target && typeof target.value === "string" ? target.value : "";
}

function openIfClosed(combobox: ComboboxContext): void {
  if (!combobox.open.value) combobox.setOpen(true);
}

function optionElements(list: HTMLElement | null): HTMLElement[] {
  if (!list?.isConnected) return [];
  return Array.from(
    list.querySelectorAll<HTMLElement>('[data-slot="combobox-item"]'),
  ).filter((el) => !el.hasAttribute("disabled"));
}

/**
 * Combobox value, query, open state, item labels, highlight and match counting
 * without default styles. Call from a root combobox component; parts use
 * `useCombobox()`.
 */
export function useComboboxRoot(props: ComboboxProps): ComboboxRootReturn {
  const openLocal = signal(props.defaultOpen ?? false);
  const open =
    "open" in props ? computed(() => Boolean(props.open)) : openLocal;
  const setOpenLocal = (next: boolean) => {
    if (!("open" in props)) openLocal.value = next;
  };
  const valueLocal = signal(props.defaultValue ?? "");
  const value =
    "value" in props ? computed(() => props.value ?? "") : valueLocal;
  const setValueLocal = (next: string) => {
    if (!("value" in props)) valueLocal.value = next;
  };
  const valuesLocal = signal<string[]>(props.defaultValues ?? []);
  const values =
    "values" in props ? computed(() => props.values ?? []) : valuesLocal;
  const labels = signal<ReadonlyMap<string, string>>(new Map());
  const registerLabel = (itemValue: string, text: string) => {
    if (!itemValue || !text) return;
    const current = untrack(() => labels.value);
    if (current.get(itemValue) === text) return;
    labels.value = new Map(current).set(itemValue, text);
  };
  const query = signal("");
  const filtering = signal(false);
  const itemMatch = new Map<symbol, boolean>();
  const matchCount = signal(0);
  const listEl = signal<HTMLElement | null>(null);
  const highlighted = signal<{ value: string; id: string } | null>(null);

  const recountMatches = () => {
    let next = 0;
    for (const hit of itemMatch.values()) {
      if (hit) next += 1;
    }
    matchCount.value = next;
  };

  const setOpen = (v: boolean) => {
    setOpenLocal(v);
    props.onOpenChange?.(v);
    if (!v) highlighted.value = null;
  };

  const highlightElement = (el: HTMLElement | undefined) => {
    highlighted.value = el
      ? { value: el.getAttribute("data-value") ?? "", id: el.id }
      : null;
    el?.scrollIntoView?.({ block: "nearest" });
  };

  const combobox: ComboboxContext = {
    open,
    setOpen,
    value,
    setValue: (v: string, text?: string) => {
      setValueLocal(v);
      if (text !== undefined) registerLabel(v, text);
      query.value = "";
      filtering.value = false;
      props.onValueChange?.(v);
      setOpenLocal(false);
      props.onOpenChange?.(false);
      highlighted.value = null;
    },
    clearValue: (close: boolean) => {
      setValueLocal("");
      query.value = "";
      filtering.value = !close;
      props.onValueChange?.("");
      if (close) {
        setOpenLocal(false);
        props.onOpenChange?.(false);
      }
    },
    label: computed(() => labels.value.get(value.value) ?? ""),
    labelFor: (itemValue) => labels.value.get(itemValue) ?? "",
    registerLabel,
    query,
    setQuery: (v: string) => {
      query.value = v;
      // The first match is highlighted once the list has re-rendered.
      combobox.requestHighlight("first");
    },
    filtering,
    matchCount,
    setItemMatch: (id, matches) => {
      if (itemMatch.get(id) === matches) return;
      itemMatch.set(id, matches);
      recountMatches();
    },
    clearItemMatch: (id) => {
      itemMatch.delete(id);
      recountMatches();
    },
    multiple: props.multiple ?? false,
    values,
    setValues: (next) => {
      if (!("values" in props)) valuesLocal.value = next;
      props.onValuesChange?.(next);
    },
    listId: usePartId("combobox-list"),
    listEl,
    highlighted,
    moveHighlight: (to) => {
      const options = optionElements(listEl.value);
      if (options.length === 0) {
        highlighted.value = null;
        return;
      }
      if (to === "first") {
        highlightElement(options[0]);
        return;
      }
      if (to === "selected") {
        const chosen = options.find((el) => el.getAttribute("aria-selected") === "true");
        highlightElement(chosen ?? options[0]);
        return;
      }
      const current = untrack(() => highlighted.value);
      const index = current ? options.findIndex((el) => el.id === current.id) : -1;
      const next =
        index === -1
          ? to === 1
            ? options[0]
            : options[options.length - 1]
          : options[(index + to + options.length) % options.length];
      highlightElement(next);
    },
    requestHighlight: (to) => {
      pendingHighlight = to;
      runPendingHighlight();
    },
    pickHighlighted: () => {
      const current = untrack(() => highlighted.value);
      if (!current || !untrack(() => open.value)) return false;
      const el = document.getElementById(current.id);
      if (!el) return false;
      el.click();
      return true;
    },
  };

  // A pending highlight waits for the open list to be in the page: the
  // popover mounts it after the open.
  let pendingHighlight: "first" | "selected" | null = null;
  function runPendingHighlight(attempt = 0) {
    queueMicrotask(() => {
      if (!pendingHighlight || !untrack(() => open.value)) return;
      const list = untrack(() => listEl.value);
      if (!list?.isConnected) {
        // The portal attaches the list a moment after its ref runs.
        if (attempt < 10) setTimeout(() => runPendingHighlight(attempt + 1), attempt === 0 ? 0 : 16);
        return;
      }
      const to = pendingHighlight;
      pendingHighlight = null;
      combobox.moveHighlight(to);
    });
  }
  effect(() => {
    void listEl.value;
    void open.value;
    runPendingHighlight();
  });

  provide(ComboboxKey, combobox);

  return {
    combobox,
    onPopoverOpenChange: setOpen,
  };
}

/**
 * Inject the combobox context. Must be used under a root that called
 * `useComboboxRoot` (or the default `<Combobox />`).
 */
export function useCombobox(consumer = "useCombobox"): ComboboxContext {
  const context = inject(ComboboxKey);
  if (!context) {
    throw new Error(`${consumer} must be used within a <Combobox />`);
  }
  return context;
}

/**
 * Ref callback that anchors the combobox popover to an element.
 */
export function useComboboxPopoverAnchor(): (element: HTMLElement | null) => void {
  const popover = inject(PopoverKey);
  return (element) => {
    if (popover) popover.triggerEl.value = element;
  };
}

/** Keyboard shared by the input, the chips input and the trigger button. */
function comboboxKeyDown(combobox: ComboboxContext, event: KeyboardEvent): void {
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const step = event.key === "ArrowDown" ? 1 : -1;
    if (!combobox.open.value || !combobox.listEl.value?.isConnected) {
      if (!combobox.open.value) combobox.setOpen(true);
      // The options render after the open: highlight the selected one then.
      combobox.requestHighlight("selected");
      return;
    }
    combobox.moveHighlight(step);
    return;
  }
  if (event.key === "Enter" && combobox.pickHighlighted()) {
    event.preventDefault();
  }
}

/**
 * Anchors the popover to an element and toggles the combobox open state;
 * the popover follows it.
 */
export function useComboboxTrigger(): ComboboxTriggerReturn {
  const combobox = useCombobox("ComboboxTrigger");
  return {
    setAnchor: useComboboxPopoverAnchor(),
    toggle: () => combobox.setOpen(!combobox.open.value),
    onKeyDown: (event) => comboboxKeyDown(combobox, event),
    open: combobox.open,
    listId: combobox.listId,
    activeId: computed(() => combobox.highlighted.value?.id),
  };
}

/**
 * Text input behavior: shows the query while filtering, otherwise the
 * selected item's text. Emptying the input clears the selection and stays open.
 */
export function useComboboxInput(
  oninput?: (event: Event) => void,
): ComboboxInputReturn {
  const combobox = useCombobox("ComboboxInput");
  const trigger = useComboboxTrigger();
  const open = () => openIfClosed(combobox);
  return {
    ...trigger,
    display: computed(() =>
      combobox.filtering.value
        ? combobox.query.value
        : combobox.label.value || combobox.value.value,
    ),
    onInput: (event) => {
      const next = targetValue(event.target);
      combobox.filtering.value = true;
      combobox.setQuery(next);
      if (next === "") combobox.clearValue(false);
      open();
      oninput?.(event);
    },
    onFocus: open,
  };
}

/**
 * Item selection, filter match and highlight. Registers its text (for the
 * input's label and the filter) and its match state (for `ComboboxEmpty`).
 * The filter matches the item's text and its value.
 */
export function useComboboxItem(props: ComboboxItemProps): ComboboxItemReturn {
  const combobox = useCombobox("ComboboxItem");
  const itemId = Symbol();
  const id = usePartId("combobox-option");
  const text = signal(nodeText(props.children));
  let itemEl: HTMLElement | null = null;
  effect(() => {
    combobox.registerLabel(itemValueText(props.value), text.value);
  });
  onMounted(() => {
    const domText = (itemEl?.textContent ?? "").trim();
    if (domText) text.value = domText;
  });
  const selected = computed(() => {
    const value = itemValueText(props.value);
    return combobox.multiple
      ? combobox.values.value.includes(value)
      : combobox.value.value === value;
  });
  const matches = computed(() => {
    const q = combobox.query.value.trim().toLowerCase();
    if (!q) return true;
    const hay = `${text.value} ${itemValueText(props.value)}`.toLowerCase();
    return hay.includes(q);
  });
  effect(() => {
    combobox.setItemMatch(itemId, matches.value);
  });
  onUnmounted(() => {
    combobox.clearItemMatch(itemId);
  });
  return {
    selected,
    matches,
    highlighted: computed(() => combobox.highlighted.value?.id === id),
    id,
    select: (event) => {
      const value = itemValueText(props.value);
      const target = event.currentTarget;
      const label = target instanceof HTMLElement ? (target.textContent ?? "").trim() : text.value;
      if (combobox.multiple) {
        const next = selected.value
          ? combobox.values.value.filter((v) => v !== value)
          : [...combobox.values.value, value];
        combobox.registerLabel(value, label);
        combobox.setValues(next);
        // Ready for the next search.
        combobox.query.value = "";
      } else {
        combobox.setValue(value, label);
      }
    },
    highlight: () => {
      combobox.highlighted.value = { value: itemValueText(props.value), id };
    },
    setItemEl: (element) => {
      itemEl = element;
    },
  };
}

/**
 * Removes one value from a multiple combobox.
 */
export function useComboboxChip(value: string | undefined): () => void {
  const combobox = useCombobox("ComboboxChip");
  return () => {
    if (!value) return;
    combobox.setValues(combobox.values.value.filter((v) => v !== value));
  };
}

/**
 * Query input inside the chips row. Typing filters and opens the list.
 */
export function useComboboxChipsInput(
  oninput?: (event: Event) => void,
): (event: Event) => void {
  const combobox = useCombobox("ComboboxChipsInput");
  return (event) => {
    combobox.setQuery(targetValue(event.target));
    openIfClosed(combobox);
    oninput?.(event);
  };
}

export function useComboboxAnchor(): Signal<HTMLElement | null> {
  return signal<HTMLElement | null>(null);
}
