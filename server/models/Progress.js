import mongoose from 'mongoose';

const progressSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required.'],
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'Course reference is required.'],
    },
    enrollment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Enrollment',
      required: [true, 'Enrollment reference is required.'],
    },
    completedLessonIds: {
      type: [mongoose.Schema.Types.ObjectId],
      default: [],
    },
    uniqueCompletedLessons: {
      type: Number,
      min: [0, 'Unique completed lessons cannot be negative.'],
      default: 0,
    },
    totalLessonsSnapshot: {
      type: Number,
      min: [0, 'Total lessons snapshot cannot be negative.'],
      default: 0,
    },
    progressPercentage: {
      type: Number,
      min: [0, 'Progress percentage cannot be negative.'],
      max: [100, 'Progress percentage cannot exceed 100.'],
      default: 0,
    },
    lastCompletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

progressSchema.pre('validate', function calculateProgress(next) {
  if (Array.isArray(this.completedLessonIds)) {
    const seen = new Set();
    const deduped = [];
    for (const lessonId of this.completedLessonIds) {
      if (!lessonId) continue;
      const key = String(lessonId);
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(lessonId);
      }
    }
    this.completedLessonIds = deduped;
    this.uniqueCompletedLessons = deduped.length;
  } else {
    this.uniqueCompletedLessons = 0;
  }

  if (this.totalLessonsSnapshot > 0) {
    const rawPercent = Math.round(
      (this.uniqueCompletedLessons / this.totalLessonsSnapshot) * 100
    );
    this.progressPercentage = Math.min(100, Math.max(0, rawPercent));
  } else {
    this.progressPercentage = 0;
  }

  next();
});

progressSchema.index({ student: 1, course: 1 }, { unique: true });
progressSchema.index({ enrollment: 1 }, { unique: true });

export const Progress =
  mongoose.models.Progress || mongoose.model('Progress', progressSchema);

export default Progress;
