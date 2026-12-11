/** Agent docs: llms.data-table.txt (next to this file). */
import {
  inject,
  onUnmounted,
  provide,
  type InjectionKey,
  type SinwanNode,
} from "sinwan/component";
import {
  computed,
  effect,
  signal,
  type Computed,
  type Signal,
} from "sinwan/reactivity";
import {
  constructTable,
  functionalUpdate,
  type HeaderGroup,
  type PaginationState,
  type RowData,
  type RowSelectionState,
  type SortDirection,
  type SortingState,
} from "@tanstack/table-core";

import {
  dataTableFeatures,
  type DataTableColumn,
  type DataTableColumnDef,
  type DataTableFeatures,
  type DataTableInstance,
  type DataTableRow,
} from "./data-table-features";
import { notifyTableOptions, useTableRevision } from "./data-table-node";

export type DataTableVirtualOptions = {
  itemHeight?: number;
  containerHeight?: number;
  overscan?: number;
  minRendered?: number;
};

/**
 * Texts the data table shows (default English). Pass `labels` to
 * `<DataTable>`; its pagination, view menu, column headers and select
 * checkboxes read them. Each part also takes `labels` when used on its own.
 */
export type DataTableLabels = {
  rowsPerPage?: string;
  /** The "Custom…" rows-per-page choice. */
  customPageSize?: string;
  /** The custom size field's label ("Rows per page, 1 to 500"). */
  customPageSizeInput?: (max: number) => string;
  /** "2 of 57 row(s) selected." */
  selected?: (selected: number, total: number) => string;
  /** "Page 1 of 6" */
  page?: (page: number, pageCount: number) => string;
  /** "21–40 of 57" (server-side pagination). */
  range?: (first: number, last: number, total: number) => string;
  /** Shown instead of the range when there are no rows. */
  noRows?: string;
  firstPage?: string;
  previousPage?: string;
  nextPage?: string;
  lastPage?: string;
  /** The view menu's button. */
  view?: string;
  /** The view menu's heading. */
  toggleColumns?: string;
  /** A column's name in the view menu (default: its id). */
  columnName?: (columnId: string) => string;
  sortAscending?: string;
  sortDescending?: string;
  hide?: string;
  selectAll?: string;
  selectRow?: string;
};

export type ResolvedDataTableLabels = Required<DataTableLabels>;

export const DEFAULT_DATA_TABLE_LABELS: ResolvedDataTableLabels = {
  rowsPerPage: "Rows per page",
  customPageSize: "Custom…",
  customPageSizeInput: (max) => `Rows per page, 1 to ${max}`,
  selected: (selected, total) => `${selected} of ${total} row(s) selected.`,
  page: (page, pageCount) => `Page ${page} of ${pageCount}`,
  range: (first, last, total) => `${first}–${last} of ${total}`,
  noRows: "No rows",
  firstPage: "Go to first page",
  previousPage: "Go to previous page",
  nextPage: "Go to next page",
  lastPage: "Go to last page",
  view: "View",
  toggleColumns: "Toggle columns",
  columnName: (columnId) => columnId,
  sortAscending: "Asc",
  sortDescending: "Desc",
  hide: "Hide",
  selectAll: "Select all",
  selectRow: "Select row",
};

const DataTableLabelsKey: InjectionKey<() => DataTableLabels | undefined> = Symbol(
  "sinwan-ui.data-table-labels",
);

/**
 * The labels in effect: the defaults, then the enclosing `<DataTable>`'s
 * `labels`, then `own` (a part's own `labels` prop). Read it where the text
 * renders so a labels change shows.
 */
export function useDataTableLabels(
  own?: () => DataTableLabels | undefined,
): () => ResolvedDataTableLabels {
  const fromTable = inject(DataTableLabelsKey, null);
  return () => ({ ...DEFAULT_DATA_TABLE_LABELS, ...fromTable?.(), ...own?.() });
}

export type DataTableProps<TData extends RowData = RowData> = {
  columns: ReadonlyArray<DataTableColumnDef<TData>>;
  data: TData[];
  filterColumnId?: string;
  filterPlaceholder?: string;
  getRowId?: (originalRow: TData, index: number) => string;
  empty?: SinwanNode;
  class?: string;
  hideToolbar?: boolean;
  hidePagination?: boolean;
  hideViewOptions?: boolean;
  pageSizes?: readonly number[];
  /**
   * Server-side pagination: the number of rows across every page. When set,
   * `data` is the current page only and the table does not paginate it again
   * (TanStack `manualPagination`). Pair it with `pagination` and
   * `onPaginationChange`, and load the page the callback asks for.
   */
  rowCount?: number;
  /** Controlled pagination (`pageIndex` from 0). */
  pagination?: PaginationState;
  /** Called with the next pagination when the user changes page or page size. */
  onPaginationChange?: (pagination: PaginationState) => void;
  /** Controlled sorting. */
  sorting?: SortingState;
  /** Called with the next sorting when the user sorts a column. */
  onSortingChange?: (sorting: SortingState) => void;
  /** `data` arrives sorted (server-side): the table only reports `sorting` changes. */
  manualSorting?: boolean;
  /** Adds a "Custom" rows-per-page choice: any whole number from 1 to this. */
  maxPageSize?: number;
  /**
   * Window body rows with Sinwan `<Virtual>`. Uses the pre-pagination row
   * model so filtering/sorting still apply. Pagination is hidden while this
   * is on — `<Virtual>` owns a dedicated scrollport and cannot live in `<tbody>`.
   */
  virtual?: boolean | DataTableVirtualOptions;
  /** Controlled row selection (row id → selected); ids come from `getRowId`. */
  rowSelection?: RowSelectionState;
  /** Called with the next selection when a select checkbox changes. */
  onRowSelectionChange?: (rowSelection: RowSelectionState) => void;
  /** Called once with the table instance (selection, sorting, … for bulk actions). */
  onReady?: (table: DataTableInstance<TData>) => void;
  /** Replaces the built-in English texts. */
  labels?: DataTableLabels;
};

export type ResolvedDataTableVirtual = {
  itemHeight: number;
  containerHeight: number;
  overscan: number;
  minRendered: number;
};

export type DataTableHostProps = {
  columns: ReadonlyArray<DataTableColumnDef>;
  data: RowData[];
  filterColumnId?: string;
  filterPlaceholder: string;
  getRowId?: (originalRow: RowData, index: number) => string;
  empty: SinwanNode;
  class?: string;
  hideToolbar: boolean;
  hidePagination: boolean;
  hideViewOptions: boolean;
  pageSizes?: readonly number[];
  rowCount?: number;
  pagination?: PaginationState;
  onPaginationChange?: (pagination: PaginationState) => void;
  sorting?: SortingState;
  onSortingChange?: (sorting: SortingState) => void;
  manualSorting?: boolean;
  maxPageSize?: number;
  virtual?: boolean | DataTableVirtualOptions;
  rowSelection?: RowSelectionState;
  onRowSelectionChange?: (rowSelection: RowSelectionState) => void;
  onReady?: (table: DataTableInstance) => void;
  labels?: DataTableLabels;
};

export type DataTableHeaderGroup = HeaderGroup<DataTableFeatures, RowData>;

export type DataTableReturn = {
  table: DataTableInstance;
  revision: Signal<number>;
  virtual: ResolvedDataTableVirtual | null;
  showToolbar: boolean;
  showFilter: boolean;
  showView: boolean;
  hidePagination: boolean;
  filterValue: Computed<string>;
  onFilterInput: (event: Event) => void;
  headerGroups: Computed<DataTableHeaderGroup[]>;
  rows: Computed<DataTableRow[]>;
  emptyColSpan: Computed<number>;
};

export type DataTableVirtualSheetProps = {
  table: DataTableInstance;
  revision: Signal<number>;
  empty: SinwanNode;
  itemHeight: number;
  containerHeight: number;
  overscan: number;
  minRendered: number;
};

export type DataTableVirtualSheetReturn = {
  headerGroups: Computed<DataTableHeaderGroup[]>;
  rows: Computed<DataTableRow[]>;
  rowStyle: Computed<Record<string, string>>;
  headerRowStyle: Computed<Record<string, string>>;
};

export type DataTableColumnHeaderProps<
  TData extends RowData = RowData,
  TValue = unknown,
> = {
  column: DataTableColumn<TData, TValue>;
  title: string;
  class?: string;
  labels?: DataTableLabels;
};

export type DataTableColumnHeaderHostProps = {
  column: DataTableColumn;
  title: string;
  class?: string;
  labels?: DataTableLabels;
};

export type DataTableColumnHeaderReturn = {
  /** The labels in effect (call where the text renders). */
  labels: () => ResolvedDataTableLabels;
  canSort: boolean;
  canHide: boolean;
  sorted: Computed<false | SortDirection>;
  sortAscending: () => void;
  sortDescending: () => void;
  hide: () => void;
};

export type DataTablePaginationProps<TData extends RowData = RowData> = {
  table: DataTableInstance<TData>;
  pageSizes?: readonly number[];
  /** Adds a "Custom" rows-per-page choice: any whole number from 1 to this. */
  maxPageSize?: number;
  class?: string;
  labels?: DataTableLabels;
};

export type DataTablePaginationHostProps = {
  table: DataTableInstance;
  pageSizes: readonly number[];
  maxPageSize?: number;
  class?: string;
  labels?: DataTableLabels;
};

export type DataTablePaginationReturn = {
  /** The labels in effect (call where the text renders). */
  labels: () => ResolvedDataTableLabels;
  revision: Signal<number>;
  selectedText: Computed<string>;
  /** "21–40 of 57" with server-side pagination (`rowCount`), else `null`. */
  rangeText: Computed<string | null>;
  /** The select's value: the page size, or `CUSTOM_PAGE_SIZE` for a size outside `pageSizes`. */
  pageSize: Computed<string>;
  /** Whether the custom size field shows (chosen, or the size is not one of `pageSizes`). */
  showCustomSize: Computed<boolean>;
  /** Applies the custom size field's value (Enter or blur), clamped to 1…`maxPageSize`. */
  onCustomSizeCommit: (event: Event) => void;
  pageStatus: Computed<string>;
  canPreviousPage: Computed<boolean>;
  canNextPage: Computed<boolean>;
  onPageSizeChange: (event: Event) => void;
  firstPage: () => void;
  previousPage: () => void;
  nextPage: () => void;
  lastPage: () => void;
};

export type DataTableViewOptionsProps<TData extends RowData = RowData> = {
  table: DataTableInstance<TData>;
  labels?: DataTableLabels;
};

export type DataTableViewOptionsReturn = {
  /** The labels in effect (call where the text renders). */
  labels: () => ResolvedDataTableLabels;
  columns: Computed<DataTableColumn[]>;
};

export type DataTableColumnToggleReturn = {
  checked: Computed<boolean>;
  setVisible: (value: boolean) => void;
};

export type DataTableSelectAllReturn = {
  /** The labels in effect (call where the text renders). */
  labels: () => ResolvedDataTableLabels;
  checked: Computed<boolean>;
  indeterminate: Computed<boolean>;
  toggle: (value: boolean) => void;
};

export type DataTableSelectRowReturn = {
  /** The labels in effect (call where the text renders). */
  labels: () => ResolvedDataTableLabels;
  checked: Computed<boolean>;
  toggle: (value: boolean) => void;
};

export const DEFAULT_DATA_TABLE_PAGE_SIZES = [10, 20, 25, 30, 40, 50];

/** The rows-per-page select's value for "Custom". */
export const CUSTOM_PAGE_SIZE = "custom";

/**
 * TanStack options for controlled pagination, sorting and selection;
 * callbacks only when given. An update builds on the controlled prop when
 * there is one (the parent's latest value, even before the table re-syncs),
 * so two changes in one tick both count.
 */
function controlledOptions(props: DataTableHostProps, table: () => DataTableInstance) {
  const state: {
    pagination?: PaginationState;
    sorting?: SortingState;
    rowSelection?: RowSelectionState;
  } = {};
  if (props.pagination) state.pagination = props.pagination;
  if (props.sorting) state.sorting = props.sorting;
  if (props.rowSelection) state.rowSelection = props.rowSelection;
  const onPaginationChange = props.onPaginationChange;
  const onSortingChange = props.onSortingChange;
  const onRowSelectionChange = props.onRowSelectionChange;
  return {
    manualPagination: props.rowCount !== undefined,
    rowCount: props.rowCount,
    manualSorting: props.manualSorting ?? false,
    state,
    ...(onPaginationChange
      ? {
          onPaginationChange: (updater: PaginationState | ((old: PaginationState) => PaginationState)) =>
            onPaginationChange(functionalUpdate(updater, props.pagination ?? table().store.get().pagination)),
        }
      : {}),
    ...(onSortingChange
      ? {
          onSortingChange: (updater: SortingState | ((old: SortingState) => SortingState)) =>
            onSortingChange(functionalUpdate(updater, props.sorting ?? table().store.get().sorting)),
        }
      : {}),
    ...(onRowSelectionChange
      ? {
          onRowSelectionChange: (
            updater: RowSelectionState | ((old: RowSelectionState) => RowSelectionState),
          ) =>
            onRowSelectionChange(
              functionalUpdate(updater, props.rowSelection ?? table().store.get().rowSelection),
            ),
        }
      : {}),
  };
}

const DEFAULT_VIRTUAL_ITEM_HEIGHT = 48;
const DEFAULT_VIRTUAL_CONTAINER_HEIGHT = 384;
const DEFAULT_VIRTUAL_OVERSCAN = 8;

function resolveTableData(data: unknown): RowData[] {
  return Array.isArray(data) ? data : [];
}

function toFiniteCount(value: unknown, fallback: number, allowZero: boolean): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  if (allowZero ? value < 0 : value <= 0) return fallback;
  return Math.floor(value);
}

function resolveDataTableVirtual(
  virtual: boolean | DataTableVirtualOptions | undefined,
): ResolvedDataTableVirtual | null {
  if (!virtual) return null;
  const options = virtual === true ? {} : virtual;
  return {
    itemHeight: toFiniteCount(
      options.itemHeight,
      DEFAULT_VIRTUAL_ITEM_HEIGHT,
      false,
    ),
    containerHeight: toFiniteCount(
      options.containerHeight,
      DEFAULT_VIRTUAL_CONTAINER_HEIGHT,
      false,
    ),
    overscan: toFiniteCount(options.overscan, DEFAULT_VIRTUAL_OVERSCAN, true),
    minRendered: toFiniteCount(options.minRendered, 0, true),
  };
}

function leafGridStyle(
  columns: ReadonlyArray<{ accessorFn?: unknown }>,
): Record<string, string> {
  const tracks =
    columns.length === 0
      ? ["minmax(0, 1fr)"]
      : columns.map((column) =>
          column.accessorFn === undefined ? "3rem" : "minmax(6rem, 1fr)",
        );
  return {
    display: "grid",
    width: "100%",
    minWidth: "100%",
    gridTemplateColumns: tracks.join(" "),
  };
}

export function useDataTable(props: DataTableHostProps): DataTableReturn {
  const getTable = () => table;
  const table: DataTableInstance = constructTable({
    features: dataTableFeatures,
    columns: props.columns,
    data: resolveTableData(props.data),
    getRowId: props.getRowId,
    ...controlledOptions(props, getTable),
  });
  const revision = useTableRevision(table);
  const stopData = effect(() => {
    const next = resolveTableData(props.data);
    const controlled = controlledOptions(props, getTable);
    table.setOptions((current) => ({
      ...current,
      ...controlled,
      data: next,
      columns: props.columns,
    }));
    notifyTableOptions(table);
  });
  onUnmounted(stopData);
  provide(DataTableLabelsKey, () => props.labels);
  props.onReady?.(table);

  const virtual = resolveDataTableVirtual(props.virtual);
  const showFilter = Boolean(props.filterColumnId);
  const showView = !props.hideViewOptions;
  const filterColumn = () =>
    props.filterColumnId ? table.getColumn(props.filterColumnId) : undefined;

  return {
    table,
    revision,
    virtual,
    showToolbar: !props.hideToolbar && (showFilter || showView),
    showFilter,
    showView,
    hidePagination: props.hidePagination || virtual != null,
    filterValue: computed(() => {
      const column = (revision.value, filterColumn());
      const filterValue = column?.getFilterValue();
      return typeof filterValue === "string" ? filterValue : "";
    }),
    onFilterInput: (event) => {
      const input = event.currentTarget as HTMLInputElement;
      filterColumn()?.setFilterValue(input.value);
    },
    headerGroups: computed(() => (revision.value, table.getHeaderGroups())),
    rows: computed(() => (revision.value, table.getRowModel().rows)),
    emptyColSpan: computed(
      () => (revision.value, Math.max(table.getVisibleLeafColumns().length, 1)),
    ),
  };
}

export function useDataTableVirtualSheet(
  props: DataTableVirtualSheetProps,
): DataTableVirtualSheetReturn {
  const { table, revision } = props;
  const rowStyle = computed(
    () => (revision.value, leafGridStyle(table.getVisibleLeafColumns())),
  );
  return {
    headerGroups: computed(() => (revision.value, table.getHeaderGroups())),
    rows: computed(() => (revision.value, table.getPrePaginatedRowModel().rows)),
    rowStyle,
    headerRowStyle: computed(() => ({
      ...rowStyle.value,
      height: `${props.itemHeight}px`,
    })),
  };
}

export function useDataTableColumnHeader(
  column: DataTableColumn,
  labels?: () => DataTableLabels | undefined,
): DataTableColumnHeaderReturn {
  const revision = useTableRevision(column.table);
  return {
    labels: useDataTableLabels(labels),
    canSort: column.getCanSort(),
    canHide: column.getCanHide(),
    sorted: computed(() => (revision.value, column.getIsSorted())),
    sortAscending: () => column.toggleSorting(false),
    sortDescending: () => column.toggleSorting(true),
    hide: () => column.toggleVisibility(false),
  };
}

/**
 * State and actions of the pagination bar. `pageSizes` and `maxPageSize`
 * may be values or getters (`() => props.pageSizes`); getters keep them
 * live when the host's props change.
 */
export function useDataTablePagination(
  table: DataTableInstance,
  pageSizes: readonly number[] | (() => readonly number[]) = DEFAULT_DATA_TABLE_PAGE_SIZES,
  maxPageSize?: number | (() => number | undefined),
  ownLabels?: () => DataTableLabels | undefined,
): DataTablePaginationReturn {
  const revision = useTableRevision(table);
  const labels = useDataTableLabels(ownLabels);
  const customChosen = signal(false);
  const sizes = () => (typeof pageSizes === "function" ? pageSizes() : pageSizes);
  const maxSize = () => (typeof maxPageSize === "function" ? maxPageSize() : maxPageSize);
  const currentSize = () => table.store.get().pagination.pageSize;
  const outsideList = () => maxSize() !== undefined && !sizes().includes(currentSize());
  return {
    labels,
    revision,
    rangeText: computed(() => {
      void revision.value;
      if (!table.options.manualPagination) return null;
      const { pageIndex, pageSize } = table.store.get().pagination;
      const total = table.getRowCount();
      if (total === 0) return labels().noRows;
      const first = Math.min(pageIndex * pageSize + 1, total);
      const last = Math.min((pageIndex + 1) * pageSize, total);
      return labels().range(first, last, total);
    }),
    showCustomSize: computed(() => (revision.value, customChosen.value || outsideList())),
    onCustomSizeCommit: (event) => {
      const input = event.currentTarget as HTMLInputElement;
      const size = Math.floor(Number(input.value));
      if (!Number.isFinite(size) || size < 1) {
        input.value = String(currentSize());
        return;
      }
      const next = Math.min(size, maxSize() ?? size);
      input.value = String(next);
      customChosen.value = !sizes().includes(next);
      table.setPageSize(next);
    },
    selectedText: computed(
      () => (
        revision.value,
        labels().selected(
          table.getFilteredSelectedRowModel().rows.length,
          table.getFilteredRowModel().rows.length,
        )
      ),
    ),
    pageSize: computed(() => {
      void revision.value;
      return customChosen.value || outsideList() ? CUSTOM_PAGE_SIZE : String(currentSize());
    }),
    pageStatus: computed(
      () => (
        revision.value,
        labels().page(
          table.store.get().pagination.pageIndex + 1,
          Math.max(table.getPageCount(), 1),
        )
      ),
    ),
    canPreviousPage: computed(() => (revision.value, table.getCanPreviousPage())),
    canNextPage: computed(() => (revision.value, table.getCanNextPage())),
    onPageSizeChange: (event) => {
      const select = event.currentTarget as HTMLSelectElement;
      if (select.value === CUSTOM_PAGE_SIZE) {
        customChosen.value = true;
        return;
      }
      customChosen.value = false;
      table.setPageSize(Number(select.value));
    },
    firstPage: () => table.firstPage(),
    previousPage: () => table.previousPage(),
    nextPage: () => table.nextPage(),
    lastPage: () => table.lastPage(),
  };
}

export function useDataTableViewOptions(
  table: DataTableInstance,
  labels?: () => DataTableLabels | undefined,
): DataTableViewOptionsReturn {
  const revision = useTableRevision(table);
  return {
    labels: useDataTableLabels(labels),
    columns: computed(() => (
      revision.value,
      table
        .getAllColumns()
        .filter(
          (column) => column.accessorFn !== undefined && column.getCanHide(),
        )
    )),
  };
}

export function useDataTableColumnToggle(
  column: DataTableColumn,
): DataTableColumnToggleReturn {
  const revision = useTableRevision(column.table);
  return {
    checked: computed(() => (revision.value, column.getIsVisible())),
    setVisible: (value) => column.toggleVisibility(value),
  };
}

export function useDataTableSelectAll(
  table: DataTableInstance,
): DataTableSelectAllReturn {
  const revision = useTableRevision(table);
  return {
    labels: useDataTableLabels(),
    checked: computed(() => (revision.value, table.getIsAllPageRowsSelected())),
    indeterminate: computed(
      () => (
        revision.value,
        table.getIsSomePageRowsSelected() && !table.getIsAllPageRowsSelected()
      ),
    ),
    toggle: (value) => table.toggleAllPageRowsSelected(value),
  };
}

export function useDataTableSelectRow(
  row: DataTableRow,
): DataTableSelectRowReturn {
  const revision = useTableRevision(row.table);
  return {
    labels: useDataTableLabels(),
    checked: computed(() => (revision.value, row.getIsSelected())),
    toggle: (value) => row.toggleSelected(value),
  };
}
