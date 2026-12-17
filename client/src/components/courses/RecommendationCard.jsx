import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCourseDetailsPath } from '../../constants/routes';
import { formatDurationHours } from '../../utils/formatters';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Card } from '../common/Card';
import { ClockIcon, SparklesIcon, StarIcon } from '../common/Icons';

const formatMatchScore = (score) => {
  const num = Number(score ?? 0);
  if (Number.isNaN(num)) return '0';
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
};

export function RecommendationCard({ recommendation }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const panelId = useId();

  const {
    course,
    score = 0,
    breakdown = {},
    reasons = [],
    isColdStart = false,
  } = recommendation;

  const formattedScore = formatMatchScore(score);
  const breakdownItems = [
    { label: 'Interest match', value: breakdown.interestScore ?? 0 },
    { label: 'Skill-level suitability', value: breakdown.skillScore ?? 0 },
    { label: 'Category match', value: breakdown.categoryScore ?? 0 },
    { label: 'Tag match', value: breakdown.tagScore ?? 0 },
  ];

  return (
    <Card hover className="flex flex-col justify-between gap-4">
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {course.category && (
              <Badge variant="primary">{course.category}</Badge>
            )}
            {course.level && <Badge variant="neutral">{course.level}</Badge>}
          </div>

          {isColdStart ? (
            <Badge variant="info">Catalog Pick</Badge>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-sage-100 bg-sage-50 px-2.5 py-0.5 text-xs font-semibold text-sage-700">
              <SparklesIcon className="h-3.5 w-3.5" />
              {formattedScore}/100 Match
            </span>
          )}
        </div>

        <div>
          <h2 className="text-base font-semibold text-ink">{course.title}</h2>
          {course.description && (
            <p className="mt-1 line-clamp-2 text-xs text-slate-600">
              {course.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          {course.instructor && <span>Instructor: {course.instructor}</span>}
          {course.durationHours > 0 && (
            <span className="inline-flex items-center gap-1">
              <ClockIcon className="h-3.5 w-3.5" />
              {formatDurationHours(course.durationHours)}
            </span>
          )}
          {typeof course.rating === 'number' && course.reviewCount > 0 && (
            <span className="inline-flex items-center gap-1">
              <StarIcon className="h-3.5 w-3.5 text-amber-500" />
              {course.rating.toFixed(1)} ({course.reviewCount})
            </span>
          )}
        </div>

        {isColdStart && (
          <p className="rounded-lg border border-tealMuted-100 bg-tealMuted-50/70 px-2.5 py-1.5 text-xs text-tealMuted-800">
            Based on general catalog quality rather than personal preferences (Match score: {formattedScore}/100).
          </p>
        )}
      </div>

      <div className="space-y-2 border-t border-stone-200/70 pt-3">
        <button
          type="button"
          aria-expanded={isExpanded}
          aria-controls={panelId}
          onClick={() => setIsExpanded((prev) => !prev)}
          className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-50/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
        >
          <span>Why this course is recommended</span>
          <span>{isExpanded ? 'Hide' : 'Show'}</span>
        </button>

        {isExpanded && (
          <div
            id={panelId}
            className="space-y-3 rounded-xl border border-stone-200/80 bg-surfaceMuted/50 p-3 text-xs"
          >
            {reasons.length > 0 && (
              <ul className="list-disc space-y-1 pl-4 text-slate-700">
                {reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            )}

            {!isColdStart && (
              <div className="space-y-2">
                {breakdownItems.map((item) => {
                  const bounded = Math.min(
                    100,
                    Math.max(0, Number(item.value) || 0)
                  );
                  return (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-600">{item.label}</span>
                        <span className="font-semibold text-ink">
                          {formatMatchScore(bounded)}/100
                        </span>
                      </div>
                      <div
                        className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200"
                        role="progressbar"
                        aria-label={item.label}
                        aria-valuenow={bounded}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div
                          className="h-full rounded-full bg-brand-600"
                          style={{ width: `${bounded}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center justify-end">
        <Link to={getCourseDetailsPath(course.id)}>
          <Button variant="primary" size="sm">
            View Course
          </Button>
        </Link>
      </div>
    </Card>
  );
}
