import { Check, Info, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  message: string;
  tone: 'default' | 'success' | 'error';
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastViewportProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastViewport({ toasts, onDismiss }: ToastViewportProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 max-w-sm"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="notion-menu-surface flex items-center gap-2.5 px-3.5 py-2.5 text-[13px] text-[var(--text-primary)] border border-[var(--border-hairline)]"
        >
          {toast.tone === 'success' ? (
            <Check size={14} className="text-[var(--accent-green)] shrink-0" />
          ) : toast.tone === 'error' ? (
            <X size={14} className="text-[var(--accent-red)] shrink-0" />
          ) : (
            <Info size={14} className="text-[var(--text-secondary)] shrink-0" />
          )}
          <span className="flex-1 leading-snug">{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={() => {
                toast.onAction?.();
                onDismiss(toast.id);
              }}
              className="px-2 py-0.5 text-[12px] font-medium rounded text-[var(--accent-blue)] hover:bg-[var(--accent-blue-soft)] cursor-pointer shrink-0"
            >
              {toast.actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            className="p-0.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] cursor-pointer"
          >
            <X size={13} />
          </button>
        </div>
      ))}
    </div>
  );
}
