const BADGE_VARIANTS = {
  neutral: 'bg-surfaceMuted text-slate-700 border-stone-200/80',
  primary: 'bg-brand-50 text-brand-700 border-brand-200/80',
  success: 'bg-sage-50 text-sage-700 border-sage-100',
  warning: 'bg-amber-50/90 text-amber-800 border-amber-200/80',
  info: 'bg-tealMuted-50 text-tealMuted-700 border-tealMuted-100',
};

export function Badge({ children, variant = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        BADGE_VARIANTS[variant] || BADGE_VARIANTS.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}
