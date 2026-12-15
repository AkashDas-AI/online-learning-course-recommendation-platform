import { Link, Outlet } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { AcademicCapIcon } from '../components/common/Icons';

export function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <Link to={ROUTES.HOME} className="inline-flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
              <AcademicCapIcon className="h-5 w-5" />
            </span>
            <span className="text-xl font-bold text-slate-900">LearnPath</span>
          </Link>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <Outlet />
        </div>
        <p className="mt-6 text-center text-xs text-slate-500">
          <Link to={ROUTES.HOME} className="font-medium text-brand-600 hover:text-brand-700">
            &larr; Back to Home
          </Link>
        </p>
      </div>
    </div>
  );
}
