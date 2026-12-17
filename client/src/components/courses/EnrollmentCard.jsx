import { Link } from 'react-router-dom';
import { getCourseDetailsPath } from '../../constants/routes';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Card } from '../common/Card';

const STATUS_CONFIG = {
  active: { label: 'Active', variant: 'primary' },
  completed: { label: 'Completed', variant: 'success' },
  dropped: { label: 'Dropped', variant: 'warning' },
};

const formatEnrolledDate = (isoDate) => {
  if (!isoDate) return null;
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export function EnrollmentCard({ enrollment }) {
  const course = enrollment?.course || null;
  const statusKey = enrollment?.status || 'active';
  const statusMeta = STATUS_CONFIG[statusKey] || STATUS_CONFIG.active;
  const progressPercent = Math.min(
    100,
    Math.max(0, Number(enrollment?.progressPercentage ?? 0) || 0)
  );
  const enrolledDate = formatEnrolledDate(enrollment?.enrolledAt);
  const courseId = course?.id || enrollment?.courseId;
  const isCourseAvailable = Boolean(course && courseId && course.isPublished !== false);

  return (
    <Card hover className="flex flex-col justify-between gap-4">
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
          {enrolledDate && (
            <span className="text-xs text-slate-500">Enrolled {enrolledDate}</span>
          )}
        </div>

        <div>
          <h2 className="text-base font-semibold text-ink">
            {course?.title || 'Unavailable Course'}
          </h2>
          {course?.description && (
            <p className="mt-1 line-clamp-2 text-xs text-slate-600">
              {course.description}
            </p>
          )}
        </div>

        {course && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            {course.category && <span>{course.category}</span>}
            {course.level && (
              <>
                <span>&bull;</span>
                <span>{course.level}</span>
              </>
            )}
            {course.instructor && (
              <>
                <span>&bull;</span>
                <span>{course.instructor}</span>
              </>
            )}
          </div>
        )}
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
          <span className="text-slate-600">Progress</span>
          <span className="text-ink">{progressPercent}%</span>
        </div>
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-surfaceMuted"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={`h-full rounded-full transition-all ${
              statusKey === 'completed' ? 'bg-sage-600' : 'bg-brand-600'
            }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      <div className="flex items-center justify-end">
        {isCourseAvailable ? (
          <Link to={getCourseDetailsPath(courseId)}>
            <Button variant="outline" size="sm">
              View Course
            </Button>
          </Link>
        ) : (
          <span className="text-xs font-medium text-slate-400">
            Course currently unavailable
          </span>
        )}
      </div>
    </Card>
  );
}
