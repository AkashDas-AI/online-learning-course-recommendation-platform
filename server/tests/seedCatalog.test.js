import { jest } from '@jest/globals';
import mongoose from 'mongoose';
import {
  DEFAULT_SEED_INSTRUCTOR_EMAIL,
  SEED_CATEGORIES,
  SEED_COURSES,
  SEED_SUMMARY_END,
  SEED_SUMMARY_START,
  formatSeedSummaryOutput,
  parseSeedCliArgs,
  seedCatalog,
} from '../scripts/seedCatalog.js';

const makeId = (tail) => new mongoose.Types.ObjectId(`65f0000000000000000000${tail}`);

const createMockDeps = ({
  singleUser = {
    _id: makeId('01'),
    name: 'Default Inst',
    email: DEFAULT_SEED_INSTRUCTOR_EMAIL,
    role: 'instructor',
    isActive: true,
  },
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

  it('selects default instructor.test@example.com, supports explicit override, and stops on missing/inactive/non-instructor accounts without fallback', async () => {
    const defaultDeps = createMockDeps();
    const defaultRes = await seedCatalog({
      ...defaultDeps,
      confirm: true,
      nodeEnv: 'development',
    });
    expect(defaultDeps.userModel.findOne).toHaveBeenCalledWith({
      email: DEFAULT_SEED_INSTRUCTOR_EMAIL,
    });
    expect(defaultRes.instructor.email).toBe(DEFAULT_SEED_INSTRUCTOR_EMAIL);
    expect(defaultDeps.disconnectDb).toHaveBeenCalledTimes(1);

    const explicitInstructor = {
      _id: makeId('05'),
      name: 'Explicit Inst',
      email: 'instructor.test2@example.com',
      role: 'instructor',
      isActive: true,
    };
    const explicitDeps = createMockDeps({ singleUser: explicitInstructor });
    const okRes = await seedCatalog({
      ...explicitDeps,
      instructorEmail: '  INSTRUCTOR.TEST2@example.com ',
      confirm: true,
      nodeEnv: 'development',
    });
    expect(okRes.instructor.email).toBe('instructor.test2@example.com');
    expect(explicitDeps.disconnectDb).toHaveBeenCalledTimes(1);

    // Missing preferred instructor -> stops, does not fall back
    const missingDeps = createMockDeps({ singleUser: null });
    await expect(
      seedCatalog({ ...missingDeps, confirm: true, nodeEnv: 'development' })
    ).rejects.toThrow(/Preferred instructor account "instructor\.test@example\.com" was not found/i);
    expect(missingDeps.disconnectDb).toHaveBeenCalledTimes(1);

    // Inactive preferred instructor -> stops
    const inactiveDeps = createMockDeps({
      singleUser: {
        _id: makeId('01'),
        email: DEFAULT_SEED_INSTRUCTOR_EMAIL,
        role: 'instructor',
        isActive: false,
      },
    });
    await expect(
      seedCatalog({ ...inactiveDeps, confirm: true, nodeEnv: 'development' })
    ).rejects.toThrow(/is inactive/i);
    expect(inactiveDeps.disconnectDb).toHaveBeenCalledTimes(1);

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

  it('formats delimited JSON summary output distinguishable from MongoDB connection logs', () => {
    const sampleResult = {
      instructor: { id: 'inst-1', email: DEFAULT_SEED_INSTRUCTOR_EMAIL },
      categoriesEnsured: [{ slug: 'web-development', id: 'cat-1' }],
      insertedCourses: [],
      skippedCourses: [{ slug: 'full-stack-mern-engineering', id: 'c-1', reason: 'already exists (published)' }],
    };

    const formatted = formatSeedSummaryOutput(sampleResult);
    expect(formatted.startsWith(`${SEED_SUMMARY_START}\n`)).toBe(true);
    expect(formatted.endsWith(`\n${SEED_SUMMARY_END}`)).toBe(true);

    const mixedStdout = `MongoDB connection established.\n${formatted}\nMongoDB connection closed.`;
    const match = mixedStdout.match(
      new RegExp(`${SEED_SUMMARY_START}\\s*([\\s\\S]*?)\\s*${SEED_SUMMARY_END}`)
    );
    expect(match).not.toBeNull();
    expect(JSON.parse(match[1])).toEqual(sampleResult);
  });
});
