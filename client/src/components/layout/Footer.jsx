import { Link } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import { AcademicCapIcon } from '../common/Icons';

export function Footer() {
  return (
    <footer className="border-t border-stone-200/80 bg-surface">
      <div className="container-app py-10">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
                <AcademicCapIcon className="h-4 w-4" />
              </span>
              <span className="text-base font-bold text-slate-900">
                LearnPath
              </span>
            </div>
            <p className="mt-3 max-w-md text-sm text-slate-600">
              Online Learning &amp; Course Recommendation Platform — structured
              course discovery, enrollment tracking, and personalized learning
              recommendations.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Explore
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link to={ROUTES.HOME} className="hover:text-brand-600">
                  Home
                </Link>
              </li>
              <li>
                <Link to={ROUTES.COURSES} className="hover:text-brand-600">
                  Course Catalog
                </Link>
              </li>
              <li>
                <Link to={ROUTES.RECOMMENDATIONS} className="hover:text-brand-600">
                  Recommendations
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Learner Workspace
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link to={ROUTES.DASHBOARD} className="hover:text-brand-600">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link to={ROUTES.MY_COURSES} className="hover:text-brand-600">
                  My Courses
                </Link>
              </li>
              <li>
                <Link to={ROUTES.PROGRESS} className="hover:text-brand-600">
                  Progress Tracker
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-stone-200/60 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>&copy; 2026 Online Learning &amp; Course Recommendation Platform. Created by Akash Das.</p>
          <p>Phase 2 Frontend UI (Mock Data Preview)</p>
        </div>
      </div>
    </footer>
  );
}
