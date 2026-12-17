import { Button } from '../common/Button';

export function Pagination({
  pagination,
  onPageChange,
  disabled = false,
  ariaLabel = 'Pagination',
}) {
  if (!pagination || pagination.totalPages <= 1) {
    return null;
  }

  const { page, totalPages, totalItems, hasPrevPage, hasNextPage } = pagination;

  return (
    <nav
      aria-label={ariaLabel}
      className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-surface px-4 py-3 shadow-card sm:flex-row"
    >
      <p className="text-xs font-medium text-slate-600">
        Page <span className="font-semibold text-ink">{page}</span> of{' '}
        <span className="font-semibold text-ink">{totalPages}</span> &bull;{' '}
        <span>{totalItems} total courses</span>
      </p>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={disabled || !hasPrevPage || page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={disabled || !hasNextPage || page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </nav>
  );
}
