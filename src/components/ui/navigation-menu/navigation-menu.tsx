/** Agent docs: llms.navigation-menu.txt (next to this file). */
import { cc, type SinwanNode } from "sinwan/component";
import { Show } from "sinwan/control-flow";
import { cva } from "class-variance-authority";
import { ChevronDown } from "lucide";

import { Icon } from "../../../lib/icons";
import { cn } from "../../../lib/utils";
import { Presence, UiPortal } from "sinwan-ui-core/core";
import {
  useNavigationMenuContent,
  useNavigationMenuIndicator,
  useNavigationMenuItemRoot,
  useNavigationMenuLink,
  useNavigationMenuRoot,
  useNavigationMenuTrigger,
  useNavigationMenuViewport,
} from "./useNavigationMenu";

type NavigationMenuProps = {
  children?: SinwanNode;
  class?: string;
  viewport?: boolean;
};

const NavigationMenu = cc<NavigationMenuProps>(
  ({ children, class: className, viewport = false }) => {
    const { pinned, dir, setNavElement } = useNavigationMenuRoot({ viewport });

    return (
      <nav
        ref={setNavElement}
        data-slot="navigation-menu"
        data-viewport={viewport ? "true" : "false"}
        data-pinned={(pinned.value ? "" : undefined)}
        dir={dir.value}
        class={cn(
          "group/navigation-menu relative flex max-w-max flex-1 items-center justify-center",
          className,
        )}
      >
        {children}
        {viewport ? <NavigationMenuViewport /> : null}
      </nav>
    );
  },
);

type NavigationMenuListProps = {
  children?: SinwanNode;
  class?: string;
};

function NavigationMenuList({
  class: className,
  children,
}: NavigationMenuListProps) {
  return (
    <ul
      data-slot="navigation-menu-list"
      class={cn(
        "group flex flex-1 list-none items-center justify-center gap-0",
        className,
      )}
    >
      {children}
    </ul>
  );
}

type NavigationMenuItemProps = {
  children?: SinwanNode;
  class?: string;
  value?: string;
};

const NavigationMenuItem = cc<NavigationMenuItemProps>(
  ({ children, class: className, value }) => {
    const { cancelClose, requestClose } = useNavigationMenuItemRoot({ value });
    return (
      <li
        data-slot="navigation-menu-item"
        class={cn("relative", className)}
        onmouseenter={cancelClose}
        onmouseleave={requestClose}
      >
        {children}
      </li>
    );
  },
);

const navigationMenuTriggerStyle = cva(
  "group/navigation-menu-trigger inline-flex h-9 w-max items-center justify-center rounded-lg px-2.5 py-1.5 text-sm font-medium transition-all outline-none hover:bg-muted focus:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-1 disabled:pointer-events-none disabled:opacity-50 data-popup-open:bg-muted/50 data-popup-open:hover:bg-muted data-open:bg-muted/50 data-open:hover:bg-muted data-open:focus:bg-muted",
);

type NavigationMenuTriggerProps = {
  children?: SinwanNode;
  class?: string;
};

function NavigationMenuTrigger({
  class: className,
  children,
}: NavigationMenuTriggerProps) {
  const { open, toggle, openOnHover } = useNavigationMenuTrigger();
  return (
    <button
      type="button"
      data-slot="navigation-menu-trigger"
      data-open={(open.value ? "" : undefined)}
      aria-expanded={open.value}
      class={cn(navigationMenuTriggerStyle(), "group", className)}
      onclick={toggle}
      onmouseenter={openOnHover}
    >
      {children}{" "}
      <Icon
        icon={ChevronDown}
        class="relative top-px ms-1 size-3 transition duration-300 group-data-open/navigation-menu-trigger:rotate-180"
        aria-hidden="true"
      />
    </button>
  );
}

type NavigationMenuContentProps = {
  children?: SinwanNode;
  class?: string;
};

const NavigationMenuContent = cc(function NavigationMenuContent(
  props: NavigationMenuContentProps,
) {
  const { open, detached, viewportEl } = useNavigationMenuContent();
  if (detached) {
    // Without a viewport the panel shows under its own trigger.
    return (
      <Presence present={open.value}>
        <div
          data-slot="navigation-menu-content"
          data-state={open.value ? "open" : "closed"}
          style="inset-inline-start:0;inset-inline-end:auto"
          class={cn(
            "absolute top-full start-0 w-full pt-3 text-start ease-[cubic-bezier(0.22,1,0.36,1)] md:w-auto data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-closed:!fill-mode-forwards",
            props.class,
          )}
        >
          <div
            data-slot="navigation-menu-content-panel"
            class="overflow-hidden rounded-lg bg-popover p-1 text-popover-foreground shadow ring-1 ring-foreground/10 duration-200"
          >
            {props.children}
          </div>
        </div>
      </Presence>
    );
  }
  // With a viewport the open panel renders inside it (the viewport draws the
  // popover surface).
  return (
    <Show when={open.value && viewportEl.value !== null}>
      {/* sinwan-ignore SW101 */}
      <UiPortal container={() => viewportEl.value}>
        <div
          data-slot="navigation-menu-content"
          data-state="open"
          class={cn("w-full p-1 text-start md:w-auto", props.class)}
        >
          {props.children}
        </div>
      </UiPortal>
    </Show>
  );
});

type NavigationMenuViewportProps = {
  class?: string;
};

function NavigationMenuViewport({ class: className }: NavigationMenuViewportProps) {
  const { open, setViewportEl, onMouseEnter, onMouseLeave } = useNavigationMenuViewport();
  return (
    <div
      class="absolute top-full start-0 isolate z-50 flex justify-center"
      onmouseenter={onMouseEnter}
      onmouseleave={onMouseLeave}
      style="inset-inline-start:0;inset-inline-end:auto"
    >
      <div
        data-slot="navigation-menu-viewport"
        ref={setViewportEl}
        hidden={!open.value}
        data-state={open.value ? "open" : "closed"}
        class={cn(
          "origin-top-center relative mt-1.5 w-full overflow-hidden rounded-lg bg-popover text-popover-foreground shadow ring-1 ring-foreground/10 duration-200 md:w-auto data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-closed:!fill-mode-forwards",
          className,
        )}
      />
    </div>
  );
}

type NavigationMenuLinkProps = {
  children?: SinwanNode;
  class?: string;
  href?: string;
  /** The current page: `data-active` and `aria-current="page"`. */
  active?: boolean;
  onclick?: (e: MouseEvent) => void;
  /** Close the open panel after a click (default true). */
  closeOnClick?: boolean;
};

const navigationMenuLinkClass =
  "flex items-center gap-2 rounded-lg p-2 text-start text-sm transition-all outline-none hover:bg-muted focus:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-1 in-data-[slot=navigation-menu-content]:rounded-md data-active:bg-muted/50 data-active:hover:bg-muted data-active:focus:bg-muted [&_svg:not([class*='size-'])]:size-4";

const NavigationMenuLink = cc(function NavigationMenuLink(props: NavigationMenuLinkProps) {
  const link = useNavigationMenuLink({
    onclick: (event) => props.onclick?.(event),
    closeOnClick: props.closeOnClick,
  });
  if (props.href) {
    return (
      <a
        href={props.href}
        data-slot="navigation-menu-link"
        data-active={props.active ? "" : undefined}
        aria-current={props.active ? "page" : undefined}
        class={cn(navigationMenuLinkClass, props.class)}
        onclick={link.onClick}
      >
        {props.children}
      </a>
    );
  }
  return (
    <button
      type="button"
      data-slot="navigation-menu-link"
      data-active={props.active ? "" : undefined}
      aria-current={props.active ? "page" : undefined}
      class={cn(navigationMenuLinkClass, props.class)}
      onclick={link.onClick}
    >
      {props.children}
    </button>
  );
});

type NavigationMenuIndicatorProps = {
  class?: string;
};

function NavigationMenuIndicator({
  class: className,
}: NavigationMenuIndicatorProps) {
  const { visible } = useNavigationMenuIndicator();
  return (
    <Show when={visible.value} fallback={null}>
      <div
        data-slot="navigation-menu-indicator"
        data-state="visible"
        class={cn(
          "top-full z-1 flex h-1.5 items-end justify-center overflow-hidden data-[state=visible]:animate-in data-[state=visible]:fade-in",
          className,
        )}
      >
        <div class="relative top-[60%] h-2 w-2 rotate-45 rounded-ss-sm bg-border shadow-md" />
      </div>
    </Show>
  );
}

export {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuIndicator,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  NavigationMenuViewport,
  navigationMenuTriggerStyle,
};
