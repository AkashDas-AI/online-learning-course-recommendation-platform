import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ROUTES, getCourseDetailsPath, getManageCourseEditPath } from '../constants/routes';
import { courseService } from '../services/courseService';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { Loader } from '../components/common/Loader';
import { Modal } from '../components/common/Modal';
import { LessonEditor } from '../components/courses/LessonEditor';

const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

const INITIAL_FORM = {
  title: '',
  description: '',
  category: '',
  level: 'Beginner',
  durationHours: '',
  tagsText: '',
  lessons: [],
};

const validateCourseForm = (form) => {
  const errors = {};
  const lessonErrors = {};

  const title = form.title.trim();
  if (!title) {
    errors.title = 'Course title is required.';
  } else if (title.length < 3 || title.length > 150) {
    errors.title = 'Course title must be between 3 and 150 characters.';
  }

  const description = form.description.trim();
  if (!description) {
    errors.description = 'Course description is required.';
  } else if (description.length < 10 || description.length > 2000) {
    errors.description = 'Course description must be between 10 and 2000 characters.';
  }

  const category = form.category.trim();
  if (!category) {
    errors.category = 'Please select a category.';
  } else if (!OBJECT_ID_REGEX.test(category)) {
    errors.category = 'Please select a valid category.';
  }

  if (!LEVELS.includes(form.level)) {
    errors.level = 'Please select a valid skill level.';
  }

  const durationNum = Number(form.durationHours);
  if (form.durationHours === '' || form.durationHours === null) {
    errors.durationHours = 'Course duration in hours is required.';
  } else if (Number.isNaN(durationNum) || durationNum < 0 || durationNum > 1000) {
    errors.durationHours = 'Duration must be a number between 0 and 1000.';
  }

  const parsedTags = form.tagsText
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);
  if (parsedTags.length > 20) {
    errors.tags = 'A course can have at most 20 tags.';
  } else if (parsedTags.some((tag) => tag.length > 40)) {
    errors.tags = 'Each tag cannot exceed 40 characters.';
  }

  if (form.lessons.length > 100) {
    errors.lessons = 'A course cannot exceed 100 lessons.';
  }

  form.lessons.forEach((lesson, index) => {
    const itemErrors = {};
    const lTitle = String(lesson.title || '').trim();
    if (!lTitle) {
      itemErrors.title = 'Lesson title is required.';
    } else if (lTitle.length > 150) {
      itemErrors.title = 'Lesson title cannot exceed 150 characters.';
    }

    const mins = Number(lesson.durationMinutes);
    if (!Number.isInteger(mins) || mins < 1 || mins > 1000) {
      itemErrors.durationMinutes = 'Duration must be an integer between 1 and 1000.';
    }

    const summary = String(lesson.contentSummary || '').trim();
    if (summary.length > 500) {
      itemErrors.contentSummary = 'Summary cannot exceed 500 characters.';
    }

    if (Object.keys(itemErrors).length > 0) {
      lessonErrors[index] = itemErrors;
    }
  });

  if (Object.keys(lessonErrors).length > 0) {
    errors.lessonItems = lessonErrors;
  }

  return { errors, parsedTags, durationNum };
};

export function ManageCourseFormPage() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState(INITIAL_FORM);
  const [courseMeta, setCourseMeta] = useState(null);
  const [isLoading, setIsLoading] = useState(isEditMode);
  const [notFound, setNotFound] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [retryToken, setRetryToken] = useState(0);

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(
    location.state?.successMessage || null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isUnpublishConfirmOpen, setIsUnpublishConfirmOpen] = useState(false);

  const [categories, setCategories] = useState([]);
  const [isCategoriesLoading, setIsCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState(null);
  const [categoriesRetryToken, setCategoriesRetryToken] = useState(0);

  const requestSeqRef = useRef(0);
  const categoriesSeqRef = useRef(0);
  const submitLockRef = useRef(false);

  useEffect(() => {
    const seq = ++categoriesSeqRef.current;
    const controller = new AbortController();
    setIsCategoriesLoading(true);
    setCategoriesError(null);

    courseService
      .getCategories({ signal: controller.signal })
      .then((loaded) => {
        if (seq === categoriesSeqRef.current) {
          setCategories(loaded);
        }
      })
      .catch((err) => {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
          return;
        }
        if (seq === categoriesSeqRef.current) {
          setCategories([]);
          setCategoriesError(
            err?.message || 'Unable to load categories right now.'
          );
        }
      })
      .finally(() => {
        if (seq === categoriesSeqRef.current) {
          setIsCategoriesLoading(false);
        }
      });

    return () => controller.abort();
  }, [categoriesRetryToken]);

  const applyLoadedCourse = (loaded) => {
    setCourseMeta(loaded);
    setForm({
      title: loaded.title || '',
      description: loaded.description || '',
      category: loaded.categoryId || '',
      level: loaded.level || 'Beginner',
      durationHours:
        loaded.durationHours !== undefined && loaded.durationHours !== null
          ? String(loaded.durationHours)
          : '',
      tagsText: Array.isArray(loaded.tags) ? loaded.tags.join(', ') : '',
      lessons: Array.isArray(loaded.lessons)
        ? loaded.lessons.map((lesson, idx) => ({
            _id: lesson._id,
            title: lesson.title || '',
            durationMinutes: lesson.durationMinutes ?? 15,
            order: idx + 1,
            contentSummary: lesson.contentSummary || '',
          }))
        : [],
    });
  };

  const fetchManagedCourse = useCallback(
    async (signal) => {
      if (!isEditMode) {
        setCourseMeta(null);
        setForm(INITIAL_FORM);
        setIsLoading(false);
        setNotFound(false);
        setForbidden(false);
        setLoadError(null);
        return;
      }

      const seq = ++requestSeqRef.current;
      setCourseMeta(null);
      setForm(INITIAL_FORM);
      setIsLoading(true);
      setNotFound(false);
      setForbidden(false);
      setLoadError(null);
      setFieldErrors({});
      setSubmitError(null);

      try {
        const loaded = await courseService.getManagedCourseById(id, signal);
        if (seq === requestSeqRef.current) {
          if (!loaded) {
            setNotFound(true);
          } else {
            applyLoadedCourse(loaded);
          }
        }
      } catch (err) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
          return;
        }
        if (seq === requestSeqRef.current) {
          if (err?.status === 403) {
            setForbidden(true);
          } else if (err?.status === 404 || err?.status === 400) {
            setNotFound(true);
          } else {
            setLoadError(
              err?.message || 'Unable to load course for editing right now.'
            );
          }
        }
      } finally {
        if (seq === requestSeqRef.current) {
          setIsLoading(false);
        }
      }
    },
    [id, isEditMode, retryToken]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchManagedCourse(controller.signal);
    return () => controller.abort();
  }, [fetchManagedCourse]);

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitLockRef.current || isSubmitting) return;

    setSubmitError(null);
    setSuccessMessage(null);

    const { errors, parsedTags, durationNum } = validateCourseForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    submitLockRef.current = true;
    setIsSubmitting(true);

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category.trim(),
      level: form.level,
      durationHours: durationNum,
      tags: parsedTags,
      lessons: form.lessons.map((lesson, idx) => ({
        ...(lesson._id ? { _id: lesson._id } : {}),
        title: String(lesson.title || '').trim(),
        durationMinutes: Number(lesson.durationMinutes),
        order: idx + 1,
        contentSummary: String(lesson.contentSummary || '').trim(),
      })),
    };

    try {
      if (isEditMode) {
        const updated = await courseService.updateCourse(id, payload);
        if (updated) {
          applyLoadedCourse(updated);
        }
        setSuccessMessage('Course changes saved successfully.');
      } else {
        const created = await courseService.createCourse(payload);
        if (created?.id) {
          navigate(getManageCourseEditPath(created.id), {
            replace: true,
            state: {
              successMessage:
                'Course created as an unpublished draft. Publish when ready.',
            },
          });
        } else {
          navigate(ROUTES.MANAGE_COURSES, { replace: true });
        }
      }
    } catch (err) {
      const apiFieldErrors = {};
      if (Array.isArray(err?.data?.errors)) {
        err.data.errors.forEach((item) => {
          const key = item.field || item.path;
          if (key && !apiFieldErrors[key]) {
            apiFieldErrors[key] = item.message || item.msg;
          }
        });
      }
      if (Object.keys(apiFieldErrors).length > 0) {
        setFieldErrors(apiFieldErrors);
      }
      setSubmitError(
        err?.message || 'Unable to save course. Please check your input.'
      );
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handlePublish = async () => {
    if (!isEditMode || isPublishing) return;
    setSubmitError(null);
    setSuccessMessage(null);
    setIsPublishing(true);
    try {
      const updated = await courseService.publishCourse(id);
      if (updated) {
        setCourseMeta((prev) => ({ ...prev, ...updated, isPublished: true }));
      }
      setSuccessMessage('Course published to the public catalog.');
    } catch (err) {
      setSubmitError(err?.message || 'Unable to publish course.');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleUnpublish = async () => {
    if (!isEditMode || isPublishing) return;
    setSubmitError(null);
    setSuccessMessage(null);
    setIsPublishing(true);
    try {
      const updated = await courseService.unpublishCourse(id);
      if (updated) {
        setCourseMeta((prev) => ({ ...prev, ...updated, isPublished: false }));
      }
      setIsUnpublishConfirmOpen(false);
      setSuccessMessage('Course unpublished and removed from public browsing.');
    } catch (err) {
      setIsUnpublishConfirmOpen(false);
      setSubmitError(err?.message || 'Unable to unpublish course.');
    } finally {
      setIsPublishing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-12">
        <Loader label="Loading course details..." />
      </div>
    );
  }

  if (forbidden) {
    return (
      <EmptyState
        title="Permission denied"
        description="You do not have permission to manage this course."
        action={
          <Link to={ROUTES.MANAGE_COURSES}>
            <Button size="sm">Back to Course Management</Button>
          </Link>
        }
      />
    );
  }

  if (notFound) {
    return (
      <EmptyState
        title="Course not found"
        description="This course could not be found in your management workspace."
        action={
          <Link to={ROUTES.MANAGE_COURSES}>
            <Button size="sm">Back to Course Management</Button>
          </Link>
        }
      />
    );
  }

  if (loadError) {
    return (
      <ErrorState
        message={loadError}
        onRetry={() => setRetryToken((prev) => prev + 1)}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            to={ROUTES.MANAGE_COURSES}
            className="text-xs font-medium text-brand-700 hover:text-brand-800"
          >
            &larr; Back to Course Management
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-ink">
              {isEditMode ? 'Edit Course' : 'Create New Course'}
            </h1>
            {isEditMode && courseMeta && (
              <Badge variant={courseMeta.isPublished ? 'success' : 'warning'}>
                {courseMeta.isPublished ? 'Published' : 'Draft'}
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {isEditMode
              ? 'Update course metadata, manage lessons, and control publication status.'
              : 'New courses start as unpublished drafts until you explicitly publish them.'}
          </p>
        </div>

        {isEditMode && courseMeta && (
          <div className="flex flex-wrap items-center gap-2">
            {courseMeta.isPublished && (
              <Link to={getCourseDetailsPath(id)}>
                <Button variant="outline" size="sm">
                  View Public Page
                </Button>
              </Link>
            )}
            {courseMeta.isPublished ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPublishing || isSubmitting}
                onClick={() => setIsUnpublishConfirmOpen(true)}
              >
                Unpublish
              </Button>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isPublishing || isSubmitting}
                onClick={handlePublish}
              >
                {isPublishing ? 'Publishing...' : 'Publish Course'}
              </Button>
            )}
          </div>
        )}
      </div>

      {successMessage && (
        <div
          role="status"
          className="rounded-xl border border-sage-200 bg-sage-50 px-4 py-3 text-sm text-sage-800"
        >
          {successMessage}
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {submitError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-ink">Course Details</h2>
            {isEditMode && courseMeta?.instructor && (
              <span className="text-xs text-slate-500">
                Owner: <strong className="text-slate-700">{courseMeta.instructor}</strong>
              </span>
            )}
          </div>

          <div>
            <label
              htmlFor="course-title"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Title
            </label>
            <input
              id="course-title"
              type="text"
              value={form.title}
              disabled={isSubmitting}
              onChange={(e) => handleFieldChange('title', e.target.value)}
              placeholder="e.g., Full-Stack MERN Architecture"
              className="w-full rounded-xl border border-stone-300 bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.title}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="course-description"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Description
            </label>
            <textarea
              id="course-description"
              rows={4}
              value={form.description}
              disabled={isSubmitting}
              onChange={(e) => handleFieldChange('description', e.target.value)}
              placeholder="Describe what learners will build and master in this course..."
              className="w-full rounded-xl border border-stone-300 bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.description}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="course-category"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Category
              </label>
              <select
                id="course-category"
                value={form.category}
                disabled={
                  isSubmitting || isCategoriesLoading || categories.length === 0
                }
                onChange={(e) => handleFieldChange('category', e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:bg-surfaceMuted/70"
              >
                <option value="">
                  {isCategoriesLoading
                    ? 'Loading categories...'
                    : categories.length === 0
                      ? 'No categories available'
                      : 'Select a category'}
                </option>
                {categories.map((cat) => (
                  <option key={cat._id} value={cat._id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              {categoriesError && (
                <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-red-600">
                  <span>{categoriesError}</span>
                  <button
                    type="button"
                    onClick={() => setCategoriesRetryToken((prev) => prev + 1)}
                    className="font-semibold underline hover:text-red-800"
                  >
                    Retry
                  </button>
                </div>
              )}
              {!isCategoriesLoading &&
                !categoriesError &&
                categories.length === 0 && (
                  <p className="mt-1 text-xs text-amber-700">
                    No active categories found. Seed or activate categories first.
                  </p>
                )}
              {fieldErrors.category && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.category}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="course-level"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Skill Level
              </label>
              <select
                id="course-level"
                value={form.level}
                disabled={isSubmitting}
                onChange={(e) => handleFieldChange('level', e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              >
                {LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
              {fieldErrors.level && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.level}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="course-duration"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Duration (hours)
              </label>
              <input
                id="course-duration"
                type="number"
                min={0}
                max={1000}
                step="0.5"
                value={form.durationHours}
                disabled={isSubmitting}
                onChange={(e) => handleFieldChange('durationHours', e.target.value)}
                placeholder="e.g., 12"
                className="w-full rounded-xl border border-stone-300 bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
              {fieldErrors.durationHours && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.durationHours}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="course-tags"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Tags (comma-separated)
            </label>
            <input
              id="course-tags"
              type="text"
              value={form.tagsText}
              disabled={isSubmitting}
              onChange={(e) => handleFieldChange('tagsText', e.target.value)}
              placeholder="e.g., react, nodejs, mongodb"
              className="w-full rounded-xl border border-stone-300 bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
            {fieldErrors.tags && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.tags}</p>
            )}
          </div>
        </Card>

        <Card>
          <LessonEditor
            lessons={form.lessons}
            disabled={isSubmitting}
            errors={fieldErrors.lessonItems || {}}
            onChange={(nextLessons) =>
              setForm((prev) => ({ ...prev, lessons: nextLessons }))
            }
          />
          {fieldErrors.lessons && (
            <p className="mt-2 text-xs text-red-600">{fieldErrors.lessons}</p>
          )}
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Link to={ROUTES.MANAGE_COURSES}>
            <Button type="button" variant="outline" disabled={isSubmitting}>
              Cancel
            </Button>
          </Link>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {isSubmitting
              ? isEditMode
                ? 'Saving Changes...'
                : 'Creating Course...'
              : isEditMode
                ? 'Save Changes'
                : 'Create Course'}
          </Button>
        </div>
      </form>

      <Modal
        isOpen={isUnpublishConfirmOpen}
        onClose={() => !isPublishing && setIsUnpublishConfirmOpen(false)}
        title="Unpublish Course"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPublishing}
              onClick={() => setIsUnpublishConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={isPublishing}
              onClick={handleUnpublish}
            >
              {isPublishing ? 'Unpublishing...' : 'Confirm Unpublish'}
            </Button>
          </>
        }
      >
        <p>
          Unpublishing <strong>{courseMeta?.title}</strong> will remove it from
          the public course catalog until you publish it again.
        </p>
      </Modal>
    </div>
  );
}
