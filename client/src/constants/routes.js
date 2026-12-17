export const ROUTES = {
  HOME: '/',
  COURSES: '/courses',
  COURSE_DETAILS: '/courses/:id',
  LOGIN: '/login',
  REGISTER: '/register',
  DASHBOARD: '/dashboard',
  RECOMMENDATIONS: '/recommendations',
  MY_COURSES: '/my-courses',
  PROGRESS: '/progress',
  MANAGE_COURSES: '/manage/courses',
  MANAGE_COURSE_NEW: '/manage/courses/new',
  MANAGE_COURSE_EDIT: '/manage/courses/:id/edit',
  ADMIN_DASHBOARD: '/admin',
};

export const getCourseDetailsPath = (id) => `/courses/${id}`;
export const getManageCourseEditPath = (id) => `/manage/courses/${id}/edit`;
