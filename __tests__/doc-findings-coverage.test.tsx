/**
 * Edge paths of the F1–F18 fixes: hook getters for custom UIs, rarely used
 * keys, and fallbacks.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { signal } from "sinwan/reactivity";

import { Calendar } from "../src/components/ui/calendar";
import { useChartRoot, useChartView } from "../src/components/ui/chart";
import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "../src/components/ui/combobox";
import { Command, CommandInput, CommandItem, CommandList } from "../src/components/ui/command";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "../src/components/ui/context-menu";
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger } from "../src/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../src/components/ui/dropdown-menu";
import { Menubar, MenubarContent, MenubarItem, MenubarMenu, MenubarTrigger } from "../src/components/ui/menubar";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "../src/components/ui/navigation-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../src/components/ui/select";
import { useToggleGroup, useToggleGroupItem, useToggleGroupRoot } from "../src/components/ui/toggle-group";
import { mountUi, setupDom, teardownDom, withSetup } from "./helpers";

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

describe("hook getters read the current props (custom UIs)", () => {
  test("toggle group root and item", () => {
    const tone = signal("a");
    const root = withSetup(() =>
      useToggleGroupRoot({
        get class() {
          return tone.value;
        },
        children: "kids",
      }),
    );
    expect(root.class).toBe("a");
    expect(root.children).toBe("kids");
    tone.value = "b";
    expect(root.class).toBe("b");
    const item = withSetup(() =>
      useToggleGroupItem({
        value: "x",
        get class() {
          return tone.value;
        },
        children: "item",
      }),
    );
    expect(item.class).toBe("b");
    expect(item.children).toBe("item");
    expect(withSetup(() => useToggleGroup()).variant).toBe("default");
  });

  test("chart root and view", () => {
    const style = signal("color: red");
    const onContext = () => undefined;
    const root = withSetup(() =>
      useChartRoot({
        config: {},
        class: "root",
        get style() {
          return style.value;
        },
        oncontextmenu: onContext,
        children: "kids",
      }),
    );
    expect(root.class).toBe("root");
    expect(root.style).toBe("color: red");
    expect(root.oncontextmenu).toBe(onContext);
    expect(root.children).toBe("kids");
    style.value = "color: blue";
    expect(root.style).toBe("color: blue");
    const view = withSetup(() =>
      useChartView({ option: null, class: "view", style: "height: 1px", oncontextmenu: onContext }),
    );
    expect(view.class).toBe("view");
    expect(view.style).toBe("height: 1px");
    expect(view.oncontextmenu).toBe(onContext);
  });
});

describe("command and combobox edges", () => {
  test("command: element children text, End, unknown keys, Enter with nothing highlighted, pointer", async () => {
    const ran: string[] = [];
    const view = mountUi(() => (
      <Command>
        <CommandInput />
        <CommandList>
          <CommandItem onclick={() => ran.push("one")}>
            <span>Item</span> {1}
          </CommandItem>
          <CommandItem disabled onclick={() => ran.push("off")}>
            Off
          </CommandItem>
          <CommandItem onclick={() => ran.push("two")}>Two</CommandItem>
        </CommandList>
      </Command>
    ));
    await tick();
    const input = view.query('[data-slot="command-input"]') as HTMLInputElement;
    const current = () => document.getElementById(input.getAttribute("aria-activedescendant") ?? "");
    key(input, "End");
    await tick();
    expect(current()?.textContent?.trim()).toBe("Two");
    expect(key(input, "x").defaultPrevented).toBe(false);
    expect(key(input, "ArrowDown", { ctrlKey: true }).defaultPrevented).toBe(false);
    const items = view.queryAll('[data-slot="command-item"]') as HTMLElement[];
    items[0]!.dispatchEvent(new MouseEvent("mousemove", { bubbles: true }));
    await tick();
    expect(current()?.textContent?.trim()).toBe("Item 1");
    items[1]!.dispatchEvent(new MouseEvent("mousemove", { bubbles: true }));
    await tick();
    expect(current()?.textContent?.trim()).toBe("Item 1");
    input.value = "item 1";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await tick();
    expect(view.queryAll('[role="option"]').map((el) => el.textContent?.trim())).toEqual(["Item 1"]);
    input.value = "zzz";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await tick();
    expect(input.getAttribute("aria-activedescendant")).toBeNull();
    expect(key(input, "Enter").defaultPrevented).toBe(false);
    expect(ran).toEqual([]);
    view.unmount();
  });

  test("combobox: element children text, ArrowUp from nothing, pointer highlight", async () => {
    const view = mountUi(() => (
      <Combobox defaultOpen>
        <ComboboxInput aria-label="Fruit" />
        <ComboboxContent>
          <ComboboxList>
            <ComboboxItem value="a">
              <b>Apple</b>
            </ComboboxItem>
            <ComboboxItem value="p">Pear</ComboboxItem>
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    ));
    await settle();
    const input = view.query("input") as HTMLInputElement;
    const current = () => document.getElementById(input.getAttribute("aria-activedescendant") ?? "");
    input.focus();
    key(input, "ArrowUp");
    await tick();
    expect(current()?.textContent?.trim()).toBe("Pear");
    const apple = document.querySelector('[data-value="a"]') as HTMLElement;
    apple.dispatchEvent(new MouseEvent("mousemove", { bubbles: true }));
    await tick();
    expect(current()?.textContent?.trim()).toBe("Apple");
    input.value = "app";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await settle();
    expect(document.querySelectorAll('[data-slot="combobox-item"]').length).toBe(1);
    view.unmount();
  });
});

describe("menus, select, drawer, navigation edges", () => {
  test("Tab closes dropdown, context and menubar menus", async () => {
    const view = mountUi(() => (
      <div>
        <DropdownMenu>
          <DropdownMenuTrigger>Open</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>One</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <ContextMenu>
          <ContextMenuTrigger>
            <div id="area" tabIndex={0}>Area</div>
          </ContextMenuTrigger>
          <ContextMenuContent>
            <ContextMenuItem>Copy</ContextMenuItem>
          </ContextMenuContent>
        </ContextMenu>
        <Menubar>
          <MenubarMenu>
            <MenubarTrigger>File</MenubarTrigger>
            <MenubarContent>
              <MenubarItem>New</MenubarItem>
            </MenubarContent>
          </MenubarMenu>
        </Menubar>
      </div>
    ));
    const openMenus = () => document.querySelectorAll('[role="menu"]').length;

    key(view.query('[data-slot="dropdown-menu-trigger"]'), "ArrowDown");
    await tick();
    expect(openMenus()).toBe(1);
    key(document.activeElement, "Tab");
    await settle();
    expect(openMenus()).toBe(0);

    view.query("#area")!.dispatchEvent(
      new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }),
    );
    await tick();
    expect(openMenus()).toBe(1);
    key(document.querySelector('[data-slot="context-menu-content"] [role="menuitem"]'), "Tab");
    await settle();
    expect(openMenus()).toBe(0);

    key(view.query('[data-slot="menubar-trigger"]'), "ArrowDown");
    await tick();
    expect(openMenus()).toBe(1);
    key(document.activeElement, "Tab");
    await settle();
    expect(openMenus()).toBe(0);
    view.unmount();
  });

  test("Tab in an open select closes it and returns to the trigger", async () => {
    const view = mountUi(() => (
      <Select defaultValue="a">
        <SelectTrigger aria-label="Letter">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">A</SelectItem>
          <SelectItem value="b">B</SelectItem>
        </SelectContent>
      </Select>
    ));
    const trigger = view.query('[data-slot="select-trigger"]') as HTMLElement;
    trigger.focus();
    key(trigger, "ArrowDown");
    await tick();
    expect(document.querySelector('[role="listbox"]')).not.toBeNull();
    key(document.activeElement, "Tab");
    await settle();
    expect(document.querySelector('[role="listbox"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    view.unmount();
  });

  test("a drawer without direction opens from the bottom", async () => {
    const view = mountUi(() => (
      <Drawer>
        <DrawerTrigger>Open</DrawerTrigger>
        <DrawerContent>
          <DrawerTitle>Title</DrawerTitle>
        </DrawerContent>
      </Drawer>
    ));
    (view.query("button") as HTMLElement).click();
    await tick();
    expect(
      document.querySelector('[data-slot="drawer-content"]')?.getAttribute("data-vaul-drawer-direction"),
    ).toBe("bottom");
    view.unmount();
  });

  test("leaving the viewport starts the hover close", async () => {
    const view = mountUi(() => (
      <NavigationMenu viewport>
        <NavigationMenuList>
          <NavigationMenuItem value="docs">
            <NavigationMenuTrigger>Docs</NavigationMenuTrigger>
            <NavigationMenuContent>Panel</NavigationMenuContent>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    ));
    const viewportHost = () =>
      view.query('[data-slot="navigation-menu-viewport"]')?.parentElement ?? null;
    viewportHost()?.dispatchEvent(new MouseEvent("mouseleave"));
    view.query('[data-slot="navigation-menu-trigger"]')!.dispatchEvent(new MouseEvent("mouseenter"));
    await tick();
    expect(view.query('[data-slot="navigation-menu-content"]')).not.toBeNull();
    viewportHost()?.dispatchEvent(new MouseEvent("mouseleave"));
    await settle();
    expect(view.query('[data-slot="navigation-menu-content"]')).toBeNull();
    view.unmount();
  });
});

describe("calendar keyboard edges", () => {
  test("disabled days are skipped; other keys are left alone; PageDown moves a month", async () => {
    const view = mountUi(() => (
      <Calendar
        defaultMonth={new Date(2024, 0, 1)}
        selected={new Date(2024, 0, 10)}
        disabled={(date) => date.getDate() === 11}
        locale="en-US"
      />
    ));
    const start = view.query('[data-date="2024-01-10"]') as HTMLElement;
    start.focus();
    key(start, "ArrowRight");
    await tick();
    expect(document.activeElement?.getAttribute("data-date")).toBe("2024-01-12");
    expect(key(document.activeElement, "a").defaultPrevented).toBe(false);
    expect(key(document.activeElement, "ArrowLeft", { altKey: true }).defaultPrevented).toBe(false);
    key(document.activeElement, "PageDown");
    await tick();
    expect(document.activeElement?.getAttribute("data-date")).toBe("2024-02-12");
    view.unmount();
  });

  test("RTL mirrors the Left / Right arrows", async () => {
    const view = mountUi(() => (
      <Calendar defaultMonth={new Date(2024, 0, 1)} selected={new Date(2024, 0, 10)} dir="rtl" locale="en-US" />
    ));
    const start = view.query('[data-date="2024-01-10"]') as HTMLElement;
    start.focus();
    key(start, "ArrowLeft");
    await tick();
    expect(document.activeElement?.getAttribute("data-date")).toBe("2024-01-11");
    key(document.activeElement, "ArrowRight");
    await tick();
    expect(document.activeElement?.getAttribute("data-date")).toBe("2024-01-10");
    view.unmount();
  });
});
