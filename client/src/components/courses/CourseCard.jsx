import { Link } from 'react-router-dom';
import { getCourseDetailsPath } from '../../constants/routes';
import { formatDurationHours } from '../../utils/formatters';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { BookOpenIcon, ClockIcon, StarIcon } from '../common/Icons';

const CATEGORY_BAND_STYLES = {
  'web-dev': 'bg-brand-700',
  'data-science': 'bg-tealMuted-700',
  'cloud-devops': 'bg-slate-700',
  'ui-ux': 'bg-sage-700',
};

export function CourseCard({ course, score }) {
  const bandClass = CATEGORY_BAND_STYLES[course.categorySlug] || 'bg-brand-700';

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-stone-200/80 bg-surface shadow-card transition-shadow hover:shadow-card-hover">
      <div className={`relative h-32 ${bandClass} p-4 text-white`}>
        <div className="flex items-start justify-between gap-2">
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium backdrop-blur-sm">
            {course.category}
          </span>
          {typeof score === 'number' && (
            <span className="rounded-full bg-sage-100 px-2.5 py-0.5 text-xs font-semibold text-sage-700">
              {score}% Match
            </span>
          )}
        </div>
        <p className="mt-6 text-xs font-medium text-white/85">
          {course.level} &bull; {course.totalLessons} Lessons
        </p>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="truncate font-medium text-slate-700">{course.instructor}</span>
          <span className="inline-flex items-center gap-1 font-medium text-amber-600">
            <StarIcon className="h-3.5 w-3.5" />
            {course.rating}
            <span className="text-slate-400">({course.reviewCount})</span>
          </span>
        </div>

        <h3 className="mt-2 line-clamp-2 break-words text-base font-semibold text-slate-900">
          {course.title}
        </h3>

        <p className="mt-2 line-clamp-2 break-words text-sm text-slate-600">
          {course.description}
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {course.tags?.slice(0, 3).map((tag) => (
            <Badge key={tag} variant="neutral">
              {tag}
            </Badge>
          ))}
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <ClockIcon className="h-4 w-4 text-slate-400" />
            {formatDurationHours(course.durationHours)}
          </span>
          <Link to={getCourseDetailsPath(course.id)}>
            <Button variant="outline" size="sm">
              <BookOpenIcon className="h-3.5 w-3.5" />
              View Course
            </Button>
          </Link>
        </div>
      </div>
    </article>
  );
}
