import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES, getCourseDetailsPath } from '../constants/routes';
import { useAuth } from '../hooks/useAuth';
import { enrollmentService } from '../services/enrollmentService';
import { progressService } from '../services/progressService';
import { recommendationService } from '../services/recommendationService';
import { calculateProgressPercent } from '../utils/formatters';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import {
  AcademicCapIcon,
  BookOpenIcon,
  ChartBarIcon,
  SparklesIcon,
} from '../components/common/Icons';
import { Loader } from '../components/common/Loader';
import { EnrollmentCard } from '../components/courses/EnrollmentCard';
import { RecommendationCard } from '../components/courses/RecommendationCard';
import { StatisticsCard } from '../components/dashboard/StatisticsCard';

const formatMatchScore = (score) => {
  const num = Number(score ?? 0);
  if (Number.isNaN(num)) return '0';
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
};

export function DashboardPage() {
  const { user } = useAuth();
  const isStudent = user?.role === 'student';

  const [enrollments, setEnrollments] = useState([]);
  const [totalEnrollments, setTotalEnrollments] = useState(0);
  const [hasMoreEnrollments, setHasMoreEnrollments] = useState(false);
  const [isEnrollmentsLoading, setIsEnrollmentsLoading] = useState(isStudent);
  const [enrollmentsError, setEnrollmentsError] = useState(null);
  const [enrollmentsRetryToken, setEnrollmentsRetryToken] = useState(0);

  const [progressItems, setProgressItems] = useState([]);
  const [hasMoreProgress, setHasMoreProgress] = useState(false);
  const [isProgressLoading, setIsProgressLoading] = useState(isStudent);
  const [progressError, setProgressError] = useState(null);
  const [progressRetryToken, setProgressRetryToken] = useState(0);

  const [recommendations, setRecommendations] = useState([]);
  const [isRecsLoading, setIsRecsLoading] = useState(isStudent);
  const [recsError, setRecsError] = useState(null);
  const [recsRetryToken, setRecsRetryToken] = useState(0);

  const enrollmentsSeqRef = useRef(0);
  const progressSeqRef = useRef(0);
  const recsSeqRef = useRef(0);

  useEffect(() => {
    if (!isStudent) {
      setEnrollments([]);
      setTotalEnrollments(0);
      setHasMoreEnrollments(false);
      setIsEnrollmentsLoading(false);
      setEnrollmentsError(null);
      return undefined;
    }

    const seq = ++enrollmentsSeqRef.current;
    const controller = new AbortController();
    setIsEnrollmentsLoading(true);
    setEnrollmentsError(null);

    enrollmentService
      .getMyEnrollments({ page: 1, limit: 50 }, controller.signal)
      .then((result) => {
        if (seq === enrollmentsSeqRef.current) {
          const list = Array.isArray(result?.enrollments)
            ? result.enrollments
            : [];
          setEnrollments(list);
          setTotalEnrollments(
            typeof result?.pagination?.totalItems === 'number'
              ? result.pagination.totalItems
              : list.length
          );
          setHasMoreEnrollments(Boolean(result?.pagination?.hasNextPage));
        }
      })
      .catch((err) => {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
          return;
        }
        if (seq === enrollmentsSeqRef.current) {
          setEnrollments([]);
          setTotalEnrollments(0);
          setHasMoreEnrollments(false);
          setEnrollmentsError(
            err?.message || 'Unable to load your enrollments right now.'
          );
        }
      })
      .finally(() => {
        if (seq === enrollmentsSeqRef.current) {
          setIsEnrollmentsLoading(false);
        }
      });

    return () => controller.abort();
  }, [isStudent, enrollmentsRetryToken]);

  useEffect(() => {
    if (!isStudent) {
      setProgressItems([]);
      setHasMoreProgress(false);
      setIsProgressLoading(false);
      setProgressError(null);
      return undefined;
    }

    const seq = ++progressSeqRef.current;
    const controller = new AbortController();
    setIsProgressLoading(true);
    setProgressError(null);

    progressService
      .getMyProgress({ page: 1, limit: 50 }, controller.signal)
      .then((result) => {
        if (seq === progressSeqRef.current) {
          const list = Array.isArray(result?.progress) ? result.progress : [];
          setProgressItems(list);
          setHasMoreProgress(Boolean(result?.pagination?.hasNextPage));
        }
      })
      .catch((err) => {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
          return;
        }
        if (seq === progressSeqRef.current) {
          setProgressItems([]);
          setHasMoreProgress(false);
          setProgressError(
            err?.message || 'Unable to load your learning progress right now.'
          );
        }
      })
      .finally(() => {
        if (seq === progressSeqRef.current) {
          setIsProgressLoading(false);
        }
      });

    return () => controller.abort();
  }, [isStudent, progressRetryToken]);

  useEffect(() => {
    if (!isStudent) {
      setRecommendations([]);
      setIsRecsLoading(false);
      setRecsError(null);
      return undefined;
    }

    const seq = ++recsSeqRef.current;
    const controller = new AbortController();
    setIsRecsLoading(true);
    setRecsError(null);

    recommendationService
      .getRecommendations({ limit: 2 }, controller.signal)
      .then((result) => {
        if (seq === recsSeqRef.current) {
          setRecommendations(
            Array.isArray(result?.recommendations)
              ? result.recommendations.slice(0, 2)
              : []
          );
        }
      })
      .catch((err) => {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
          return;
        }
        if (seq === recsSeqRef.current) {
          setRecommendations([]);
          setRecsError(
            err?.message || 'Unable to load recommendations right now.'
          );
        }
      })
      .finally(() => {
        if (seq === recsSeqRef.current) {
          setIsRecsLoading(false);
        }
      });

    return () => controller.abort();
  }, [isStudent, recsRetryToken]);

  if (!isStudent) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Workspace Overview</h1>
            <p className="mt-1 text-sm text-slate-600">
              Enrollments and personalized course recommendations are student-specific.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(user?.role === 'instructor' || user?.role === 'admin') && (
              <Link to={ROUTES.MANAGE_COURSES}>
                <Button variant="primary" size="sm">
                  Manage Courses
                </Button>
              </Link>
            )}
            {user?.role === 'admin' && (
              <Link to={ROUTES.ADMIN_DASHBOARD}>
                <Button variant="outline" size="sm">
                  Admin Dashboard
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  const activeEnrollmentsCount = enrollments.filter(
    (item) => item.status === 'active'
  ).length;
  const completedEnrollmentsCount = enrollments.filter(
    (item) => item.status === 'completed'
  ).length;
  const totalCompletedLessons = progressItems.reduce(
    (sum, item) => sum + (item.uniqueCompletedLessons || 0),
    0
  );
  const totalSnapshotLessons = progressItems.reduce(
    (sum, item) => sum + (item.totalLessonsSnapshot || 0),
    0
  );
  const overallProgressPercent = calculateProgressPercent(
    totalCompletedLessons,
    totalSnapshotLessons
  );

  const activityByCourse = new Map();
  for (const item of progressItems) {
    if (!item.lastCompletedAt) continue;
    const ts = new Date(item.lastCompletedAt).getTime();
    if (Number.isNaN(ts)) continue;
    activityByCourse.set(String(item.courseId || item.id), {
      id: `prog-${item.id || item.courseId}`,
      courseId: item.courseId || item.course?.id || '',
      courseTitle: item.course?.title || 'Course details unavailable',
      action: 'Lesson completed',
      detail: `${item.uniqueCompletedLessons} / ${item.totalLessonsSnapshot} lessons (${item.progressPercentage}%)`,
      timestamp: item.lastCompletedAt,
      ts,
    });
  }
  for (const enr of enrollments) {
    const key = String(enr.courseId || enr.id);
    if (activityByCourse.has(key) || !enr.lastAccessedAt) continue;
    const ts = new Date(enr.lastAccessedAt).getTime();
    if (Number.isNaN(ts)) continue;
    activityByCourse.set(key, {
      id: `enr-${enr.id || enr.courseId}`,
      courseId: enr.courseId || enr.course?.id || '',
      courseTitle: enr.course?.title || 'Course details unavailable',
      action:
        enr.status === 'completed' ? 'Course completed' : 'Course accessed',
      detail: `Status: ${enr.status}`,
      timestamp: enr.lastAccessedAt,
      ts,
    });
  }
  const recentActivities = Array.from(activityByCourse.values())
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 5);

  const topRecommendation = recommendations[0] || null;
  const topMatchValue = isRecsLoading
    ? '—'
    : recsError
      ? '—'
      : topRecommendation
        ? topRecommendation.isColdStart
          ? 'Catalog Pick'
          : `${formatMatchScore(topRecommendation.score)}/100`
        : 'None';

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Student Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            View your live course enrollments and personalized recommendations.
          </p>
        </div>
        <Link to={ROUTES.COURSES}>
          <Button variant="primary" size="sm">
            Browse Catalog
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatisticsCard
          label="Enrolled Courses"
          value={
            isEnrollmentsLoading || enrollmentsError
              ? '—'
              : String(totalEnrollments)
          }
          helper={
            isEnrollmentsLoading || enrollmentsError
              ? 'Active, completed & dropped'
              : `${activeEnrollmentsCount} active${
                  hasMoreEnrollments ? ' (first 50 loaded)' : ''
                }`
          }
          icon={BookOpenIcon}
        />
        <StatisticsCard
          label="Completed Courses"
          value={
            isEnrollmentsLoading || enrollmentsError
              ? '—'
              : String(completedEnrollmentsCount)
          }
          helper={
            hasMoreEnrollments
              ? 'From first 50 enrollments'
              : 'Authoritative enrollment status'
          }
          icon={AcademicCapIcon}
        />
        <StatisticsCard
          label="Lessons Completed"
          value={
            isProgressLoading || progressError
              ? '—'
              : `${overallProgressPercent}%`
          }
          helper={
            isProgressLoading
              ? 'Loading lesson progress...'
              : progressError
              ? 'Unable to load progress'
              : totalSnapshotLessons > 0
              ? `${totalCompletedLessons} / ${totalSnapshotLessons} lessons${
                  hasMoreProgress ? ' (first 50 tracked)' : ''
                }`
              : 'No lessons completed yet'
          }
          icon={ChartBarIcon}
        />
        <StatisticsCard
          label="Top Match Score"
          value={topMatchValue}
          helper="Backend recommendation match"
          icon={SparklesIcon}
        />
      </div>

      <section aria-live="polite">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            My Enrolled Courses
          </h2>
          <Link
            to={ROUTES.MY_COURSES}
            className="text-xs font-semibold text-brand-600 hover:text-brand-700"
          >
            View All &rarr;
          </Link>
        </div>

        {isEnrollmentsLoading ? (
          <Loader label="Loading your enrollments..." />
        ) : enrollmentsError ? (
          <ErrorState
            message={enrollmentsError}
            onRetry={() => setEnrollmentsRetryToken((prev) => prev + 1)}
          />
        ) : enrollments.length === 0 ? (
          <EmptyState
            title="No enrolled courses yet"
            description="Enroll in a published course from the catalog to see it here."
            action={
              <Link to={ROUTES.COURSES}>
                <Button size="sm">Browse Courses</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {enrollments.slice(0, 3).map((enrollment) => (
              <EnrollmentCard key={enrollment.id} enrollment={enrollment} />
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-4 lg:col-span-7" aria-live="polite">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              Top Recommendations
            </h2>
            <Link
              to={ROUTES.RECOMMENDATIONS}
              className="text-xs font-semibold text-brand-600 hover:text-brand-700"
            >
              See All Matches &rarr;
            </Link>
          </div>

          {isRecsLoading ? (
            <Loader label="Loading recommendations..." />
          ) : recsError ? (
            <ErrorState
              message={recsError}
              onRetry={() => setRecsRetryToken((prev) => prev + 1)}
            />
          ) : recommendations.length === 0 ? (
            <EmptyState
              title="No recommendations available"
              description="Explore the published catalog to discover courses matching your goals."
              action={
                <Link to={ROUTES.COURSES}>
                  <Button variant="outline" size="sm">
                    Browse Courses
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {recommendations.map((rec) => (
                <RecommendationCard key={rec.course.id} recommendation={rec} />
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5" aria-live="polite">
          <Card>
            <div className="flex items-center justify-between border-b border-stone-200/70 pb-3">
              <h2 className="text-base font-semibold text-ink">
                Recent Learning Activity
              </h2>
              <Link
                to={ROUTES.PROGRESS}
                className="text-xs font-semibold text-brand-600 hover:text-brand-700"
              >
                Full Progress &rarr;
              </Link>
            </div>

            {isProgressLoading && isEnrollmentsLoading ? (
              <div className="py-4">
                <Loader label="Loading recent activity..." />
              </div>
            ) : progressError && enrollmentsError ? (
              <div className="mt-4">
                <ErrorState
                  message={progressError}
                  onRetry={() => {
                    setProgressRetryToken((prev) => prev + 1);
                    setEnrollmentsRetryToken((prev) => prev + 1);
                  }}
                />
              </div>
            ) : (
              <>
                {progressError && (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    <span>{progressError}</span>
                    <button
                      type="button"
                      onClick={() => setProgressRetryToken((prev) => prev + 1)}
                      className="font-semibold underline"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {recentActivities.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-600">
                    No recent learning activity yet.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-stone-100">
                    {recentActivities.map((activity) => (
                      <li
                        key={activity.id}
                        className="flex items-start justify-between gap-3 py-2.5 text-xs"
                      >
                        <div>
                          {activity.courseId ? (
                            <Link
                              to={getCourseDetailsPath(activity.courseId)}
                              className="font-semibold text-ink hover:text-brand-600"
                            >
                              {activity.courseTitle}
                            </Link>
                          ) : (
                            <span className="font-semibold text-ink">
                              {activity.courseTitle}
                            </span>
                          )}
                          <p className="mt-0.5 text-slate-600">
                            {activity.action} &bull; {activity.detail}
                          </p>
                        </div>
                        <span className="shrink-0 text-slate-500">
                          {new Date(activity.timestamp).toLocaleDateString()}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </Card>
        </section>
      </div>
    </div>
  );
}
