import { pathToFileURL } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import env from '../config/env.js';
import Category from '../models/Category.js';
import Course from '../models/Course.js';
import User from '../models/User.js';

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

export const SEED_CATEGORIES = [
  {
    name: 'Web Development',
    slug: 'web-development',
    description:
      'Modern full-stack web engineering with React, Node.js, Express, and REST APIs.',
  },
  {
    name: 'Data Science and Machine Learning',
    slug: 'data-science',
    description:
      'Applied machine learning, recommendation engines, analytics, and statistical modeling.',
  },
  {
    name: 'Cloud and DevOps',
    slug: 'cloud-devops',
    description:
      'Containerization, CI/CD automation, cloud deployment, and infrastructure reliability.',
  },
  {
    name: 'UI/UX Design',
    slug: 'ui-ux',
    description:
      'User-centered interface design systems, accessibility, and interactive prototyping.',
  },
];

export const SEED_COURSES = [
  {
    title: 'Full-Stack MERN Engineering with Modern Patterns',
    slug: 'full-stack-mern-engineering',
    description:
      'Build scalable full-stack web applications using React, Express REST APIs, Mongoose ODM, and cookie-based JWT authentication.',
    categorySlug: 'web-development',
    level: 'Intermediate',
    durationHours: 24,
    tags: ['React', 'Node.js', 'Express', 'MongoDB'],
    lessons: [
      {
        title: 'Modern React Component Architecture',
        durationMinutes: 45,
        order: 1,
        contentSummary: 'Composable layouts, state boundaries, and reusable hooks.',
      },
      {
        title: 'RESTful API Design with Express.js',
        durationMinutes: 55,
        order: 2,
        contentSummary: 'Controllers, services, validation middleware, and error envelopes.',
      },
      {
        title: 'MongoDB Schema Modeling and Indexing',
        durationMinutes: 60,
        order: 3,
        contentSummary: 'Mongoose schemas, compound unique indexes, and query optimization.',
      },
      {
        title: 'JWT and Cookie-Based Auth Flows',
        durationMinutes: 50,
        order: 4,
        contentSummary: 'HTTP-only cookies, CSRF protection, and role-based access control.',
      },
    ],
  },
  {
    title: 'React 18 and Tailwind CSS: Production UI Systems',
    slug: 'react-tailwind-production-ui',
    description:
      'Master responsive component systems, accessible form controls, and clean client-side routing with Vite, React Router, and Tailwind CSS.',
    categorySlug: 'web-development',
    level: 'Beginner',
    durationHours: 14,
    tags: ['React', 'Tailwind CSS', 'Accessibility', 'Vite'],
    lessons: [
      {
        title: 'Utility-First Design Foundations',
        durationMinutes: 35,
        order: 1,
        contentSummary: 'Design tokens, spacing rhythm, and contrast standards.',
      },
      {
        title: 'Composable Layouts and Navigation',
        durationMinutes: 45,
        order: 2,
        contentSummary: 'Responsive navbars, sidebars, and protected route wrappers.',
      },
      {
        title: 'Accessible Modals, Inputs, and States',
        durationMinutes: 40,
        order: 3,
        contentSummary: 'ARIA attributes, keyboard navigation, loading, and error states.',
      },
    ],
  },
  {
    title: 'Applied Machine Learning and Recommendation Systems',
    slug: 'applied-ml-recommendation-systems',
    description:
      'Design content-based and hybrid recommendation engines using weighted multi-factor scoring, cold-start strategies, and explainable ranking.',
    categorySlug: 'data-science',
    level: 'Intermediate',
    durationHours: 20,
    tags: ['Python', 'Recommendations', 'Similarity', 'Ranking'],
    lessons: [
      {
        title: 'User-Item Feature Representation',
        durationMinutes: 40,
        order: 1,
        contentSummary: 'Normalizing interests, categories, tags, and skill levels.',
      },
      {
        title: 'Weighted Multi-Factor Scoring',
        durationMinutes: 50,
        order: 2,
        contentSummary: 'Combining normalized factor scores into deterministic rankings.',
      },
      {
        title: 'Cold-Start Strategies and Explainability',
        durationMinutes: 45,
        order: 3,
        contentSummary: 'Handling sparse profiles and generating transparent match reasons.',
      },
    ],
  },
  {
    title: 'Data Analytics and Visualization Foundations',
    slug: 'data-analytics-visualization-foundations',
    description:
      'Learn exploratory data analysis, core statistical metrics, and clear dashboard storytelling for product and engineering teams.',
    categorySlug: 'data-science',
    level: 'Beginner',
    durationHours: 16,
    tags: ['Analytics', 'Statistics', 'SQL', 'Dashboards'],
    lessons: [
      {
        title: 'Data Cleaning and Normalization',
        durationMinutes: 45,
        order: 1,
        contentSummary: 'Handling missing values, outliers, and schema consistency.',
      },
      {
        title: 'KPI Design and Metric Selection',
        durationMinutes: 40,
        order: 2,
        contentSummary: 'Choosing actionable metrics for learning and product funnels.',
      },
      {
        title: 'Interactive Dashboard Storytelling',
        durationMinutes: 45,
        order: 3,
        contentSummary: 'Visual hierarchy, chart selection, and clear annotations.',
      },
    ],
  },
  {
    title: 'Cloud Deployment, Docker, and CI/CD Pipelines',
    slug: 'cloud-deployment-docker-cicd',
    description:
      'Containerize full-stack Node.js and React applications, automate testing pipelines, and deploy reliably to cloud hosting environments.',
    categorySlug: 'cloud-devops',
    level: 'Advanced',
    durationHours: 18,
    tags: ['Docker', 'CI/CD', 'Cloud', 'DevOps'],
    lessons: [
      {
        title: 'Multi-Stage Docker Builds for Node and Vite',
        durationMinutes: 50,
        order: 1,
        contentSummary: 'Optimizing container layers and production environment isolation.',
      },
      {
        title: 'Automated Testing in CI Pipelines',
        durationMinutes: 45,
        order: 2,
        contentSummary: 'Running Jest, Vitest, and lint gates on pull requests.',
      },
      {
        title: 'Zero-Downtime Cloud Releases and Health Checks',
        durationMinutes: 55,
        order: 3,
        contentSummary: 'Environment secrets, graceful shutdown, and readiness probes.',
      },
    ],
  },
  {
    title: 'Accessible Design Systems and UI/UX Prototyping',
    slug: 'accessible-design-systems-prototyping',
    description:
      'Create cohesive design systems, WCAG-compliant color palettes, and interactive prototypes that bridge UX research and frontend engineering.',
    categorySlug: 'ui-ux',
    level: 'Beginner',
    durationHours: 12,
    tags: ['UI/UX', 'Design Systems', 'Accessibility', 'Prototyping'],
    lessons: [
      {
        title: 'Color Contrast and Typography Scales',
        durationMinutes: 35,
        order: 1,
        contentSummary: 'Establishing readable type hierarchies and warm neutral palettes.',
      },
      {
        title: 'Component Tokens and Interactive States',
        durationMinutes: 40,
        order: 2,
        contentSummary: 'Designing hover, focus-visible, disabled, and error states.',
      },
      {
        title: 'Usability Testing and Developer Handoff',
        durationMinutes: 45,
        order: 3,
        contentSummary: 'Validating user flows and documenting component specifications.',
      },
    ],
  },
];

export const parseSeedCliArgs = (argv = []) => {
  let instructorEmail = '';
  let confirm = false;

  for (const arg of argv) {
    if (arg === '--confirm') {
      confirm = true;
    } else if (arg.startsWith('--instructor-email=')) {
      instructorEmail = arg.slice('--instructor-email='.length);
    }
  }

  return { instructorEmail, confirm };
};

export const resolveSeedInstructor = async ({
  instructorEmail = '',
  userModel = User,
} = {}) => {
  const trimmedEmail =
    typeof instructorEmail === 'string'
      ? instructorEmail.trim().toLowerCase()
      : '';

  if (trimmedEmail) {
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      throw new Error('Please provide a valid instructor email address.');
    }

    const user = await userModel
      .findOne({ email: trimmedEmail })
      .select('_id name email role isActive');

    if (!user) {
      throw new Error(
        `No user found with email "${trimmedEmail}". Register and promote an instructor account first.`
      );
    }
    if (user.role !== 'instructor') {
      throw new Error(
        `Account "${trimmedEmail}" has role "${user.role}" instead of "instructor". Refusing to modify user roles.`
      );
    }
    if (user.isActive === false) {
      throw new Error(
        `Instructor account "${trimmedEmail}" is inactive and cannot own seeded courses.`
      );
    }

    return user;
  }

  const instructors = await userModel
    .find({ role: 'instructor', isActive: { $ne: false } })
    .select('_id name email role isActive');

  if (!Array.isArray(instructors) || instructors.length === 0) {
    throw new Error(
      'No active instructor account found. Register an account and promote it via "npm --prefix server run promote:instructor -- --email=<email> --confirm", then re-run the seeder.'
    );
  }

  if (instructors.length > 1) {
    throw new Error(
      `Multiple active instructor accounts found (${instructors.length}). Please specify one explicitly using --instructor-email=<email>.`
    );
  }

  return instructors[0];
};

export const seedCatalog = async ({
  instructorEmail = '',
  confirm = false,
  nodeEnv = env.nodeEnv,
  categoryModel = Category,
  courseModel = Course,
  userModel = User,
  connectDb = connectDatabase,
  disconnectDb = disconnectDatabase,
} = {}) => {
  if (nodeEnv !== 'development') {
    throw new Error(
      `Refusing to run: seedCatalog is restricted to NODE_ENV=development (current: "${nodeEnv}").`
    );
  }

  if (confirm !== true) {
    throw new Error(
      'Confirmation flag required. Re-run with --confirm to seed categories and courses.'
    );
  }

  await connectDb();
  try {
    const instructor = await resolveSeedInstructor({
      instructorEmail,
      userModel,
    });

    const categoryMap = new Map();
    const categoriesSummary = [];

    for (const catDef of SEED_CATEGORIES) {
      const categoryDoc = await categoryModel.findOneAndUpdate(
        { slug: catDef.slug },
        {
          $setOnInsert: {
            name: catDef.name,
            slug: catDef.slug,
            description: catDef.description,
            isActive: true,
          },
        },
        { upsert: true, new: true }
      );
      categoryMap.set(catDef.slug, categoryDoc._id);
      categoriesSummary.push({
        slug: catDef.slug,
        id: String(categoryDoc._id),
      });
    }

    const insertedCourses = [];
    const skippedCourses = [];

    for (const courseDef of SEED_COURSES) {
      const existing = await courseModel
        .findOne({ slug: courseDef.slug })
        .select('_id isPublished');

      if (existing) {
        skippedCourses.push({
          slug: courseDef.slug,
          id: String(existing._id),
          reason: existing.isPublished
            ? 'already exists (published)'
            : 'already exists (draft preserved)',
        });
        continue;
      }

      const categoryId = categoryMap.get(courseDef.categorySlug);
      const created = await courseModel.create({
        title: courseDef.title,
        slug: courseDef.slug,
        description: courseDef.description,
        category: categoryId,
        instructor: instructor._id,
        level: courseDef.level,
        tags: courseDef.tags,
        durationHours: courseDef.durationHours,
        lessons: courseDef.lessons,
        totalLessons: courseDef.lessons.length,
        isPublished: true,
      });

      insertedCourses.push({
        slug: courseDef.slug,
        title: courseDef.title,
        id: String(created._id),
      });
    }

    return {
      instructor: {
        id: String(instructor._id),
        email: instructor.email,
      },
      categoriesEnsured: categoriesSummary,
      insertedCourses,
      skippedCourses,
    };
  } finally {
    await disconnectDb();
  }
};

const runCli = async () => {
  try {
    const { instructorEmail, confirm } = parseSeedCliArgs(process.argv.slice(2));
    const result = await seedCatalog({ instructorEmail, confirm });
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = 0;
  } catch (error) {
    console.error(`Catalog seed failed: ${error.message}`);
    process.exitCode = 1;
  }
};

const isDirectExecution =
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  runCli();
}
