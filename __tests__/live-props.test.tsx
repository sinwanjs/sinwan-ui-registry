import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { constructTable } from "@tanstack/table-core";
import { cc } from "sinwan/component";
import { signal } from "sinwan/reactivity";

import {
  ChartContainer,
  ChartStyle,
  useChart,
  useChartRoot,
  type ChartConfig,
  type ChartContainerProps,
  type ChartContextProps,
  type ChartRootReturn,
} from "../src/components/ui/chart";
import {
  createDataTableColumnHelper,
  DataTableColumnHeader,
  dataTableFeatures,
  DataTablePagination,
} from "../src/components/ui/data-table";
import {
  Questionnaire,
  QuestionnaireChoice,
  QuestionnaireChoices,
  QuestionnaireInput,
  QuestionnaireItem,
} from "../src/components/ui/questionnaire";
import { mountUi, setupDom, teardownDom } from "./helpers";

beforeEach(() => setupDom());
afterEach(() => teardownDom());

async function flush(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 20));
}

type Row = { email: string; status: string };

const helper = createDataTableColumnHelper<Row>();
const columns = helper.columns([
  helper.accessor("email", { header: "Email" }),
  helper.accessor("status", { header: "Status", enableSorting: false }),
]);
const rows: Row[] = Array.from({ length: 30 }, (_, index) => ({ email: `user${index}@mail.test`, status: "ok" }));
const newTable = () => constructTable({ features: dataTableFeatures, columns, data: rows });

describe("props that must stay live in apps", () => {
  test("ChartStyle and ChartContainer rebuild their CSS when config changes", async () => {
    const config = signal<ChartConfig>({ sales: { label: "Sales", color: "#111111" } });
    const { root, unmount } = mountUi(() => (
      <div>
        <ChartStyle id="live" config={config.value} />
        <ChartContainer id="box" config={config.value}>
          <span>chart</span>
        </ChartContainer>
      </div>
    ));
    const styles = () => [...root.querySelectorAll("style")].map((style) => style.textContent ?? "");
    expect(styles().every((css) => css.includes("#111111"))).toBe(true);
    expect(styles()).toHaveLength(2);
    config.value = { sales: { label: "Sales", color: "#222222" } };
    await flush();
    expect(styles().every((css) => css.includes("#222222"))).toBe(true);
    config.value = {};
    await flush();
    expect(styles()).toHaveLength(0);
    config.value = { sales: { label: "Sales", color: "#333333" } };
    await flush();
    expect(styles()).toHaveLength(2);
    unmount();
  });

  test("useChartRoot and useChart read the current config", () => {
    const config = signal<ChartConfig>({ sales: { label: "Sales" } });
    const keys = (value: ChartConfig) => Object.keys(value).join(",");
    let root: ChartRootReturn | undefined;
    let context: ChartContextProps | undefined;
    const Reader = cc(() => {
      context = useChart();
      return <span />;
    });
    const Custom = cc<ChartContainerProps>((props) => {
      root = useChartRoot(props);
      return (
        <div>
          <Reader />
        </div>
      );
    });
    const { unmount } = mountUi(() => <Custom config={config.value} />);
    expect(keys(root!.config)).toBe("sales");
    expect(keys(context!.config)).toBe("sales");
    config.value = { sales: { label: "Sales" }, visits: { label: "Visits" } };
    expect(keys(root!.config)).toBe("sales,visits");
    expect(keys(context!.config)).toBe("sales,visits");
    unmount();
  });

  test("DataTableColumnHeader follows title and class", async () => {
    const table = newTable();
    const title = signal("Email");
    const cls = signal("first");
    const { root, unmount } = mountUi(() => (
      <div>
        <DataTableColumnHeader column={table.getColumn("email")!} title={title.value} class={cls.value} />
        <DataTableColumnHeader column={table.getColumn("status")!} title={title.value} class={cls.value} />
      </div>
    ));
    const headers = () => [...root.firstElementChild!.children];
    expect(headers().map((header) => header.textContent?.includes("Email"))).toEqual([true, true]);
    title.value = "Mail";
    cls.value = "second";
    await flush();
    expect(headers().map((header) => header.textContent?.includes("Mail"))).toEqual([true, true]);
    expect(headers().map((header) => header.classList.contains("second"))).toEqual([true, true]);
    unmount();
  });

  test("DataTablePagination follows pageSizes and maxPageSize", async () => {
    const table = newTable();
    const sizes = signal<readonly number[]>([5, 10]);
    const max = signal<number | undefined>(undefined);
    const { root, unmount } = mountUi(() => (
      <DataTablePagination table={table} pageSizes={sizes.value} maxPageSize={max.value} />
    ));
    const options = () => [...root.querySelectorAll('[data-slot="data-table-page-size"] option')].map((option) => option.getAttribute("value"));
    expect(options()).toEqual(["5", "10"]);
    expect(root.querySelector('[data-slot="data-table-custom-page-size"]')).toBeNull();
    sizes.value = [5, 20];
    max.value = 50;
    await flush();
    expect(options()).toEqual(["5", "20", "custom"]);
    expect(root.querySelector('[data-slot="data-table-custom-page-size"]')?.getAttribute("max")).toBe("50");
    unmount();
  });

  test("questionnaire choices, choice and input follow class", async () => {
    const cls = signal("first");
    const { root, unmount } = mountUi(() => (
      <Questionnaire items={[{ name: "pick", choices: [{ value: "a" }] }]}>
        <QuestionnaireItem name="pick">
          <QuestionnaireChoices class={cls.value}>
            <QuestionnaireChoice value="a" class={cls.value}>
              A
            </QuestionnaireChoice>
            <QuestionnaireInput aria-label="Other" class={cls.value} />
          </QuestionnaireChoices>
        </QuestionnaireItem>
      </Questionnaire>
    ));
    const parts = () =>
      ["questionnaire-choices", "questionnaire-choice", "questionnaire-input"].map(
        (slot) => root.querySelector(`[data-slot="${slot}"]`)?.classList.contains(cls.value) ?? false,
      );
    expect(parts()).toEqual([true, true, true]);
    cls.value = "second";
    await flush();
    expect(parts()).toEqual([true, true, true]);
    unmount();
  });
});
