/** Agent docs: llms.sonner.txt (next to this file). */
export type ToastType =
  | "default"
  | "success"
  | "error"
  | "info"
  | "warning"
  | "loading";

export type ToastVariant = "default" | "solid" | "glass" | "accent";

export type ToastPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export type ToastAction = {
  label: string;
  onClick?: (event: MouseEvent) => void;
};

export type ToastOptions = {
  title: string;
  description?: string;
  type?: ToastType;
  duration?: number;
  id?: string;
  variant?: ToastVariant;
  position?: ToastPosition;
  action?: ToastAction;
  cancel?: ToastAction;
  progress?: boolean;
  dismissible?: boolean;
  class?: string;
};

export type ToastInput = string | ToastOptions;

export type ToastItem = Omit<ToastOptions, "id" | "type" | "duration"> & {
  id: string;
  type: ToastType;
  duration: number;
};

export type ToastPromiseMessages<T> = {
  loading: ToastInput;
  success: ToastInput | ((value: T) => ToastInput);
  error: ToastInput | ((error: unknown) => ToastInput);
};

const DEFAULT_DURATION = 4000;

type ToastTimer = {
  handle: ReturnType<typeof setTimeout> | null;
  remaining: number;
  startedAt: number;
};

/** Plain module store — no module-level signals (those must live inside `cc`). */
let toastItems: ToastItem[] = [];
const timers = new Map<string, ToastTimer>();
const listeners = new Set<() => void>();
let toastSeq = 0;

function nextId(): string {
  toastSeq += 1;
  return `toast-${toastSeq}`;
}

function notify(): void {
  for (const listener of listeners) {
    listener();
  }
}

function clearTimer(id: string): void {
  const timer = timers.get(id);
  if (timer?.handle != null) clearTimeout(timer.handle);
  timers.delete(id);
}

function removeToast(id: string): void {
  clearTimer(id);
  toastItems = toastItems.filter((item) => item.id !== id);
  notify();
}

function startTimer(id: string, ms: number): void {
  const handle = setTimeout(() => removeToast(id), ms);
  timers.set(id, { handle, remaining: ms, startedAt: Date.now() });
}

/** Current toasts, oldest first. Internal: read by `useToaster`. */
export function getToasts(): readonly ToastItem[] {
  return toastItems;
}

/** Calls `listener` after every store change; returns the unsubscribe. Internal: used by `useToaster`. */
export function subscribeToasts(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Stops a toast's auto-dismiss timer and keeps the remaining time. Internal: hover/focus pause in `useToaster`. */
export function pauseToastTimer(id: string): void {
  const timer = timers.get(id);
  if (!timer || timer.handle === null) return;
  clearTimeout(timer.handle);
  timer.handle = null;
  timer.remaining = Math.max(0, timer.remaining - (Date.now() - timer.startedAt));
}

/** Restarts a paused timer with its remaining time; no-op when running or absent. Internal: `useToaster`. */
export function resumeToastTimer(id: string): void {
  const timer = timers.get(id);
  if (!timer || timer.handle !== null) return;
  timer.startedAt = Date.now();
  timer.handle = setTimeout(() => removeToast(id), timer.remaining);
}

function toOptions(input: ToastInput): ToastOptions {
  return typeof input === "string" ? { title: input } : input;
}

function pushToast(input: ToastInput, typeOverride?: ToastType): string {
  const options = toOptions(input);
  const type = typeOverride ?? options.type ?? "default";
  const id = options.id ?? nextId();
  const item: ToastItem = {
    ...options,
    id,
    type,
    duration: options.duration ?? (type === "loading" ? 0 : DEFAULT_DURATION),
  };

  clearTimer(id);
  toastItems = toastItems.some((existing) => existing.id === id)
    ? toastItems.map((existing) => (existing.id === id ? item : existing))
    : [...toastItems, item];
  notify();
  if (item.type !== "loading" && item.duration > 0) startTimer(id, item.duration);
  return id;
}

function withId(input: ToastInput, id: string): ToastOptions {
  return { ...toOptions(input), id };
}

type ToastFn = {
  (input: ToastInput): string;
  success: (input: ToastInput) => string;
  error: (input: ToastInput) => string;
  info: (input: ToastInput) => string;
  warning: (input: ToastInput) => string;
  loading: (input: ToastInput) => string;
  promise: <T>(
    promise: Promise<T> | (() => Promise<T>),
    messages: ToastPromiseMessages<T>,
  ) => string;
  dismiss: (id?: string) => void;
};

export const toast: ToastFn = Object.assign(
  (input: ToastInput) => pushToast(input),
  {
    success: (input: ToastInput) => pushToast(input, "success"),
    error: (input: ToastInput) => pushToast(input, "error"),
    info: (input: ToastInput) => pushToast(input, "info"),
    warning: (input: ToastInput) => pushToast(input, "warning"),
    loading: (input: ToastInput) => pushToast(input, "loading"),
    promise: <T>(
      promise: Promise<T> | (() => Promise<T>),
      messages: ToastPromiseMessages<T>,
    ): string => {
      const id = pushToast(messages.loading, "loading");
      const task = typeof promise === "function" ? promise() : promise;
      task.then(
        (value) => {
          const message = messages.success;
          pushToast(withId(typeof message === "function" ? message(value) : message, id), "success");
        },
        (error: unknown) => {
          const message = messages.error;
          pushToast(withId(typeof message === "function" ? message(error) : message, id), "error");
        },
      );
      return id;
    },
    dismiss: (id?: string) => {
      if (id) {
        removeToast(id);
        return;
      }
      for (const item of [...toastItems]) {
        removeToast(item.id);
      }
    },
  },
);
