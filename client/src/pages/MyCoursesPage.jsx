import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MOCK_COURSES, MOCK_ENROLLMENTS } from '../constants/mockData';
import { ROUTES } from '../constants/routes';
import { calculateProgressPercent } from '../utils/formatters';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { ProgressCard } from '../components/dashboard/ProgressCard';

const FILTER_TABS = [
  { id: 'all', label: 'All Enrolled' },
  { id: 'in-progress', label: 'In Progress' },
  { id: 'completed', label: 'Completed' },
];

export function MyCoursesPage() {
  const [activeTab, setActiveTab] = useState('all');

  const enrolledItems = useMemo(() => {
    return MOCK_ENROLLMENTS.map((enrollment) => ({
      enrollment,
      course: MOCK_COURSES.find((c) => c.id === enrollment.courseId),
      percent: calculateProgressPercent(
        enrollment.completedLessons,
        enrollment.totalLessons
      ),
    }))
      .filter((item) => Boolean(item.course))
      .filter((item) => {
        if (activeTab === 'completed') return item.percent === 100;
        if (activeTab === 'in-progress') return item.percent < 100;
        return true;
      });
  }, [activeTab]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="info">Phase 7 Enrollment Preview (Mock)</Badge>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">My Courses</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage your enrolled courses and jump back into your lessons.
          </p>
        </div>
        <Link to={ROUTES.COURSES}>
          <Button variant="outline" size="sm">
            Find More Courses
          </Button>
        </Link>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-stone-200/80 pb-3">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-brand-600 text-white'
                : 'bg-surface text-slate-600 hover:bg-surfaceMuted'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {enrolledItems.length === 0 ? (
        <EmptyState
          title="No courses in this view"
          description="Try switching tabs or browse the course catalog to enroll."
          action={
            <Link to={ROUTES.COURSES}>
              <Button size="sm">Browse Courses</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {enrolledItems.map(({ course, enrollment }) => (
            <ProgressCard
              key={course.id}
              course={course}
              enrollment={enrollment}
            />
          ))}
        </div>
      )}
    </div>
  );
}
