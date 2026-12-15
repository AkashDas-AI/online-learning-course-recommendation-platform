export function Card({ children, className = '', hover = false, padding = 'p-5' }) {
  return (
    <div
      className={`rounded-2xl border border-stone-200/80 bg-surface shadow-card ${
        hover ? 'transition-shadow hover:shadow-card-hover' : ''
      } ${padding} ${className}`}
    >
      {children}
    </div>
  );
}
