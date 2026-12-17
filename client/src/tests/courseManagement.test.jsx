import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { AuthContext } from '../context/AuthContext';
import apiClient from '../services/apiClient';
import { courseService } from '../services/courseService';
import { ProtectedRoute } from '../routes/ProtectedRoute';
import { Sidebar } from '../components/layout/Sidebar';
import { LessonEditor } from '../components/courses/LessonEditor';
import { ManageCoursesPage } from '../pages/ManageCoursesPage';
import { ManageCourseFormPage } from '../pages/ManageCourseFormPage';

const SAMPLE_CAT_ID = '65f000000000000000000001';
const SAMPLE_COURSE_ID = '65f000000000000000000101';

const SAMPLE_MANAGED_COURSE = {
  id: SAMPLE_COURSE_ID,
  title: 'Express Security Patterns',
  description: 'Build secure Express APIs with CSRF and RBAC.',
  category: 'Backend Engineering',
  categoryId: SAMPLE_CAT_ID,
  categorySlug: 'backend-engineering',
  instructor: 'Instructor One',
  level: 'Intermediate',
  tags: ['express', 'security'],
  durationHours: 10,
  totalLessons: 1,
  rating: 4.8,
  reviewCount: 12,
  isPublished: false,
  lessons: [
    {
      id: 'lesson-1',
      _id: '65f000000000000000000201',
      title: 'Helmet and CORS',
      durationMinutes: 25,
      order: 1,
      contentSummary: 'Configure HTTP security headers.',
    },
  ],
};

function renderWithAuth(ui, authOverrides = {}, initialEntries = [ROUTES.MANAGE_COURSES]) {
  const authValue = {
    user: { id: 'u1', name: 'Instructor One', email: 'inst@example.com', role: 'instructor' },
    isAuthenticated: true,
    isLoading: false,
    error: null,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    clearError: vi.fn(),
    ...authOverrides,
  };

  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </AuthContext.Provider>
  );
}

describe('Instructor & Admin Course Management UI', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe('courseService management methods', () => {
    it('performs list, detail, create, update, publish, unpublish, delete, and propagates errors', async () => {
      const rawCourse = {
        _id: SAMPLE_COURSE_ID,
        title: 'Express Security Patterns',
        description: 'Build secure Express APIs with CSRF and RBAC.',
        category: { _id: SAMPLE_CAT_ID, name: 'Backend Engineering', slug: 'backend-engineering' },
        instructor: { _id: 'inst1', name: 'Instructor One' },
        level: 'Intermediate',
        tags: ['express'],
        durationHours: 10,
        totalLessons: 1,
        isPublished: false,
        lessons: [{ _id: 'l1', title: 'Intro', durationMinutes: 20, order: 1 }],
      };

      const getSpy = vi
        .spyOn(apiClient, 'get')
        .mockResolvedValueOnce({
          data: {
            success: true,
            data: {
              courses: [rawCourse],
              pagination: { page: 1, limit: 12, totalItems: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false },
            },
          },
        })
        .mockResolvedValueOnce({
          data: { success: true, data: { course: rawCourse } },
        });

      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
        data: { success: true, data: { course: rawCourse } },
      });

      const patchSpy = vi
        .spyOn(apiClient, 'patch')
        .mockResolvedValueOnce({ data: { success: true, data: { course: rawCourse } } })
        .mockResolvedValueOnce({
          data: { success: true, data: { course: { ...rawCourse, isPublished: true } } },
        })
        .mockResolvedValueOnce({
          data: { success: true, data: { course: { ...rawCourse, isPublished: false } } },
        });

      const deleteSpy = vi
        .spyOn(apiClient, 'delete')
        .mockResolvedValueOnce({ data: { success: true, message: 'Course deleted successfully.' } })
        .mockRejectedValueOnce({ status: 409, data: { code: 'COURSE_HAS_DEPENDENCIES' }, message: 'Dependencies exist.' });

      const listed = await courseService.getManagedCourses({ isPublished: 'false', page: 1 });
      expect(getSpy).toHaveBeenNthCalledWith(1, '/courses/manage', {
        params: { isPublished: false, sort: 'newest', page: 1, limit: 12 },
        signal: undefined,
      });
      expect(listed.courses[0].categoryId).toBe(SAMPLE_CAT_ID);

      const single = await courseService.getManagedCourseById(SAMPLE_COURSE_ID);
      expect(getSpy).toHaveBeenNthCalledWith(2, `/courses/manage/${SAMPLE_COURSE_ID}`, { signal: undefined });
      expect(single.id).toBe(SAMPLE_COURSE_ID);

      await courseService.createCourse({ title: 'New Course' });
      expect(postSpy).toHaveBeenCalledWith('/courses', { title: 'New Course' });

      await courseService.updateCourse(SAMPLE_COURSE_ID, { title: 'Updated' });
      expect(patchSpy).toHaveBeenNthCalledWith(1, `/courses/${SAMPLE_COURSE_ID}`, { title: 'Updated' });

      const published = await courseService.publishCourse(SAMPLE_COURSE_ID);
      expect(patchSpy).toHaveBeenNthCalledWith(2, `/courses/${SAMPLE_COURSE_ID}/publish`);
      expect(published.isPublished).toBe(true);

      const unpublished = await courseService.unpublishCourse(SAMPLE_COURSE_ID);
      expect(patchSpy).toHaveBeenNthCalledWith(3, `/courses/${SAMPLE_COURSE_ID}/unpublish`);
      expect(unpublished.isPublished).toBe(false);

      const delOk = await courseService.deleteCourse(SAMPLE_COURSE_ID);
      expect(deleteSpy).toHaveBeenNthCalledWith(1, `/courses/${SAMPLE_COURSE_ID}`);
      expect(delOk.success).toBe(true);

      await expect(courseService.deleteCourse(SAMPLE_COURSE_ID)).rejects.toMatchObject({
        status: 409,
        data: { code: 'COURSE_HAS_DEPENDENCIES' },
      });
    });
  });

  describe('ManageCoursesPage dashboard', () => {
    it('renders loading, managed courses with status badges, empty state, and error retry', async () => {
      const spy = vi
        .spyOn(courseService, 'getManagedCourses')
        .mockRejectedValueOnce({ status: 500, message: 'Failed to load courses.' })
        .mockResolvedValueOnce({
          courses: [
            SAMPLE_MANAGED_COURSE,
            { ...SAMPLE_MANAGED_COURSE, id: 'c2', title: 'Published React', isPublished: true },
          ],
          pagination: { page: 1, limit: 12, totalItems: 2, totalPages: 1, hasNextPage: false, hasPrevPage: false },
        })
        .mockResolvedValueOnce({
          courses: [],
          pagination: { page: 1, limit: 12, totalItems: 0, totalPages: 1, hasNextPage: false, hasPrevPage: false },
        });

      renderWithAuth(<ManageCoursesPage />);
      expect(screen.getByText('Loading managed courses...')).toBeTruthy();

      await waitFor(() => {
        expect(screen.getByText('Failed to load courses.')).toBeTruthy();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
      await waitFor(() => {
        expect(screen.getByText('Express Security Patterns')).toBeTruthy();
      });
      expect(screen.getByText('Draft')).toBeTruthy();
      expect(screen.getByText('Published')).toBeTruthy();
      expect(screen.getAllByText('1 lesson')).toHaveLength(2);

      // Switch status filter to trigger empty state
      fireEvent.change(screen.getByLabelText('Publication status'), {
        target: { value: 'true' },
      });
      await waitFor(() => {
        expect(screen.getByText('No courses found')).toBeTruthy();
      });
      expect(spy).toHaveBeenCalledTimes(3);
    });

    it('handles publish success/failure, unpublish confirmation, deletion confirmation, 409 dependency conflict, and 403', async () => {
      vi.spyOn(courseService, 'getManagedCourses').mockResolvedValue({
        courses: [
          SAMPLE_MANAGED_COURSE,
          { ...SAMPLE_MANAGED_COURSE, id: 'c-pub', title: 'Live Course', isPublished: true },
        ],
        pagination: { page: 1, limit: 12, totalItems: 2, totalPages: 1, hasNextPage: false, hasPrevPage: false },
      });

      const pubSpy = vi
        .spyOn(courseService, 'publishCourse')
        .mockRejectedValueOnce({ status: 400, message: 'Course must have at least one lesson before publishing.' })
        .mockResolvedValueOnce({ ...SAMPLE_MANAGED_COURSE, isPublished: true });

      const unpubSpy = vi
        .spyOn(courseService, 'unpublishCourse')
        .mockResolvedValueOnce({ ...SAMPLE_MANAGED_COURSE, id: 'c-pub', isPublished: false });

      const delSpy = vi
        .spyOn(courseService, 'deleteCourse')
        .mockRejectedValueOnce({ status: 409, data: { code: 'COURSE_HAS_DEPENDENCIES' }, message: 'Has enrollments' })
        .mockRejectedValueOnce({ status: 403, data: { code: 'FORBIDDEN' }, message: 'Forbidden' })
        .mockResolvedValueOnce({ success: true });

      renderWithAuth(<ManageCoursesPage />);
      await waitFor(() => {
        expect(screen.getByText('Express Security Patterns')).toBeTruthy();
      });

      // Publish validation error then success
      fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
      await waitFor(() => {
        expect(screen.getByText('Course must have at least one lesson before publishing.')).toBeTruthy();
      });
      fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
      await waitFor(() => {
        expect(screen.getByText('"Express Security Patterns" is now published.')).toBeTruthy();
      });
      expect(pubSpy).toHaveBeenCalledTimes(2);

      // Unpublish confirmation modal
      fireEvent.click(screen.getByRole('button', { name: 'Unpublish' }));
      expect(screen.getByText('Unpublish Course')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Confirm Unpublish' }));
      await waitFor(() => {
        expect(screen.getByText('"Live Course" has been unpublished.')).toBeTruthy();
      });
      expect(unpubSpy).toHaveBeenCalledWith('c-pub');

      // Delete 409 dependency conflict preserves course in UI
      fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
      expect(screen.getByText('Delete Course Permanently')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Confirm Delete' }));
      await waitFor(() => {
        expect(screen.getByText(/cannot be deleted because student enrollment or progress records depend on it/i)).toBeTruthy();
      });
      expect(screen.getByText('Express Security Patterns')).toBeTruthy();

      // Delete 403 authorization failure
      fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
      fireEvent.click(screen.getByRole('button', { name: 'Confirm Delete' }));
      await waitFor(() => {
        expect(screen.getByText('You do not have permission to delete "Express Security Patterns".')).toBeTruthy();
      });

      // Delete success
      fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
      fireEvent.click(screen.getByRole('button', { name: 'Confirm Delete' }));
      await waitFor(() => {
        expect(screen.getByText('"Express Security Patterns" was permanently deleted.')).toBeTruthy();
      });
      expect(delSpy).toHaveBeenCalledTimes(3);
    });
  });

  describe('ManageCourseFormPage create & edit', () => {
    it('validates required fields, manages lessons, prevents duplicate submissions, and creates a course', async () => {
      let resolveCreate;
      vi.spyOn(courseService, 'getCategories').mockResolvedValue([
        { _id: SAMPLE_CAT_ID, id: SAMPLE_CAT_ID, name: 'Backend Engineering', slug: 'backend-engineering' },
      ]);
      const createSpy = vi.spyOn(courseService, 'createCourse').mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveCreate = resolve;
          })
      );

      renderWithAuth(
        <Routes>
          <Route path={ROUTES.MANAGE_COURSE_NEW} element={<ManageCourseFormPage />} />
          <Route path={ROUTES.MANAGE_COURSE_EDIT} element={<div>Edit Redirect Target</div>} />
        </Routes>,
        {},
        [ROUTES.MANAGE_COURSE_NEW]
      );

      // Wait for categories dropdown to populate
      await waitFor(() => {
        expect(screen.getByRole('option', { name: 'Backend Engineering' })).toBeTruthy();
      });

      // Submit empty form -> client-side validation errors
      fireEvent.click(screen.getByRole('button', { name: 'Create Course' }));
      expect(screen.getByText('Course title is required.')).toBeTruthy();
      expect(screen.getByText('Course description is required.')).toBeTruthy();
      expect(screen.getByText('Please select a category.')).toBeTruthy();
      expect(createSpy).not.toHaveBeenCalled();

      // Fill valid course fields
      fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Node Architecture' } });
      fireEvent.change(screen.getByLabelText('Description'), {
        target: { value: 'Deep dive into scalable Node.js services and patterns.' },
      });
      fireEvent.change(screen.getByLabelText('Category'), { target: { value: SAMPLE_CAT_ID } });
      fireEvent.change(screen.getByLabelText('Duration (hours)'), { target: { value: '14' } });
      fireEvent.change(screen.getByLabelText('Tags (comma-separated)'), { target: { value: 'node, api' } });

      // Add 2 lessons, remove 1
      fireEvent.click(screen.getByRole('button', { name: '+ Add Lesson' }));
      fireEvent.click(screen.getByRole('button', { name: '+ Add Lesson' }));
      fireEvent.change(screen.getByLabelText('Lesson 1 Title'), { target: { value: 'Event Loop' } });
      fireEvent.click(screen.getByRole('button', { name: 'Remove lesson 2' }));
      expect(screen.getByText('Lessons (1)')).toBeTruthy();

      // Submit twice while pending -> only 1 API call
      const submitBtn = screen.getByRole('button', { name: 'Create Course' });
      fireEvent.click(submitBtn);
      fireEvent.click(submitBtn);
      expect(createSpy).toHaveBeenCalledTimes(1);
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Node Architecture',
          category: SAMPLE_CAT_ID,
          durationHours: 14,
          tags: ['node', 'api'],
          lessons: [
            expect.objectContaining({ title: 'Event Loop', durationMinutes: 15, order: 1 }),
          ],
        })
      );

      resolveCreate({ id: SAMPLE_COURSE_ID });
      await waitFor(() => {
        expect(screen.getByText('Edit Redirect Target')).toBeTruthy();
      });
    });

    it('loads existing course for edit, displays API errors, and submits updated fields', async () => {
      vi.spyOn(courseService, 'getCategories').mockResolvedValue([
        { _id: SAMPLE_CAT_ID, id: SAMPLE_CAT_ID, name: 'Backend Engineering', slug: 'backend-engineering' },
      ]);
      vi.spyOn(courseService, 'getManagedCourseById').mockResolvedValueOnce(SAMPLE_MANAGED_COURSE);
      const updateSpy = vi
        .spyOn(courseService, 'updateCourse')
        .mockRejectedValueOnce({ status: 400, message: 'Invalid update payload.' })
        .mockResolvedValueOnce({ ...SAMPLE_MANAGED_COURSE, title: 'Updated Express Security' });

      renderWithAuth(
        <Routes>
          <Route path={ROUTES.MANAGE_COURSE_EDIT} element={<ManageCourseFormPage />} />
        </Routes>,
        {},
        [`/manage/courses/${SAMPLE_COURSE_ID}/edit`]
      );

      await waitFor(() => {
        expect(screen.getByDisplayValue('Express Security Patterns')).toBeTruthy();
      });
      expect(screen.getByLabelText('Category').value).toBe(SAMPLE_CAT_ID);

      fireEvent.change(screen.getByLabelText('Title'), {
        target: { value: 'Updated Express Security' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

      await waitFor(() => {
        expect(screen.getByText('Invalid update payload.')).toBeTruthy();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
      await waitFor(() => {
        expect(screen.getByText('Course changes saved successfully.')).toBeTruthy();
      });
      expect(updateSpy).toHaveBeenLastCalledWith(
        SAMPLE_COURSE_ID,
        expect.objectContaining({
          title: 'Updated Express Security',
          lessons: [
            expect.objectContaining({ _id: '65f000000000000000000201', title: 'Helmet and CORS', order: 1 }),
          ],
        })
      );
    });

    it('handles category loading, API error retry, and empty category list in ManageCourseFormPage', async () => {
      const catSpy = vi
        .spyOn(courseService, 'getCategories')
        .mockRejectedValueOnce({ status: 500, message: 'Failed to load categories.' })
        .mockResolvedValueOnce([]);

      renderWithAuth(
        <Routes>
          <Route path={ROUTES.MANAGE_COURSE_NEW} element={<ManageCourseFormPage />} />
        </Routes>,
        {},
        [ROUTES.MANAGE_COURSE_NEW]
      );

      expect(screen.getByRole('option', { name: 'Loading categories...' })).toBeTruthy();

      await waitFor(() => {
        expect(screen.getByText('Failed to load categories.')).toBeTruthy();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      await waitFor(() => {
        expect(screen.getByText(/No active categories found/i)).toBeTruthy();
      });
      expect(screen.getByLabelText('Category').disabled).toBe(true);
      expect(catSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('Role-based access and navigation', () => {
    it('blocks guests and students while allowing instructors and admins', async () => {
      // Guest redirected to login
      renderWithAuth(
        <Routes>
          <Route element={<ProtectedRoute allowedRoles={['instructor', 'admin']} />}>
            <Route path={ROUTES.MANAGE_COURSES} element={<div>Managed Workspace</div>} />
          </Route>
          <Route path={ROUTES.LOGIN} element={<div>Login Page</div>} />
        </Routes>,
        { isAuthenticated: false, user: null }
      );
      expect(screen.getByText('Login Page')).toBeTruthy();
      cleanup();

      // Student denied access and does not see Manage Courses in Sidebar
      renderWithAuth(
        <>
          <Sidebar isOpen onClose={vi.fn()} />
          <Routes>
            <Route element={<ProtectedRoute allowedRoles={['instructor', 'admin']} />}>
              <Route path={ROUTES.MANAGE_COURSES} element={<div>Managed Workspace</div>} />
            </Route>
          </Routes>
        </>,
        { user: { id: 's1', name: 'Student User', email: 's@example.com', role: 'student' } }
      );
      expect(screen.getByText('Access Denied')).toBeTruthy();
      expect(screen.queryByText('Manage Courses')).toBeNull();
      cleanup();

      // Instructor allowed and sees Manage Courses in Sidebar
      renderWithAuth(
        <>
          <Sidebar isOpen onClose={vi.fn()} />
          <Routes>
            <Route element={<ProtectedRoute allowedRoles={['instructor', 'admin']} />}>
              <Route path={ROUTES.MANAGE_COURSES} element={<div>Managed Workspace</div>} />
            </Route>
          </Routes>
        </>,
        { user: { id: 'i1', name: 'Inst User', email: 'i@example.com', role: 'instructor' } }
      );
      expect(screen.getByText('Managed Workspace')).toBeTruthy();
      expect(screen.getAllByText('Manage Courses').length).toBeGreaterThan(0);
      cleanup();

      // Admin allowed and sees both Manage Courses and Admin Dashboard
      renderWithAuth(
        <>
          <Sidebar isOpen onClose={vi.fn()} />
          <Routes>
            <Route element={<ProtectedRoute allowedRoles={['instructor', 'admin']} />}>
              <Route path={ROUTES.MANAGE_COURSES} element={<div>Admin Managed Workspace</div>} />
            </Route>
          </Routes>
        </>,
        { user: { id: 'a1', name: 'Admin User', email: 'a@example.com', role: 'admin' } }
      );
      expect(screen.getByText('Admin Managed Workspace')).toBeTruthy();
      expect(screen.getAllByText('Manage Courses').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Admin Dashboard').length).toBeGreaterThan(0);
    });
  });

  describe('LessonEditor reordering', () => {
    it('moves lessons Up and Down, re-indexes orders sequentially from 1, and enforces boundary disabled states', () => {
      const onChangeSpy = vi.fn();

      function ControlledLessonEditor() {
        const [lessons, setLessons] = useState([
          { _id: 'l1', title: 'Lesson A', durationMinutes: 10, order: 1, contentSummary: '' },
          { _id: 'l2', title: 'Lesson B', durationMinutes: 20, order: 2, contentSummary: '' },
          { _id: 'l3', title: 'Lesson C', durationMinutes: 30, order: 3, contentSummary: '' },
        ]);

        const handleChange = (next) => {
          onChangeSpy(next);
          setLessons(next);
        };

        return <LessonEditor lessons={lessons} onChange={handleChange} />;
      }

      render(<ControlledLessonEditor />);

      // Boundary checks: first cannot move Up, last cannot move Down
      expect(screen.getByRole('button', { name: 'Move lesson 1 up' }).disabled).toBe(true);
      expect(screen.getByRole('button', { name: 'Move lesson 1 down' }).disabled).toBe(false);
      expect(screen.getByRole('button', { name: 'Move lesson 2 up' }).disabled).toBe(false);
      expect(screen.getByRole('button', { name: 'Move lesson 2 down' }).disabled).toBe(false);
      expect(screen.getByRole('button', { name: 'Move lesson 3 up' }).disabled).toBe(false);
      expect(screen.getByRole('button', { name: 'Move lesson 3 down' }).disabled).toBe(true);

      // Move lesson 2 ("Lesson B") Up -> becomes Lesson 1
      fireEvent.click(screen.getByRole('button', { name: 'Move lesson 2 up' }));
      expect(onChangeSpy).toHaveBeenNthCalledWith(1, [
        expect.objectContaining({ _id: 'l2', title: 'Lesson B', order: 1 }),
        expect.objectContaining({ _id: 'l1', title: 'Lesson A', order: 2 }),
        expect.objectContaining({ _id: 'l3', title: 'Lesson C', order: 3 }),
      ]);
      expect(screen.getByLabelText('Lesson 1 Title').value).toBe('Lesson B');
      expect(screen.getByLabelText('Lesson 2 Title').value).toBe('Lesson A');

      // Move lesson 2 ("Lesson A") Down -> becomes Lesson 3
      fireEvent.click(screen.getByRole('button', { name: 'Move lesson 2 down' }));
      expect(onChangeSpy).toHaveBeenNthCalledWith(2, [
        expect.objectContaining({ _id: 'l2', title: 'Lesson B', order: 1 }),
        expect.objectContaining({ _id: 'l3', title: 'Lesson C', order: 2 }),
        expect.objectContaining({ _id: 'l1', title: 'Lesson A', order: 3 }),
      ]);
      expect(screen.getByLabelText('Lesson 2 Title').value).toBe('Lesson C');
      expect(screen.getByLabelText('Lesson 3 Title').value).toBe('Lesson A');
    });
  });

  describe('ManageCoursesPage filters, pagination & permitted update contract', () => {
    it('applies status filter and pagination navigation on ManageCoursesPage', async () => {
      const getManagedSpy = vi
        .spyOn(courseService, 'getManagedCourses')
        .mockResolvedValue({
          courses: [SAMPLE_MANAGED_COURSE],
          pagination: {
            page: 1,
            limit: 12,
            totalItems: 14,
            totalPages: 2,
            hasNextPage: true,
            hasPrevPage: false,
          },
        });

      renderWithAuth(<ManageCoursesPage />);

      await waitFor(() => {
        expect(screen.getByText('Express Security Patterns')).toBeTruthy();
      });

      fireEvent.change(screen.getByLabelText('Publication status'), {
        target: { value: 'false' },
      });

      await waitFor(() => {
        expect(getManagedSpy).toHaveBeenCalledWith(
          expect.objectContaining({ isPublished: 'false', page: 1 }),
          expect.any(AbortSignal)
        );
      });

      fireEvent.click(screen.getByRole('button', { name: 'Next' }));

      await waitFor(() => {
        expect(getManagedSpy).toHaveBeenCalledWith(
          expect.objectContaining({ isPublished: 'false', page: 2 }),
          expect.any(AbortSignal)
        );
      });
    });

    it('sends only permitted fields on ManageCourseFormPage update', async () => {
      vi.spyOn(courseService, 'getCategories').mockResolvedValue([
        {
          _id: SAMPLE_CAT_ID,
          id: SAMPLE_CAT_ID,
          name: 'Backend Engineering',
          slug: 'backend-engineering',
          publishedCourseCount: 1,
        },
      ]);
      vi.spyOn(courseService, 'getManagedCourseById').mockResolvedValue(
        SAMPLE_MANAGED_COURSE
      );
      const updateSpy = vi
        .spyOn(courseService, 'updateCourse')
        .mockResolvedValue(SAMPLE_MANAGED_COURSE);

      renderWithAuth(
        <Routes>
          <Route
            path={ROUTES.MANAGE_COURSE_EDIT}
            element={<ManageCourseFormPage />}
          />
        </Routes>,
        {},
        [`/manage/courses/${SAMPLE_COURSE_ID}/edit`]
      );

      await waitFor(() => {
        expect(screen.getByDisplayValue('Express Security Patterns')).toBeTruthy();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

      await waitFor(() => {
        expect(updateSpy).toHaveBeenCalledTimes(1);
      });

      const submittedPayload = updateSpy.mock.calls[0][1];
      expect(Object.keys(submittedPayload).sort()).toEqual([
        'category',
        'description',
        'durationHours',
        'lessons',
        'level',
        'tags',
        'title',
      ]);
      expect(submittedPayload).not.toHaveProperty('isPublished');
      expect(submittedPayload).not.toHaveProperty('instructor');
      expect(submittedPayload).not.toHaveProperty('rating');
    });
  });
});
