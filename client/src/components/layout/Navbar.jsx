import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import { useAuth } from '../../hooks/useAuth';
import { getInitials } from '../../utils/formatters';
import { AcademicCapIcon, MenuIcon, XIcon } from '../common/Icons';
import { Button } from '../common/Button';

export function Navbar({
  onToggleSidebar,
  showSidebarToggle = false,
  sidebarOpen = false,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  const navLinks = [
    { label: 'Home', to: ROUTES.HOME },
    { label: 'Courses', to: ROUTES.COURSES },
    ...(isAuthenticated
      ? [
          { label: 'Dashboard', to: ROUTES.DASHBOARD },
          ...(user?.role === 'student'
            ? [{ label: 'Recommendations', to: ROUTES.RECOMMENDATIONS }]
            : []),
          ...(user?.role === 'instructor' || user?.role === 'admin'
            ? [{ label: 'Manage Courses', to: ROUTES.MANAGE_COURSES }]
            : []),
          ...(user?.role === 'admin'
            ? [{ label: 'Admin', to: ROUTES.ADMIN_DASHBOARD }]
            : []),
        ]
      : []),
  ];

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
      setMobileOpen(false);
      navigate(ROUTES.HOME, { replace: true });
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-surface/95 backdrop-blur">
      <div className="container-app flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {showSidebarToggle && (
            <button
              type="button"
              onClick={onToggleSidebar}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Toggle dashboard sidebar"
              aria-expanded={sidebarOpen}
            >
              <MenuIcon className="h-5 w-5" />
            </button>
          )}
          <Link to={ROUTES.HOME} className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
              <AcademicCapIcon className="h-5 w-5" />
            </span>
            <div className="leading-tight">
              <span className="block text-sm font-bold text-slate-900 sm:text-base">
                LearnPath
              </span>
              <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
                Course Recommendation Platform
              </span>
            </div>
          </Link>
        </div>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === ROUTES.HOME}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-slate-600 hover:bg-surfaceMuted/70 hover:text-ink'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {!isLoading && isAuthenticated ? (
            <>
              <div className="flex items-center gap-2 rounded-full border border-stone-200/80 bg-surfaceMuted/60 py-1 pl-1.5 pr-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white">
                  {getInitials(user?.name)}
                </span>
                <span className="max-w-[120px] truncate text-xs font-medium text-ink">
                  {user?.name}
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleLogout}
                isLoading={isLoggingOut}
              >
                Log out
              </Button>
            </>
          ) : (
            <>
              <Link to={ROUTES.LOGIN}>
                <Button variant="ghost" size="sm">
                  Log in
                </Button>
              </Link>
              <Link to={ROUTES.REGISTER}>
                <Button variant="primary" size="sm">
                  Get Started
                </Button>
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-menu"
        >
          {mobileOpen ? <XIcon className="h-6 w-6" /> : <MenuIcon className="h-6 w-6" />}
        </button>
      </div>

      {mobileOpen && (
        <div
          id="mobile-nav-menu"
          className="border-t border-stone-200/80 bg-surface px-4 py-3 md:hidden"
        >
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === ROUTES.HOME}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
            {!isLoading && isAuthenticated ? (
              <div className="flex w-full items-center justify-between gap-2">
                <span className="truncate text-xs font-medium text-ink">
                  {user?.name} ({user?.role})
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleLogout}
                  isLoading={isLoggingOut}
                >
                  Log out
                </Button>
              </div>
            ) : (
              <>
                <Link to={ROUTES.LOGIN} className="flex-1" onClick={() => setMobileOpen(false)}>
                  <Button variant="outline" size="sm" className="w-full">
                    Log in
                  </Button>
                </Link>
                <Link to={ROUTES.REGISTER} className="flex-1" onClick={() => setMobileOpen(false)}>
                  <Button variant="primary" size="sm" className="w-full">
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
