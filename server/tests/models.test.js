import mongoose from 'mongoose';
import {
  Category,
  Course,
  Enrollment,
  Progress,
  Review,
  User,
} from '../models/index.js';

const hasIndex = (schema, expectedFields, options = {}) => {
  const indexes = schema.indexes();
  return indexes.some(([fields, opts]) => {
    const keysMatch =
      JSON.stringify(fields) === JSON.stringify(expectedFields);
    if (!keysMatch) return false;
    if (options.unique !== undefined) {
      return Boolean(opts?.unique) === options.unique;
    }
    return true;
  });
};

describe('Mongoose Models & Schemas', () => {
  describe('Model Exports & Registration', () => {
    it('registers all six core models in Mongoose without recompilation errors', () => {
      expect(User.modelName).toBe('User');
      expect(Category.modelName).toBe('Category');
      expect(Course.modelName).toBe('Course');
      expect(Enrollment.modelName).toBe('Enrollment');
      expect(Progress.modelName).toBe('Progress');
      expect(Review.modelName).toBe('Review');

      expect(Object.keys(mongoose.models)).toEqual(
        expect.arrayContaining([
          'User',
          'Category',
          'Course',
          'Enrollment',
          'Progress',
          'Review',
        ])
      );
    });
  });

  describe('User Model', () => {
    it('validates required fields, email format, and enums', async () => {
      const invalidUser = new User({
        name: 'A',
        email: 'not-an-email',
        role: 'superadmin',
        skillLevel: 'Expert',
      });

      const err = invalidUser.validateSync();
      expect(err.errors.name).toBeDefined();
      expect(err.errors.email).toBeDefined();
      expect(err.errors.passwordHash).toBeDefined();
      expect(err.errors.role).toBeDefined();
      expect(err.errors.skillLevel).toBeDefined();
    });

    it('applies defaults, unique email, timestamps, and hides passwordHash in JSON/Object', () => {
      const user = new User({
        name: 'Akash Das',
        email: 'AKASH@Example.com',
        passwordHash: '$2b$10$hashedpasswordvalue',
      });

      expect(user.validateSync()).toBeUndefined();
      expect(user.email).toBe('akash@example.com');
      expect(user.role).toBe('student');
      expect(user.skillLevel).toBe('Beginner');
      expect(user.isActive).toBe(true);
      expect(User.schema.path('passwordHash').options.select).toBe(false);
      expect(User.schema.path('email').options.unique).toBe(true);
      expect(User.schema.options.timestamps).toBe(true);

      const json = user.toJSON();
      const obj = user.toObject();
      expect(json.passwordHash).toBeUndefined();
      expect(obj.passwordHash).toBeUndefined();
    });
  });

  describe('Category Model', () => {
    it('validates required fields, unique constraints, defaults, and timestamps', () => {
      const empty = new Category({});
      const err = empty.validateSync();
      expect(err.errors.name).toBeDefined();
      expect(err.errors.slug).toBeDefined();

      const cat = new Category({
        name: 'Web Development',
        slug: 'WEB-DEV',
      });
      expect(cat.validateSync()).toBeUndefined();
      expect(cat.slug).toBe('web-dev');
      expect(cat.isActive).toBe(true);
      expect(Category.schema.path('name').options.unique).toBe(true);
      expect(Category.schema.path('slug').options.unique).toBe(true);
      expect(Category.schema.options.timestamps).toBe(true);
    });
  });

  describe('Course Model', () => {
    it('validates required fields, level enum, ObjectId refs, and syncs totalLessons', async () => {
      const invalid = new Course({ level: 'Master' });
      const err = invalid.validateSync();
      expect(err.errors.title).toBeDefined();
      expect(err.errors.slug).toBeDefined();
      expect(err.errors.description).toBeDefined();
      expect(err.errors.category).toBeDefined();
      expect(err.errors.instructor).toBeDefined();
      expect(err.errors.durationHours).toBeDefined();
      expect(err.errors.level).toBeDefined();

      expect(Course.schema.path('category').options.ref).toBe('Category');
      expect(Course.schema.path('instructor').options.ref).toBe('User');
      expect(Course.schema.path('slug').options.unique).toBe(true);
      expect(
        hasIndex(Course.schema, { category: 1, level: 1, isPublished: 1 })
      ).toBe(true);

      const course = new Course({
        title: 'MERN Stack Engineering',
        slug: 'mern-stack-engineering',
        description: 'Build full-stack applications using MongoDB, Express, React, and Node.js.',
        category: new mongoose.Types.ObjectId(),
        instructor: new mongoose.Types.ObjectId(),
        level: 'Intermediate',
        durationHours: 20,
        lessons: [
          { title: 'Intro', durationMinutes: 15, order: 1 },
          { title: 'Routing', durationMinutes: 30, order: 2 },
        ],
      });

      await expect(course.validate()).resolves.toBeUndefined();
      expect(course.totalLessons).toBe(2);
      expect(course.isPublished).toBe(false);
    });
  });

  describe('Enrollment Model', () => {
    it('validates refs, status enum, compound unique index, and auto-completes at 100%', async () => {
      const invalid = new Enrollment({ status: 'paused', progressPercentage: 150 });
      const err = invalid.validateSync();
      expect(err.errors.student).toBeDefined();
      expect(err.errors.course).toBeDefined();
      expect(err.errors.status).toBeDefined();
      expect(err.errors.progressPercentage).toBeDefined();

      expect(
        hasIndex(Enrollment.schema, { student: 1, course: 1 }, { unique: true })
      ).toBe(true);

      const enrollment = new Enrollment({
        student: new mongoose.Types.ObjectId(),
        course: new mongoose.Types.ObjectId(),
        progressPercentage: 100,
      });

      await expect(enrollment.validate()).resolves.toBeUndefined();
      expect(enrollment.status).toBe('completed');
      expect(enrollment.completedAt).toBeInstanceOf(Date);
    });
  });

  describe('Progress Model', () => {
    it('deduplicates completed lessons, calculates percentage, and caps at 100%', async () => {
      const lesson1 = new mongoose.Types.ObjectId();
      const lesson2 = new mongoose.Types.ObjectId();

      const progress = new Progress({
        student: new mongoose.Types.ObjectId(),
        course: new mongoose.Types.ObjectId(),
        enrollment: new mongoose.Types.ObjectId(),
        completedLessonIds: [lesson1, lesson1, lesson2],
        totalLessonsSnapshot: 4,
      });

      await expect(progress.validate()).resolves.toBeUndefined();
      expect(progress.uniqueCompletedLessons).toBe(2);
      expect(progress.progressPercentage).toBe(50);

      // Verify 100% cap even if snapshot is smaller than completed lessons
      progress.totalLessonsSnapshot = 1;
      await expect(progress.validate()).resolves.toBeUndefined();
      expect(progress.progressPercentage).toBe(100);

      expect(
        hasIndex(Progress.schema, { student: 1, course: 1 }, { unique: true })
      ).toBe(true);
      expect(
        hasIndex(Progress.schema, { enrollment: 1 }, { unique: true })
      ).toBe(true);
    });
  });

  describe('Review Model', () => {
    it('validates rating bounds, refs, and compound unique student-course index', () => {
      const invalid = new Review({ rating: 6 });
      const err = invalid.validateSync();
      expect(err.errors.student).toBeDefined();
      expect(err.errors.course).toBeDefined();
      expect(err.errors.rating).toBeDefined();

      expect(
        hasIndex(Review.schema, { student: 1, course: 1 }, { unique: true })
      ).toBe(true);

      const valid = new Review({
        student: new mongoose.Types.ObjectId(),
        course: new mongoose.Types.ObjectId(),
        rating: 5,
        comment: 'Clear and well-structured course.',
      });
      expect(valid.validateSync()).toBeUndefined();
      expect(Review.schema.options.timestamps).toBe(true);
    });
  });
});
