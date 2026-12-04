/** Agent docs: llms.command.txt (next to this file). */
import { cc, getRawProps, inject, onMounted, provide, type SinwanNode } from "sinwan/component";
import { Show } from "sinwan/control-flow";
import { effect } from "sinwan/reactivity";
import { Check, Search } from "lucide";

import { Icon } from "../../../lib/icons";
import { cn } from "../../../lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../dialog";
import { InputGroup, InputGroupAddon } from "../input-group";
import {
  CommandDialogKey,
  useCommand,
  useCommandGroup,
  useCommandInput,
  useCommandItem,
  useCommandKeyDown,
  useCommandRoot,
  type CommandItemProps,
} from "./useCommand";

type CommandProps = {
  children?: SinwanNode;
  class?: string;
};

const Command = cc<CommandProps>(({ children, class: className }) => {
  useCommandRoot();
  return (
    <div
      data-slot="command"
      class={cn(
        "flex size-full flex-col overflow-hidden rounded-xl! bg-popover p-1 text-popover-foreground",
        className,
      )}
    >
      {children}
    </div>
  );
});

type CommandDialogProps = {
  children?: SinwanNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  title?: string;
  description?: string;
  class?: string;
  showCloseButton?: boolean;
};

const CommandDialog = cc(function CommandDialog(props: CommandDialogProps) {
  // The command input takes focus when the dialog opens.
  provide(CommandDialogKey, true);
  const {
    title = "Command Palette",
    description = "Search for a command to run...",
    children,
    class: className,
    showCloseButton = false,
    ...rest
  } = getRawProps(props);
  return (
    <Dialog {...rest}>
      <DialogHeader class="sr-only">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <DialogContent
        class={cn(
          "top-1/3 translate-y-0 overflow-hidden rounded-xl! p-0",
          className,
        )}
        showCloseButton={showCloseButton}
      >
        {children}
      </DialogContent>
    </Dialog>
  );
});

type CommandInputProps = {
  class?: string;
  placeholder?: string;
  /** Sets the query (typing still updates it). */
  value?: string;
  oninput?: (e: Event) => void;
  onkeydown?: (e: KeyboardEvent) => void;
  "aria-label"?: string;
};

const CommandInput = cc(function CommandInput(props: CommandInputProps) {
  const command = useCommand("CommandInput");
  const onInput = useCommandInput(props.oninput);
  const onKeyDown = useCommandKeyDown();
  const inDialog = inject(CommandDialogKey, false);
  let inputEl: HTMLInputElement | null = null;
  effect(() => {
    const next = props.value;
    if (next !== undefined) command.setQuery(next);
  });
  onMounted(() => {
    // The dialog focuses its own content first; the input takes it after.
    if (inDialog) setTimeout(() => inputEl?.focus(), 0);
  });
  return (
    <div data-slot="command-input-wrapper" class="p-1 pb-0">
      <InputGroup class="h-8! rounded-lg! border-input/30 bg-input/30 shadow-none! *:data-[slot=input-group-addon]:ps-2!">
        <input
          data-slot="command-input"
          class={cn(
            "w-full bg-transparent text-sm outline-hidden disabled:cursor-not-allowed disabled:opacity-50",
            props.class,
          )}
          ref={(el: HTMLInputElement | null) => (inputEl = el)}
          placeholder={props.placeholder}
          aria-label={props["aria-label"] ?? props.placeholder}
          role="combobox"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-controls={command.listId}
          aria-activedescendant={command.active.value ?? undefined}
          autocomplete="off"
          value={command.query.value}
          oninput={onInput}
          onkeydown={(event) => {
            props.onkeydown?.(event);
            if (!event.defaultPrevented) onKeyDown(event);
          }}
        />
        <InputGroupAddon>
          <Icon icon={Search} class="size-4 shrink-0 opacity-50" />
        </InputGroupAddon>
      </InputGroup>
    </div>
  );
});

type CommandListProps = {
  children?: SinwanNode;
  class?: string;
};

function CommandList({ class: className, children }: CommandListProps) {
  const command = useCommand("CommandList");
  return (
    <div
      data-slot="command-list"
      id={command.listId}
      ref={(el: HTMLElement | null) => {
        if (el) command.listEl.value = el;
        else if (command.listEl.value?.id === command.listId) command.listEl.value = null;
      }}
      class={cn(
        "no-scrollbar max-h-72 scroll-py-1 overflow-x-hidden overflow-y-auto outline-none",
        className,
      )}
      role="listbox"
    >
      {children}
    </div>
  );
}

type CommandEmptyProps = {
  children?: SinwanNode;
  class?: string;
};

function CommandEmpty({ class: className, children }: CommandEmptyProps) {
  const command = useCommand("CommandEmpty");
  return (
    <Show when={command.matchCount.value === 0} fallback={null}>
      <div
        data-slot="command-empty"
        class={cn("py-6 text-center text-sm", className)}
      >
        {children ?? "No results found."}
      </div>
    </Show>
  );
}

type CommandGroupProps = {
  children?: SinwanNode;
  class?: string;
  heading?: string;
};

function CommandGroup({ class: className, children, heading }: CommandGroupProps) {
  const group = useCommandGroup();
  return (
    <div
      data-slot="command-group"
      hidden={group.hidden.value}
      class={cn(
        "overflow-hidden p-1 text-foreground",
        className,
      )}
      role="group"
    >
      {heading ? (
        <div class="px-2 py-1.5 text-xs font-medium text-muted-foreground">
          {heading}
        </div>
      ) : null}
      {children}
    </div>
  );
}

type CommandSeparatorProps = {
  class?: string;
};

function CommandSeparator({ class: className }: CommandSeparatorProps) {
  return (
    <div
      data-slot="command-separator"
      class={cn("-mx-1 h-px bg-border", className)}
    />
  );
}

const CommandItem = cc(function CommandItem(props: CommandItemProps) {
  const item = useCommandItem(props);
  return (
    <Show when={item.matches.value} fallback={null}>
      <button
        type="button"
        role="option"
        id={item.id}
        tabIndex={-1}
        ref={item.setItemEl}
        aria-selected={item.highlighted.value ? "true" : "false"}
        aria-disabled={props.disabled ? "true" : undefined}
        data-selected={item.highlighted.value ? "true" : undefined}
        onmousemove={item.highlight}
        data-slot="command-item"
        data-disabled={(props.disabled ? "true" : undefined)}
        data-checked={(props.checked ? "true" : undefined)}
        disabled={Boolean(props.disabled)}
        class={cn(
          "group/command-item relative flex w-full cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none in-data-[slot=dialog-content]:rounded-lg! data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 hover:bg-muted hover:text-foreground focus:bg-muted focus:text-foreground data-[selected=true]:bg-muted data-[selected=true]:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
          props.class,
        )}
        onclick={props.onclick}
      >
        {props.children}
        <Icon
          icon={Check}
          class="ms-auto opacity-0 group-has-data-[slot=command-shortcut]/command-item:hidden group-data-[checked=true]/command-item:opacity-100"
        />
      </button>
    </Show>
  );
});

type CommandShortcutProps = {
  children?: SinwanNode;
  class?: string;
};

function CommandShortcut({ class: className, children }: CommandShortcutProps) {
  return (
    <span
      data-slot="command-shortcut"
      class={cn(
        "ms-auto text-xs tracking-widest text-muted-foreground group-data-[checked=true]/command-item:text-foreground",
        className,
      )}
    >
      {children}
    </span>
  );
}

export {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
};
