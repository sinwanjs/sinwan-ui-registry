/**
 * Regressions for the agent-docs findings F15–F18 (calendar, navigation
 * menu, data table, sidebar).
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { signal } from "sinwan/reactivity";

import type { RowSelectionState } from "@tanstack/table-core";

import { Calendar } from "../src/components/ui/calendar";
import {
  createDataTableColumnHelper,
  DataTable,
  DataTableColumnHeader,
  DataTableSelectAll,
  DataTableSelectRow,
  type DataTableInstance,
  type DataTableLabels,
} from "../src/components/ui/data-table";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "../src/components/ui/navigation-menu";
import {
  SidebarGroupAction,
  SidebarGroupLabel,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuSubButton,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
  type SidebarContext,
} from "../src/components/ui/sidebar";
import { mountUi, setupDom, teardownDom } from "./helpers";

beforeEach(() => {
  setupDom();
});

afterEach(() => {
  teardownDom();
});

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function key(target: Element | null, name: string, init: KeyboardEventInit = {}): KeyboardEvent {
  if (!target) throw new Error(`no target for ${name}`);
  const event = new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

const activeDate = () => document.activeElement?.getAttribute("data-date");

describe("F15 — calendar", () => {
  const caption = (root: Element) =>
    root.querySelector('[data-slot="calendar-caption"]')?.textContent?.trim();
  const hasDay = (root: Element, iso: string) => root.querySelector(`[data-date="${iso}"]`) !== null;

  test("Previous / Next change the grid (uncontrolled)", async () => {
    const view = mountUi(() => (
      <Calendar defaultMonth={new Date(2024, 0, 1)} locale="en-US" showOutsideDays={false} />
    ));
    expect(caption(view.root)).toBe("January 2024");
    expect(hasDay(view.root, "2024-01-31")).toBe(true);
    view.click('[aria-label="Next month"]');
    await tick();
    expect(caption(view.root)).toBe("February 2024");
    expect(hasDay(view.root, "2024-02-29")).toBe(true);
    expect(hasDay(view.root, "2024-01-31")).toBe(false);
    view.click('[aria-label="Previous month"]');
    view.click('[aria-label="Previous month"]');
    await tick();
    expect(caption(view.root)).toBe("December 2023");
    view.unmount();
  });

  test("a controlled month and the dropdowns move the grid; two months follow", async () => {
    const month = signal(new Date(2024, 0, 1));
    const view = mountUi(() => (
      <div>
        <div id="controlled">
          <Calendar
            month={month.value}
            onMonthChange={(next) => (month.value = next)}
            numberOfMonths={2}
            locale="en-US"
          />
        </div>
        <div id="dropdown">
          <Calendar
            defaultMonth={new Date(2024, 0, 1)}
            captionLayout="dropdown"
            fromYear={2020}
            toYear={2030}
            locale="en-US"
          />
        </div>
      </div>
    ));
    const controlled = view.query("#controlled")!;
    const captions = () =>
      Array.from(controlled.querySelectorAll('[data-slot="calendar-caption"]')).map((el) =>
        el.textContent?.trim(),
      );
    expect(captions()).toEqual(["January 2024", "February 2024"]);
    month.value = new Date(2024, 5, 1);
    await tick();
    expect(captions()).toEqual(["June 2024", "July 2024"]);
    (controlled.querySelector('[aria-label="Next month"]') as HTMLElement).click();
    await tick();
    expect(captions()).toEqual(["July 2024", "August 2024"]);

    const dropdown = view.query("#dropdown")!;
    const monthSelect = dropdown.querySelector('[aria-label="Month"]') as HTMLSelectElement;
    monthSelect.value = "4";
    monthSelect.dispatchEvent(new Event("change", { bubbles: true }));
    await tick();
    expect(dropdown.querySelector('[data-date="2024-05-31"]')).not.toBeNull();
    const yearSelect = dropdown.querySelector('[aria-label="Year"]') as HTMLSelectElement;
    yearSelect.value = "2026";
    yearSelect.dispatchEvent(new Event("change", { bubbles: true }));
    await tick();
    expect(dropdown.querySelector('[data-date="2026-05-31"]')).not.toBeNull();
    view.unmount();
  });

  test("day buttons are named, pressed when selected, in a grid", async () => {
    const view = mountUi(() => (
      <Calendar defaultMonth={new Date(2024, 0, 1)} selected={new Date(2024, 0, 15)} locale="en-US" />
    ));
    const grid = view.query('[role="grid"]');
    expect(grid).not.toBeNull();
    expect(view.queryAll('[role="columnheader"]').length).toBe(7);
    expect(view.queryAll('[role="row"]').length).toBeGreaterThan(4);
    const day = view.query('[data-date="2024-01-15"]')!;
    expect(day.closest('[role="gridcell"]')).not.toBeNull();
    expect(day.getAttribute("aria-label")).toContain("January 15, 2024");
    expect(day.getAttribute("aria-pressed")).toBe("true");
    expect(view.query('[data-date="2024-01-16"]')?.getAttribute("aria-pressed")).toBe("false");
    view.unmount();
  });

  test("roving tabindex and arrow / Home / End / PageUp / PageDown keys", async () => {
    let picked: Date | undefined;
    const view = mountUi(() => (
      <Calendar
        defaultMonth={new Date(2024, 0, 1)}
        selected={new Date(2024, 0, 31)}
        onSelect={(next) => (picked = next instanceof Date ? next : undefined)}
        locale="en-US"
      />
    ));
    const tabbable = () =>
      (view.queryAll("[data-date]") as HTMLElement[]).filter((el) => el.tabIndex === 0);
    expect(tabbable().map((el) => el.getAttribute("data-date"))).toEqual(["2024-01-31"]);
    const start = view.query('[data-date="2024-01-31"]') as HTMLElement;
    start.focus();
    key(start, "ArrowLeft");
    await tick();
    expect(activeDate()).toBe("2024-01-30");
    key(document.activeElement, "ArrowUp");
    await tick();
    expect(activeDate()).toBe("2024-01-23");
    key(document.activeElement, "ArrowDown");
    key(document.activeElement, "ArrowRight");
    await tick();
    expect(activeDate()).toBe("2024-01-31");
    key(document.activeElement, "ArrowRight");
    await tick();
    // Moving past the last day shows the next month and keeps focus on the day.
    expect(activeDate()).toBe("2024-02-01");
    expect(caption(view.root)).toBe("February 2024");
    key(document.activeElement, "PageUp");
    await tick();
    expect(activeDate()).toBe("2024-01-01");
    expect(caption(view.root)).toBe("January 2024");
    key(document.activeElement, "End");
    await tick();
    // 2024-01-01 is a Monday; the week (Sunday first) ends on Saturday the 6th.
    expect(activeDate()).toBe("2024-01-06");
    key(document.activeElement, "Home");
    await tick();
    expect(activeDate()).toBe("2023-12-31");
    expect(tabbable().map((el) => el.getAttribute("data-date"))).toEqual(["2023-12-31"]);
    key(document.activeElement, "PageDown", { shiftKey: true });
    await tick();
    expect(activeDate()).toBe("2024-12-31");
    (document.activeElement as HTMLElement).click();
    expect(picked?.getFullYear()).toBe(2024);
    expect(picked?.getMonth()).toBe(11);
    view.unmount();
  });
});

describe("F15 — calendar selection stays live", () => {
  test("a pick updates the day in place (same node, focus kept); ranges and renderDay follow", async () => {
    const view = mountUi(() => (
      <div>
        <div id="single">
          <Calendar defaultMonth={new Date(2024, 0, 1)} locale="en-US" />
        </div>
        <div id="range">
          <Calendar
            mode="range"
            defaultMonth={new Date(2024, 0, 1)}
            locale="en-US"
            renderDay={(day) => (day.selected ? <span data-mark="">•</span> : null)}
          />
        </div>
      </div>
    ));
    const single = view.query("#single")!;
    const day = single.querySelector('[data-date="2024-01-15"]') as HTMLElement;
    day.focus();
    day.click();
    await tick();
    expect(single.querySelector('[data-date="2024-01-15"]')).toBe(day);
    expect(day.getAttribute("aria-pressed")).toBe("true");
    expect(day.getAttribute("data-selected-single")).toBe("true");
    expect(document.activeElement).toBe(day);

    const range = view.query("#range")!;
    (range.querySelector('[data-date="2024-01-10"]') as HTMLElement).click();
    await tick();
    (range.querySelector('[data-date="2024-01-14"]') as HTMLElement).click();
    await tick();
    expect(range.querySelectorAll('[data-range-middle="true"]').length).toBe(3);
    expect(range.querySelectorAll("[data-mark]").length).toBe(2);
    view.unmount();
  });
});

describe("F16 — navigation menu", () => {
  test("viewport mode shows the open content inside the viewport", async () => {
    const view = mountUi(() => (
      <NavigationMenu viewport>
        <NavigationMenuList>
          <NavigationMenuItem value="docs">
            <NavigationMenuTrigger>Docs</NavigationMenuTrigger>
            <NavigationMenuContent>
              <NavigationMenuLink href="#intro">Intro</NavigationMenuLink>
            </NavigationMenuContent>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    ));
    // Opened by hover (not pinned), so leaving starts the hover close.
    view.query('[data-slot="navigation-menu-trigger"]')!.dispatchEvent(new MouseEvent("mouseenter"));
    await tick();
    const content = view.query('[data-slot="navigation-menu-content"]');
    expect(content).not.toBeNull();
    expect(content?.closest('[data-slot="navigation-menu-viewport"]')).not.toBeNull();
    expect(content?.closest('[data-slot="navigation-menu-item"]')).toBeNull();
    // Moving the pointer from the item into the viewport keeps the panel open.
    const item = view.query('[data-slot="navigation-menu-item"]')!;
    item.dispatchEvent(new MouseEvent("mouseleave"));
    content?.closest('[data-slot="navigation-menu-viewport"]')?.parentElement?.dispatchEvent(
      new MouseEvent("mouseenter"),
    );
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(view.query('[data-slot="navigation-menu-content"]')).not.toBeNull();
    view.unmount();
  });

  test("a link click closes the open panel; active is live with aria-current", async () => {
    const path = signal("/a");
    const clicks: string[] = [];
    const view = mountUi(() => (
      <NavigationMenu>
        <NavigationMenuList>
          <NavigationMenuItem value="docs">
            <NavigationMenuTrigger>Docs</NavigationMenuTrigger>
            <NavigationMenuContent>
              <NavigationMenuLink
                href="#b"
                active={path.value === "/b"}
                onclick={(event) => {
                  event.preventDefault();
                  clicks.push("b");
                  path.value = "/b";
                }}
              >
                B
              </NavigationMenuLink>
            </NavigationMenuContent>
          </NavigationMenuItem>
          <NavigationMenuItem>
            <NavigationMenuLink href="#a" active={path.value === "/a"}>
              A
            </NavigationMenuLink>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    ));
    const linkA = view.query('a[href="#a"]')!;
    expect(linkA.getAttribute("aria-current")).toBe("page");
    expect(linkA.hasAttribute("data-active")).toBe(true);
    view.click('[data-slot="navigation-menu-trigger"]');
    await tick();
    const linkB = view.query('a[href="#b"]') as HTMLElement;
    expect(linkB.hasAttribute("data-active")).toBe(false);
    linkB.click();
    await tick();
    expect(clicks).toEqual(["b"]);
    expect(view.query('[data-slot="navigation-menu-trigger"]')?.getAttribute("aria-expanded")).toBe("false");
    expect(linkA.getAttribute("aria-current")).toBeNull();
    expect(linkA.hasAttribute("data-active")).toBe(false);
    view.unmount();
  });
});

type Person = { id: string; name: string };
const people: Person[] = [
  { id: "a", name: "Amina" },
  { id: "b", name: "Bilal" },
  { id: "c", name: "Chadia" },
];
const personColumns = (() => {
  const helper = createDataTableColumnHelper<Person>();
  return helper.columns([
    helper.display({
      id: "select",
      header: ({ table }) => <DataTableSelectAll table={table} />,
      cell: ({ row }) => <DataTableSelectRow row={row} />,
      enableSorting: false,
      enableHiding: false,
    }),
    helper.accessor("name", {
      header: ({ column }) => <DataTableColumnHeader column={column} title="Nom" />,
    }),
  ]);
})();

describe("F17 — data table selection, instance and labels", () => {
  test("rowSelection / onRowSelectionChange are controlled; onReady gives the table", async () => {
    const selection = signal<RowSelectionState>({ b: true });
    let table: DataTableInstance<Person> | null = null;
    const view = mountUi(() => (
      <DataTable
        columns={personColumns}
        data={people}
        getRowId={(row) => row.id}
        rowSelection={selection.value}
        onRowSelectionChange={(next) => (selection.value = next)}
        onReady={(instance) => (table = instance)}
      />
    ));
    await tick();
    const rowBoxes = () => view.queryAll('[aria-label="Select row"]') as HTMLElement[];
    expect(rowBoxes().map((box) => box.getAttribute("aria-checked"))).toEqual(["false", "true", "false"]);
    rowBoxes()[0]!.click();
    await tick();
    expect(selection.value).toEqual({ a: true, b: true });
    expect(table!.getSelectedRowModel().rows.map((row) => row.original.name)).toEqual(["Amina", "Bilal"]);
    selection.value = {};
    await tick();
    expect(rowBoxes().map((box) => box.getAttribute("aria-checked"))).toEqual(["false", "false", "false"]);
    // Two toggles in one tick: the second builds on the first (the prop, not a stale store).
    rowBoxes()[0]!.click();
    rowBoxes()[2]!.click();
    await tick();
    expect(selection.value).toEqual({ a: true, c: true });
    view.unmount();
  });

  test("labels replace the built-in English texts", async () => {
    const labels: DataTableLabels = {
      rowsPerPage: "Lignes par page",
      selected: (count, total) => `${count} sur ${total} sélectionnée(s)`,
      page: (page, count) => `Page ${page} sur ${count}`,
      firstPage: "Première page",
      previousPage: "Page précédente",
      nextPage: "Page suivante",
      lastPage: "Dernière page",
      view: "Affichage",
      toggleColumns: "Colonnes",
      columnName: (id) => (id === "name" ? "Nom" : id),
      sortAscending: "Croissant",
      sortDescending: "Décroissant",
      hide: "Masquer",
      selectAll: "Tout sélectionner",
      selectRow: "Sélectionner la ligne",
    };
    const view = mountUi(() => (
      <DataTable columns={personColumns} data={people} labels={labels} />
    ));
    await tick();
    const text = view.root.textContent ?? "";
    expect(text).toContain("Lignes par page");
    expect(text).toContain("0 sur 3 sélectionnée(s)");
    expect(text).toContain("Page 1 sur 1");
    expect(text).toContain("Affichage");
    expect(view.query('[aria-label="Page suivante"]')).not.toBeNull();
    expect(view.query('[aria-label="Tout sélectionner"]')).not.toBeNull();
    expect(view.queryAll('[aria-label="Sélectionner la ligne"]').length).toBe(3);
    // The column header menu and the view menu use the labels too.
    const headerTrigger = view.queryAll('[data-slot="dropdown-menu-trigger"]').find((el) =>
      el.textContent?.includes("Nom"),
    ) as HTMLElement;
    headerTrigger.click();
    await tick();
    expect(document.body.textContent).toContain("Croissant");
    expect(document.body.textContent).toContain("Masquer");
    view.unmount();
  });
});

describe("F18 — sidebar", () => {
  test("controlled open: useSidebar().open follows the prop; the trigger has aria-expanded", async () => {
    localStorage.removeItem("sidebar_state");
    const open = signal(true);
    let sidebar: SidebarContext | null = null;
    function Probe() {
      sidebar = useSidebar();
      return <span />;
    }
    const view = mountUi(() => (
      <SidebarProvider open={open.value} onOpenChange={(next) => (open.value = next)}>
        <SidebarTrigger />
        <Probe />
      </SidebarProvider>
    ));
    const trigger = view.query('[data-slot="sidebar-trigger"]')!;
    expect(sidebar!.open.value).toBe(true);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    (trigger as HTMLElement).click();
    await tick();
    expect(open.value).toBe(false);
    expect(sidebar!.open.value).toBe(false);
    expect(sidebar!.state()).toBe("collapsed");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    view.unmount();
  });

  test("Ctrl/Cmd+B is left to text fields", async () => {
    localStorage.removeItem("sidebar_state");
    let sidebar: SidebarContext | null = null;
    function Probe() {
      sidebar = useSidebar();
      return <input id="field" />;
    }
    const view = mountUi(() => (
      <SidebarProvider defaultOpen>
        <Probe />
        <div id="editor" contentEditable="true" />
      </SidebarProvider>
    ));
    const field = view.query("#field")!;
    const typed = key(field, "b", { ctrlKey: true });
    expect(typed.defaultPrevented).toBe(false);
    expect(sidebar!.open.value).toBe(true);
    key(view.query("#editor"), "b", { metaKey: true });
    expect(sidebar!.open.value).toBe(true);
    key(document.body, "b", { ctrlKey: true });
    expect(sidebar!.open.value).toBe(false);
    view.unmount();
  });

  test("sub-buttons, labels, actions and menu buttons follow their props", async () => {
    const path = signal("/a");
    const tone = signal("tone-1");
    const view = mountUi(() => (
      <SidebarProvider>
        <SidebarGroupLabel class={tone.value}>Label</SidebarGroupLabel>
        <SidebarGroupAction class={tone.value} aria-label="Add">+</SidebarGroupAction>
        <SidebarMenuButton class={tone.value} isActive={path.value === "/a"}>A</SidebarMenuButton>
        <SidebarMenuAction class={tone.value} aria-label="More">…</SidebarMenuAction>
        <SidebarMenuSubButton href="#b" class={tone.value} isActive={path.value === "/b"}>
          B
        </SidebarMenuSubButton>
      </SidebarProvider>
    ));
    const slots = [
      "sidebar-group-label",
      "sidebar-group-action",
      "sidebar-menu-button",
      "sidebar-menu-action",
      "sidebar-menu-sub-button",
    ];
    const el = (slot: string) => view.query(`[data-slot="${slot}"]`)!;
    for (const slot of slots) expect(el(slot).classList.contains("tone-1")).toBe(true);
    expect(el("sidebar-menu-sub-button").hasAttribute("data-active")).toBe(false);
    expect(el("sidebar-menu-sub-button").getAttribute("aria-current")).toBeNull();
    tone.value = "tone-2";
    path.value = "/b";
    await tick();
    for (const slot of slots) expect(el(slot).classList.contains("tone-2")).toBe(true);
    expect(el("sidebar-menu-sub-button").hasAttribute("data-active")).toBe(true);
    expect(el("sidebar-menu-sub-button").getAttribute("aria-current")).toBe("page");
    expect(el("sidebar-menu-button").hasAttribute("data-active")).toBe(false);
    view.unmount();
  });
});
