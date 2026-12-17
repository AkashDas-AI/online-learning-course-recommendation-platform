export function Loader({ label = 'Loading content...', className = '' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 py-12 text-center ${className}`}
    >
      <div
        aria-hidden="true"
        className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600"
      />
      <p className="text-sm font-medium text-slate-600">{label}</p>
    </div>
  );
}
