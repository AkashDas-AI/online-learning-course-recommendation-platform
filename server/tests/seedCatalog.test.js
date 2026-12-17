import { jest } from '@jest/globals';
import mongoose from 'mongoose';
import {
  SEED_CATEGORIES,
  SEED_COURSES,
  parseSeedCliArgs,
  seedCatalog,
} from '../scripts/seedCatalog.js';

const makeId = (tail) => new mongoose.Types.ObjectId(`65f0000000000000000000${tail}`);

const createMockDeps = ({
  instructors = [{ _id: makeId('01'), name: 'Inst', email: 'inst@example.com', role: 'instructor', isActive: true }],
  singleUser = null,
  existingCourseSlugs = new Map(),
} = {}) => {
  const connectDb = jest.fn().mockResolvedValue(undefined);
  const disconnectDb = jest.fn().mockResolvedValue(undefined);

  const categoryIds = {
    'web-development': makeId('11'),
    'data-science': makeId('12'),
    'cloud-devops': makeId('13'),
    'ui-ux': makeId('14'),
  };

  const categoryModel = {
    findOneAndUpdate: jest.fn(async ({ slug }) => ({
      _id: categoryIds[slug],
      slug,
    })),
  };

  const courseModel = {
    findOne: jest.fn(({ slug }) => ({
      select: jest.fn().mockResolvedValue(existingCourseSlugs.get(slug) ?? null),
    })),
    create: jest.fn(async (doc) => ({
      _id: makeId('99'),
      ...doc,
    })),
  };

  const userModel = {
    findOne: jest.fn(() => ({
      select: jest.fn().mockResolvedValue(singleUser),
    })),
    find: jest.fn(() => ({
      select: jest.fn().mockResolvedValue(instructors),
    })),
  };

  return {
    connectDb,
    disconnectDb,
    categoryModel,
    courseModel,
    userModel,
    categoryIds,
  };
};

describe('Catalog Seed Utility (server/scripts/seedCatalog.js)', () => {
  it('parses CLI arguments cleanly', () => {
    expect(
      parseSeedCliArgs(['--confirm', '--instructor-email=inst@example.com'])
    ).toEqual({
      confirm: true,
      instructorEmail: 'inst@example.com',
    });

    expect(parseSeedCliArgs([])).toEqual({
      confirm: false,
      instructorEmail: '',
    });
  });

  it('rejects non-development NODE_ENV and missing --confirm without connecting', async () => {
    const deps = createMockDeps();

    await expect(
      seedCatalog({ ...deps, confirm: true, nodeEnv: 'production' })
    ).rejects.toThrow(/NODE_ENV=development/i);
    expect(deps.connectDb).not.toHaveBeenCalled();

    await expect(
      seedCatalog({ ...deps, confirm: false, nodeEnv: 'development' })
    ).rejects.toThrow(/Confirmation flag required/i);
    expect(deps.connectDb).not.toHaveBeenCalled();
  });

  it('upserts 4 categories and inserts 6 published courses with valid category and instructor references', async () => {
    const deps = createMockDeps();

    const result = await seedCatalog({
      ...deps,
      confirm: true,
      nodeEnv: 'development',
    });

    expect(deps.connectDb).toHaveBeenCalledTimes(1);
    expect(deps.disconnectDb).toHaveBeenCalledTimes(1);
    expect(deps.categoryModel.findOneAndUpdate).toHaveBeenCalledTimes(4);
    expect(SEED_CATEGORIES.map((c) => c.slug)).toEqual([
      'web-development',
      'data-science',
      'cloud-devops',
      'ui-ux',
    ]);

    expect(deps.courseModel.create).toHaveBeenCalledTimes(6);
    expect(result.insertedCourses).toHaveLength(6);
    expect(result.skippedCourses).toHaveLength(0);

    // Verify category references and published state
    const createdDocs = deps.courseModel.create.mock.calls.map(([doc]) => doc);
    createdDocs.forEach((doc, idx) => {
      const expectedCatId = deps.categoryIds[SEED_COURSES[idx].categorySlug];
      expect(doc.category).toEqual(expectedCatId);
      expect(doc.instructor).toEqual(makeId('01'));
      expect(doc.isPublished).toBe(true);
      expect(doc.lessons.length).toBeGreaterThanOrEqual(1);
      expect(doc.totalLessons).toBe(doc.lessons.length);
    });
  });

  it('supports explicit --instructor-email and rejects missing, non-instructor, or ambiguous instructors while always disconnecting', async () => {
    const explicitInstructor = {
      _id: makeId('05'),
      name: 'Explicit Inst',
      email: 'explicit@example.com',
      role: 'instructor',
      isActive: true,
    };
    const explicitDeps = createMockDeps({ singleUser: explicitInstructor });
    const okRes = await seedCatalog({
      ...explicitDeps,
      instructorEmail: '  EXPLICIT@example.com ',
      confirm: true,
      nodeEnv: 'development',
    });
    expect(okRes.instructor.email).toBe('explicit@example.com');
    expect(explicitDeps.disconnectDb).toHaveBeenCalledTimes(1);

    // No active instructor
    const noInstDeps = createMockDeps({ instructors: [] });
    await expect(
      seedCatalog({ ...noInstDeps, confirm: true, nodeEnv: 'development' })
    ).rejects.toThrow(/No active instructor account found/i);
    expect(noInstDeps.disconnectDb).toHaveBeenCalledTimes(1);

    // Ambiguous multiple instructors
    const multiInstDeps = createMockDeps({
      instructors: [
        { _id: makeId('01'), email: 'a@example.com', role: 'instructor' },
        { _id: makeId('02'), email: 'b@example.com', role: 'instructor' },
      ],
    });
    await expect(
      seedCatalog({ ...multiInstDeps, confirm: true, nodeEnv: 'development' })
    ).rejects.toThrow(/Multiple active instructor accounts found/i);
    expect(multiInstDeps.disconnectDb).toHaveBeenCalledTimes(1);

    // Non-instructor role refused
    const studentDeps = createMockDeps({
      singleUser: {
        _id: makeId('09'),
        email: 'stu@example.com',
        role: 'student',
        isActive: true,
      },
    });
    await expect(
      seedCatalog({
        ...studentDeps,
        instructorEmail: 'stu@example.com',
        confirm: true,
        nodeEnv: 'development',
      })
    ).rejects.toThrow(/Refusing to modify user roles/i);
    expect(studentDeps.disconnectDb).toHaveBeenCalledTimes(1);
  });

  it('skips existing courses and preserves unpublished drafts without modifying them on rerun', async () => {
    const existingMap = new Map([
      ['full-stack-mern-engineering', { _id: makeId('51'), isPublished: true }],
      ['react-tailwind-production-ui', { _id: makeId('52'), isPublished: false }], // unpublished draft!
    ]);
    const deps = createMockDeps({ existingCourseSlugs: existingMap });

    const result = await seedCatalog({
      ...deps,
      confirm: true,
      nodeEnv: 'development',
    });

    expect(result.insertedCourses).toHaveLength(4);
    expect(result.skippedCourses).toHaveLength(2);
    expect(result.skippedCourses[1]).toMatchObject({
      slug: 'react-tailwind-production-ui',
      reason: 'already exists (draft preserved)',
    });
    expect(deps.courseModel.create).toHaveBeenCalledTimes(4);
  });
});
