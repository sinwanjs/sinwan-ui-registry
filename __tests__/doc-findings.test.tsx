/**
 * Regressions for the agent-docs findings (sinwan-agent/sinwan-ui-registry/
 * registry-doc-findings.md), F1–F10. F11–F18 are in doc-findings-2/3.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { SinwanNode } from "sinwan/component";
import { signal } from "sinwan/reactivity";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../src/components/ui/accordion";
import { Attachment, AttachmentTrigger } from "../src/components/ui/attachment";
import { Badge } from "../src/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
} from "../src/components/ui/breadcrumb";
import { Bubble, BubbleContent } from "../src/components/ui/bubble";
import { ButtonGroupText } from "../src/components/ui/button-group";
import { Chart, ChartContainer } from "../src/components/ui/chart";
import { Checkbox } from "../src/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../src/components/ui/collapsible";
import { Command } from "../src/components/ui/command";
import { Drawer, DrawerContent, DrawerTitle } from "../src/components/ui/drawer";
import { Field, FieldError } from "../src/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupTextarea } from "../src/components/ui/input-group";
import { Item, ItemContent, ItemGroup, ItemTitle } from "../src/components/ui/item";
import { Marker } from "../src/components/ui/marker";
import { Popover, PopoverContent, PopoverTrigger } from "../src/components/ui/popover";
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem } from "../src/components/ui/pagination";
import { QuestionnaireActions } from "../src/components/ui/questionnaire";
import { RadioGroup, RadioGroupItem } from "../src/components/ui/radio-group";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "../src/components/ui/resizable";
import { Slider } from "../src/components/ui/slider";
import { Switch } from "../src/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "../src/components/ui/tabs";
import { Toggle } from "../src/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "../src/components/ui/toggle-group";
import { mountUi, setupDom, teardownDom } from "./helpers";

beforeEach(() => {
  setupDom();
});

afterEach(() => {
  teardownDom();
});

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("F1 — ellipsis text is announced", () => {
  test("BreadcrumbEllipsis and PaginationEllipsis keep their sr-only text out of aria-hidden", () => {
    const view = mountUi(() => (
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbEllipsis />
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationEllipsis />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </div>
    ));
    const texts = view.queryAll(".sr-only");
    expect(texts.map((el) => el.textContent)).toEqual(["More", "More pages"]);
    for (const text of texts) expect(text.closest('[aria-hidden="true"]')).toBeNull();
    view.unmount();
  });
});

describe("F2 — ItemGroup is a valid list", () => {
  test("every child of ItemGroup is a listitem, also with asChild", () => {
    const view = mountUi(() => (
      <ItemGroup>
        <Item>
          <ItemContent>
            <ItemTitle>One</ItemTitle>
          </ItemContent>
        </Item>
        <Item asChild>
          <a href="/two">Two</a>
        </Item>
      </ItemGroup>
    ));
    const group = view.query('[data-slot="item-group"]');
    expect(group?.getAttribute("role")).toBe("list");
    const children = Array.from(group?.children ?? []);
    expect(children.length).toBe(2);
    for (const child of children) expect(child.getAttribute("role")).toBe("listitem");
    const link = view.query('a[href="/two"]');
    expect(link?.getAttribute("role")).toBeNull();
    expect(link?.getAttribute("data-slot")).toBe("item");
    view.unmount();
  });

  test("an Item outside a group has no list role", () => {
    const view = mountUi(() => <Item>Alone</Item>);
    expect(view.query('[data-slot="item"]')?.getAttribute("role")).toBeNull();
    view.unmount();
  });
});

describe("F3 — InputGroupAddon focuses a textarea", () => {
  test("clicking the addon focuses the group's textarea", () => {
    const view = mountUi(() => (
      <InputGroup>
        <InputGroupTextarea placeholder="Message" />
        <InputGroupAddon align="block-end">Hint</InputGroupAddon>
      </InputGroup>
    ));
    view.click('[data-slot="input-group-addon"]');
    expect(document.activeElement?.tagName).toBe("TEXTAREA");
    view.unmount();
  });
});

describe("F4 — FieldError follows its errors and children", () => {
  test("errors appear, change and disappear", async () => {
    const errors = signal<Array<{ message?: string }>>([]);
    const view = mountUi(() => (
      <Field>
        <FieldError errors={errors.value} />
      </Field>
    ));
    expect(view.query('[data-slot="field-error"]')).toBeNull();
    errors.value = [{ message: "Required" }];
    await tick();
    expect(view.query('[data-slot="field-error"]')?.textContent).toBe("Required");
    errors.value = [{ message: "Too short" }, { message: "No digits" }];
    await tick();
    expect(view.queryAll('[data-slot="field-error"] li').map((li) => li.textContent)).toEqual([
      "Too short",
      "No digits",
    ]);
    errors.value = [];
    await tick();
    expect(view.query('[data-slot="field-error"]')).toBeNull();
    view.unmount();
  });

  test("a later child shows", async () => {
    const message = signal("");
    const view = mountUi(() => (
      <Field>
        <FieldError>{message.value}</FieldError>
      </Field>
    ));
    message.value = "Pick a plan";
    await tick();
    expect(view.query('[data-slot="field-error"]')?.textContent).toBe("Pick a plan");
    view.unmount();
  });
});

type LiveCase = {
  name: string;
  slot: string;
  render: (cls: { readonly value: string }, variant: { readonly value: string }) => SinwanNode;
  variants?: [string, string];
};

const LIVE_CASES: LiveCase[] = [
  { name: "Badge", slot: "badge", variants: ["default", "secondary"], render: (c, v) => <Badge class={c.value} variant={v.value === "secondary" ? "secondary" : "default"}>B</Badge> },
  { name: "Badge asChild", slot: "badge", variants: ["default", "secondary"], render: (c, v) => <Badge asChild class={c.value} variant={v.value === "secondary" ? "secondary" : "default"}><a href="#b">B</a></Badge> },
  { name: "Item", slot: "item", variants: ["default", "outline"], render: (c, v) => <Item class={c.value} variant={v.value === "outline" ? "outline" : "default"}>I</Item> },
  { name: "Marker", slot: "marker", variants: ["default", "border"], render: (c, v) => <Marker class={c.value} variant={v.value === "border" ? "border" : "default"}>M</Marker> },
  { name: "ButtonGroupText", slot: "button-group-text", render: (c) => <ButtonGroupText class={c.value}>T</ButtonGroupText> },
  { name: "BreadcrumbLink", slot: "breadcrumb-link", render: (c) => <BreadcrumbLink class={c.value} href="#x">L</BreadcrumbLink> },
  { name: "BubbleContent", slot: "bubble-content", render: (c) => <Bubble><BubbleContent class={c.value}>Hi</BubbleContent></Bubble> },
  { name: "AttachmentTrigger", slot: "attachment-trigger", render: (c) => <Attachment><AttachmentTrigger class={c.value} aria-label="Open" /></Attachment> },
  { name: "Accordion", slot: "accordion", render: (c) => <Accordion class={c.value} type="single"><AccordionItem value="a"><AccordionTrigger>A</AccordionTrigger><AccordionContent>x</AccordionContent></AccordionItem></Accordion> },
  { name: "Checkbox", slot: "checkbox", render: (c) => <Checkbox class={c.value} aria-label="c" /> },
  { name: "RadioGroup", slot: "radio-group", render: (c) => <RadioGroup class={c.value}><RadioGroupItem value="a" aria-label="a" /></RadioGroup> },
  { name: "RadioGroupItem", slot: "radio-group-item", render: (c) => <RadioGroup><RadioGroupItem class={c.value} value="a" aria-label="a" /></RadioGroup> },
  { name: "Switch", slot: "switch", render: (c) => <Switch class={c.value} aria-label="s" /> },
  { name: "Tabs", slot: "tabs", render: (c) => <Tabs class={c.value} defaultValue="a"><TabsList><TabsTrigger value="a">A</TabsTrigger></TabsList></Tabs> },
  { name: "Toggle", slot: "toggle", render: (c) => <Toggle class={c.value} aria-label="t">T</Toggle> },
  { name: "TabsList", slot: "tabs-list", render: (c) => <Tabs defaultValue="a"><TabsList class={c.value}><TabsTrigger value="a">A</TabsTrigger></TabsList></Tabs> },
  { name: "TabsTrigger", slot: "tabs-trigger", render: (c) => <Tabs defaultValue="a"><TabsList><TabsTrigger class={c.value} value="a">A</TabsTrigger></TabsList></Tabs> },
  { name: "AccordionItem", slot: "accordion-item", render: (c) => <Accordion type="single"><AccordionItem class={c.value} value="a"><AccordionTrigger>A</AccordionTrigger><AccordionContent>x</AccordionContent></AccordionItem></Accordion> },
  { name: "CollapsibleTrigger", slot: "collapsible-trigger", render: (c) => <Collapsible><CollapsibleTrigger class={c.value}>More</CollapsibleTrigger><CollapsibleContent>Body</CollapsibleContent></Collapsible> },
  { name: "PopoverContent", slot: "popover-content", render: (c) => <Popover defaultOpen><PopoverTrigger>Open</PopoverTrigger><PopoverContent class={c.value}>Panel</PopoverContent></Popover> },
  { name: "ToggleGroup", slot: "toggle-group", render: (c) => <ToggleGroup class={c.value} type="single"><ToggleGroupItem value="a">A</ToggleGroupItem></ToggleGroup> },
  { name: "ToggleGroupItem", slot: "toggle-group-item", render: (c) => <ToggleGroup type="single"><ToggleGroupItem class={c.value} value="a">A</ToggleGroupItem></ToggleGroup> },
  { name: "Command", slot: "command", render: (c) => <Command class={c.value}>x</Command> },
  { name: "QuestionnaireActions", slot: "questionnaire-actions", render: (c) => <QuestionnaireActions class={c.value} /> },
  { name: "ChartContainer", slot: "chart", render: (c) => <ChartContainer class={c.value} config={{}}><span /></ChartContainer> },
  { name: "Chart", slot: "chart-view", render: (c) => <Chart class={c.value} option={null} renderer="svg" /> },
];

describe("F5 / F6 — props stay live", () => {
  for (const entry of LIVE_CASES) {
    test(`${entry.name}: class${entry.variants ? " and variant" : ""} follow their signals`, async () => {
      const cls = signal("live-one");
      const variant = signal(entry.variants?.[0] ?? "");
      const view = mountUi(() => entry.render(cls, variant));
      const el = () => view.query(`[data-slot="${entry.slot}"]`);
      expect(el()?.classList.contains("live-one")).toBe(true);
      cls.value = "live-two";
      if (entry.variants) variant.value = entry.variants[1];
      await tick();
      expect(el()?.classList.contains("live-two")).toBe(true);
      expect(el()?.classList.contains("live-one")).toBe(false);
      if (entry.variants) expect(el()?.getAttribute("data-variant")).toBe(entry.variants[1]);
      view.unmount();
    });
  }

  test("ChartContainer style follows its signal", async () => {
    const height = signal("100px");
    const view = mountUi(() => (
      <ChartContainer config={{}} style={{ height: height.value }}>
        <span />
      </ChartContainer>
    ));
    height.value = "200px";
    await tick();
    expect((view.query('[data-slot="chart"]') as HTMLElement | null)?.style.height).toBe("200px");
    view.unmount();
  });
});

describe("F7 — trigger ARIA (sinwan-ui-core)", () => {
  test("CollapsibleTrigger asChild has aria-expanded", async () => {
    const view = mountUi(() => (
      <Collapsible>
        <CollapsibleTrigger asChild>
          <button type="button" id="t">More</button>
        </CollapsibleTrigger>
        <CollapsibleContent>Body</CollapsibleContent>
      </Collapsible>
    ));
    expect(view.query("#t")?.getAttribute("aria-expanded")).toBe("false");
    view.click("#t");
    await tick();
    expect(view.query("#t")?.getAttribute("aria-expanded")).toBe("true");
    view.unmount();
  });
});

describe("F8 — Slider with several thumbs", () => {
  test("one range input per value, each kept between its neighbours", async () => {
    const changes: number[][] = [];
    const view = mountUi(() => (
      <Slider defaultValue={[20, 80]} aria-label="Price" onValueChange={(next) => changes.push(next)} />
    ));
    const inputs = view.queryAll('[data-slot="slider-input"]') as HTMLInputElement[];
    expect(inputs.length).toBe(2);
    expect(view.queryAll('[data-slot="slider-thumb"]').length).toBe(2);
    expect(inputs.map((input) => input.value)).toEqual(["20", "80"]);
    expect(inputs[0]?.getAttribute("aria-label")).toBe("Price (1 of 2)");
    const move = (input: HTMLInputElement | undefined, value: string) => {
      if (!input) throw new Error("missing input");
      input.value = value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    };
    move(inputs[0], "30");
    await tick();
    expect(changes.at(-1)).toEqual([30, 80]);
    move(inputs[0], "95");
    await tick();
    expect(changes.at(-1)).toEqual([80, 80]);
    expect(inputs[0]?.value).toBe("80");
    const range = (view.query('[data-slot="slider-range"]') as HTMLElement | null);
    expect(range?.getAttribute("style")).toContain("inset-inline-start: 80%");
    view.unmount();
  });

  test("a single value keeps one thumb and the full-track input", () => {
    const view = mountUi(() => <Slider defaultValue={[40]} aria-label="Volume" />);
    const inputs = view.queryAll('[data-slot="slider-input"]');
    expect(inputs.length).toBe(1);
    expect(inputs[0]?.getAttribute("aria-label")).toBe("Volume");
    view.unmount();
  });
});

describe("F9 — ResizableHandle keyboard", () => {
  test("arrow keys, Home and End resize; aria-value* follow", async () => {
    const sizes: number[][] = [];
    const view = mountUi(() => (
      <ResizablePanelGroup onResizeEnd={(next) => sizes.push(next)}>
        <ResizablePanel defaultSize={50} minSize={20} maxSize={80}>A</ResizablePanel>
        <ResizableHandle />
        <ResizablePanel defaultSize={50} minSize={20}>B</ResizablePanel>
      </ResizablePanelGroup>
    ));
    const handle = (view.query('[data-slot="resizable-handle"]') as HTMLElement | null);
    if (!handle) throw new Error("missing handle");
    expect(handle.getAttribute("aria-valuenow")).toBe("50");
    expect(handle.getAttribute("aria-valuemin")).toBe("20");
    expect(handle.getAttribute("aria-valuemax")).toBe("80");
    const firstPanel = view.query('[data-slot="resizable-panel"]');
    expect(handle.getAttribute("aria-controls")).toBe(firstPanel?.id ?? "none");
    const key = (name: string) => {
      const event = new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true });
      handle.dispatchEvent(event);
      return event;
    };
    expect(key("ArrowRight").defaultPrevented).toBe(true);
    await tick();
    expect(handle.getAttribute("aria-valuenow")).toBe("60");
    key("ArrowLeft");
    key("ArrowLeft");
    await tick();
    expect(handle.getAttribute("aria-valuenow")).toBe("40");
    key("Home");
    await tick();
    expect(handle.getAttribute("aria-valuenow")).toBe("20");
    key("End");
    await tick();
    expect(handle.getAttribute("aria-valuenow")).toBe("80");
    expect(sizes.at(-1)).toEqual([80, 20]);
    expect(key("ArrowUp").defaultPrevented).toBe(false);
    view.unmount();
  });
});

describe("F10 — Drawer direction", () => {
  test("DrawerContent takes the Drawer's direction; its own prop wins", async () => {
    const view = mountUi(() => (
      <div>
        <Drawer direction="right" defaultOpen>
          <DrawerContent class="first">
            <DrawerTitle>Right</DrawerTitle>
          </DrawerContent>
        </Drawer>
        <Drawer direction="right" defaultOpen>
          <DrawerContent class="second" direction="left">
            <DrawerTitle>Left</DrawerTitle>
          </DrawerContent>
        </Drawer>
      </div>
    ));
    await tick();
    expect(view.query(".first")?.getAttribute("data-vaul-drawer-direction")).toBe("right");
    expect(view.query(".second")?.getAttribute("data-vaul-drawer-direction")).toBe("left");
    view.unmount();
  });
});
