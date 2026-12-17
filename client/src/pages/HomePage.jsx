import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { courseService } from '../services/courseService';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import {
  ArrowRightIcon,
  BookOpenIcon,
  ChartBarIcon,
  SparklesIcon,
} from '../components/common/Icons';
import { Loader } from '../components/common/Loader';
import { CourseGrid } from '../components/courses/CourseGrid';

const PLATFORM_HIGHLIGHTS = [
  {
    title: 'Personalized Course Scoring',
    description:
      'Weighted content-based recommendations combining learner interests, skill compatibility, category relevance, and tags.',
    icon: SparklesIcon,
  },
  {
    title: 'Structured Course Catalog',
    description:
      'Browse curated technical and design courses filtered by category, difficulty level, and learning objectives.',
    icon: BookOpenIcon,
  },
  {
    title: 'Lesson Progress Tracking',
    description:
      'Track unique lesson completions and overall course completion percentages inside a clean learner dashboard.',
    icon: ChartBarIcon,
  },
];

export function HomePage() {
  const [featuredCourses, setFeaturedCourses] = useState([]);
  const [isCoursesLoading, setIsCoursesLoading] = useState(true);
  const [coursesError, setCoursesError] = useState(null);
  const [coursesRetryToken, setCoursesRetryToken] = useState(0);

  const [categories, setCategories] = useState([]);
  const [isCategoriesLoading, setIsCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState(null);
  const [categoriesRetryToken, setCategoriesRetryToken] = useState(0);

  const coursesSeqRef = useRef(0);
  const categoriesSeqRef = useRef(0);

  useEffect(() => {
    const seq = ++coursesSeqRef.current;
    const controller = new AbortController();
    setIsCoursesLoading(true);
    setCoursesError(null);

    courseService
      .getPublishedCourses({ sort: 'popular', limit: 3 }, controller.signal)
      .then((result) => {
        if (seq === coursesSeqRef.current) {
          setFeaturedCourses(
            Array.isArray(result?.courses) ? result.courses.slice(0, 3) : []
          );
        }
      })
      .catch((err) => {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
          return;
        }
        if (seq === coursesSeqRef.current) {
          setFeaturedCourses([]);
          setCoursesError(
            err?.message || 'Unable to load featured courses right now.'
          );
        }
      })
      .finally(() => {
        if (seq === coursesSeqRef.current) {
          setIsCoursesLoading(false);
        }
      });

    return () => controller.abort();
  }, [coursesRetryToken]);

  useEffect(() => {
    const seq = ++categoriesSeqRef.current;
    const controller = new AbortController();
    setIsCategoriesLoading(true);
    setCategoriesError(null);

    courseService
      .getCategories({ signal: controller.signal })
      .then((loaded) => {
        if (seq === categoriesSeqRef.current) {
          setCategories(Array.isArray(loaded) ? loaded : []);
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

  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-stone-200/80 bg-surface/60 py-14 sm:py-20">
        <div className="container-app grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Badge variant="primary">MERN Full-Stack Learning Platform</Badge>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Learn Smarter with Personalized Course Recommendations
            </h1>
            <p className="mt-4 max-w-2xl text-base text-slate-600 sm:text-lg">
              Discover structured learning paths tailored to your skills,
              interests, and career goals—all in a unified MERN-stack learning
              platform.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to={ROUTES.COURSES}>
                <Button size="lg">
                  Explore Courses
                  <ArrowRightIcon className="h-4 w-4" />
                </Button>
              </Link>
              <Link to={ROUTES.DASHBOARD}>
                <Button variant="outline" size="lg">
                  Preview Student Dashboard
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <Card className="border-brand-800 bg-brand-900 text-white" padding="p-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-brand-300">
                  Recommendation Formula
                </span>
                <span className="rounded-full bg-brand-500/20 px-2.5 py-0.5 text-xs font-medium text-brand-200">
                  0–100 Scale
                </span>
              </div>
              <p className="mt-4 font-mono text-sm text-slate-100 sm:text-base">
                R = 0.40I + 0.25S + 0.20C + 0.15T
              </p>
              <div className="mt-5 grid grid-cols-2 gap-3 text-xs text-slate-300">
                <div className="rounded-lg bg-white/5 p-3">
                  <span className="block font-semibold text-white">I (40%)</span>
                  Interest similarity
                </div>
                <div className="rounded-lg bg-white/5 p-3">
                  <span className="block font-semibold text-white">S (25%)</span>
                  Skill compatibility
                </div>
                <div className="rounded-lg bg-white/5 p-3">
                  <span className="block font-semibold text-white">C (20%)</span>
                  Category relevance
                </div>
                <div className="rounded-lg bg-white/5 p-3">
                  <span className="block font-semibold text-white">T (15%)</span>
                  Course-tag similarity
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Platform Highlights */}
      <section className="container-app py-12 sm:py-16">
        <div className="grid gap-6 md:grid-cols-3">
          {PLATFORM_HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} hover>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-slate-900">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm text-slate-600">{item.description}</p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Featured Courses */}
      <section className="container-app pb-16">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              Featured Courses
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Explore our top published courses across the platform.
            </p>
          </div>
          <Link to={ROUTES.COURSES}>
            <Button variant="outline" size="sm">
              View All Courses
            </Button>
          </Link>
        </div>

        <div aria-live="polite">
          {isCoursesLoading ? (
            <Loader label="Loading featured courses..." />
          ) : coursesError ? (
            <ErrorState
              message={coursesError}
              onRetry={() => setCoursesRetryToken((prev) => prev + 1)}
            />
          ) : featuredCourses.length === 0 ? (
            <EmptyState
              title="No published courses yet."
              description="Published courses will appear here as soon as instructors publish them."
              action={
                <Link to={ROUTES.COURSES}>
                  <Button variant="outline" size="sm">
                    Browse Catalog
                  </Button>
                </Link>
              }
            />
          ) : (
            <CourseGrid courses={featuredCourses} />
          )}
        </div>
      </section>

      {/* Categories Overview */}
      <section className="border-t border-stone-200/80 bg-surface py-12">
        <div className="container-app">
          <h2 className="text-xl font-bold text-ink">
            Browse by Category
          </h2>
          <div className="mt-5" aria-live="polite">
            {isCategoriesLoading ? (
              <Loader label="Loading categories..." />
            ) : categoriesError ? (
              <ErrorState
                message={categoriesError}
                onRetry={() => setCategoriesRetryToken((prev) => prev + 1)}
              />
            ) : categories.length === 0 ? (
              <EmptyState
                title="No active categories yet."
                description="Categories will appear here once configured."
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {categories.map((cat) => (
                  <Link
                    key={cat._id || cat.slug}
                    to={`${ROUTES.COURSES}?category=${cat.slug}`}
                    className="rounded-2xl border border-stone-200/80 bg-canvas p-4 transition-colors hover:border-brand-300 hover:bg-brand-50/50"
                  >
                    <p className="text-sm font-semibold text-slate-900">
                      {cat.name}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {cat.publishedCourseCount}{' '}
                      {cat.publishedCourseCount === 1
                        ? 'published course'
                        : 'published courses'}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
