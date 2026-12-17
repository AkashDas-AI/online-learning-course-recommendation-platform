export function CourseCategoryDisplay({
  categories = [],
  selectedCategory,
  onSelectCategory,
}) {
  return (
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Course categories">
      {categories.map((category) => {
        const isActive = selectedCategory === category.id;
        return (
          <button
            key={category.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectCategory(category.id)}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
              isActive
                ? 'border-brand-600 bg-brand-600 text-white shadow-sm'
                : 'border-stone-200/80 bg-surface text-slate-700 hover:border-stone-300 hover:bg-surfaceMuted/60'
            }`}
          >
            <span>{category.name}</span>
            {typeof category.count === 'number' && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                  isActive ? 'bg-white/20 text-white' : 'bg-surfaceMuted text-slate-600'
                }`}
              >
                {category.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
