import { Button } from '../common/Button';

const LEVELS = ['All', 'Beginner', 'Intermediate', 'Advanced'];
const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'popular', label: 'Most Popular' },
  { value: 'rating', label: 'Highest Rated' },
  { value: 'duration-asc', label: 'Shortest Duration' },
  { value: 'duration-desc', label: 'Longest Duration' },
];

export function CourseFilters({
  selectedLevel,
  onLevelChange,
  sortBy,
  onSortChange,
  onReset,
  hasActiveFilters,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-surface p-4 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Level:
        </span>
        {LEVELS.map((level) => (
          <button
            key={level}
            type="button"
            onClick={() => onLevelChange(level)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              selectedLevel === level
                ? 'bg-brand-600 text-white'
                : 'bg-surfaceMuted text-slate-700 hover:bg-stone-200/80'
            }`}
          >
            {level}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="course-sort" className="text-xs font-medium text-slate-600">
            Sort:
          </label>
          <select
            id="course-sort"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
            className="rounded-lg border border-stone-300 bg-surface px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-brand-500 focus:outline-none"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={onReset}>
            Reset
          </Button>
        )}
      </div>
    </div>
  );
}
