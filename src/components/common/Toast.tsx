import { Check, AlertCircle } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error';
}

export function Toast({ toast }: { toast: ToastMessage | null }) {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-[1100] flex items-center gap-2.5 rounded-full border px-4 py-2.5 text-sm font-semibold shadow-xl backdrop-blur-md transition-all duration-200 ${
        toast.tone === 'success'
          ? 'border-accent/40 bg-bg-secondary/95 text-white shadow-[0_8px_30px_rgba(29,185,84,0.2)]'
          : 'border-red-500/40 bg-bg-secondary/95 text-red-300'
      }`}
    >
      {toast.tone === 'success' ? (
        <Check className="h-4 w-4 text-accent" />
      ) : (
        <AlertCircle className="h-4 w-4 text-red-400" />
      )}
      <span>{toast.text}</span>
    </div>
  );
}
