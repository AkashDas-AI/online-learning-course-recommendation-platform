import { MOCK_ADMIN_STATS, MOCK_COURSES } from '../constants/mockData';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { ShieldIcon } from '../components/common/Icons';
import { StatisticsCard } from '../components/dashboard/StatisticsCard';

export function AdminDashboardPage() {
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="warning">Admin Preview &bull; Role Guard Pending Phase 5</Badge>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Platform catalog overview and course management layout preview.
          </p>
        </div>
        <Button variant="primary" size="sm" disabled>
          + New Course (Phase 6)
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {MOCK_ADMIN_STATS.map((stat) => (
          <StatisticsCard
            key={stat.label}
            label={stat.label}
            value={stat.value}
            helper={stat.helper}
            icon={ShieldIcon}
          />
        ))}
      </div>

      <Card padding="p-0" className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-stone-200/80 px-5 py-4">
          <h2 className="text-base font-semibold text-ink">
            Course Catalog Management (Mock Table)
          </h2>
          <span className="text-xs text-slate-500">
            {MOCK_COURSES.length} sample records
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200/80 text-left text-sm">
            <thead className="bg-surfaceMuted/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Title</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Level</th>
                <th className="px-5 py-3">Lessons</th>
                <th className="px-5 py-3">Rating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 bg-surface">
              {MOCK_COURSES.map((course) => (
                <tr key={course.id} className="hover:bg-canvas/70">
                  <td className="px-5 py-3.5 font-medium text-slate-900">
                    {course.title}
                  </td>
                  <td className="px-5 py-3.5 text-slate-600">{course.category}</td>
                  <td className="px-5 py-3.5">
                    <Badge>{course.level}</Badge>
                  </td>
                  <td className="px-5 py-3.5 text-slate-600">{course.totalLessons}</td>
                  <td className="px-5 py-3.5 text-slate-700">{course.rating}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
