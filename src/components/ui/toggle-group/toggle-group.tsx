/** Agent docs: llms.toggle-group.txt (next to this file). */
import { cc } from "sinwan/component";

import { toggleVariants } from "../toggle";
import { cn } from "../../../lib/utils";
import { ToggleGroupItem as ToggleGroupItemPrimitive, ToggleGroupRoot } from "sinwan-ui-core/controls";

import {
  useToggleGroupItem,
  useToggleGroupRoot,
  type ToggleGroupItemProps,
  type ToggleGroupProps,
} from "./useToggleGroup";

const ToggleGroup = cc<ToggleGroupProps>((props) => {
  const root = useToggleGroupRoot(props);
  return (
    <ToggleGroupRoot
      data-variant={root.variant.value ?? undefined}
      data-size={root.size.value ?? undefined}
      data-spacing={root.spacing.value}
      data-orientation={root.orientation.value}
      style={{ "--gap": String(root.spacing.value) }}
      class={cn(
        "group/toggle-group flex w-fit flex-row items-center gap-[--spacing(var(--gap))] rounded-lg data-[size=sm]:rounded-[min(var(--radius-md),10px)] data-vertical:flex-col data-vertical:items-stretch",
        root.orientation.value === "vertical" && "flex-col items-stretch",
        root.size.value === "sm" && "rounded-[min(var(--radius-md),10px)]",
        props.class,
      )}
      {...root.rest}
    >
      {props.children}
    </ToggleGroupRoot>
  );
});

const ToggleGroupItem = cc<ToggleGroupItemProps>((props) => {
  const item = useToggleGroupItem(props);
  return (
    <ToggleGroupItemPrimitive
      data-variant={item.variant.value ?? undefined}
      data-size={item.size.value ?? undefined}
      data-spacing={item.spacing.value}
      class={cn(
        "shrink-0 focus:z-10 focus-visible:z-10",
        item.spacing.value === 0 &&
          "rounded-none px-2 has-data-[icon=inline-end]:pe-1.5 has-data-[icon=inline-start]:ps-1.5 first:rounded-s-lg last:rounded-e-lg data-[variant=outline]:border-s-0 data-[variant=outline]:first:border-s",
        item.orientation.value === "vertical" &&
          item.spacing.value === 0 &&
          "first:rounded-t-lg first:rounded-s-none last:rounded-b-lg last:rounded-e-none data-[variant=outline]:border-t-0 data-[variant=outline]:border-s data-[variant=outline]:first:border-t",
        toggleVariants({
          variant: item.variant.value,
          size: item.size.value,
        }),
        props.class,
      )}
      {...item.rest}
    >
      {props.children}
    </ToggleGroupItemPrimitive>
  );
});

export { ToggleGroup, ToggleGroupItem };
