import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MOCK_CATEGORIES, MOCK_COURSES } from '../constants/mockData';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { CourseCategoryDisplay } from '../components/courses/CourseCategoryDisplay';
import { CourseFilters } from '../components/courses/CourseFilters';
import { CourseGrid } from '../components/courses/CourseGrid';
import { CourseSearch } from '../components/courses/CourseSearch';

export function CoursesPage() {
  const [searchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') || 'all';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedLevel, setSelectedLevel] = useState('All');
  const [sortBy, setSortBy] = useState('popular');

  const filteredCourses = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const matched = MOCK_COURSES.filter((course) => {
      const matchesCategory =
        selectedCategory === 'all' || course.categorySlug === selectedCategory;
      const matchesLevel =
        selectedLevel === 'All' || course.level === selectedLevel;
      const matchesQuery =
        !query ||
        course.title.toLowerCase().includes(query) ||
        course.instructor.toLowerCase().includes(query) ||
        course.tags.some((tag) => tag.toLowerCase().includes(query));

      return matchesCategory && matchesLevel && matchesQuery;
    });

    return [...matched].sort((a, b) => {
      if (sortBy === 'rating') return b.rating - a.rating;
      if (sortBy === 'duration-asc') return a.durationHours - b.durationHours;
      return b.reviewCount - a.reviewCount;
    });
  }, [searchQuery, selectedCategory, selectedLevel, sortBy]);

  const hasActiveFilters =
    Boolean(searchQuery) || selectedCategory !== 'all' || selectedLevel !== 'All';

  const handleReset = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedLevel('All');
    setSortBy('popular');
  };

  return (
    <div className="container-app py-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="info">Frontend Mock Catalog</Badge>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
            Course Catalog
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Explore available courses. Live MongoDB course APIs will be wired in Phase 6.
          </p>
        </div>
        <p className="text-sm font-medium text-slate-500">
          Showing {filteredCourses.length} of {MOCK_COURSES.length} courses
        </p>
      </div>

      <div className="mt-6 space-y-4">
        <CourseSearch value={searchQuery} onChange={setSearchQuery} />
        <CourseCategoryDisplay
          categories={MOCK_CATEGORIES}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
        />
        <CourseFilters
          selectedLevel={selectedLevel}
          onLevelChange={setSelectedLevel}
          sortBy={sortBy}
          onSortChange={setSortBy}
          onReset={handleReset}
          hasActiveFilters={hasActiveFilters}
        />
      </div>

      <div className="mt-8">
        <CourseGrid
          courses={filteredCourses}
          emptyAction={
            <Button variant="outline" size="sm" onClick={handleReset}>
              Clear All Filters
            </Button>
          }
        />
      </div>
    </div>
  );
}
