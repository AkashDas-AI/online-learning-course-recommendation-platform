import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES, getCourseDetailsPath } from '../constants/routes';
import { useAuth } from '../hooks/useAuth';
import { enrollmentService } from '../services/enrollmentService';
import { progressService } from '../services/progressService';
import { calculateProgressPercent } from '../utils/formatters';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { CheckCircleIcon } from '../components/common/Icons';
import { Loader } from '../components/common/Loader';
import { Pagination } from '../components/common/Pagination';

const PAGE_LIMIT = 10;

const STATUS_META = {
  active: { label: 'Active', variant: 'primary' },
  completed: { label: 'Completed', variant: 'success' },
  dropped: { label: 'Dropped', variant: 'neutral' },
};

const formatDateLabel = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString();
};

export function ProgressPage() {
  const { user } = useAuth();
  const isStudent = user?.role === 'student';

  const [page, setPage] = useState(1);
  const [progressItems, setProgressItems] = useState([]);
  const [unstartedEnrollments, setUnstartedEnrollments] = useState([]);
  const [hasMoreEnrollments, setHasMoreEnrollments] = useState(false);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_LIMIT,
    totalItems: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryToken, setRetryToken] = useState(0);

  const requestSeqRef = useRef(0);

  const fetchProgress = useCallback(
    async (signal) => {
      const seq = ++requestSeqRef.current;

      if (!isStudent) {
        setProgressItems([]);
        setUnstartedEnrollments([]);
        setError(null);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError(null);
      setProgressItems([]);
      setUnstartedEnrollments([]);
      setHasMoreEnrollments(false);

      try {
        const progressPromise = progressService.getMyProgress(
          { page, limit: PAGE_LIMIT },
          signal
        );
        const enrollmentsPromise =
          page === 1
            ? enrollmentService
                .getMyEnrollments({ page: 1, limit: 50 }, signal)
                .catch(() => ({ enrollments: [] }))
            : Promise.resolve({ enrollments: [] });

        const [progressResult, enrollmentResult] = await Promise.all([
          progressPromise,
          enrollmentsPromise,
        ]);

        if (seq !== requestSeqRef.current) return;

        const loadedProgress = Array.isArray(progressResult?.progress)
          ? progressResult.progress
          : [];
        setProgressItems(loadedProgress);
        if (progressResult?.pagination) {
          setPagination(progressResult.pagination);
        }

        if (page === 1) {
          const trackedCourseIds = new Set(
            loadedProgress.map((item) => String(item.courseId))
          );
          const unstarted = (enrollmentResult?.enrollments || []).filter(
            (enr) =>
              enr.courseId &&
              !trackedCourseIds.has(String(enr.courseId)) &&
              enr.status === 'active' &&
              (enr.progressPercentage ?? 0) === 0
          );
          setUnstartedEnrollments(unstarted);
          setHasMoreEnrollments(
            Boolean(enrollmentResult?.pagination?.hasNextPage)
          );
        } else {
          setUnstartedEnrollments([]);
          setHasMoreEnrollments(false);
        }
      } catch (err) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
          return;
        }
        if (seq === requestSeqRef.current) {
          setProgressItems([]);
          setUnstartedEnrollments([]);
          if (err?.status === 401) {
            setError(
              'Your session has expired. Please sign in again to view your progress.'
            );
          } else if (err?.status === 403) {
            setError('Learning progress is available for student accounts only.');
          } else {
            setError(
              err?.message ||
                'Unable to load your learning progress right now. Please try again.'
            );
          }
        }
      } finally {
        if (seq === requestSeqRef.current) {
          setIsLoading(false);
        }
      }
    },
    [isStudent, page, retryToken]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchProgress(controller.signal);
    return () => controller.abort();
  }, [fetchProgress]);

  if (!isStudent) {
    return (
      <EmptyState
        title="Student progress only"
        description="Learning progress tracking is available for student accounts."
        action={
          <Link to={ROUTES.DASHBOARD}>
            <Button variant="primary" size="sm">
              Back to Dashboard
            </Button>
          </Link>
        }
      />
    );
  }

  const totalCompletedLessons = progressItems.reduce(
    (sum, item) => sum + (item.uniqueCompletedLessons || 0),
    0
  );
  const totalSnapshotLessons = progressItems.reduce(
    (sum, item) => sum + (item.totalLessonsSnapshot || 0),
    0
  );
  const overallPercent = calculateProgressPercent(
    totalCompletedLessons,
    totalSnapshotLessons
  );
  const completedCoursesCount = progressItems.filter(
    (item) => item.enrollment?.status === 'completed'
  ).length;
  const activeCoursesCount = progressItems.filter(
    (item) => item.enrollment?.status === 'active'
  ).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Learning Progress</h1>
        <p className="mt-1 text-sm text-slate-600">
          Track your lesson completions and authoritative enrollment progress across your courses.
        </p>
      </div>

      {isLoading ? (
        <Loader label="Loading your learning progress..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => setRetryToken((prev) => prev + 1)}
        />
      ) : progressItems.length === 0 && unstartedEnrollments.length === 0 ? (
        <EmptyState
          title="No learning progress yet"
          description="Enroll in a course and mark lessons complete to see your progress here."
          action={
            <Link to={ROUTES.COURSES}>
              <Button variant="primary" size="sm">
                Browse Courses
              </Button>
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Tracked Courses (Total)
              </p>
              <p className="mt-1 text-2xl font-bold text-ink">
                {pagination.totalItems}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {activeCoursesCount} active &bull; {completedCoursesCount} completed (on page)
              </p>
            </Card>
            <Card>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Lessons Completed (Page)
              </p>
              <p className="mt-1 text-2xl font-bold text-ink">
                {totalCompletedLessons} / {totalSnapshotLessons}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Unique completed lessons
              </p>
            </Card>
            <Card>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Overall Page Completion
              </p>
              <p className="mt-1 text-2xl font-bold text-ink">
                {overallPercent}%
              </p>
              <div
                role="progressbar"
                aria-label="Overall page completion"
                aria-valuenow={overallPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surfaceMuted"
              >
                <div
                  className={`h-full rounded-full transition-all ${
                    overallPercent === 100 ? 'bg-sage-600' : 'bg-brand-600'
                  }`}
                  style={{ width: `${overallPercent}%` }}
                />
              </div>
            </Card>
          </div>

          {progressItems.length > 0 && (
            <div className="space-y-4">
              {progressItems.map((item) => {
                const course = item.course;
                const statusKey = item.enrollment?.status || 'active';
                const statusMeta = STATUS_META[statusKey] || STATUS_META.active;
                const isCompletedStatus = statusKey === 'completed';
                const activityDate = formatDateLabel(
                  item.lastCompletedAt || item.enrollment?.lastAccessedAt
                );
                const courseHref = course?.id
                  ? getCourseDetailsPath(course.id)
                  : item.courseId
                  ? getCourseDetailsPath(item.courseId)
                  : null;

                return (
                  <Card key={item.id || item.courseId}>
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-semibold text-ink">
                            {course?.title || 'Course details unavailable'}
                          </h2>
                          <Badge variant={statusMeta.variant}>
                            {isCompletedStatus && (
                              <CheckCircleIcon className="mr-1 h-3.5 w-3.5" />
                            )}
                            {statusMeta.label}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-600">
                          {item.uniqueCompletedLessons} of{' '}
                          {item.totalLessonsSnapshot} unique lessons completed
                          {activityDate ? ` • Last activity ${activityDate}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        <div className="w-full sm:w-48">
                          <div className="mb-1 flex justify-between text-xs font-medium">
                            <span className="text-slate-600">Progress</span>
                            <span className="text-ink">
                              {item.progressPercentage}%
                            </span>
                          </div>
                          <div
                            role="progressbar"
                            aria-label={`${course?.title || 'Course'} progress`}
                            aria-valuenow={item.progressPercentage}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            className="h-2 w-full overflow-hidden rounded-full bg-surfaceMuted"
                          >
                            <div
                              className={`h-full rounded-full ${
                                isCompletedStatus ? 'bg-sage-600' : 'bg-brand-600'
                              }`}
                              style={{ width: `${item.progressPercentage}%` }}
                            />
                          </div>
                        </div>

                        {courseHref && (
                          <Link to={courseHref}>
                            <Button variant="outline" size="sm">
                              {isCompletedStatus
                                ? 'Review Course'
                                : 'Continue Learning'}
                            </Button>
                          </Link>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {unstartedEnrollments.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-ink">
                  Enrolled Courses Not Started Yet (0% Progress)
                </h2>
                {hasMoreEnrollments && (
                  <span className="text-xs text-slate-500">
                    Showing unstarted courses from your first 50 enrollments
                  </span>
                )}
              </div>
              <div className="space-y-3">
                {unstartedEnrollments.map((enr) => {
                  const statusMeta =
                    STATUS_META[enr.status] || STATUS_META.active;
                  return (
                    <Card key={enr.id || enr.courseId}>
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-ink">
                              {enr.course?.title || 'Course details unavailable'}
                            </span>
                            <Badge variant={statusMeta.variant}>
                              {statusMeta.label}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-slate-600">
                            {typeof enr.course?.totalLessons === 'number'
                              ? enr.course.totalLessons > 0
                                ? `0 of ${enr.course.totalLessons} lessons completed (0%)`
                                : 'No lessons published in this course yet (0%)'
                              : 'Not started yet (0% progress)'}
                          </p>
                        </div>
                        {enr.courseId && (
                          <Link to={getCourseDetailsPath(enr.courseId)}>
                            <Button variant="outline" size="sm">
                              Start Learning
                            </Button>
                          </Link>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          <Pagination
            pagination={pagination}
            onPageChange={setPage}
            disabled={isLoading}
          />
        </>
      )}
    </div>
  );
}
