import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { useAuth } from '../hooks/useAuth';
import { courseService } from '../services/courseService';
import { enrollmentService } from '../services/enrollmentService';
import { progressService } from '../services/progressService';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { CheckCircleIcon, ClockIcon, StarIcon } from '../components/common/Icons';
import { Loader } from '../components/common/Loader';

const CATEGORY_BAND_STYLES = {
  'web-dev': 'bg-brand-700',
  'web-development': 'bg-brand-700',
  'data-science': 'bg-tealMuted-700',
  'cloud-devops': 'bg-slate-700',
  'ui-ux': 'bg-sage-700',
};

export function CourseDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, isLoading: isAuthLoading, user } = useAuth();
  const isStudent = isAuthenticated && user?.role === 'student';
  const isStaff =
    isAuthenticated && (user?.role === 'instructor' || user?.role === 'admin');

  const [course, setCourse] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState(null);
  const [retryToken, setRetryToken] = useState(0);

  const [enrollment, setEnrollment] = useState(null);
  const [isCheckingEnrollment, setIsCheckingEnrollment] = useState(false);
  const [isEnrolling, setIsEnrolling] = useState(false);
  const [enrollSuccess, setEnrollSuccess] = useState(null);
  const [enrollError, setEnrollError] = useState(null);

  const [progress, setProgress] = useState(null);
  const [isProgressLoading, setIsProgressLoading] = useState(false);
  const [progressError, setProgressError] = useState(null);
  const [progressRetryToken, setProgressRetryToken] = useState(0);
  const [pendingLessonIds, setPendingLessonIds] = useState({});
  const [lessonActionMessage, setLessonActionMessage] = useState(null);
  const [lessonActionError, setLessonActionError] = useState(null);

  const requestSeqRef = useRef(0);
  const enrollSeqRef = useRef(0);
  const progressSeqRef = useRef(0);
  const enrollLockRef = useRef(false);
  const pendingLessonsLockRef = useRef(new Set());

  const fetchCourse = useCallback(async (signal) => {
    const seq = ++requestSeqRef.current;
    setCourse(null);
    setIsLoading(true);
    setNotFound(false);
    setError(null);

    try {
      const fetched = await courseService.getPublishedCourseById(id, signal);
      if (seq === requestSeqRef.current) {
        if (!fetched) {
          setNotFound(true);
        } else {
          setCourse(fetched);
        }
      }
    } catch (err) {
      if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
        return;
      }
      if (seq === requestSeqRef.current) {
        if (err?.status === 404 || err?.status === 400) {
          setNotFound(true);
        } else {
          setError(
            err?.message || 'Unable to load course details right now.'
          );
        }
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, [id, retryToken]);

  useEffect(() => {
    const controller = new AbortController();
    fetchCourse(controller.signal);
    return () => controller.abort();
  }, [fetchCourse]);

  useEffect(() => {
    const seq = ++enrollSeqRef.current;
    setEnrollment(null);
    setEnrollSuccess(null);
    setEnrollError(null);

    if (isAuthLoading || !isStudent || !course?.id) {
      setIsCheckingEnrollment(false);
      return undefined;
    }

    const controller = new AbortController();
    setIsCheckingEnrollment(true);

    enrollmentService
      .findEnrollmentForCourse(course.id, controller.signal)
      .then((existing) => {
        if (seq === enrollSeqRef.current) {
          setEnrollment(existing);
        }
      })
      .catch((err) => {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
          return;
        }
        if (seq === enrollSeqRef.current && err?.status !== 401) {
          setEnrollment(null);
        }
      })
      .finally(() => {
        if (seq === enrollSeqRef.current) {
          setIsCheckingEnrollment(false);
        }
      });

    return () => controller.abort();
  }, [course?.id, isAuthLoading, isStudent]);

  useEffect(() => {
    const seq = ++progressSeqRef.current;
    setProgress(null);
    setProgressError(null);
    setLessonActionMessage(null);
    setLessonActionError(null);
    setPendingLessonIds({});
    pendingLessonsLockRef.current.clear();

    if (isAuthLoading || !isStudent || !course?.id || !enrollment) {
      setIsProgressLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    setIsProgressLoading(true);

    progressService
      .getCourseProgress(course.id, controller.signal)
      .then((loaded) => {
        if (seq === progressSeqRef.current) {
          setProgress(loaded);
        }
      })
      .catch((err) => {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
          return;
        }
        if (seq === progressSeqRef.current) {
          setProgress(null);
          if (err?.status === 401) {
            setProgressError(
              'Your session has expired. Please sign in again to view course progress.'
            );
          } else if (err?.status === 403) {
            setProgressError(
              'Only student accounts can access course progress.'
            );
          } else if (err?.status === 404) {
            setProgressError(
              err?.message || 'Course progress is currently unavailable.'
            );
          } else {
            setProgressError(
              err?.message || 'Unable to load course progress right now.'
            );
          }
        }
      })
      .finally(() => {
        if (seq === progressSeqRef.current) {
          setIsProgressLoading(false);
        }
      });

    return () => controller.abort();
  }, [course?.id, enrollment?.id, isAuthLoading, isStudent, progressRetryToken]);

  const handleGuestEnroll = () => {
    navigate(ROUTES.LOGIN, { state: { from: location } });
  };

  const handleEnroll = async () => {
    if (!course?.id || enrollLockRef.current || isEnrolling) return;
    enrollLockRef.current = true;
    setIsEnrolling(true);
    setEnrollError(null);
    setEnrollSuccess(null);

    try {
      const created = await enrollmentService.enrollInCourse(course.id);
      setEnrollment(
        created || { id: 'enrolled', courseId: course.id, status: 'active' }
      );
      setEnrollSuccess('You are now enrolled in this course!');
    } catch (err) {
      const code = err?.data?.code;
      if (err?.status === 409 || code === 'ALREADY_ENROLLED') {
        setEnrollment({ id: 'existing', courseId: course.id, status: 'active' });
        setEnrollSuccess('You are already enrolled in this course.');
      } else if (err?.status === 401) {
        setEnrollError('Your session has expired. Please sign in again to enroll.');
      } else if (err?.status === 403) {
        setEnrollError(
          code === 'CSRF_TOKEN_INVALID'
            ? 'Security verification failed (CSRF token invalid). Please refresh and try again.'
            : 'Only student accounts can enroll in courses.'
        );
      } else if (err?.status === 404 || code === 'COURSE_NOT_FOUND') {
        setEnrollError('This course is no longer available for enrollment.');
      } else {
        setEnrollError(
          err?.message || 'Unable to complete enrollment right now. Please try again.'
        );
      }
    } finally {
      enrollLockRef.current = false;
      setIsEnrolling(false);
    }
  };

  const handleCompleteLesson = async (lessonId) => {
    if (!course?.id || !lessonId || !isStudent || !enrollment) return;
    if (enrollment.status === 'dropped') return;

    const key = String(lessonId);
    if (pendingLessonsLockRef.current.has(key)) return;

    pendingLessonsLockRef.current.add(key);
    setPendingLessonIds((prev) => ({ ...prev, [key]: true }));
    setLessonActionError(null);
    setLessonActionMessage(null);

    try {
      const result = await progressService.completeLesson(course.id, key);
      if (result.progress) {
        setProgress(result.progress);
        if (result.progress.enrollment) {
          setEnrollment((prev) =>
            prev
              ? {
                  ...prev,
                  ...result.progress.enrollment,
                }
              : result.progress.enrollment
          );
        }
      }
      setLessonActionMessage(
        result.alreadyCompleted
          ? 'Lesson was already marked as completed.'
          : 'Lesson marked as completed.'
      );
    } catch (err) {
      const code = err?.data?.code;
      if (err?.status === 401) {
        setLessonActionError(
          'Your session has expired. Please sign in again to update progress.'
        );
      } else if (err?.status === 403) {
        setLessonActionError(
          code === 'CSRF_TOKEN_INVALID'
            ? 'Security verification failed (CSRF token invalid). Please refresh and try again.'
            : 'Only student accounts can mark lessons as completed.'
        );
      } else if (err?.status === 409 || code === 'ENROLLMENT_DROPPED') {
        setEnrollment((prev) => (prev ? { ...prev, status: 'dropped' } : prev));
        setLessonActionError(
          'This enrollment is dropped and cannot record new lesson completions.'
        );
      } else if (err?.status === 404) {
        setLessonActionError(
          err?.message || 'Course, enrollment, or lesson was not found.'
        );
      } else {
        setLessonActionError(
          err?.message ||
            'Unable to mark this lesson as completed right now. Please try again.'
        );
      }
    } finally {
      pendingLessonsLockRef.current.delete(key);
      setPendingLessonIds((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  if (isLoading) {
    return (
      <div className="container-app py-16">
        <Loader label="Loading course details..." />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="container-app py-16">
        <EmptyState
          title="Course not found"
          description="This course does not exist or is not currently published."
          action={
            <Link to={ROUTES.COURSES}>
              <Button variant="primary" size="sm">
                Back to Courses
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="container-app py-16">
        <ErrorState
          message={error || 'Unable to load course details.'}
          onRetry={() => setRetryToken((prev) => prev + 1)}
        />
      </div>
    );
  }

  const bandClass = CATEGORY_BAND_STYLES[course.categorySlug] || 'bg-brand-700';
  const canTrackLessons = Boolean(isStudent && enrollment);
  const isDroppedEnrollment = enrollment?.status === 'dropped';
  const completedLessonSet = new Set(
    Array.isArray(progress?.completedLessonIds) ? progress.completedLessonIds : []
  );

  return (
    <div className="container-app py-10">
      <div className="mb-4 text-xs text-slate-500">
        <Link to={ROUTES.COURSES} className="hover:text-brand-600">
          Courses
        </Link>{' '}
        / <span className="text-slate-700">{course.title}</span>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className={`rounded-2xl ${bandClass} p-6 text-white shadow-card sm:p-8`}>
            <Badge variant="neutral" className="border-white/20 bg-white/20 text-white">
              {course.category} &bull; {course.level}
            </Badge>
            <h1 className="mt-4 text-2xl font-bold text-white sm:text-3xl">
              {course.title}
            </h1>
            <p className="mt-3 text-sm text-white/90 sm:text-base">
              {course.description}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-5 text-xs sm:text-sm">
              <span>
                Instructor: <strong>{course.instructor}</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <StarIcon className="h-4 w-4 text-amber-300" />
                {course.rating} ({course.reviewCount} reviews)
              </span>
              <span className="inline-flex items-center gap-1">
                <ClockIcon className="h-4 w-4" />
                {course.durationHours}h total
              </span>
            </div>
          </div>

          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-ink">Course Syllabus</h2>
              {canTrackLessons && progress && (
                <span className="text-xs font-medium text-slate-600">
                  {progress.uniqueCompletedLessons} / {progress.totalLessonsSnapshot} completed ({progress.progressPercentage}%)
                </span>
              )}
            </div>

            {lessonActionMessage && (
              <p
                role="status"
                className="mt-3 rounded-xl border border-sage-200 bg-sage-50/70 px-3 py-2 text-xs text-sage-800"
              >
                {lessonActionMessage}
              </p>
            )}
            {lessonActionError && (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {lessonActionError}
              </p>
            )}

            {course.lessons.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No lessons have been listed for this course yet.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-stone-100">
                {course.lessons.map((lesson, idx) => {
                  const lessonKey = String(lesson.id);
                  const isLessonCompleted = completedLessonSet.has(lessonKey);
                  const isLessonPending = Boolean(pendingLessonIds[lessonKey]);

                  return (
                    <li
                      key={lesson.id}
                      className="flex flex-wrap items-start justify-between gap-4 py-3 text-sm"
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                            isLessonCompleted
                              ? 'bg-sage-100 text-sage-800'
                              : 'bg-brand-50 text-brand-700'
                          }`}
                        >
                          {lesson.order || idx + 1}
                        </span>
                        <div>
                          <span className="font-medium text-slate-800">
                            {lesson.title}
                          </span>
                          {lesson.contentSummary && (
                            <p className="mt-0.5 text-xs text-slate-500">
                              {lesson.contentSummary}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {lesson.duration && (
                          <span className="shrink-0 text-xs text-slate-500">
                            {lesson.duration}
                          </span>
                        )}
                        {canTrackLessons && !isProgressLoading && !progressError && (
                          isLessonCompleted ? (
                            <Badge variant="success">
                              <CheckCircleIcon className="mr-1 h-3.5 w-3.5" />
                              Completed
                            </Badge>
                          ) : !isDroppedEnrollment ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={isLessonPending}
                              aria-label={`Mark ${lesson.title} as completed`}
                              onClick={() => handleCompleteLesson(lesson.id)}
                            >
                              {isLessonPending ? 'Completing...' : 'Mark Complete'}
                            </Button>
                          ) : null
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Course Overview
            </p>
            <p className="mt-2 text-2xl font-bold text-ink">
              {course.totalLessons} Lessons
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Self-paced &bull; Progress tracked per unique lesson
            </p>

            <div className="mt-5 space-y-2 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <CheckCircleIcon className="h-4 w-4 text-sage-600" />
                <span>Skill Level: {course.level}</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircleIcon className="h-4 w-4 text-sage-600" />
                <span>Estimated Duration: {course.durationHours} hours</span>
              </div>
            </div>

            <div className="mt-6 space-y-3">
              {isAuthLoading || (isStudent && isCheckingEnrollment) ? (
                <p className="rounded-xl border border-stone-200/80 bg-surfaceMuted/60 px-3 py-2.5 text-center text-xs font-medium text-slate-500">
                  Checking enrollment status...
                </p>
              ) : !isAuthenticated ? (
                <div className="space-y-2">
                  <Button className="w-full" onClick={handleGuestEnroll}>
                    Sign in to Enroll
                  </Button>
                  <p className="text-center text-xs text-slate-500">
                    Sign in with a student account to enroll in this course.
                  </p>
                </div>
              ) : isStaff ? (
                <p className="rounded-xl border border-stone-200/80 bg-surfaceMuted/60 px-3 py-2.5 text-center text-xs text-slate-600">
                  Enrollment is available for student accounts.
                </p>
              ) : enrollment ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-center gap-2 rounded-xl border border-sage-200 bg-sage-50 px-3 py-2 text-xs font-semibold text-sage-800">
                    <CheckCircleIcon className="h-4 w-4 text-sage-700" />
                    <span>
                      {enrollment.status === 'completed'
                        ? 'Enrolled (Completed)'
                        : enrollment.status === 'dropped'
                        ? 'Enrollment Dropped'
                        : 'Enrolled'}
                    </span>
                  </div>
                  {isProgressLoading ? (
                    <p className="rounded-xl border border-stone-200/80 bg-surfaceMuted/60 px-3 py-2 text-center text-xs text-slate-500">
                      Loading course progress...
                    </p>
                  ) : progressError ? (
                    <div
                      role="alert"
                      className="space-y-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
                    >
                      <p>{progressError}</p>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setProgressRetryToken((prev) => prev + 1)}
                      >
                        Retry Progress
                      </Button>
                    </div>
                  ) : progress ? (
                    <div className="rounded-xl border border-stone-200/80 bg-surfaceMuted/50 p-3">
                      <div className="flex items-center justify-between text-xs font-semibold text-ink">
                        <span>Course Progress</span>
                        <span>{progress.progressPercentage}%</span>
                      </div>
                      <div
                        role="progressbar"
                        aria-label="Course completion progress"
                        aria-valuenow={progress.progressPercentage}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="mt-2 h-2 w-full overflow-hidden rounded-full bg-stone-200"
                      >
                        <div
                          className="h-full rounded-full bg-sage-600 transition-all duration-300"
                          style={{ width: `${progress.progressPercentage}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600">
                        {progress.uniqueCompletedLessons} of {progress.totalLessonsSnapshot} lessons completed
                      </p>
                    </div>
                  ) : null}
                  {enrollSuccess && (
                    <p
                      role="status"
                      className="rounded-xl border border-sage-200 bg-sage-50/70 px-3 py-2 text-xs text-sage-800"
                    >
                      {enrollSuccess}
                    </p>
                  )}
                  <Link to={ROUTES.MY_COURSES} className="block">
                    <Button variant="primary" className="w-full">
                      Go to My Courses
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-2">
                  <Button
                    className="w-full"
                    disabled={isEnrolling}
                    onClick={handleEnroll}
                  >
                    {isEnrolling ? 'Enrolling...' : 'Enroll Now'}
                  </Button>
                  {enrollError && (
                    <p
                      role="alert"
                      className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                    >
                      {enrollError}
                    </p>
                  )}
                </div>
              )}
            </div>
          </Card>

          {course.tags.length > 0 && (
            <Card>
              <h3 className="text-sm font-semibold text-ink">Course Tags</h3>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {course.tags.map((tag) => (
                  <Badge key={tag}>{tag}</Badge>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
