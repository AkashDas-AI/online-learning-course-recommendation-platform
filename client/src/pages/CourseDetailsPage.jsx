import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MOCK_COURSES } from '../constants/mockData';
import { ROUTES } from '../constants/routes';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { CheckCircleIcon, ClockIcon, StarIcon } from '../components/common/Icons';
import { Modal } from '../components/common/Modal';

const CATEGORY_BAND_STYLES = {
  'web-dev': 'bg-brand-700',
  'data-science': 'bg-tealMuted-700',
  'cloud-devops': 'bg-slate-700',
  'ui-ux': 'bg-sage-700',
};

export function CourseDetailsPage() {
  const { id } = useParams();
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);

  const course = MOCK_COURSES.find((c) => c.id === id);

  if (!course) {
    return (
      <div className="container-app py-16">
        <EmptyState
          title="Course not found"
          description="The requested mock course ID does not exist in the Phase 2 catalog."
          action={
            <Link to={ROUTES.COURSES}>
              <Button variant="primary" size="sm">
                Back to Courses
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="container-app py-10">
      <div className="mb-4 text-xs text-slate-500">
        <Link to={ROUTES.COURSES} className="hover:text-brand-600">
          Courses
        </Link>{' '}
        / <span className="text-slate-700">{course.title}</span>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className={`rounded-2xl ${CATEGORY_BAND_STYLES[course.categorySlug] || 'bg-brand-700'} p-6 text-white sm:p-8 shadow-card`}>
            <Badge variant="neutral" className="bg-white/20 text-white border-white/20">
              {course.category} &bull; {course.level}
            </Badge>
            <h1 className="mt-4 text-2xl font-bold text-white sm:text-3xl">
              {course.title}
            </h1>
            <p className="mt-3 text-sm text-white/90 sm:text-base">
              {course.description}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-5 text-xs sm:text-sm">
              <span>Instructor: <strong>{course.instructor}</strong></span>
              <span className="inline-flex items-center gap-1">
                <StarIcon className="h-4 w-4 text-amber-300" />
                {course.rating} ({course.reviewCount} reviews)
              </span>
              <span className="inline-flex items-center gap-1">
                <ClockIcon className="h-4 w-4" />
                {course.durationHours}h total
              </span>
            </div>
          </div>

          <Card>
            <h2 className="text-lg font-semibold text-slate-900">
              Course Syllabus (Mock Preview)
            </h2>
            <ul className="mt-4 divide-y divide-stone-100">
              {course.syllabus.map((lesson, idx) => (
                <li
                  key={lesson.id}
                  className="flex items-center justify-between gap-4 py-3 text-sm"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">
                      {idx + 1}
                    </span>
                    <span className="font-medium text-slate-800">{lesson.title}</span>
                  </div>
                  <span className="text-xs text-slate-500">{lesson.duration}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Enrollment Preview
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {course.totalLessons} Lessons
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Self-paced &bull; Progress tracked per unique lesson
            </p>

            <div className="mt-5 space-y-2 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <CheckCircleIcon className="h-4 w-4 text-sage-600" />
                <span>Skill Level: {course.level}</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircleIcon className="h-4 w-4 text-sage-600" />
                <span>Estimated Duration: {course.durationHours} hours</span>
              </div>
            </div>

            <div className="mt-6">
              <Button
                className="w-full"
                onClick={() => setIsEnrollModalOpen(true)}
              >
                Enroll in Course (Preview)
              </Button>
            </div>
          </Card>

          <Card>
            <h3 className="text-sm font-semibold text-slate-900">Course Tags</h3>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {course.tags.map((tag) => (
                <Badge key={tag}>{tag}</Badge>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <Modal
        isOpen={isEnrollModalOpen}
        onClose={() => setIsEnrollModalOpen(false)}
        title="Enrollment Placeholder (Phase 7)"
        footer={
          <Button variant="primary" size="sm" onClick={() => setIsEnrollModalOpen(false)}>
            Got it
          </Button>
        }
      >
        <p>
          You selected <strong>{course.title}</strong>. Real enrollment persistence
          and ownership validation will be connected to the backend API in Phase 7.
        </p>
      </Modal>
    </div>
  );
}
