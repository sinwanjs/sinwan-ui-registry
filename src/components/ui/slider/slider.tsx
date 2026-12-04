/** Agent docs: llms.slider.txt (next to this file). */
import { cc } from "sinwan/component";
import { For } from "sinwan/control-flow";
import { cn } from "../../../lib/utils";
import { useSlider, type SliderProps } from "./useSlider";

/** One thumb: the label as given; several: "<label> (2 of 3)". */
function thumbLabel(label: string | undefined, index: number, count: number): string | undefined {
  if (!label || count <= 1) return label;
  return `${label} (${index + 1} of ${count})`;
}

const Slider = cc<SliderProps>((props) => {
  const slider = useSlider(props);

  return (
    <div
      data-slot="slider"
      data-orientation={slider.orientation.value}
      data-disabled={props.disabled ? "" : undefined}
      class={cn(
        "relative flex w-full touch-none items-center select-none data-disabled:opacity-50 data-vertical:h-full data-vertical:min-h-40 data-vertical:w-auto data-vertical:flex-col",
        slider.orientation.value === "vertical" &&
          "h-full min-h-40 w-auto flex-col",
        props.disabled && "opacity-50",
        props.class,
      )}
    >
      <div
        data-slot="slider-track"
        class={cn(
          "relative grow overflow-hidden rounded-full bg-muted",
          slider.orientation.value === "vertical" ? "h-full w-1" : "h-1 w-full",
        )}
      >
        <div
          data-slot="slider-range"
          class={cn(
            "absolute bg-primary select-none",
            slider.orientation.value === "vertical"
              ? "w-full"
              : "h-full",
          )}
          style={slider.orientation.value === "vertical"
              ? `bottom: ${slider.rangeStart.value}%; height: ${slider.rangeEnd.value - slider.rangeStart.value}%`
              : `inset-inline-start: ${slider.rangeStart.value}%; width: ${slider.rangeEnd.value - slider.rangeStart.value}%`
          }
        />
      </div>
      <For each={slider.thumbs.value}>
        {(index: number) => (
          <>
            <input
              type="range"
              data-slot="slider-input"
              data-thumb={index}
              id={index === 0 ? props.id : undefined}
              name={props.name}
              min={String(slider.min.value)}
              max={String(slider.max.value)}
              step={String(slider.step.value)}
              disabled={props.disabled}
              aria-orientation={slider.orientation.value}
              aria-label={thumbLabel(props["aria-label"], index, slider.thumbs.value.length)}
              value={String(slider.values.value[index] ?? slider.min.value)}
              class={cn(
                "absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:pointer-events-none disabled:cursor-not-allowed",
                // Several thumbs: each input catches the pointer on its own
                // (invisible) thumb only, so the others stay reachable.
                slider.thumbs.value.length > 1 &&
                  "pointer-events-none appearance-none focus:z-20 hover:z-20 [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-5 [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none",
                slider.orientation.value === "vertical" &&
                  "[writing-mode:vertical-lr]",
              )}
              oninput={(event) => {
                const target = event.currentTarget as HTMLInputElement;
                // Kept between its neighbours: show the value actually applied.
                target.value = String(slider.commitAt(index, Number(target.value)));
              }}
            />
            <span
              data-slot="slider-thumb"
              aria-hidden="true"
              class={cn(
                "pointer-events-none absolute z-0 size-3 shrink-0 rounded-full border border-ring bg-white ring-ring/50 transition-[color,box-shadow] select-none after:absolute after:-inset-2",
                // The native range runs right to left in RTL; the thumb follows from the start side.
                slider.orientation.value === "vertical"
                  ? "left-1/2 -translate-x-1/2 translate-y-1/2"
                  : "-translate-x-1/2 -translate-y-1/2 rtl:translate-x-1/2",
              )}
              style={slider.orientation.value === "vertical"
                  ? `bottom: ${slider.percents.value[index] ?? 0}%`
                  : `top: 50%; inset-inline-start: ${slider.percents.value[index] ?? 0}%`
              }
            />
          </>
        )}
      </For>
    </div>
  );
});

export { Slider };
