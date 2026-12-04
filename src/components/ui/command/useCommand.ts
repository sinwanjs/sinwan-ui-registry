/** Agent docs: llms.command.txt (next to this file). */
import {
  inject,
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
import { flattenChildren, isSinwanElement } from "sinwan-ui-core/types";

export type CommandContext = {
  query: Signal<string>;
  setQuery: (value: string) => void;
  matchCount: Signal<number>;
  setItemMatch: (id: symbol, matches: boolean) => void;
  clearItemMatch: (id: symbol) => void;
  /** The `id` of the list element (the input's `aria-controls`). */
  listId: string;
  /** The list element (set by `CommandList`). */
  listEl: Signal<HTMLElement | null>;
  /** The `id` of the highlighted item (the input's `aria-activedescendant`). */
  active: Signal<string | null>;
  /** Moves the highlight between the shown, enabled items (wrapping). */
  move: (to: 1 | -1 | "first" | "last") => void;
  /** Clicks the highlighted item; false when nothing is highlighted. */
  runActive: () => boolean;
};

export type CommandItemProps = {
  children?: SinwanNode;
  class?: string;
  /** Matched with the item's text and `keywords`; defaults to the text. */
  value?: string;
  keywords?: string[];
  disabled?: boolean;
  checked?: boolean;
  onclick?: (e: MouseEvent) => void;
};

export type CommandItemReturn = {
  matches: Computed<boolean>;
  /** The item element's `id`. */
  id: string;
  /** Whether the item is highlighted (`aria-selected`). */
  highlighted: Computed<boolean>;
  /** Highlights the item (on pointer move). */
  highlight: () => void;
  /** Ref for the item element (reads its text for matching). */
  setItemEl: (el: HTMLElement | null) => void;
};

export type CommandGroupContext = {
  setItemMatch: (id: symbol, matches: boolean) => void;
  clearItemMatch: (id: symbol) => void;
};

export type CommandGroupReturn = {
  /** True when the group has items and none of them match the query. */
  hidden: Computed<boolean>;
};

const CommandKey: InjectionKey<CommandContext> = Symbol("sinwan-ui.command");
const CommandGroupKey: InjectionKey<CommandGroupContext> = Symbol("sinwan-ui.command-group");
/** Provided by `CommandDialog`: its input takes focus when the dialog opens. */
export const CommandDialogKey: InjectionKey<boolean> = Symbol("sinwan-ui.command-dialog");

function itemValueText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** The text of a node tree (strings and numbers, through elements). */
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

function itemElements(list: HTMLElement | null): HTMLElement[] {
  if (!list?.isConnected) return [];
  return Array.from(list.querySelectorAll<HTMLElement>('[data-slot="command-item"]')).filter(
    (el) => !el.hasAttribute("disabled") && el.closest("[hidden]") === null,
  );
}

function createMatchCounter() {
  const itemMatch = new Map<symbol, boolean>();
  const matchCount = signal(0);
  const itemCount = signal(0);
  const recount = () => {
    let next = 0;
    for (const hit of itemMatch.values()) {
      if (hit) next += 1;
    }
    matchCount.value = next;
    itemCount.value = itemMatch.size;
  };
  return {
    matchCount,
    itemCount,
    setItemMatch: (id: symbol, matches: boolean) => {
      if (itemMatch.get(id) === matches) return;
      itemMatch.set(id, matches);
      recount();
    },
    clearItemMatch: (id: symbol) => {
      itemMatch.delete(id);
      recount();
    },
  };
}

/**
 * Command query, match counting and the highlighted item without default
 * styles. Call from a root command component; parts use `useCommand()`.
 */
export function useCommandRoot(): CommandContext {
  const query = signal("");
  const counter = createMatchCounter();
  const listEl = signal<HTMLElement | null>(null);
  const active = signal<string | null>(null);

  const command: CommandContext = {
    query,
    setQuery: (v) => {
      if (untrack(() => query.value) === v) return;
      query.value = v;
      // A new query highlights its first match once the list re-rendered.
      queueMicrotask(() => command.move("first"));
    },
    matchCount: counter.matchCount,
    setItemMatch: counter.setItemMatch,
    clearItemMatch: counter.clearItemMatch,
    listId: usePartId("command-list"),
    listEl,
    active,
    move: (to) => {
      const items = itemElements(untrack(() => listEl.value));
      if (items.length === 0) {
        active.value = null;
        return;
      }
      const current = untrack(() => active.value);
      const index = items.findIndex((el) => el.id === current);
      let next: HTMLElement | undefined;
      if (to === "first") next = items[0];
      else if (to === "last") next = items[items.length - 1];
      else if (index === -1) next = to === 1 ? items[0] : items[items.length - 1];
      else next = items[(index + to + items.length) % items.length];
      active.value = next?.id ?? null;
      next?.scrollIntoView?.({ block: "nearest" });
    },
    runActive: () => {
      const id = untrack(() => active.value);
      const el = id ? document.getElementById(id) : null;
      if (!el || el.hasAttribute("disabled")) return false;
      el.click();
      return true;
    },
  };

  // Keep a highlight on a shown item: when the highlighted item is filtered
  // out (or nothing is highlighted yet), the first shown item takes it.
  effect(() => {
    void counter.matchCount.value;
    if (!listEl.value) return;
    queueMicrotask(() => {
      const items = itemElements(untrack(() => listEl.value));
      const current = untrack(() => active.value);
      if (!items.some((el) => el.id === current)) active.value = items[0]?.id ?? null;
    });
  });

  provide(CommandKey, command);
  return command;
}

/**
 * Inject the command context. Must be used under a root that called
 * `useCommandRoot` (or the default `<Command />`).
 */
export function useCommand(consumer = "useCommand"): CommandContext {
  const context = inject(CommandKey);
  if (!context) {
    throw new Error(`${consumer} must be used within a <Command />`);
  }
  return context;
}

/**
 * Input handler that updates the command query, then calls `oninput`.
 */
export function useCommandInput(
  oninput?: (event: Event) => void,
): (event: Event) => void {
  const command = useCommand("CommandInput");
  return (event) => {
    command.setQuery(targetValue(event.target));
    oninput?.(event);
  };
}

/**
 * Keyboard handler for the command input: ArrowDown / ArrowUp move the
 * highlight (wrapping), Home / End jump, Enter runs the highlighted item.
 */
export function useCommandKeyDown(): (event: KeyboardEvent) => void {
  const command = useCommand("CommandInput");
  return (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    switch (event.key) {
      case "ArrowDown":
        command.move(1);
        break;
      case "ArrowUp":
        command.move(-1);
        break;
      case "Home":
        command.move("first");
        break;
      case "End":
        command.move("last");
        break;
      case "Enter":
        if (!command.runActive()) return;
        break;
      default:
        return;
    }
    event.preventDefault();
  };
}

/**
 * Group match counting: `hidden` is true when the group has items and none
 * of them match. Call from a group component.
 */
export function useCommandGroup(): CommandGroupReturn {
  const counter = createMatchCounter();
  provide(CommandGroupKey, {
    setItemMatch: counter.setItemMatch,
    clearItemMatch: counter.clearItemMatch,
  });
  return {
    hidden: computed(() => counter.itemCount.value > 0 && counter.matchCount.value === 0),
  };
}

/**
 * Item filter match against its text, `value` and `keywords`. Registers its
 * match state so `CommandEmpty` and its group know when nothing matches.
 */
export function useCommandItem(props: CommandItemProps): CommandItemReturn {
  const command = useCommand("CommandItem");
  const group = inject(CommandGroupKey, null);
  const itemId = Symbol();
  const id = usePartId("command-item");
  // The rendered text (read once mounted) covers children that are components.
  const domText = signal("");
  const matches = computed(() => {
    const q = command.query.value.trim().toLowerCase();
    if (!q) return true;
    const keywords = Array.isArray(props.keywords) ? props.keywords : [];
    const hay = [domText.value || nodeText(props.children), itemValueText(props.value), ...keywords]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
  effect(() => {
    const hit = matches.value;
    untrack(() => {
      command.setItemMatch(itemId, hit);
      group?.setItemMatch(itemId, hit);
    });
  });
  onUnmounted(() => {
    command.clearItemMatch(itemId);
    group?.clearItemMatch(itemId);
    if (untrack(() => command.active.value) === id) command.active.value = null;
  });
  return {
    matches,
    id,
    highlighted: computed(() => command.active.value === id),
    highlight: () => {
      if (!props.disabled && untrack(() => command.active.value) !== id) command.active.value = id;
    },
    setItemEl: (el) => {
      const text = el?.textContent?.trim() ?? "";
      if (text) domText.value = text;
    },
  };
}
