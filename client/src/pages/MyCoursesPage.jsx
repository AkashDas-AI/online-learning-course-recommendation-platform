import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { enrollmentService } from '../services/enrollmentService';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { Loader } from '../components/common/Loader';
import { Pagination } from '../components/common/Pagination';
import { EnrollmentCard } from '../components/courses/EnrollmentCard';

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'completed', label: 'Completed' },
  { id: 'dropped', label: 'Dropped' },
];

const EMPTY_MESSAGES = {
  all: {
    title: 'No enrollments yet',
    description:
      'You have not enrolled in any courses yet. Browse the catalog to start learning.',
  },
  active: {
    title: 'No active enrollments',
    description:
      'You do not have any active courses right now. Browse the catalog or switch tabs.',
  },
  completed: {
    title: 'No completed courses yet',
    description:
      'Courses marked as completed will appear here once you finish them.',
  },
  dropped: {
    title: 'No dropped courses',
    description: 'You do not have any dropped enrollments.',
  },
};

const DEFAULT_PAGINATION = {
  page: 1,
  limit: 12,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

export function MyCoursesPage() {
  const [activeStatus, setActiveStatus] = useState('all');
  const [page, setPage] = useState(1);

  const [enrollments, setEnrollments] = useState([]);
  const [pagination, setPagination] = useState(DEFAULT_PAGINATION);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshToken, setRefreshToken] = useState(0);

  const requestSeqRef = useRef(0);

  const fetchEnrollments = useCallback(
    async (signal) => {
      const seq = ++requestSeqRef.current;
      setIsLoading(true);
      setError(null);
      setEnrollments([]);

      try {
        const result = await enrollmentService.getMyEnrollments(
          {
            status: activeStatus === 'all' ? undefined : activeStatus,
            page,
            limit: 12,
          },
          signal
        );

        if (!result || !Array.isArray(result.enrollments)) {
          throw new Error('Received an unexpected response from the server.');
        }

        if (seq === requestSeqRef.current) {
          setEnrollments(result.enrollments);
          setPagination(result.pagination || DEFAULT_PAGINATION);
        }
      } catch (err) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
          return;
        }
        if (seq === requestSeqRef.current) {
          setEnrollments([]);
          if (err?.status === 401) {
            setError(
              'Your session has expired. Please sign in again to view your courses.'
            );
          } else if (err?.status === 403) {
            setError('You do not have permission to view student enrollments.');
          } else {
            setError(
              err?.message || 'Unable to load your enrolled courses right now.'
            );
          }
        }
      } finally {
        if (seq === requestSeqRef.current) {
          setIsLoading(false);
        }
      }
    },
    [activeStatus, page, refreshToken]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchEnrollments(controller.signal);
    return () => controller.abort();
  }, [fetchEnrollments]);

  const handleStatusChange = (nextStatus) => {
    if (nextStatus === activeStatus) return;
    setActiveStatus(nextStatus);
    setPage(1);
  };

  const handlePageChange = (nextPage) => {
    if (
      nextPage < 1 ||
      (pagination.totalPages && nextPage > pagination.totalPages)
    ) {
      return;
    }
    setPage(nextPage);
  };

  const emptyMeta = EMPTY_MESSAGES[activeStatus] || EMPTY_MESSAGES.all;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">My Courses</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track your enrolled courses and jump back into your learning path.
          </p>
        </div>
        <Link to={ROUTES.COURSES}>
          <Button variant="outline" size="sm">
            Browse Courses
          </Button>
        </Link>
      </div>

      <div
        role="tablist"
        aria-label="Filter enrollments by status"
        className="flex flex-wrap gap-2 border-b border-stone-200/80 pb-3"
      >
        {STATUS_TABS.map((tab) => {
          const isSelected = activeStatus === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => handleStatusChange(tab.id)}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
                isSelected
                  ? 'bg-brand-600 text-white'
                  : 'bg-surface text-slate-600 hover:bg-surfaceMuted'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <Loader label="Loading your courses..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => setRefreshToken((prev) => prev + 1)}
        />
      ) : enrollments.length === 0 ? (
        <EmptyState
          title={emptyMeta.title}
          description={emptyMeta.description}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {activeStatus !== 'all' && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleStatusChange('all')}
                >
                  Show All Enrollments
                </Button>
              )}
              <Link to={ROUTES.COURSES}>
                <Button size="sm">Browse Courses</Button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {enrollments.map((enrollment) => (
              <EnrollmentCard key={enrollment.id} enrollment={enrollment} />
            ))}
          </div>

          <Pagination
            pagination={pagination}
            onPageChange={handlePageChange}
            disabled={isLoading}
          />
        </div>
      )}
    </div>
  );
}
