import { EmptyState } from '../common/EmptyState';
import { ErrorState } from '../common/ErrorState';
import { Loader } from '../common/Loader';
import { CourseCard } from './CourseCard';

export function CourseGrid({
  courses = [],
  isLoading = false,
  error = null,
  onRetry,
  emptyAction,
}) {
  if (isLoading) {
    return <Loader label="Loading courses..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }

  if (courses.length === 0) {
    return (
      <EmptyState
        title="No matching courses found"
        description="Try adjusting your search query, category, or skill level filter."
        action={emptyAction}
      />
    );
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {courses.map((course) => (
        <CourseCard key={course.id} course={course} />
      ))}
    </div>
  );
}
