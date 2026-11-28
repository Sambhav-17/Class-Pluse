import React, { useEffect, useId, useRef } from 'react';
import { AlertCircle, CheckCircle2, Info, RotateCcw, X } from 'lucide-react';
import type { ToastItem } from '../context/ClassPulseContext';

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Keeps keyboard focus inside `ref` while `active`, moves focus in on open,
 * and returns it to whatever was focused before when it closes.
 */
export function useFocusTrap<T extends HTMLElement>(active: boolean) {
  const ref = useRef<T>(null);

  useEffect(() => {
    if (!active) return;
    const node = ref.current;
    if (!node) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;

    const focusFirst = () => {
      const auto = node.querySelector<HTMLElement>('[data-autofocus]');
      const first = auto ?? node.querySelector<HTMLElement>(FOCUSABLE);
      (first ?? node).focus({ preventScroll: true });
    };
    // Wait a frame so children (autoFocus inputs, animations) are mounted.
    const raf = requestAnimationFrame(focusFirst);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement
      );
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    node.addEventListener('keydown', onKeyDown);

    return () => {
      cancelAnimationFrame(raf);
      node.removeEventListener('keydown', onKeyDown);
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [active]);

  return ref;
}

/** Locks page scroll while any overlay is open (ref-counted so overlays can nest). */
let scrollLocks = 0;
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    scrollLocks += 1;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      scrollLocks -= 1;
      if (scrollLocks === 0) document.body.style.overflow = prev;
    };
  }, [active]);
}

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  position?: 'center' | 'top';
  showClose?: boolean;
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  className = 'max-w-md',
  position = 'center',
  showClose = true,
}: DialogProps) {
  const titleId = useId();
  const descId = useId();
  const panelRef = useFocusTrap<HTMLDivElement>(open);
  useScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 z-[60] flex justify-center p-4 ${
        position === 'top' ? 'items-start pt-[10vh]' : 'items-center'
      }`}
    >
      <div
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px] animate-cp-fade"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={`relative w-full cp-card shadow-cp-lg animate-cp-pop outline-none max-h-[85dvh] overflow-y-auto ${className}`}
      >
        {/* Accessible name for the dialog; each dialog renders its own visible heading. */}
        <h2 id={titleId} className="sr-only">
          {title}
        </h2>
        {description && (
          <p id={descId} className="sr-only">
            {description}
          </p>
        )}
        {showClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="absolute right-3 top-3 z-10 p-2 rounded-lg text-cp-muted hover:text-cp-ink hover:bg-cp-raised"
          >
            <X size={18} aria-hidden="true" />
          </button>
        )}
        {children}
      </div>
    </div>
  );
}

const TOAST_STYLE: Record<ToastItem['kind'], { Icon: typeof Info; tone: string; bar: string }> = {
  ok: { Icon: CheckCircle2, tone: 'text-cp-good', bar: 'bg-cp-good' },
  info: { Icon: Info, tone: 'text-cp-primary', bar: 'bg-cp-primary' },
  err: { Icon: AlertCircle, tone: 'text-cp-bad', bar: 'bg-cp-bad' },
};

export function Toaster({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  return (
    <div
      aria-live="polite"
      aria-relevant="additions"
      className="fixed bottom-36 md:bottom-20 right-4 z-[70] flex flex-col gap-2 w-[min(92vw,360px)] pointer-events-none"
    >
      {toasts.map((t) => {
        const { Icon, tone, bar } = TOAST_STYLE[t.kind];
        return (
          <div
            key={t.id}
            role={t.kind === 'err' ? 'alert' : 'status'}
            className="pointer-events-auto relative overflow-hidden cp-card shadow-cp-lg pl-4 pr-2 py-3 flex items-start gap-2.5 text-[13px] font-medium text-cp-ink animate-cp-pop"
          >
            <Icon size={17} className={`${tone} shrink-0 mt-px`} aria-hidden="true" />
            <span className="flex-1 leading-snug pt-px">{t.text}</span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Dismiss notification"
              className="p-1 -mt-0.5 rounded-md text-cp-muted hover:text-cp-ink hover:bg-cp-raised shrink-0"
            >
              <X size={14} aria-hidden="true" />
            </button>
            <span
              aria-hidden="true"
              className={`absolute left-0 bottom-0 h-0.5 w-full opacity-60 cp-toast-progress ${bar}`}
              style={{ animationDuration: `${t.duration}ms` }}
            />
          </div>
        );
      })}
    </div>
  );
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
  /** Changing this value clears a previous error (e.g. the active section). */
  resetKey?: unknown;
  label?: string;
  onExit?: () => void;
  exitLabel?: string;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(`[ClassPulse] ${this.props.label ?? 'View'} crashed:`, error, info.componentStack);
  }

  componentDidUpdate(prev: ErrorBoundaryProps) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="min-h-[50vh] grid place-items-center p-6">
        <div role="alert" className="cp-card p-6 max-w-md w-full text-center space-y-3">
          <span className="mx-auto h-11 w-11 rounded-xl bg-cp-bad/10 text-cp-bad grid place-items-center">
            <AlertCircle size={22} aria-hidden="true" />
          </span>
          <h2 className="text-base font-bold text-cp-ink">
            {this.props.label ?? 'This section'} hit a problem
          </h2>
          <p className="text-sm text-cp-muted">
            The rest of the workspace is still running. Try again, or head somewhere else.
          </p>
          <p className="text-xs font-mono text-cp-muted/80 break-words">{this.state.error.message}</p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => this.setState({ error: null })}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-cp-primary hover:opacity-90"
            >
              <RotateCcw size={14} aria-hidden="true" />
              Try again
            </button>
            {this.props.onExit && (
              <button
                type="button"
                onClick={this.props.onExit}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-cp-line bg-cp-raised text-cp-ink hover:border-cp-ink/30"
              >
                {this.props.exitLabel ?? 'Go to dashboard'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}

/** Generic empty state used across lists. */
export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  body?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center text-center gap-2 py-10 px-4">
      <span className="h-11 w-11 rounded-xl bg-cp-raised border border-cp-line text-cp-muted grid place-items-center">
        <Icon size={20} aria-hidden="true" />
      </span>
      <p className="text-sm font-semibold text-cp-ink">{title}</p>
      {body && <p className="text-xs text-cp-muted max-w-xs">{body}</p>}
      {action}
    </div>
  );
}
