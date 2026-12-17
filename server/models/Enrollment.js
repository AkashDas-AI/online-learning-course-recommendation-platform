import mongoose from 'mongoose';

const enrollmentSchema = new mongoose.Schema(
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
    status: {
      type: String,
      enum: {
        values: ['active', 'completed', 'dropped'],
        message: 'Enrollment status "{VALUE}" is not supported.',
      },
      default: 'active',
    },
    progressPercentage: {
      type: Number,
      min: [0, 'Progress percentage cannot be negative.'],
      max: [100, 'Progress percentage cannot exceed 100.'],
      default: 0,
    },
    enrolledAt: {
      type: Date,
      default: Date.now,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    lastAccessedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

enrollmentSchema.pre('validate', function syncCompletionState(next) {
  if (this.progressPercentage === 100 && this.status === 'active') {
    this.status = 'completed';
    if (!this.completedAt) {
      this.completedAt = new Date();
    }
  }
  next();
});

enrollmentSchema.index({ student: 1, course: 1 }, { unique: true });
enrollmentSchema.index({ student: 1, status: 1 });

export const Enrollment =
  mongoose.models.Enrollment || mongoose.model('Enrollment', enrollmentSchema);

export default Enrollment;
