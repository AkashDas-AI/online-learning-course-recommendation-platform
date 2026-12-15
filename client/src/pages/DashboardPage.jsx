import { Link } from 'react-router-dom';
import {
  MOCK_ACTIVITIES,
  MOCK_COURSES,
  MOCK_ENROLLMENTS,
  MOCK_RECOMMENDATIONS,
} from '../constants/mockData';
import { ROUTES } from '../constants/routes';
import { calculateProgressPercent } from '../utils/formatters';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import {
  AcademicCapIcon,
  BookOpenIcon,
  ChartBarIcon,
  SparklesIcon,
} from '../components/common/Icons';
import { ProgressCard } from '../components/dashboard/ProgressCard';
import { RecentLearningActivity } from '../components/dashboard/RecentLearningActivity';
import { RecommendationCard } from '../components/dashboard/RecommendationCard';
import { StatisticsCard } from '../components/dashboard/StatisticsCard';

export function DashboardPage() {
  const enrolledItems = MOCK_ENROLLMENTS.map((enrollment) => ({
    enrollment,
    course: MOCK_COURSES.find((c) => c.id === enrollment.courseId),
  })).filter((item) => Boolean(item.course));

  const completedCount = MOCK_ENROLLMENTS.filter(
    (e) => calculateProgressPercent(e.completedLessons, e.totalLessons) === 100
  ).length;

  const avgProgress = Math.round(
    MOCK_ENROLLMENTS.reduce(
      (sum, e) => sum + calculateProgressPercent(e.completedLessons, e.totalLessons),
      0
    ) / MOCK_ENROLLMENTS.length
  );

  const topRecommendations = MOCK_RECOMMENDATIONS.slice(0, 2)
    .map((rec) => ({
      rec,
      course: MOCK_COURSES.find((c) => c.id === rec.courseId),
    }))
    .filter((item) => Boolean(item.course));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="info">Student Workspace &bull; Mock Data Preview</Badge>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            Student Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track your active courses, completion metrics, and personalized recommendations.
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
          value={String(MOCK_ENROLLMENTS.length)}
          helper="Mock active & completed"
          icon={BookOpenIcon}
        />
        <StatisticsCard
          label="Completed Courses"
          value={String(completedCount)}
          helper="100% lesson completion"
          icon={AcademicCapIcon}
        />
        <StatisticsCard
          label="Average Progress"
          value={`${avgProgress}%`}
          helper="Across enrolled courses"
          icon={ChartBarIcon}
        />
        <StatisticsCard
          label="Top Match Score"
          value={`${MOCK_RECOMMENDATIONS[0]?.score ?? 0}/100`}
          helper="Weighted recommendation"
          icon={SparklesIcon}
        />
      </div>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            Active Course Progress
          </h2>
          <Link
            to={ROUTES.MY_COURSES}
            className="text-xs font-semibold text-brand-600 hover:text-brand-700"
          >
            View All &rarr;
          </Link>
        </div>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {enrolledItems.map(({ course, enrollment }) => (
            <ProgressCard
              key={course.id}
              course={course}
              enrollment={enrollment}
            />
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-4 lg:col-span-7">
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
          <div className="grid gap-5 sm:grid-cols-2">
            {topRecommendations.map(({ course, rec }) => (
              <RecommendationCard
                key={course.id}
                course={course}
                recommendation={rec}
              />
            ))}
          </div>
        </section>

        <section className="lg:col-span-5">
          <RecentLearningActivity activities={MOCK_ACTIVITIES} />
        </section>
      </div>
    </div>
  );
}
