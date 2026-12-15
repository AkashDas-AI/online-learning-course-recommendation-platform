export function Card({ children, className = '', hover = false, padding = 'p-5' }) {
  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white shadow-sm ${
        hover ? 'transition-shadow hover:shadow-md' : ''
      } ${padding} ${className}`}
    >
      {children}
    </div>
  );
}
