import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES, getManageCourseEditPath } from '../constants/routes';
import { useAuth } from '../hooks/useAuth';
import { courseService } from '../services/courseService';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import {
  BookOpenIcon,
  ChartBarIcon,
  CheckCircleIcon,
  ShieldIcon,
} from '../components/common/Icons';
import { Loader } from '../components/common/Loader';
import { StatisticsCard } from '../components/dashboard/StatisticsCard';

const COURSE_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

export function AdminDashboardPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [courses, setCourses] = useState([]);
  const [totalCourses, setTotalCourses] = useState(0);
  const [publishedCount, setPublishedCount] = useState(0);
  const [draftCount, setDraftCount] = useState(0);
  const [hasMoreCourses, setHasMoreCourses] = useState(false);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(isAdmin);
  const [error, setError] = useState(null);
  const [retryToken, setRetryToken] = useState(0);

  const requestSeqRef = useRef(0);

  const fetchAdminOverview = useCallback(
    async (signal) => {
      const seq = ++requestSeqRef.current;

      if (!isAdmin) {
        setCourses([]);
        setCategories([]);
        setTotalCourses(0);
        setPublishedCount(0);
        setDraftCount(0);
        setHasMoreCourses(false);
        setError(null);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const [allResult, publishedResult, draftResult, loadedCategories] =
          await Promise.all([
            courseService.getManagedCourses(
              { page: 1, limit: 50, sort: 'newest' },
              signal
            ),
            courseService.getManagedCourses(
              { page: 1, limit: 1, isPublished: true },
              signal
            ),
            courseService.getManagedCourses(
              { page: 1, limit: 1, isPublished: false },
              signal
            ),
            courseService.getCategories({ signal }),
          ]);

        if (seq !== requestSeqRef.current) return;

        const list = Array.isArray(allResult?.courses) ? allResult.courses : [];
        setCourses(list);
        setTotalCourses(
          typeof allResult?.pagination?.totalItems === 'number'
            ? allResult.pagination.totalItems
            : list.length
        );
        setHasMoreCourses(Boolean(allResult?.pagination?.hasNextPage));
        setPublishedCount(
          typeof publishedResult?.pagination?.totalItems === 'number'
            ? publishedResult.pagination.totalItems
            : list.filter((c) => c.isPublished).length
        );
        setDraftCount(
          typeof draftResult?.pagination?.totalItems === 'number'
            ? draftResult.pagination.totalItems
            : list.filter((c) => !c.isPublished).length
        );
        setCategories(Array.isArray(loadedCategories) ? loadedCategories : []);
      } catch (err) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
          return;
        }
        if (seq === requestSeqRef.current) {
          setCourses([]);
          setCategories([]);
          setTotalCourses(0);
          setPublishedCount(0);
          setDraftCount(0);
          setHasMoreCourses(false);

          if (err?.status === 401) {
            setError(
              'Your session has expired. Please sign in again to view the admin dashboard.'
            );
          } else if (err?.status === 403) {
            setError('Administrator access is required to view this dashboard.');
          } else {
            setError(
              err?.message ||
                'Unable to load administrative catalog data right now.'
            );
          }
        }
      } finally {
        if (seq === requestSeqRef.current) {
          setIsLoading(false);
        }
      }
    },
    [isAdmin, retryToken]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchAdminOverview(controller.signal);
    return () => controller.abort();
  }, [fetchAdminOverview]);

  if (!isAdmin) {
    return (
      <EmptyState
        title="Administrator access required"
        description="This dashboard is restricted to administrator accounts."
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

  const levelCounts = COURSE_LEVELS.map((level) => ({
    level,
    count: courses.filter((course) => course.level === level).length,
  }));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Live platform course catalog, publication status, and category overview.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={ROUTES.MANAGE_COURSES}>
            <Button variant="outline" size="sm">
              Manage Courses
            </Button>
          </Link>
          <Link to={ROUTES.MANAGE_COURSE_NEW}>
            <Button variant="primary" size="sm">
              + New Course
            </Button>
          </Link>
        </div>
      </div>

      {isLoading ? (
        <Loader label="Loading admin catalog overview..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => setRetryToken((prev) => prev + 1)}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatisticsCard
              label="Total Managed Courses"
              value={String(totalCourses)}
              helper="Published and draft courses"
              icon={BookOpenIcon}
            />
            <StatisticsCard
              label="Published Courses"
              value={String(publishedCount)}
              helper="Visible in public catalog"
              icon={CheckCircleIcon}
            />
            <StatisticsCard
              label="Draft Courses"
              value={String(draftCount)}
              helper="Unpublished or in review"
              icon={ShieldIcon}
            />
            <StatisticsCard
              label="Active Categories"
              value={String(categories.length)}
              helper="Live MongoDB categories"
              icon={ChartBarIcon}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <div className="flex items-center justify-between border-b border-stone-200/70 pb-3">
                <h2 className="text-base font-semibold text-ink">
                  Published Courses by Category
                </h2>
                <span className="text-xs text-slate-500">
                  {categories.length} active
                </span>
              </div>
              {categories.length === 0 ? (
                <p className="mt-4 text-sm text-slate-600">
                  No active categories found.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-stone-100 text-sm">
                  {categories.map((cat) => (
                    <li
                      key={cat.id || cat.slug}
                      className="flex items-center justify-between py-2.5"
                    >
                      <span className="font-medium text-ink">{cat.name}</span>
                      <Badge variant="neutral">
                        {cat.publishedCourseCount ?? 0} published
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <div className="flex items-center justify-between border-b border-stone-200/70 pb-3">
                <h2 className="text-base font-semibold text-ink">
                  Course Level Distribution
                </h2>
                <span className="text-xs text-slate-500">
                  {hasMoreCourses
                    ? `First ${courses.length} of ${totalCourses} courses`
                    : `${courses.length} total courses`}
                </span>
              </div>
              {courses.length === 0 ? (
                <p className="mt-4 text-sm text-slate-600">
                  No courses available for level breakdown.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-stone-100 text-sm">
                  {levelCounts.map(({ level, count }) => (
                    <li
                      key={level}
                      className="flex items-center justify-between py-2.5"
                    >
                      <span className="font-medium text-ink">{level}</span>
                      <Badge variant="primary">{count} courses</Badge>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-4 border-t border-stone-200/70 pt-3 text-xs text-slate-500">
                User, enrollment, and revenue analytics are not exposed by current backend endpoints.
              </p>
            </Card>
          </div>

          {courses.length === 0 ? (
            <EmptyState
              title="No managed courses yet"
              description="Create your first course to populate the platform catalog."
              action={
                <Link to={ROUTES.MANAGE_COURSE_NEW}>
                  <Button variant="primary" size="sm">
                    Create Course
                  </Button>
                </Link>
              }
            />
          ) : (
            <Card padding="p-0" className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/80 px-5 py-4">
                <div>
                  <h2 className="text-base font-semibold text-ink">
                    Recent Managed Courses
                  </h2>
                  <p className="text-xs text-slate-500">
                    {hasMoreCourses
                      ? `Showing newest ${Math.min(courses.length, 10)} of ${totalCourses} courses`
                      : `Showing ${Math.min(courses.length, 10)} of ${totalCourses} courses`}
                  </p>
                </div>
                <Link
                  to={ROUTES.MANAGE_COURSES}
                  className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  Manage All Courses &rarr;
                </Link>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-stone-200/80 text-left text-sm">
                  <thead className="bg-surfaceMuted/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Title</th>
                      <th className="px-5 py-3">Category</th>
                      <th className="px-5 py-3">Level</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Lessons</th>
                      <th className="px-5 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 bg-surface">
                    {courses.slice(0, 10).map((course) => (
                      <tr key={course.id} className="hover:bg-canvas/70">
                        <td className="px-5 py-3.5 font-medium text-ink">
                          {course.title}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {course.category || 'Uncategorized'}
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge>{course.level}</Badge>
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge
                            variant={course.isPublished ? 'success' : 'warning'}
                          >
                            {course.isPublished ? 'Published' : 'Draft'}
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {course.totalLessons}
                        </td>
                        <td className="px-5 py-3.5">
                          <Link
                            to={getManageCourseEditPath(course.id)}
                            className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                          >
                            Edit
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
