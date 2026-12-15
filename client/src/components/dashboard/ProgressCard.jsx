import { Link } from 'react-router-dom';
import { getCourseDetailsPath } from '../../constants/routes';
import { calculateProgressPercent } from '../../utils/formatters';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Card } from '../common/Card';

export function ProgressCard({ course, enrollment }) {
  const percent = calculateProgressPercent(
    enrollment.completedLessons,
    enrollment.totalLessons
  );
  const isCompleted = percent === 100;

  return (
    <Card hover className="flex flex-col justify-between gap-4">
      <div>
        <div className="flex items-center justify-between gap-2">
          <Badge variant={isCompleted ? 'success' : 'primary'}>
            {isCompleted ? 'Completed' : 'In Progress'}
          </Badge>
          <span className="text-xs text-slate-500">
            Last active {enrollment.lastAccessed}
          </span>
        </div>

        <h3 className="mt-3 text-base font-semibold text-slate-900">
          {course.title}
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          {course.category} &bull; {course.instructor}
        </p>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
          <span className="text-slate-600">
            {enrollment.completedLessons} of {enrollment.totalLessons} lessons
          </span>
          <span className="text-slate-900">{percent}%</span>
        </div>
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={`h-full rounded-full transition-all ${
              isCompleted ? 'bg-emerald-500' : 'bg-brand-600'
            }`}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      <div className="flex justify-end">
        <Link to={getCourseDetailsPath(course.id)}>
          <Button variant="outline" size="sm">
            {isCompleted ? 'Review Course' : 'Continue Learning'}
          </Button>
        </Link>
      </div>
    </Card>
  );
}
