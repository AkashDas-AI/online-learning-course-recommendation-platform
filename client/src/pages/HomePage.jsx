import { Link } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { MOCK_CATEGORIES, MOCK_COURSES } from '../constants/mockData';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import {
  ArrowRightIcon,
  BookOpenIcon,
  ChartBarIcon,
  SparklesIcon,
} from '../components/common/Icons';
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
  const featuredCourses = MOCK_COURSES.slice(0, 3);

  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-gradient-to-b from-white to-slate-50 py-14 sm:py-20">
        <div className="container-app grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Badge variant="primary">Phase 2 Frontend Preview &bull; Mock Catalog</Badge>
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
            <Card className="bg-slate-900 text-white" padding="p-6">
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
              Sample frontend mock courses demonstrating the catalog layout.
            </p>
          </div>
          <Link to={ROUTES.COURSES}>
            <Button variant="outline" size="sm">
              View All Courses
            </Button>
          </Link>
        </div>
        <CourseGrid courses={featuredCourses} />
      </section>

      {/* Categories Overview */}
      <section className="border-t border-slate-200 bg-white py-12">
        <div className="container-app">
          <h2 className="text-xl font-bold text-slate-900">
            Browse by Category
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {MOCK_CATEGORIES.filter((c) => c.id !== 'all').map((cat) => (
              <Link
                key={cat.id}
                to={`${ROUTES.COURSES}?category=${cat.id}`}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 transition-colors hover:border-brand-300 hover:bg-brand-50/40"
              >
                <p className="text-sm font-semibold text-slate-900">{cat.name}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {cat.count} sample courses
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
