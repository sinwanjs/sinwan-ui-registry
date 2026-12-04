/**
 * Regressions for the agent-docs findings F11–F14 (menus, select, combobox,
 * command keyboard and ARIA).
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { signal } from "sinwan/reactivity";

import {
  Combobox,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  ComboboxTrigger,
} from "../src/components/ui/combobox";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "../src/components/ui/command";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "../src/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "../src/components/ui/dropdown-menu";
import { Menubar, MenubarContent, MenubarItem, MenubarMenu, MenubarTrigger } from "../src/components/ui/menubar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../src/components/ui/select";
import { mountUi, setupDom, teardownDom } from "./helpers";

beforeEach(() => {
  setupDom();
});

afterEach(() => {
  teardownDom();
});

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const settle = () => new Promise((resolve) => setTimeout(resolve, 250));

function key(target: Element | null, name: string, init: KeyboardEventInit = {}): KeyboardEvent {
  if (!target) throw new Error(`no target for ${name}`);
  const event = new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

const active = () => document.activeElement;
const activeText = () => document.activeElement?.textContent?.trim();

describe("F11 — dropdown menu keyboard", () => {
  test("keyboard open focuses the first item; arrows, End, typeahead; Escape returns focus", async () => {
    const picked: string[] = [];
    const view = mountUi(() => (
      <DropdownMenu>
        <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onclick={() => picked.push("edit")}>Edit</DropdownMenuItem>
          <DropdownMenuItem disabled>Copy</DropdownMenuItem>
          <DropdownMenuItem onclick={() => picked.push("archive")}>Archive</DropdownMenuItem>
          <DropdownMenuItem>Delete</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ));
    const trigger = view.query('[data-slot="dropdown-menu-trigger"]') as HTMLElement;
    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    trigger.focus();
    trigger.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
    await tick();
    const menu = view.query('[role="menu"]');
    expect(trigger.getAttribute("aria-controls")).toBe(menu?.id ?? "missing");
    expect(activeText()).toBe("Edit");
    key(active(), "ArrowDown");
    expect(activeText()).toBe("Archive");
    key(active(), "End");
    expect(activeText()).toBe("Delete");
    key(active(), "e");
    expect(activeText()).toBe("Edit");
    key(active(), "Escape");
    await tick();
    expect(active()).toBe(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    view.unmount();
  });

  test("a pointer open focuses the menu itself; ArrowDown then reaches the first item", async () => {
    const view = mountUi(() => (
      <DropdownMenu>
        <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Edit</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ));
    const trigger = view.query('[data-slot="dropdown-menu-trigger"]') as HTMLElement;
    trigger.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    await tick();
    expect(active()?.getAttribute("role")).toBe("menu");
    key(active(), "ArrowDown");
    expect(activeText()).toBe("Edit");
    active()?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    await tick();
    expect(active()).toBe(trigger);
    view.unmount();
  });

  test("ArrowDown on the closed trigger opens it; a submenu opens with ArrowRight", async () => {
    const view = mountUi(() => (
      <DropdownMenu>
        <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Edit</DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>Share</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem>Email</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
    ));
    const trigger = view.query('[data-slot="dropdown-menu-trigger"]') as HTMLElement;
    expect(key(trigger, "ArrowDown").defaultPrevented).toBe(true);
    await tick();
    expect(activeText()).toBe("Edit");
    key(active(), "ArrowDown");
    expect(activeText()).toContain("Share");
    key(active(), "ArrowRight");
    await tick();
    expect(activeText()).toBe("Email");
    key(active(), "ArrowLeft");
    await tick();
    expect(activeText()).toContain("Share");
    view.unmount();
  });
});

describe("F11 — menubar keyboard and roles", () => {
  test("triggers are menuitems; Left/Right move between them; ArrowDown opens", async () => {
    const view = mountUi(() => (
      <Menubar>
        <MenubarMenu>
          <MenubarTrigger>File</MenubarTrigger>
          <MenubarContent>
            <MenubarItem>New</MenubarItem>
          </MenubarContent>
        </MenubarMenu>
        <MenubarMenu>
          <MenubarTrigger>Edit</MenubarTrigger>
          <MenubarContent>
            <MenubarItem>Undo</MenubarItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>
    ));
    const [file, edit] = view.queryAll('[data-slot="menubar-trigger"]') as HTMLElement[];
    if (!file || !edit) throw new Error("missing triggers");
    for (const trigger of [file, edit]) {
      expect(trigger.getAttribute("role")).toBe("menuitem");
      expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    }
    file.focus();
    key(file, "ArrowRight");
    expect(active()).toBe(edit);
    key(edit, "ArrowRight");
    expect(active()).toBe(file);
    key(file, "ArrowDown");
    await tick();
    expect(activeText()).toBe("New");
    key(active(), "ArrowRight");
    await tick();
    expect(edit.getAttribute("aria-expanded")).toBe("true");
    expect(file.getAttribute("aria-expanded")).toBe("false");
    expect(activeText()).toBe("Undo");
    key(active(), "Escape");
    await tick();
    expect(active()).toBe(edit);
    view.unmount();
  });
});

describe("F11 — context menu from the keyboard", () => {
  test("the Menu key opens at the focused element, focuses the first item and returns focus", async () => {
    const view = mountUi(() => (
      <ContextMenu>
        <ContextMenuTrigger>
          <button type="button" id="row">Row</button>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem>Rename</ContextMenuItem>
          <ContextMenuItem>Delete</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
    ));
    const row = view.query("#row") as HTMLElement;
    row.focus();
    row.dispatchEvent(new PointerEvent("contextmenu", { bubbles: true, cancelable: true, pointerType: "" }));
    await tick();
    expect(activeText()).toBe("Rename");
    key(active(), "ArrowDown");
    expect(activeText()).toBe("Delete");
    key(active(), "Escape");
    await tick();
    expect(active()).toBe(row);
    view.unmount();
  });
});

describe("F12 — select focus and ARIA", () => {
  test("opening focuses the selected option; Home/End/typeahead; a pick refocuses the trigger", async () => {
    const value = signal("usd");
    const view = mountUi(() => (
      <Select value={value.value} onValueChange={(next) => (value.value = next)}>
        <SelectTrigger aria-label="Currency">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="eur">Euro</SelectItem>
          <SelectItem value="usd">Dollar</SelectItem>
          <SelectItem value="gbp">Pound</SelectItem>
          <SelectItem value="mad" disabled>Dirham</SelectItem>
        </SelectContent>
      </Select>
    ));
    await tick();
    const trigger = view.query('[data-slot="select-trigger"]') as HTMLElement;
    expect(trigger.getAttribute("aria-haspopup")).toBe("listbox");
    trigger.focus();
    trigger.click();
    await tick();
    const listbox = view.query('[role="listbox"]');
    expect(trigger.getAttribute("aria-controls")).toBe(listbox?.id ?? "missing");
    expect(activeText()).toBe("Dollar");
    key(active(), "End");
    expect(activeText()).toBe("Pound");
    key(active(), "Home");
    expect(activeText()).toBe("Euro");
    key(active(), "p");
    expect(activeText()).toBe("Pound");
    key(active(), "Enter");
    await settle();
    expect(value.value).toBe("gbp");
    expect(active()).toBe(trigger);
    expect(key(trigger, "ArrowDown").defaultPrevented).toBe(true);
    await tick();
    expect(activeText()).toBe("Pound");
    view.unmount();
  });
});

function typeInto(input: HTMLInputElement, text: string): void {
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("F13 — combobox", () => {
  test("filters on the item text, shows the label of a preset value, follows external values", async () => {
    const value = signal("fr");
    const view = mountUi(() => (
      <Combobox value={value.value} onValueChange={(next) => (value.value = next)}>
        <ComboboxInput placeholder="Country" aria-label="Country" />
        <ComboboxContent>
          <ComboboxList>
            <ComboboxItem value="fr">France</ComboboxItem>
            <ComboboxItem value="ma">Morocco</ComboboxItem>
            <ComboboxItem value="es">Spain</ComboboxItem>
          </ComboboxList>
          <ComboboxEmpty />
        </ComboboxContent>
      </Combobox>
    ));
    await tick();
    const input = view.query("input") as HTMLInputElement;
    expect(input.value).toBe("France");
    expect(input.getAttribute("aria-label")).toBe("Country");
    expect(input.getAttribute("role")).toBe("combobox");
    expect(input.getAttribute("aria-expanded")).toBe("false");
    value.value = "es";
    await tick();
    expect(input.value).toBe("Spain");
    input.focus();
    typeInto(input, "mor");
    await tick();
    expect(input.getAttribute("aria-expanded")).toBe("true");
    const listbox = view.query('[role="listbox"]');
    expect(input.getAttribute("aria-controls")).toBe(listbox?.id ?? "missing");
    expect(view.queryAll('[role="option"]').map((el) => el.textContent?.trim())).toEqual(["Morocco"]);
    view.unmount();
  });

  test("ArrowDown / ArrowUp highlight options (aria-activedescendant) and Enter picks", async () => {
    const value = signal("");
    const view = mountUi(() => (
      <Combobox value={value.value} onValueChange={(next) => (value.value = next)}>
        <ComboboxInput aria-label="Country" />
        <ComboboxContent>
          <ComboboxList>
            <ComboboxItem value="fr">France</ComboboxItem>
            <ComboboxItem value="ma">Morocco</ComboboxItem>
            <ComboboxItem value="es">Spain</ComboboxItem>
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    ));
    const input = view.query("input") as HTMLInputElement;
    input.focus();
    key(input, "ArrowDown");
    // The list opens first; the highlight follows once the popover has attached it.
    await settle();
    const highlighted = () => document.getElementById(input.getAttribute("aria-activedescendant") ?? "");
    expect(highlighted()?.textContent?.trim()).toBe("France");
    key(input, "ArrowDown");
    key(input, "ArrowDown");
    await tick();
    expect(highlighted()?.textContent?.trim()).toBe("Spain");
    expect(highlighted()?.hasAttribute("data-highlighted")).toBe(true);
    key(input, "ArrowUp");
    await tick();
    expect(key(input, "Enter").defaultPrevented).toBe(true);
    await settle();
    expect(value.value).toBe("ma");
    expect(input.value).toBe("Morocco");
    view.unmount();
  });

  test("multiple: defaultValues, onValuesChange, and a controlled values prop", async () => {
    const changes: string[][] = [];
    const values = signal<string[]>(["red"]);
    const view = mountUi(() => (
      <div>
        <Combobox multiple defaultValues={["blue"]} onValuesChange={(next) => changes.push(next)}>
          <ComboboxTrigger>
            <ComboboxValue placeholder="Colors" />
          </ComboboxTrigger>
          <ComboboxContent>
            <ComboboxList>
              <ComboboxItem value="red">Red</ComboboxItem>
              <ComboboxItem value="blue">Blue</ComboboxItem>
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
        <Combobox multiple values={values.value} onValuesChange={(next) => (values.value = next)}>
          <ComboboxChips>
            <ComboboxChipsInput placeholder="Tags" />
          </ComboboxChips>
          <ComboboxContent>
            <ComboboxList>
              <ComboboxItem value="red">Red</ComboboxItem>
              <ComboboxItem value="blue">Blue</ComboboxItem>
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
      </div>
    ));
    view.click('[data-slot="combobox-trigger"]');
    await tick();
    const option = (text: string) =>
      view.queryAll('[role="option"]').find((el) => el.textContent?.trim() === text) as HTMLElement | undefined;
    expect(option("Blue")?.getAttribute("aria-selected")).toBe("true");
    option("Red")?.click();
    await tick();
    expect(changes.at(-1)).toEqual(["blue", "red"]);
    view.click('[data-slot="combobox-trigger"]');
    await settle();
    const chipsInput = view.query('[data-slot="combobox-chip-input"]') as HTMLInputElement;
    chipsInput.focus();
    typeInto(chipsInput, "bl");
    await tick();
    option("Blue")?.click();
    await tick();
    expect(values.value).toEqual(["red", "blue"]);
    expect(chipsInput.value).toBe("");
    view.unmount();
  });
});

describe("F14 — command", () => {
  test("items without a value match their text; empty groups hide; keyboard runs the highlighted item", async () => {
    const ran: string[] = [];
    const view = mountUi(() => (
      <Command>
        <CommandInput placeholder="Search" />
        <CommandList>
          <CommandEmpty>Nothing.</CommandEmpty>
          <CommandGroup heading="Pages">
            <CommandItem onclick={() => ran.push("calendar")}>Calendar</CommandItem>
            <CommandItem value="dash" onclick={() => ran.push("dashboard")}>Dashboard</CommandItem>
          </CommandGroup>
          <CommandGroup heading="Actions">
            <CommandItem value="invoice" keywords={["bill"]} onclick={() => ran.push("invoice")}>
              New invoice
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    ));
    await tick();
    const input = view.query('[data-slot="command-input"]') as HTMLInputElement;
    expect(input.getAttribute("role")).toBe("combobox");
    const list = view.query('[data-slot="command-list"]');
    expect(input.getAttribute("aria-controls")).toBe(list?.id ?? "missing");
    const groups = () => view.queryAll('[data-slot="command-group"]') as HTMLElement[];
    typeInto(input, "cal");
    await tick();
    expect(view.queryAll('[role="option"]').map((el) => el.textContent?.trim())).toEqual(["Calendar"]);
    expect(groups().map((group) => group.hidden)).toEqual([false, true]);
    typeInto(input, "");
    await tick();
    const current = () => document.getElementById(input.getAttribute("aria-activedescendant") ?? "");
    expect(current()?.textContent?.trim()).toBe("Calendar");
    key(input, "ArrowDown");
    key(input, "ArrowDown");
    await tick();
    expect(current()?.textContent?.trim()).toBe("New invoice");
    expect(current()?.getAttribute("aria-selected")).toBe("true");
    key(input, "Home");
    key(input, "ArrowUp");
    await tick();
    expect(current()?.textContent?.trim()).toBe("New invoice");
    key(input, "Enter");
    expect(ran).toEqual(["invoice"]);
    view.unmount();
  });

  test("CommandInput's value drives the query; CommandDialog focuses the input", async () => {
    const query = signal("bill");
    const open = signal(false);
    const view = mountUi(() => (
      <div>
        <Command>
          <CommandInput value={query.value} />
          <CommandList>
            <CommandItem value="invoice" keywords={["bill"]}>New invoice</CommandItem>
            <CommandItem value="dash">Dashboard</CommandItem>
          </CommandList>
        </Command>
        <CommandDialog open={open.value} onOpenChange={(next) => (open.value = next)}>
          <Command>
            <CommandInput placeholder="Type a command" />
            <CommandList>
              <CommandItem value="settings">Settings</CommandItem>
            </CommandList>
          </Command>
        </CommandDialog>
      </div>
    ));
    await tick();
    expect(view.queryAll('[role="option"]').map((el) => el.textContent?.trim())).toEqual(["New invoice"]);
    query.value = "dash";
    await tick();
    expect(view.queryAll('[role="option"]').map((el) => el.textContent?.trim())).toEqual(["Dashboard"]);
    open.value = true;
    await settle();
    expect(active()?.getAttribute("placeholder")).toBe("Type a command");
    open.value = false;
    await settle();
    view.unmount();
  });
});
