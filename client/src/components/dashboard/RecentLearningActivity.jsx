import { Card } from '../common/Card';
import { CheckCircleIcon, ClockIcon } from '../common/Icons';

export function RecentLearningActivity({ activities = [] }) {
  return (
    <Card>
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h2 className="text-base font-semibold text-slate-900">
          Recent Learning Activity
        </h2>
        <span className="text-xs text-slate-400">Mock Preview</span>
      </div>

      <ul className="mt-4 divide-y divide-slate-100">
        {activities.map((activity) => (
          <li key={activity.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <CheckCircleIcon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-900">{activity.title}</p>
              <p className="truncate text-xs text-slate-500">{activity.courseTitle}</p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 text-xs text-slate-400">
              <ClockIcon className="h-3.5 w-3.5" />
              {activity.timestamp}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
