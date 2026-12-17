import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { useAuth } from '../hooks/useAuth';
import { enrollmentService } from '../services/enrollmentService';
import { recommendationService } from '../services/recommendationService';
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
  const [isEnrollmentsLoading, setIsEnrollmentsLoading] = useState(isStudent);
  const [enrollmentsError, setEnrollmentsError] = useState(null);
  const [enrollmentsRetryToken, setEnrollmentsRetryToken] = useState(0);

  const [recommendations, setRecommendations] = useState([]);
  const [isRecsLoading, setIsRecsLoading] = useState(isStudent);
  const [recsError, setRecsError] = useState(null);
  const [recsRetryToken, setRecsRetryToken] = useState(0);

  const enrollmentsSeqRef = useRef(0);
  const recsSeqRef = useRef(0);

  useEffect(() => {
    if (!isStudent) {
      setEnrollments([]);
      setTotalEnrollments(0);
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
        }
      })
      .catch((err) => {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
          return;
        }
        if (seq === enrollmentsSeqRef.current) {
          setEnrollments([]);
          setTotalEnrollments(0);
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

  const completedEnrollmentsCount = enrollments.filter(
    (item) => item.status === 'completed'
  ).length;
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
          helper="Active, completed & dropped"
          icon={BookOpenIcon}
        />
        <StatisticsCard
          label="Completed Courses"
          value={
            isEnrollmentsLoading || enrollmentsError
              ? '—'
              : String(completedEnrollmentsCount)
          }
          helper="Authoritative enrollment status"
          icon={AcademicCapIcon}
        />
        <StatisticsCard
          label="Progress Tracking"
          value="Pending Phase 9"
          helper="Lesson tracking not yet active"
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

        <section className="lg:col-span-5">
          <Card>
            <div className="flex items-center justify-between border-b border-stone-200/70 pb-3">
              <h2 className="text-base font-semibold text-ink">
                Recent Learning Activity
              </h2>
              <Badge variant="neutral">Pending Phase 9</Badge>
            </div>
            <p className="mt-4 text-sm text-slate-600">
              Lesson completion history and learning activity tracking are not yet
              available and will be enabled in Phase 9 (Progress Tracking).
            </p>
          </Card>
        </section>
      </div>
    </div>
  );
}
