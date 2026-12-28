import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  kind: 'success' | 'error';
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismiss, 4000);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const isError = toast.kind === 'error';

  return (
    <div
      className="fixed bottom-5 right-5 z-50 max-w-sm no-print"
      role="status"
      aria-live="polite"
    >
      <div
        className={`flex items-start gap-2.5 px-4 py-3 bg-white rounded-lg border shadow-[0_10px_30px_rgba(15,23,42,0.12)] text-[13.5px] ${
          isError ? 'border-[#FECACA] text-[#991B1B]' : 'border-[#E4E7EC] text-[#111827]'
        }`}
      >
        {isError ? (
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#B91C1C]" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#15803D]" aria-hidden="true" />
        )}
        <span className="leading-snug flex-1">{toast.text}</span>
        <button
          type="button"
          onClick={onDismiss}
          className="text-[#6B7280] hover:text-[#111827] p-0.5 shrink-0"
          aria-label="Dismiss notification"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
