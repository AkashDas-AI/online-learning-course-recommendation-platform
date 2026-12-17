import { useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../common/Button';
import {
  AcademicCapIcon,
  BookOpenIcon,
  ChartBarIcon,
  ShieldIcon,
  SparklesIcon,
  XIcon,
} from '../common/Icons';

const STUDENT_LINKS = [
  { label: 'Overview', to: ROUTES.DASHBOARD, icon: ChartBarIcon },
  { label: 'Recommendations', to: ROUTES.RECOMMENDATIONS, icon: SparklesIcon },
  { label: 'My Courses', to: ROUTES.MY_COURSES, icon: BookOpenIcon },
  { label: 'Progress', to: ROUTES.PROGRESS, icon: AcademicCapIcon },
];

const MANAGEMENT_LINKS = [
  { label: 'Manage Courses', to: ROUTES.MANAGE_COURSES, icon: BookOpenIcon },
];

const ADMIN_LINKS = [
  { label: 'Admin Dashboard', to: ROUTES.ADMIN_DASHBOARD, icon: ShieldIcon },
];

export function Sidebar({ isOpen, onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleLogout = async () => {
    await logout();
    onClose?.();
    navigate(ROUTES.HOME, { replace: true });
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between lg:hidden">
          <span className="text-sm font-semibold text-slate-900">Workspace Menu</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </div>

        <div>
          <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Student
          </p>
          <nav className="mt-2 space-y-1" aria-label="Student workspace">
            {STUDENT_LINKS.filter(
              (item) =>
                (item.to !== ROUTES.MY_COURSES &&
                  item.to !== ROUTES.RECOMMENDATIONS) ||
                user?.role === 'student'
            ).map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-brand-50 text-brand-700'
                        : 'text-slate-600 hover:bg-surfaceMuted/70 hover:text-ink'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {(user?.role === 'instructor' || user?.role === 'admin') && (
          <div>
            <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Course Management
            </p>
            <nav className="mt-2 space-y-1" aria-label="Course management workspace">
              {MANAGEMENT_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-brand-50 text-brand-700'
                          : 'text-slate-600 hover:bg-surfaceMuted/70 hover:text-ink'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>
          </div>
        )}

        {user?.role === 'admin' && (
          <div>
            <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Administration
            </p>
            <nav className="mt-2 space-y-1" aria-label="Administration workspace">
              {ADMIN_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-brand-50 text-brand-700'
                          : 'text-slate-600 hover:bg-surfaceMuted/70 hover:text-ink'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>
          </div>
        )}
      </div>

      <div className="space-y-3 rounded-xl border border-stone-200/80 bg-surfaceMuted/70 p-3 text-xs text-slate-600">
        <div>
          <p className="truncate font-semibold text-ink">{user?.name || 'Learner'}</p>
          <p className="truncate text-slate-500">{user?.email}</p>
          <p className="mt-0.5 capitalize text-brand-700">Role: {user?.role}</p>
        </div>
        <Button variant="outline" size="sm" className="w-full" onClick={handleLogout}>
          Log out
        </Button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-stone-200/80 bg-surface lg:block">
        {navContent}
      </aside>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[85vw] overflow-y-auto bg-surface shadow-xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
