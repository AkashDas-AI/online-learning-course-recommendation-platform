import { Link } from 'react-router-dom';
import { getCourseDetailsPath } from '../../constants/routes';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Card } from '../common/Card';
import { SparklesIcon } from '../common/Icons';

export function RecommendationCard({ course, recommendation }) {
  const { score, breakdown, reason } = recommendation;

  return (
    <Card hover className="flex flex-col justify-between gap-4">
      <div>
        <div className="flex items-center justify-between gap-2">
          <Badge variant="primary">{course.category}</Badge>
          <span className="inline-flex items-center gap-1 rounded-full bg-sage-50 px-2.5 py-0.5 text-xs font-semibold text-sage-700 border border-sage-100">
            <SparklesIcon className="h-3.5 w-3.5" />
            Score: {score}/100
          </span>
        </div>

        <h3 className="mt-3 text-base font-semibold text-slate-900">
          {course.title}
        </h3>
        <p className="mt-1 text-xs text-slate-600">{reason}</p>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-xl bg-surfaceMuted/70 p-3 text-xs">
        <div className="flex justify-between">
          <span className="text-slate-500">Interest (40%)</span>
          <span className="font-semibold text-slate-800">{breakdown.interest}%</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Skill (25%)</span>
          <span className="font-semibold text-slate-800">{breakdown.skill}%</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Category (20%)</span>
          <span className="font-semibold text-slate-800">{breakdown.category}%</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Tags (15%)</span>
          <span className="font-semibold text-slate-800">{breakdown.tags}%</span>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span>{course.level} &bull; {course.durationHours}h</span>
        <Link to={getCourseDetailsPath(course.id)}>
          <Button variant="primary" size="sm">
            Explore Course
          </Button>
        </Link>
      </div>
    </Card>
  );
}
