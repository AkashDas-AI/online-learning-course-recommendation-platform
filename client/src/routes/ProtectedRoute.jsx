import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { useAuth } from '../hooks/useAuth';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { Loader } from '../components/common/Loader';

export function ProtectedRoute({ allowedRoles }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-canvas">
        <Loader label="Verifying your session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location }} replace />;
  }

  if (
    Array.isArray(allowedRoles) &&
    allowedRoles.length > 0 &&
    !allowedRoles.includes(user?.role)
  ) {
    return (
      <div className="container-app py-16">
        <Card className="mx-auto max-w-md text-center">
          <h1 className="text-lg font-semibold text-ink">Access Denied</h1>
          <p className="mt-2 text-sm text-slate-600">
            You do not have permission to view this page.
          </p>
          <div className="mt-5 flex justify-center">
            <Link to={ROUTES.DASHBOARD}>
              <Button size="sm">Return to Dashboard</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return <Outlet />;
}
