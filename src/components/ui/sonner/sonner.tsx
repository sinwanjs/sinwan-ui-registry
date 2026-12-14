/** Agent docs: llms.sonner.txt (next to this file). */
import { cva } from "class-variance-authority";
import { cc, type SinwanNode } from "sinwan/component";
import { For, Portal, Show } from "sinwan/control-flow";
import { CircleCheck, Info, Loader2, OctagonX, TriangleAlert, X } from "lucide";

import { Icon } from "../../../lib/icons";
import { cn } from "../../../lib/utils";
import type { ToastPosition, ToastType } from "./store";
import { FALLBACK_LAYOUT, useToastCard, useToaster, type ToastCardProps, type ToasterProps } from "./useSonner";

const toastVariants = cva(
  "group/toast pointer-events-auto absolute inset-x-0 flex w-full touch-pan-y items-start gap-3 rounded-xl border p-4 text-sm shadow-lg shadow-black/5 transition-[transform,opacity,height] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none after:absolute after:inset-x-0 after:h-3 data-[side=bottom]:bottom-0 data-[side=bottom]:origin-bottom data-[side=bottom]:after:bottom-full data-[side=top]:top-0 data-[side=top]:origin-top data-[side=top]:after:top-full data-clamped:overflow-hidden data-hidden:pointer-events-none data-swiping:transition-none data-swiping:select-none",
  {
    variants: {
      variant: {
        default: "border-border bg-popover text-popover-foreground",
        solid:
          "border-transparent shadow-xl [&_[data-slot=toast-action]]:bg-background [&_[data-slot=toast-action]]:text-foreground [&_[data-slot=toast-description]]:text-current/80 [&_[data-slot=toast-icon]]:bg-current/15 [&_[data-slot=toast-icon]]:text-current [&_[data-slot=toast-progress]]:bg-current/20 [&_[data-slot=toast-progress-bar]]:bg-current/70",
        glass:
          "border-foreground/10 bg-popover/70 text-popover-foreground shadow-xl backdrop-blur-xl backdrop-saturate-150",
        accent:
          "border-border bg-popover ps-6 text-popover-foreground before:absolute before:inset-y-3 before:start-2.5 before:w-1 before:rounded-full before:bg-(--toast-tone)",
      },
      type: {
        default: "[--toast-tone:var(--color-primary)]",
        success: "[--toast-tone:var(--color-success)]",
        error: "[--toast-tone:var(--color-destructive)]",
        info: "[--toast-tone:var(--color-info)]",
        warning: "[--toast-tone:var(--color-warning)]",
        loading: "[--toast-tone:var(--color-muted-foreground)]",
      },
    },
    compoundVariants: [
      {
        variant: "default",
        type: "success",
        class:
          "border-success/30 bg-linear-to-r from-success/10 to-success/10 [&_[data-slot=toast-title]]:text-success",
      },
      {
        variant: "default",
        type: "error",
        class:
          "border-destructive/30 bg-linear-to-r from-destructive/10 to-destructive/10 [&_[data-slot=toast-title]]:text-destructive",
      },
      {
        variant: "default",
        type: "info",
        class:
          "border-info/30 bg-linear-to-r from-info/10 to-info/10 [&_[data-slot=toast-title]]:text-info",
      },
      {
        variant: "default",
        type: "warning",
        class:
          "border-warning/30 bg-linear-to-r from-warning/10 to-warning/10 [&_[data-slot=toast-title]]:text-warning",
      },
      {
        variant: "glass",
        type: "success",
        class: "border-success/25 bg-linear-to-br from-success/15 to-transparent [&_[data-slot=toast-title]]:text-success",
      },
      {
        variant: "glass",
        type: "error",
        class:
          "border-destructive/25 bg-linear-to-br from-destructive/15 to-transparent [&_[data-slot=toast-title]]:text-destructive",
      },
      {
        variant: "glass",
        type: "info",
        class: "border-info/25 bg-linear-to-br from-info/15 to-transparent [&_[data-slot=toast-title]]:text-info",
      },
      {
        variant: "glass",
        type: "warning",
        class: "border-warning/25 bg-linear-to-br from-warning/15 to-transparent [&_[data-slot=toast-title]]:text-warning",
      },
      {
        variant: "solid",
        type: ["default", "loading"],
        class: "bg-foreground text-background",
      },
      { variant: "solid", type: "success", class: "bg-success text-white" },
      { variant: "solid", type: "error", class: "bg-destructive text-white" },
      { variant: "solid", type: "info", class: "bg-info text-white" },
      { variant: "solid", type: "warning", class: "bg-warning text-neutral-950" },
    ],
    defaultVariants: {
      variant: "default",
      type: "default",
    },
  },
);

const regionPositionClass: Record<ToastPosition, string> = {
  "top-left": "top-4 left-4",
  "top-center": "top-4 left-1/2 -translate-x-1/2",
  "top-right": "top-4 right-4",
  "bottom-left": "bottom-4 left-4",
  "bottom-center": "bottom-4 left-1/2 -translate-x-1/2",
  "bottom-right": "bottom-4 right-4",
};

function ToastIcon({
  type,
}: {
  type: Exclude<ToastType, "default">;
}): SinwanNode {
  switch (type) {
    case "success":
      return <Icon icon={CircleCheck} class="size-4" />;
    case "info":
      return <Icon icon={Info} class="size-4" />;
    case "warning":
      return <Icon icon={TriangleAlert} class="size-4" />;
    case "error":
      return <Icon icon={OctagonX} class="size-4" />;
    case "loading":
      return <Icon icon={Loader2} class="size-4 animate-spin" />;
  }
}

const ToastCard = cc<ToastCardProps>((props) => {
  const card = useToastCard(props);

  return (
    <li
      ref={card.card}
      data-slot="toast"
      data-type={props.item.type}
      data-variant={props.item.variant ?? props.variant}
      data-side={props.side}
      data-state={props.layout.open ? "open" : "closed"}
      data-front={props.layout.open && props.layout.index === 0}
      data-expanded={props.expanded}
      data-clamped={!props.expanded && props.layout.index > 0}
      data-hidden={props.layout.hidden}
      data-swiping={card.swiping.value}
      role={props.item.type === "error" ? "alert" : "status"}
      aria-atomic="true"
      class={cn(
        toastVariants({ variant: props.item.variant ?? props.variant, type: props.item.type }),
        props.toastClass,
        props.item.class,
      )}
      style={card.style.value}
      onpointerdown={card.onPointerDown}
      onpointermove={card.onPointerMove}
      onpointerup={card.onPointerEnd}
      onpointercancel={card.onPointerEnd}
    >
      <Show when={props.item.type !== "default"}>
        <span
          data-slot="toast-icon"
          class="flex size-7 shrink-0 items-center justify-center rounded-full bg-(--toast-tone)/12 text-(--toast-tone)"
        >
          <ToastIcon type={props.item.type as Exclude<ToastType, "default">} />
        </span>
      </Show>
      <div
        class={cn(
          "flex min-w-0 flex-1 flex-col gap-0.5 self-center",
          props.closeButton && card.dismissible.value && "pe-6",
        )}
      >
        <div data-slot="toast-title" class="leading-5 font-medium">
          {props.item.title}
        </div>
        <Show when={Boolean(props.item.description)}>
          <div data-slot="toast-description" class="text-xs leading-relaxed text-muted-foreground">
            {props.item.description}
          </div>
        </Show>
        <Show when={Boolean(props.item.action || props.item.cancel)}>
          <div data-slot="toast-actions" class="mt-2 flex flex-wrap gap-2">
            <Show when={Boolean(props.item.action)}>
              <button
                type="button"
                data-slot="toast-action"
                class="inline-flex h-7 items-center rounded-md bg-foreground px-2.5 text-xs font-medium text-background outline-none transition-opacity hover:opacity-90 focus-visible:ring-3 focus-visible:ring-ring/50"
                onclick={card.onAction}
              >
                {props.item.action?.label}
              </button>
            </Show>
            <Show when={Boolean(props.item.cancel)}>
              <button
                type="button"
                data-slot="toast-cancel"
                class="inline-flex h-7 items-center rounded-md bg-current/8 px-2.5 text-xs font-medium outline-none transition-colors hover:bg-current/15 focus-visible:ring-3 focus-visible:ring-ring/50"
                onclick={card.onCancel}
              >
                {props.item.cancel?.label}
              </button>
            </Show>
          </div>
        </Show>
      </div>
      <Show when={props.closeButton && card.dismissible.value}>
        <button
          type="button"
          data-slot="toast-close"
          class="absolute end-2 top-2 inline-flex size-6 items-center justify-center rounded-md text-current opacity-50 outline-none transition hover:bg-current/10 hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/50"
          aria-label="Dismiss"
          onclick={card.onClose}
        >
          <Icon icon={X} class="size-3.5" />
        </button>
      </Show>
      <Show when={card.showProgress.value}>
        <span
          data-slot="toast-progress"
          aria-hidden="true"
          class="pointer-events-none absolute inset-x-4 bottom-2 h-0.5 overflow-hidden rounded-full bg-(--toast-tone)/15"
        >
          <span
            data-slot="toast-progress-bar"
            class="block h-full w-full rounded-full bg-(--toast-tone) animate-out slide-out-to-start ease-linear group-data-paused/toast-region:[animation-play-state:paused]"
            style={`animation-duration: ${props.item.duration}ms; animation-fill-mode: forwards`}
          />
        </span>
      </Show>
    </li>
  );
});

const Toaster = cc<ToasterProps>((props) => {
  const toaster = useToaster(props);

  return (
    <Portal>
      <section
        data-slot="toaster"
        data-theme={toaster.theme.value}
        aria-label="Notifications"
        class={cn("toaster", props.class)}
      >
        <For each={toaster.positions.value}>
          {(position) => (
            <ol
              data-slot="toast-region"
              data-position={position}
              data-expanded={toaster.expanded.value.has(position)}
              data-paused={toaster.paused.value === position}
              tabIndex={-1}
              class={cn(
                "group/toast-region fixed z-[100] m-0 w-[min(380px,calc(100vw-2rem))] list-none p-0 outline-none",
                regionPositionClass[position],
              )}
              onmouseenter={() => toaster.enterRegion(position)}
              onmouseleave={() => toaster.leaveRegion(position)}
            >
              <For each={toaster.regions.value.get(position) ?? []} by={(item) => item.id}>
                {(item, index) => {
                  const entered = toaster.markSeen(item.id);
                  return (
                    <ToastCard
                      item={item}
                      layout={toaster.layouts.value.get(item) ?? FALLBACK_LAYOUT}
                      side={toaster.sideOf(position)}
                      z={index() + 1}
                      expanded={toaster.expanded.value.has(position)}
                      variant={props.variant ?? "default"}
                      closeButton={props.closeButton ?? true}
                      progress={props.progress ?? false}
                      entered={entered}
                      toastClass={props.toastClass}
                      onMeasure={toaster.measure}
                    />
                  );
                }}
              </For>
            </ol>
          )}
        </For>
      </section>
    </Portal>
  );
});

export { Toaster, toastVariants };
