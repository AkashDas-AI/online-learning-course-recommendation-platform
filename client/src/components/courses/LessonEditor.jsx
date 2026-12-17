import { Button } from '../common/Button';

const reindexLessons = (items) =>
  items.map((lesson, idx) => ({
    ...lesson,
    order: idx + 1,
  }));

export function LessonEditor({ lessons = [], onChange, errors = {}, disabled = false }) {
  const handleAddLesson = () => {
    const next = [
      ...lessons,
      {
        title: '',
        durationMinutes: 15,
        order: lessons.length + 1,
        contentSummary: '',
      },
    ];
    onChange(next);
  };

  const handleRemoveLesson = (index) => {
    const next = lessons.filter((_, idx) => idx !== index);
    onChange(reindexLessons(next));
  };

  const handleMoveLesson = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= lessons.length) return;
    const next = [...lessons];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    onChange(reindexLessons(next));
  };

  const handleFieldChange = (index, field, value) => {
    const next = lessons.map((lesson, idx) =>
      idx === index ? { ...lesson, [field]: value } : lesson
    );
    onChange(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-ink">
            Lessons ({lessons.length})
          </h2>
          <p className="text-xs text-slate-500">
            At least one lesson is required before publishing. Order updates automatically.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || lessons.length >= 100}
          onClick={handleAddLesson}
        >
          + Add Lesson
        </Button>
      </div>

      {lessons.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-surfaceMuted/40 p-6 text-center text-sm text-slate-600">
          No lessons added yet. Add lessons now or save as a draft first.
        </div>
      ) : (
        <div className="space-y-3">
          {lessons.map((lesson, index) => {
            const lessonError = errors[index] || {};
            const titleId = `lesson-title-${index}`;
            const durationId = `lesson-duration-${index}`;
            const summaryId = `lesson-summary-${index}`;

            return (
              <div
                key={lesson._id || `new-lesson-${index}`}
                className="rounded-xl border border-stone-200/80 bg-surfaceMuted/35 p-4"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-brand-700">
                    Lesson {index + 1}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={disabled || index === 0}
                      onClick={() => handleMoveLesson(index, -1)}
                      aria-label={`Move lesson ${index + 1} up`}
                    >
                      Up
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={disabled || index === lessons.length - 1}
                      onClick={() => handleMoveLesson(index, 1)}
                      aria-label={`Move lesson ${index + 1} down`}
                    >
                      Down
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={disabled}
                      onClick={() => handleRemoveLesson(index)}
                      aria-label={`Remove lesson ${index + 1}`}
                      className="text-red-700 hover:bg-red-50 hover:text-red-800"
                    >
                      Remove
                    </Button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="sm:col-span-3">
                    <label
                      htmlFor={titleId}
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      Lesson {index + 1} Title
                    </label>
                    <input
                      id={titleId}
                      type="text"
                      value={lesson.title}
                      disabled={disabled}
                      onChange={(e) =>
                        handleFieldChange(index, 'title', e.target.value)
                      }
                      placeholder="e.g., Setting Up Express Middleware"
                      className="w-full rounded-lg border border-stone-300 bg-surface px-3 py-2 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                    />
                    {lessonError.title && (
                      <p className="mt-1 text-xs text-red-600">{lessonError.title}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor={durationId}
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      Duration (min)
                    </label>
                    <input
                      id={durationId}
                      type="number"
                      min={1}
                      max={1000}
                      value={lesson.durationMinutes ?? ''}
                      disabled={disabled}
                      onChange={(e) =>
                        handleFieldChange(index, 'durationMinutes', e.target.value)
                      }
                      className="w-full rounded-lg border border-stone-300 bg-surface px-3 py-2 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                    />
                    {lessonError.durationMinutes && (
                      <p className="mt-1 text-xs text-red-600">
                        {lessonError.durationMinutes}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor={summaryId}
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      Lesson {index + 1} Summary (optional)
                    </label>
                    <input
                      id={summaryId}
                      type="text"
                      value={lesson.contentSummary || ''}
                      disabled={disabled}
                      onChange={(e) =>
                        handleFieldChange(index, 'contentSummary', e.target.value)
                      }
                      placeholder="Brief overview of what students will learn"
                      className="w-full rounded-lg border border-stone-300 bg-surface px-3 py-2 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                    />
                    {lessonError.contentSummary && (
                      <p className="mt-1 text-xs text-red-600">
                        {lessonError.contentSummary}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
