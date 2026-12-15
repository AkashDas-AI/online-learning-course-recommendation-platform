import { MOCK_COURSES, MOCK_ENROLLMENTS } from '../constants/mockData';
import { calculateProgressPercent } from '../utils/formatters';
import { Badge } from '../components/common/Badge';
import { Card } from '../components/common/Card';
import { CheckCircleIcon } from '../components/common/Icons';

export function ProgressPage() {
  const rows = MOCK_ENROLLMENTS.map((enrollment) => {
    const course = MOCK_COURSES.find((c) => c.id === enrollment.courseId);
    const percent = calculateProgressPercent(
      enrollment.completedLessons,
      enrollment.totalLessons
    );
    return { enrollment, course, percent };
  }).filter((r) => Boolean(r.course));

  const totalCompleted = rows.reduce(
    (sum, r) => sum + r.enrollment.completedLessons,
    0
  );
  const totalLessons = rows.reduce(
    (sum, r) => sum + r.enrollment.totalLessons,
    0
  );
  const overallPercent = calculateProgressPercent(totalCompleted, totalLessons);

  return (
    <div className="space-y-6">
      <div>
        <Badge variant="info">Phase 9 Progress Tracking Preview (Mock)</Badge>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">
          Learning Progress
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Progress Percentage = (Unique Completed Lessons / Total Lessons) &times; 100.
        </p>
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Overall Completion Across Enrolled Courses
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {overallPercent}% ({totalCompleted} / {totalLessons} lessons)
            </p>
          </div>
          <Badge variant={overallPercent === 100 ? 'success' : 'primary'}>
            {overallPercent === 100 ? 'All Complete' : 'In Progress'}
          </Badge>
        </div>
        <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-brand-600 transition-all"
            style={{ width: `${overallPercent}%` }}
          />
        </div>
      </Card>

      <div className="space-y-4">
        {rows.map(({ course, enrollment, percent }) => (
          <Card key={course.id}>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-slate-900">
                    {course.title}
                  </h2>
                  {percent === 100 && (
                    <CheckCircleIcon className="h-5 w-5 text-emerald-600" />
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {enrollment.completedLessons} of {enrollment.totalLessons} unique lessons completed
                </p>
              </div>
              <div className="w-full sm:w-56">
                <div className="mb-1 flex justify-between text-xs font-medium">
                  <span className="text-slate-600">Completion</span>
                  <span className="text-slate-900">{percent}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${
                      percent === 100 ? 'bg-emerald-500' : 'bg-brand-600'
                    }`}
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
