import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { ToggleGroup, ToggleGroupItem } from "../src/components/ui/toggle-group";
import { type MountedUi, mountUi, setupDom, teardownDom } from "./helpers";

let mounted: MountedUi | undefined;
beforeEach(() => setupDom());
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  teardownDom();
});

function itemClasses(ui: () => ReturnType<typeof ToggleGroup>): string[][] {
  mounted = mountUi(ui);
  return [...mounted.root.querySelectorAll<HTMLElement>("[data-slot=toggle-group-item], [role=radio], [aria-pressed]")].map((item) => item.className.split(/\s+/));
}

describe("ToggleGroupItem classes", () => {
  test("spacing 0 joins the items: the joined classes win over the toggle's own rounding and padding", () => {
    const [first, middle, last] = itemClasses(() => (
      <ToggleGroup type="single" variant="outline" spacing={0} defaultValue="a">
        <ToggleGroupItem value="a">A</ToggleGroupItem>
        <ToggleGroupItem value="b">B</ToggleGroupItem>
        <ToggleGroupItem value="c">C</ToggleGroupItem>
      </ToggleGroup>
    ));
    for (const classes of [first, middle, last]) {
      expect(classes).toContain("rounded-none");
      expect(classes).toContain("px-2");
      expect(classes).toContain("first:rounded-s-lg");
      expect(classes).toContain("last:rounded-e-lg");
      expect(classes).toContain("data-[variant=outline]:border-s-0");
      expect(classes).not.toContain("rounded-lg");
      expect(classes).not.toContain("px-2.5");
    }
  });

  test("vertical spacing 0 rounds the top and bottom ends", () => {
    const [item] = itemClasses(() => (
      <ToggleGroup type="multiple" variant="outline" spacing={0} orientation="vertical">
        <ToggleGroupItem value="a">A</ToggleGroupItem>
        <ToggleGroupItem value="b">B</ToggleGroupItem>
      </ToggleGroup>
    ));
    expect(item).toContain("first:rounded-t-lg");
    expect(item).toContain("last:rounded-b-lg");
    expect(item).toContain("data-[variant=outline]:border-t-0");
    expect(item).not.toContain("rounded-lg");
  });

  test("spaced items keep the toggle's rounding, and the caller's class still wins", () => {
    const [spaced, custom] = itemClasses(() => (
      <ToggleGroup type="single" variant="outline" defaultValue="a">
        <ToggleGroupItem value="a">A</ToggleGroupItem>
        <ToggleGroupItem value="b" class="rounded-full px-6">
          B
        </ToggleGroupItem>
      </ToggleGroup>
    ));
    expect(spaced).toContain("rounded-lg");
    expect(spaced).not.toContain("rounded-none");
    expect(custom).toContain("rounded-full");
    expect(custom).toContain("px-6");
    expect(custom).not.toContain("rounded-lg");
  });
});
