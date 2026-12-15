import { Link } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { Button } from '../components/common/Button';

export function NotFoundPage() {
  return (
    <div className="container-app flex min-h-[70vh] flex-col items-center justify-center py-16 text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">
        404 Error
      </p>
      <h1 className="mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">
        Page not found
      </h1>
      <p className="mt-3 max-w-md text-sm text-slate-600">
        The page you are looking for does not exist or has been moved.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to={ROUTES.HOME}>
          <Button variant="primary">Go to Home</Button>
        </Link>
        <Link to={ROUTES.COURSES}>
          <Button variant="outline">Browse Courses</Button>
        </Link>
      </div>
    </div>
  );
}
