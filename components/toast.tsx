"use client";

export function Toast({ message }: { message: string | null }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-1/2 z-40 -translate-x-1/2 transition-all duration-150 md:bottom-6 ${
        message
          ? "translate-y-0 opacity-100"
          : "translate-y-2 opacity-0"
      }`}
    >
      {message && (
        <div className="max-w-[92vw] truncate whitespace-nowrap rounded-full bg-ink px-4 py-2 text-xs font-medium text-white shadow-card">
          {message}
        </div>
      )}
    </div>
  );
}
