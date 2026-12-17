import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { courseService } from '../services/courseService';
import { Button } from '../components/common/Button';
import { Pagination } from '../components/common/Pagination';
import { CourseCategoryDisplay } from '../components/courses/CourseCategoryDisplay';
import { CourseFilters } from '../components/courses/CourseFilters';
import { CourseGrid } from '../components/courses/CourseGrid';
import { CourseSearch } from '../components/courses/CourseSearch';

const DEFAULT_PAGINATION = {
  page: 1,
  limit: 12,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

export function CoursesPage() {
  const [searchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') || 'all';

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedLevel, setSelectedLevel] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);

  const [courses, setCourses] = useState([]);
  const [pagination, setPagination] = useState(DEFAULT_PAGINATION);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryToken, setRetryToken] = useState(0);

  const [categories, setCategories] = useState([]);
  const [isCategoriesLoading, setIsCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState(null);
  const [categoriesRetryToken, setCategoriesRetryToken] = useState(0);

  const requestSeqRef = useRef(0);
  const categoriesSeqRef = useRef(0);

  useEffect(() => {
    const seq = ++categoriesSeqRef.current;
    const controller = new AbortController();
    setIsCategoriesLoading(true);
    setCategoriesError(null);

    courseService
      .getCategories({ signal: controller.signal })
      .then((loaded) => {
        if (seq === categoriesSeqRef.current) {
          setCategories(loaded);
        }
      })
      .catch((err) => {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
          return;
        }
        if (seq === categoriesSeqRef.current) {
          setCategories([]);
          setCategoriesError(
            err?.message || 'Unable to load categories right now.'
          );
        }
      })
      .finally(() => {
        if (seq === categoriesSeqRef.current) {
          setIsCategoriesLoading(false);
        }
      });

    return () => controller.abort();
  }, [categoriesRetryToken]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchCourses = useCallback(async (signal) => {
    const seq = ++requestSeqRef.current;
    setIsLoading(true);
    setError(null);

    try {
      const result = await courseService.getPublishedCourses(
        {
          search: debouncedSearch,
          category: selectedCategory,
          level: selectedLevel,
          sort: sortBy,
          page,
          limit: 12,
        },
        signal
      );

      if (seq === requestSeqRef.current) {
        setCourses(result.courses);
        setPagination(result.pagination);
      }
    } catch (err) {
      if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
        return;
      }
      if (seq === requestSeqRef.current) {
        setCourses([]);
        setError(
          err?.message || 'Unable to load courses right now. Please try again.'
        );
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, [debouncedSearch, selectedCategory, selectedLevel, sortBy, page, retryToken]);

  useEffect(() => {
    const controller = new AbortController();
    fetchCourses(controller.signal);
    return () => controller.abort();
  }, [fetchCourses]);

  const handleCategoryChange = (categoryId) => {
    setSelectedCategory(categoryId);
    setPage(1);
  };

  const handleLevelChange = (level) => {
    setSelectedLevel(level);
    setPage(1);
  };

  const handleSortChange = (sort) => {
    setSortBy(sort);
    setPage(1);
  };

  const handlePageChange = (nextPage) => {
    if (
      nextPage < 1 ||
      (pagination.totalPages && nextPage > pagination.totalPages)
    ) {
      return;
    }
    setPage(nextPage);
  };

  const handleReset = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedCategory('all');
    setSelectedLevel('All');
    setSortBy('newest');
    setPage(1);
  };

  const handleRetry = () => {
    setRetryToken((prev) => prev + 1);
  };

  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    selectedCategory !== 'all' ||
    selectedLevel !== 'All' ||
    sortBy !== 'newest';

  const categoryTabs = [
    { id: 'all', name: 'All Categories' },
    ...categories.map((cat) => ({
      id: cat.slug,
      name: cat.name,
      count: cat.publishedCourseCount,
    })),
  ];

  return (
    <div className="container-app py-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink sm:text-3xl">
            Course Catalog
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse published courses by topic, skill level, and learning goals.
          </p>
        </div>
        {!isLoading && !error && (
          <p className="text-sm font-medium text-slate-500">
            Showing {courses.length} of {pagination.totalItems} courses
          </p>
        )}
      </div>

      <div className="mt-6 space-y-4">
        <CourseSearch value={searchInput} onChange={setSearchInput} />
        {isCategoriesLoading ? (
          <p className="text-xs font-medium text-slate-500">
            Loading categories...
          </p>
        ) : categoriesError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            <span>{categoriesError}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCategoriesRetryToken((prev) => prev + 1)}
            >
              Retry Categories
            </Button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <CourseCategoryDisplay
              categories={categoryTabs}
              selectedCategory={selectedCategory}
              onSelectCategory={handleCategoryChange}
            />
            {categories.length === 0 && (
              <p className="text-xs text-slate-500">
                No active categories available yet.
              </p>
            )}
          </div>
        )}
        <CourseFilters
          selectedLevel={selectedLevel}
          onLevelChange={handleLevelChange}
          sortBy={sortBy}
          onSortChange={handleSortChange}
          onReset={handleReset}
          hasActiveFilters={hasActiveFilters}
        />
      </div>

      <div className="mt-8 space-y-6" aria-live="polite">
        <CourseGrid
          courses={courses}
          isLoading={isLoading}
          error={error}
          onRetry={handleRetry}
          emptyAction={
            hasActiveFilters ? (
              <Button variant="outline" size="sm" onClick={handleReset}>
                Clear All Filters
              </Button>
            ) : null
          }
        />

        {!isLoading && !error && (
          <Pagination
            pagination={pagination}
            onPageChange={handlePageChange}
            disabled={isLoading}
          />
        )}
      </div>
    </div>
  );
}
