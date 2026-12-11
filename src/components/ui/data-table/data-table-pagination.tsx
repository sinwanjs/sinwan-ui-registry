/** Agent docs: llms.data-table.txt (next to this file). */
import { cc, type SinwanNode } from "sinwan/component";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide";
import type { RowData } from "@tanstack/table-core";

import { Icon } from "../../../lib/icons";
import { cn } from "../../../lib/utils";
import { Button } from "../button";
import { Input } from "../input";
import { Label } from "../label";
import { NativeSelect, NativeSelectOption } from "../native-select";
import { type DataTableInstance } from "./data-table-features";
import {
  CUSTOM_PAGE_SIZE,
  DEFAULT_DATA_TABLE_PAGE_SIZES,
  useDataTablePagination,
  type DataTablePaginationHostProps,
  type DataTablePaginationProps,
} from "./useDataTable";

const DataTablePaginationHost = cc<DataTablePaginationHostProps>(
  (props) => {
    const pagination = useDataTablePagination(
      props.table,
      () => props.pageSizes,
      () => props.maxPageSize,
      () => props.labels,
    );
    const labels = pagination.labels;
    const { revision } = pagination;

    return (
      <div
        data-slot="data-table-pagination"
        class={cn(
          "flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between",
          props.class,
        )}
      >
        <div
          class="flex-1 text-sm text-muted-foreground"
          data-slot="data-table-selected-count"
        >
          {pagination.rangeText.value ?? pagination.selectedText.value}
        </div>
        {(revision.value, (
            <div class="flex flex-wrap items-center gap-4 lg:gap-6">
              <div class="flex items-center gap-2">
                <Label class="text-sm font-medium whitespace-nowrap">
                  {labels().rowsPerPage}
                </Label>
                <NativeSelect
                  data-slot="data-table-page-size"
                  aria-label={labels().rowsPerPage}
                  size="sm"
                  value={pagination.pageSize.value}
                  onchange={pagination.onPageSizeChange}
                >
                  {props.pageSizes.map((size) => (
                    <NativeSelectOption value={String(size)}>
                      {size}
                    </NativeSelectOption>
                  ))}
                  {props.maxPageSize !== undefined ? (
                    <NativeSelectOption value={CUSTOM_PAGE_SIZE}>
                      {labels().customPageSize}
                    </NativeSelectOption>
                  ) : null}
                </NativeSelect>
                {pagination.showCustomSize.value ? (
                  <Input
                    data-slot="data-table-custom-page-size"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max={String(props.maxPageSize)}
                    aria-label={labels().customPageSizeInput(props.maxPageSize ?? 0)}
                    class="h-8 w-20"
                    value={String(props.table.store.get().pagination.pageSize)}
                    onchange={pagination.onCustomSizeCommit}
                    onkeydown={(event: KeyboardEvent) => {
                      if (event.key === "Enter") pagination.onCustomSizeCommit(event);
                    }}
                  />
                ) : null}
              </div>
              <div
                class="text-sm font-medium whitespace-nowrap"
                data-slot="data-table-page-status"
              >
                {pagination.pageStatus.value}
              </div>
              <div class="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon-sm"
                  data-slot="data-table-first-page"
                  aria-label={labels().firstPage}
                  disabled={!pagination.canPreviousPage.value}
                  onclick={pagination.firstPage}
                >
                  <Icon icon={ChevronsLeft} class="rtl:rotate-180" />
                </Button>
                <Button
                  variant="outline"
                  size="icon-sm"
                  data-slot="data-table-previous-page"
                  aria-label={labels().previousPage}
                  disabled={!pagination.canPreviousPage.value}
                  onclick={pagination.previousPage}
                >
                  <Icon icon={ChevronLeft} class="rtl:rotate-180" />
                </Button>
                <Button
                  variant="outline"
                  size="icon-sm"
                  data-slot="data-table-next-page"
                  aria-label={labels().nextPage}
                  disabled={!pagination.canNextPage.value}
                  onclick={pagination.nextPage}
                >
                  <Icon icon={ChevronRight} class="rtl:rotate-180" />
                </Button>
                <Button
                  variant="outline"
                  size="icon-sm"
                  data-slot="data-table-last-page"
                  aria-label={labels().lastPage}
                  disabled={!pagination.canNextPage.value}
                  onclick={pagination.lastPage}
                >
                  <Icon icon={ChevronsRight} class="rtl:rotate-180" />
                </Button>
              </div>
            </div>
          ))}
      </div>
    );
  },
);

export function DataTablePagination<TData extends RowData>(
  props: DataTablePaginationProps<TData>,
): SinwanNode {
  return (
    <DataTablePaginationHost
      table={props.table as DataTableInstance}
      pageSizes={props.pageSizes ?? DEFAULT_DATA_TABLE_PAGE_SIZES}
      maxPageSize={props.maxPageSize}
      class={props.class}
      labels={props.labels}
    />
  );
}
