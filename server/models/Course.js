import mongoose from 'mongoose';

const lessonSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Lesson title is required.'],
      trim: true,
      maxlength: [150, 'Lesson title cannot exceed 150 characters.'],
    },
    durationMinutes: {
      type: Number,
      required: [true, 'Lesson duration is required.'],
      min: [1, 'Lesson duration must be at least 1 minute.'],
    },
    order: {
      type: Number,
      required: [true, 'Lesson order is required.'],
      min: [1, 'Lesson order must be at least 1.'],
    },
    contentSummary: {
      type: String,
      trim: true,
      maxlength: [500, 'Content summary cannot exceed 500 characters.'],
      default: '',
    },
  },
  { _id: true }
);

const courseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Course title is required.'],
      trim: true,
      minlength: [3, 'Course title must be at least 3 characters.'],
      maxlength: [150, 'Course title cannot exceed 150 characters.'],
    },
    slug: {
      type: String,
      required: [true, 'Course slug is required.'],
      unique: true,
      trim: true,
      lowercase: true,
    },
    description: {
      type: String,
      required: [true, 'Course description is required.'],
      trim: true,
      minlength: [10, 'Course description must be at least 10 characters.'],
      maxlength: [2000, 'Course description cannot exceed 2000 characters.'],
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Course category is required.'],
    },
    instructor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Course instructor is required.'],
    },
    level: {
      type: String,
      required: [true, 'Course level is required.'],
      enum: {
        values: ['Beginner', 'Intermediate', 'Advanced'],
        message: 'Course level "{VALUE}" is not supported.',
      },
      default: 'Beginner',
    },
    tags: {
      type: [String],
      default: [],
    },
    durationHours: {
      type: Number,
      required: [true, 'Course duration in hours is required.'],
      min: [0, 'Duration cannot be negative.'],
    },
    lessons: {
      type: [lessonSchema],
      default: [],
    },
    totalLessons: {
      type: Number,
      min: [0, 'Total lessons cannot be negative.'],
      default: 0,
    },
    averageRating: {
      type: Number,
      min: [0, 'Average rating cannot be negative.'],
      max: [5, 'Average rating cannot exceed 5.'],
      default: 0,
    },
    reviewCount: {
      type: Number,
      min: [0, 'Review count cannot be negative.'],
      default: 0,
    },
    isPublished: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

courseSchema.pre('validate', function syncTotalLessons(next) {
  if (Array.isArray(this.lessons) && this.lessons.length > 0) {
    this.totalLessons = this.lessons.length;
  }
  next();
});

courseSchema.index({ category: 1, level: 1, isPublished: 1 });
courseSchema.index({ tags: 1 });
courseSchema.index({ title: 'text', description: 'text', tags: 'text' });

export const Course =
  mongoose.models.Course || mongoose.model('Course', courseSchema);

export default Course;
