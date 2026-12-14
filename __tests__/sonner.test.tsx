import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { signal } from "sinwan/reactivity";
import { toast, Toaster, toastVariants, type ToastPosition } from "../src/components/ui/sonner";
import { mountUi, setupDom, teardownDom } from "./helpers";

const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
const settle = async () => {
  await Promise.resolve();
  await tick();
};
const toasts = () => Array.from(document.querySelectorAll<HTMLElement>('[data-slot="toast"]'));
const openToasts = () => toasts().filter((item) => item.dataset.state === "open");
const byTitle = (title: string) =>
  toasts().find((item) => item.querySelector('[data-slot="toast-title"]')?.textContent === title);
const region = (position: ToastPosition) =>
  document.querySelector<HTMLElement>(`[data-slot="toast-region"][data-position="${position}"]`);
const pointer = (target: Element, type: string, clientX: number, pointerId = 1) =>
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX, pointerId }));

beforeEach(() => {
  setupDom();
});

afterEach(() => {
  toast.dismiss();
  teardownDom();
});

describe("toast store", () => {
  test("replacing a toast by id keeps its place in the stack", async () => {
    const { unmount } = mountUi(() => <Toaster />);
    toast("first");
    const id = toast.loading("working");
    toast("last");
    await settle();
    toast.success({ id, title: "done" });
    await settle();
    expect(openToasts().map((item) => item.querySelector('[data-slot="toast-title"]')?.textContent)).toEqual([
      "first",
      "done",
      "last",
    ]);
    expect(byTitle("done")?.dataset.type).toBe("success");
    unmount();
  });

  test("toast.promise follows a resolved and a rejected promise", async () => {
    const { unmount } = mountUi(() => <Toaster />);
    const id = toast.promise(Promise.resolve(42), {
      loading: "Saving",
      success: (value) => `Saved ${value}`,
      error: "Failed",
    });
    await settle();
    const saved = byTitle("Saved 42");
    expect(saved?.dataset.type).toBe("success");

    toast.promise(() => Promise.reject(new Error("boom")), {
      loading: { title: "Charging" },
      success: "Charged",
      error: (error) => ({ title: error instanceof Error ? error.message : "?" }),
    });
    toast.promise(Promise.reject(new Error("x")), { loading: "L", success: { title: "S" }, error: "Static error" });
    await settle();
    expect(byTitle("boom")?.dataset.type).toBe("error");
    expect(byTitle("boom")?.getAttribute("role")).toBe("alert");
    expect(byTitle("Static error")?.dataset.type).toBe("error");
    expect(id).toMatch(/^toast-/);

    toast.promise(Promise.resolve("v"), { loading: "L2", success: "Plain success", error: "E" });
    await settle();
    expect(byTitle("Plain success")?.getAttribute("role")).toBe("status");
    unmount();
  });

  test("auto-dismiss removes a toast after its duration, then the exit delay", async () => {
    const { unmount } = mountUi(() => <Toaster />);
    toast({ title: "quick", duration: 20 });
    await settle();
    expect(byTitle("quick")?.dataset.state).toBe("open");
    await tick(40);
    expect(byTitle("quick")?.dataset.state).toBe("closed");
    await tick(400);
    expect(byTitle("quick")).toBeUndefined();
    unmount();
  });
});

describe("Toaster", () => {
  test("renders one region per position, per-toast positions override the Toaster", async () => {
    const position = signal<ToastPosition>("top-center");
    const { query, unmount } = mountUi(() => <Toaster position={position.value} class="custom-toaster" />);
    toast("here");
    toast({ title: "there", position: "bottom-left" });
    await settle();
    expect(query('[data-slot="toaster"]')?.className).toContain("custom-toaster");
    expect(region("top-center")?.className).toContain("top-4");
    expect(byTitle("here")?.dataset.side).toBe("top");
    expect(byTitle("there")?.dataset.side).toBe("bottom");
    expect(region("bottom-left")).toBeTruthy();
    position.value = "bottom-right";
    await settle();
    expect(region("top-center")).toBeNull();
    expect(region("bottom-right")?.textContent).toContain("here");
    unmount();
  });

  test("variants come from the Toaster or the toast, classes merge", async () => {
    const { unmount } = mountUi(() => <Toaster variant="solid" toastClass="lab-toaster-class" />);
    toast.success("solid one");
    toast.warning({ title: "glass one", variant: "glass", class: "lab-toast-class" });
    toast({ title: "accent one", variant: "accent" });
    toast.loading("solid loading");
    await settle();
    const solid = byTitle("solid one");
    expect(solid?.dataset.variant).toBe("solid");
    expect(solid?.className).toContain("bg-success");
    expect(solid?.className).toContain("lab-toaster-class");
    const glass = byTitle("glass one");
    expect(glass?.className).toContain("backdrop-blur-xl");
    expect(glass?.className).toContain("from-warning/15");
    expect(glass?.className).toContain("lab-toast-class");
    expect(byTitle("accent one")?.className).toContain("before:bg-(--toast-tone)");
    expect(byTitle("solid loading")?.className).toContain("bg-foreground");
    expect(toastVariants({ variant: "glass", type: "error" })).toContain("from-destructive/15");
    expect(toastVariants()).toContain("[--toast-tone:var(--color-primary)]");
    unmount();
  });

  test("collapsed deck peeks older toasts; hover expands and pauses timers", async () => {
    const descriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get: () => 60 });
    try {
      const { unmount } = mountUi(() => <Toaster visibleToasts={2} />);
      toast({ title: "oldest", duration: 80 });
      toast({ title: "middle", duration: 80 });
      toast({ title: "newest", duration: 80 });
      await settle();
      const newest = byTitle("newest")!;
      const middle = byTitle("middle")!;
      const oldest = byTitle("oldest")!;
      expect(newest.hasAttribute("data-front")).toBe(true);
      expect(newest.style.transform).toContain("translate3d(0px, 0px, 0)");
      expect(middle.style.transform).toContain("translate3d(0px, -14px, 0) scale(0.95)");
      expect(middle.hasAttribute("data-clamped")).toBe(true);
      expect(middle.style.height).toBe("60px");
      expect(oldest.hasAttribute("data-hidden")).toBe(true);
      expect(oldest.style.opacity).toBe("0");

      const list = region("bottom-right")!;
      list.dispatchEvent(new MouseEvent("mouseenter"));
      await settle();
      expect(list.hasAttribute("data-expanded")).toBe(true);
      expect(list.hasAttribute("data-paused")).toBe(true);
      expect(middle.style.transform).toContain("translate3d(0px, -72px, 0) scale(1)");
      await tick(150);
      expect(openToasts()).toHaveLength(3);

      list.dispatchEvent(new MouseEvent("mouseleave"));
      await settle();
      expect(list.hasAttribute("data-expanded")).toBe(false);
      await tick(150);
      expect(openToasts()).toHaveLength(0);
      unmount();
    } finally {
      if (descriptor) Object.defineProperty(HTMLElement.prototype, "offsetHeight", descriptor);
    }
  });

  test("expand keeps every region open; top regions stack downward", async () => {
    const { unmount } = mountUi(() => <Toaster expand position="top-left" />);
    toast("a");
    toast("b");
    await settle();
    expect(region("top-left")?.hasAttribute("data-expanded")).toBe(true);
    expect(byTitle("a")?.style.transform).toContain("translate3d(0px, 12px, 0)");
    unmount();
  });

  test("keyboard focus inside a region expands it; focus elsewhere collapses it", async () => {
    const outside = document.createElement("button");
    document.body.appendChild(outside);
    const { unmount } = mountUi(() => <Toaster />);
    toast("focus me");
    await settle();
    const close = document.querySelector('[data-slot="toast-close"]')!;
    close.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    await settle();
    expect(region("bottom-right")?.hasAttribute("data-expanded")).toBe(true);
    outside.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    await settle();
    expect(region("bottom-right")?.hasAttribute("data-expanded")).toBe(false);
    outside.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    document.dispatchEvent(new FocusEvent("focusin"));
    unmount();
  });

  test("a region left while hovered forgets the hover once it empties", async () => {
    const { unmount } = mountUi(() => <Toaster />);
    const id = toast("hovered");
    await settle();
    region("bottom-right")!.dispatchEvent(new MouseEvent("mouseenter"));
    await settle();
    toast.dismiss(id);
    await tick(400);
    toast("fresh");
    await settle();
    expect(region("bottom-right")?.hasAttribute("data-expanded")).toBe(false);
    unmount();
  });

  test("a toast dismissed and shown again before its exit ends stays", async () => {
    const { unmount } = mountUi(() => <Toaster />);
    toast({ id: "again", title: "again" });
    await settle();
    toast.dismiss("again");
    await settle();
    expect(byTitle("again")?.dataset.state).toBe("closed");
    toast({ id: "again", title: "again" });
    await settle();
    await tick(400);
    expect(byTitle("again")?.dataset.state).toBe("open");
    unmount();
  });

  test("swipe past the threshold dismisses; a short swipe springs back", async () => {
    const { unmount } = mountUi(() => <Toaster />);
    toast("swipe me");
    await settle();
    const card = byTitle("swipe me")!;
    pointer(card, "pointerdown", 100);
    await settle();
    expect(card.hasAttribute("data-swiping")).toBe(true);
    pointer(card, "pointermove", 120, 2);
    pointer(card, "pointermove", 130);
    await settle();
    expect(card.style.transform).toContain("translate3d(30px");
    pointer(card, "pointerup", 130);
    await settle();
    expect(card.style.transform).toContain("translate3d(0px");
    pointer(card, "pointerup", 130);
    pointer(card, "pointermove", 300);

    pointer(card, "pointerdown", 100);
    pointer(card, "pointermove", 20);
    pointer(card, "pointercancel", 20);
    await settle();
    expect(card.dataset.state).toBe("closed");
    expect(card.style.transform).toContain("translate3d(-110%");
    unmount();
  });

  test("buttons and non-dismissible toasts do not start a swipe", async () => {
    const { unmount } = mountUi(() => <Toaster />);
    toast("with close");
    toast({ title: "pinned", dismissible: false });
    await settle();
    const close = byTitle("with close")!.querySelector('[data-slot="toast-close"]')!;
    pointer(close, "pointerdown", 0);
    await settle();
    expect(byTitle("with close")?.hasAttribute("data-swiping")).toBe(false);
    const pinned = byTitle("pinned")!;
    expect(pinned.querySelector('[data-slot="toast-close"]')).toBeNull();
    pointer(pinned, "pointerdown", 0);
    await settle();
    expect(pinned.hasAttribute("data-swiping")).toBe(false);
    unmount();
  });

  test("action, cancel and close buttons", async () => {
    const calls: string[] = [];
    const { unmount } = mountUi(() => <Toaster />);
    toast({ title: "undo", action: { label: "Undo", onClick: () => calls.push("undo") } });
    toast({
      title: "kept",
      action: {
        label: "Keep open",
        onClick: (event) => {
          event.preventDefault();
          calls.push("keep");
        },
      },
    });
    toast({ title: "confirm", cancel: { label: "Cancel", onClick: () => calls.push("cancel") } });
    toast({ title: "bare", action: { label: "Go" }, cancel: { label: "No" } });
    await settle();
    const click = (title: string, slot: string) =>
      byTitle(title)!.querySelector<HTMLElement>(`[data-slot="${slot}"]`)!.click();
    click("undo", "toast-action");
    click("kept", "toast-action");
    click("confirm", "toast-cancel");
    click("bare", "toast-action");
    await settle();
    expect(calls).toEqual(["undo", "keep", "cancel"]);
    expect(openToasts().map((item) => item.querySelector('[data-slot="toast-title"]')?.textContent)).toEqual([
      "kept",
    ]);
    toast({ title: "bare2", cancel: { label: "No" } });
    await settle();
    click("bare2", "toast-cancel");
    click("kept", "toast-close");
    await settle();
    expect(openToasts()).toHaveLength(0);
    unmount();
  });

  test("closeButton=false hides close buttons; progress shows a countdown bar", async () => {
    const { unmount } = mountUi(() => <Toaster closeButton={false} progress />);
    toast({ title: "timed", duration: 5000 });
    toast({ title: "no bar", progress: false });
    toast.loading("spinning");
    await settle();
    expect(document.querySelector('[data-slot="toast-close"]')).toBeNull();
    const bar = byTitle("timed")!.querySelector<HTMLElement>('[data-slot="toast-progress-bar"]');
    expect(bar?.style.animationDuration).toBe("5000ms");
    expect(byTitle("no bar")!.querySelector('[data-slot="toast-progress"]')).toBeNull();
    expect(byTitle("spinning")!.querySelector('[data-slot="toast-progress"]')).toBeNull();
    unmount();
  });

  test("toasts shown before the Toaster mounts appear; unmount resumes paused timers", async () => {
    toast({ title: "early", duration: 60 });
    const first = mountUi(() => <Toaster />);
    await settle();
    expect(byTitle("early")?.dataset.state).toBe("open");
    region("bottom-right")!.dispatchEvent(new MouseEvent("mouseenter"));
    await settle();
    toast.dismiss();
    first.unmount();
    toast({ title: "after", duration: 30 });
    const second = mountUi(() => <Toaster />);
    await settle();
    region("bottom-right")!.dispatchEvent(new MouseEvent("mouseenter"));
    await settle();
    second.unmount();
    await tick(60);
    const third = mountUi(() => <Toaster />);
    await settle();
    expect(byTitle("after")).toBeUndefined();
    third.unmount();
  });
});
