import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { AuthLayout } from '../layouts/AuthLayout';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { MainLayout } from '../layouts/MainLayout';
import { AdminDashboardPage } from '../pages/AdminDashboardPage';
import { CourseDetailsPage } from '../pages/CourseDetailsPage';
import { CoursesPage } from '../pages/CoursesPage';
import { DashboardPage } from '../pages/DashboardPage';
import { HomePage } from '../pages/HomePage';
import { LoginPage } from '../pages/LoginPage';
import { ManageCourseFormPage } from '../pages/ManageCourseFormPage';
import { ManageCoursesPage } from '../pages/ManageCoursesPage';
import { MyCoursesPage } from '../pages/MyCoursesPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ProgressPage } from '../pages/ProgressPage';
import { RecommendationsPage } from '../pages/RecommendationsPage';
import { RegisterPage } from '../pages/RegisterPage';
import { ProtectedRoute } from './ProtectedRoute';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Pages */}
        <Route element={<MainLayout />}>
          <Route path={ROUTES.HOME} element={<HomePage />} />
          <Route path={ROUTES.COURSES} element={<CoursesPage />} />
          <Route path={ROUTES.COURSE_DETAILS} element={<CourseDetailsPage />} />
        </Route>

        {/* Authentication Pages */}
        <Route element={<AuthLayout />}>
          <Route path={ROUTES.LOGIN} element={<LoginPage />} />
          <Route path={ROUTES.REGISTER} element={<RegisterPage />} />
        </Route>

        {/* Protected Authenticated Pages */}
        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path={ROUTES.DASHBOARD} element={<DashboardPage />} />
          </Route>
        </Route>

        {/* Protected Student-Only Pages */}
        <Route element={<ProtectedRoute allowedRoles={['student']} />}>
          <Route element={<DashboardLayout />}>
            <Route path={ROUTES.RECOMMENDATIONS} element={<RecommendationsPage />} />
            <Route path={ROUTES.MY_COURSES} element={<MyCoursesPage />} />
            <Route path={ROUTES.PROGRESS} element={<ProgressPage />} />
          </Route>
        </Route>

        {/* Protected Instructor & Admin Course Management Pages */}
        <Route element={<ProtectedRoute allowedRoles={['instructor', 'admin']} />}>
          <Route element={<DashboardLayout />}>
            <Route path={ROUTES.MANAGE_COURSES} element={<ManageCoursesPage />} />
            <Route path={ROUTES.MANAGE_COURSE_NEW} element={<ManageCourseFormPage />} />
            <Route path={ROUTES.MANAGE_COURSE_EDIT} element={<ManageCourseFormPage />} />
          </Route>
        </Route>

        {/* Protected Admin Pages */}
        <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
          <Route element={<DashboardLayout />}>
            <Route path={ROUTES.ADMIN_DASHBOARD} element={<AdminDashboardPage />} />
          </Route>
        </Route>

        {/* Fallback 404 */}
        <Route element={<MainLayout />}>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
