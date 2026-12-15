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
  ADMIN_DASHBOARD: '/admin',
};

export const getCourseDetailsPath = (id) => `/courses/${id}`;
