import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ROUTES,
  getCourseDetailsPath,
  getManageCourseEditPath,
} from '../constants/routes';
import { useAuth } from '../hooks/useAuth';
import { courseService } from '../services/courseService';
import { formatDurationHours } from '../utils/formatters';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { StarIcon } from '../components/common/Icons';
import { Loader } from '../components/common/Loader';
import { Modal } from '../components/common/Modal';
import { Pagination } from '../components/common/Pagination';
import { CourseFilters } from '../components/courses/CourseFilters';
import { CourseSearch } from '../components/courses/CourseSearch';

const DEFAULT_PAGINATION = {
  page: 1,
  limit: 12,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

export function ManageCoursesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedLevel, setSelectedLevel] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);

  const [courses, setCourses] = useState([]);
  const [pagination, setPagination] = useState(DEFAULT_PAGINATION);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshToken, setRefreshToken] = useState(0);

  const [actionFeedback, setActionFeedback] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [pendingCourseId, setPendingCourseId] = useState(null);

  const [courseToUnpublish, setCourseToUnpublish] = useState(null);
  const [courseToDelete, setCourseToDelete] = useState(null);

  const requestSeqRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchManagedCourses = useCallback(
    async (signal) => {
      const seq = ++requestSeqRef.current;
      setIsLoading(true);
      setError(null);

      try {
        const result = await courseService.getManagedCourses(
          {
            search: debouncedSearch,
            isPublished: statusFilter === 'all' ? undefined : statusFilter,
            level: selectedLevel,
            sort: sortBy,
            page,
            limit: 12,
          },
          signal
        );

        if (seq === requestSeqRef.current) {
          setCourses(result.courses);
          setPagination(result.pagination);
        }
      } catch (err) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
          return;
        }
        if (seq === requestSeqRef.current) {
          setCourses([]);
          setError(
            err?.message || 'Unable to load managed courses right now.'
          );
        }
      } finally {
        if (seq === requestSeqRef.current) {
          setIsLoading(false);
        }
      }
    },
    [debouncedSearch, statusFilter, selectedLevel, sortBy, page, refreshToken]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchManagedCourses(controller.signal);
    return () => controller.abort();
  }, [fetchManagedCourses]);

  const handlePublish = async (course) => {
    if (pendingCourseId) return;
    setActionError(null);
    setActionFeedback(null);
    setPendingCourseId(course.id);

    try {
      await courseService.publishCourse(course.id);
      setActionFeedback(`"${course.title}" is now published.`);
      setRefreshToken((prev) => prev + 1);
    } catch (err) {
      setActionError(
        err?.message || `Unable to publish "${course.title}".`
      );
    } finally {
      setPendingCourseId(null);
    }
  };

  const handleConfirmUnpublish = async () => {
    if (!courseToUnpublish || pendingCourseId) return;
    const target = courseToUnpublish;
    setActionError(null);
    setActionFeedback(null);
    setPendingCourseId(target.id);

    try {
      await courseService.unpublishCourse(target.id);
      setCourseToUnpublish(null);
      setActionFeedback(`"${target.title}" has been unpublished.`);
      setRefreshToken((prev) => prev + 1);
    } catch (err) {
      setCourseToUnpublish(null);
      setActionError(
        err?.message || `Unable to unpublish "${target.title}".`
      );
    } finally {
      setPendingCourseId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!courseToDelete || pendingCourseId) return;
    const target = courseToDelete;
    setActionError(null);
    setActionFeedback(null);
    setPendingCourseId(target.id);

    try {
      await courseService.deleteCourse(target.id);
      setCourseToDelete(null);
      setActionFeedback(`"${target.title}" was permanently deleted.`);
      setRefreshToken((prev) => prev + 1);
    } catch (err) {
      setCourseToDelete(null);
      const code = err?.data?.code;
      if (code === 'COURSE_HAS_DEPENDENCIES' || err?.status === 409) {
        setActionError(
          `"${target.title}" cannot be deleted because student enrollment or progress records depend on it. Unpublish it instead to hide it from the catalog.`
        );
      } else if (code === 'FORBIDDEN' || err?.status === 403) {
        setActionError(
          `You do not have permission to delete "${target.title}".`
        );
      } else if (code === 'COURSE_NOT_FOUND' || err?.status === 404) {
        setActionError(
          `"${target.title}" could not be found. It may have already been deleted.`
        );
      } else {
        setActionError(
          err?.message || `Unable to delete "${target.title}".`
        );
      }
    } finally {
      setPendingCourseId(null);
    }
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('all');
    setSelectedLevel('All');
    setSortBy('newest');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">
            {isAdmin ? 'All Platform Courses' : 'Course Management'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isAdmin
              ? 'Manage, publish, and moderate courses across all instructors.'
              : 'Create, edit, publish, and manage your courses and lessons.'}
          </p>
        </div>

        <Link to={ROUTES.MANAGE_COURSE_NEW}>
          <Button variant="primary" size="sm">
            + Create Course
          </Button>
        </Link>
      </div>

      <Card className="space-y-4">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="md:col-span-2">
            <CourseSearch
              value={searchInput}
              onChange={setSearchInput}
              placeholder="Search managed courses..."
            />
          </div>
          <div>
            <label htmlFor="manage-status-filter" className="sr-only">
              Publication status
            </label>
            <select
              id="manage-status-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-stone-300 bg-surface px-3 py-2.5 text-sm text-ink shadow-card focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            >
              <option value="all">All Statuses</option>
              <option value="true">Published Only</option>
              <option value="false">Drafts Only</option>
            </select>
          </div>
        </div>

        <CourseFilters
          selectedLevel={selectedLevel}
          onLevelChange={(lvl) => {
            setSelectedLevel(lvl);
            setPage(1);
          }}
          sortBy={sortBy}
          onSortChange={(sort) => {
            setSortBy(sort);
            setPage(1);
          }}
        />
      </Card>

      {actionFeedback && (
        <div
          role="status"
          className="rounded-xl border border-sage-200 bg-sage-50 px-4 py-3 text-sm text-sage-800"
        >
          {actionFeedback}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {actionError}
        </div>
      )}

      {isLoading ? (
        <Loader label="Loading managed courses..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => setRefreshToken((prev) => prev + 1)}
        />
      ) : courses.length === 0 ? (
        <EmptyState
          title="No courses found"
          description="Create your first course or adjust your search and status filters."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="outline" size="sm" onClick={handleResetFilters}>
                Reset Filters
              </Button>
              <Link to={ROUTES.MANAGE_COURSE_NEW}>
                <Button variant="primary" size="sm">
                  + Create Course
                </Button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4">
            {courses.map((course) => {
              const isBusy = pendingCourseId === course.id;
              return (
                <Card
                  key={course.id}
                  className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={course.isPublished ? 'success' : 'warning'}>
                        {course.isPublished ? 'Published' : 'Draft'}
                      </Badge>
                      <Badge variant="primary">{course.category}</Badge>
                      <Badge variant="neutral">{course.level}</Badge>
                    </div>

                    <h2 className="text-base font-semibold text-ink">
                      {course.title}
                    </h2>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span>Duration: {formatDurationHours(course.durationHours)}</span>
                      <span>
                        {course.totalLessons}{' '}
                        {course.totalLessons === 1 ? 'lesson' : 'lessons'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <StarIcon className="h-3.5 w-3.5 text-amber-500" />
                        {course.reviewCount > 0
                          ? `${course.rating.toFixed(1)} (${course.reviewCount})`
                          : 'No ratings'}
                      </span>
                      {course.instructor && (
                        <span>Instructor: {course.instructor}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={getManageCourseEditPath(course.id)}>
                      <Button variant="outline" size="sm" disabled={Boolean(pendingCourseId)}>
                        Edit
                      </Button>
                    </Link>

                    {course.isPublished && (
                      <Link to={getCourseDetailsPath(course.id)}>
                        <Button variant="ghost" size="sm" disabled={Boolean(pendingCourseId)}>
                          View
                        </Button>
                      </Link>
                    )}

                    {course.isPublished ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={Boolean(pendingCourseId)}
                        onClick={() => setCourseToUnpublish(course)}
                      >
                        {isBusy ? 'Working...' : 'Unpublish'}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={Boolean(pendingCourseId)}
                        onClick={() => handlePublish(course)}
                      >
                        {isBusy ? 'Publishing...' : 'Publish'}
                      </Button>
                    )}

                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      disabled={Boolean(pendingCourseId)}
                      onClick={() => setCourseToDelete(course)}
                    >
                      Delete
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>

          <Pagination
            pagination={pagination}
            onPageChange={setPage}
            disabled={isLoading || Boolean(pendingCourseId)}
          />
        </div>
      )}

      <Modal
        isOpen={Boolean(courseToUnpublish)}
        onClose={() => !pendingCourseId && setCourseToUnpublish(null)}
        title="Unpublish Course"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={Boolean(pendingCourseId)}
              onClick={() => setCourseToUnpublish(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={Boolean(pendingCourseId)}
              onClick={handleConfirmUnpublish}
            >
              {pendingCourseId ? 'Unpublishing...' : 'Confirm Unpublish'}
            </Button>
          </>
        }
      >
        <p>
          Are you sure you want to unpublish{' '}
          <strong>{courseToUnpublish?.title}</strong>? It will no longer appear
          in the public course catalog.
        </p>
      </Modal>

      <Modal
        isOpen={Boolean(courseToDelete)}
        onClose={() => !pendingCourseId && setCourseToDelete(null)}
        title="Delete Course Permanently"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={Boolean(pendingCourseId)}
              onClick={() => setCourseToDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={Boolean(pendingCourseId)}
              onClick={handleConfirmDelete}
            >
              {pendingCourseId ? 'Deleting...' : 'Confirm Delete'}
            </Button>
          </>
        }
      >
        <p>
          This action is permanent and cannot be undone. Are you sure you want
          to delete <strong>{courseToDelete?.title}</strong>?
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Note: Courses with existing student enrollments or progress records
          cannot be deleted and must be unpublished instead.
        </p>
      </Modal>
    </div>
  );
}
