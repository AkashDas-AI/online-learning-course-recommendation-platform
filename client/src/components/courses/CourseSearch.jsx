import { SearchIcon, XIcon } from '../common/Icons';

export function CourseSearch({ value, onChange, placeholder = 'Search courses, topics, or instructors...' }) {
  return (
    <div className="relative w-full">
      <label htmlFor="course-search" className="sr-only">
        Search courses
      </label>
      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
        <SearchIcon className="h-4 w-4" />
      </div>
      <input
        id="course-search"
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-9 text-sm text-slate-900 placeholder-slate-400 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600"
        >
          <XIcon className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
