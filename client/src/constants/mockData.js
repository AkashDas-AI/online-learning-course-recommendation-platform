/**
 * Frontend-only mock dataset for Phase 2 UI development.
 * None of this data is fetched from MongoDB or backend APIs.
 */

export const MOCK_CATEGORIES = [
  { id: 'all', name: 'All Categories', count: 6 },
  { id: 'web-dev', name: 'Web Development', count: 2 },
  { id: 'data-science', name: 'Data Science & ML', count: 2 },
  { id: 'cloud-devops', name: 'Cloud & DevOps', count: 1 },
  { id: 'ui-ux', name: 'UI/UX Design', count: 1 },
];

export const MOCK_COURSES = [
  {
    id: 'course-mern-01',
    title: 'Full-Stack MERN Engineering with Modern Patterns',
    category: 'Web Development',
    categorySlug: 'web-dev',
    level: 'Intermediate',
    instructor: 'Ananya Sen',
    rating: 4.8,
    reviewCount: 342,
    durationHours: 24,
    totalLessons: 18,
    tags: ['React', 'Node.js', 'Express', 'MongoDB'],
    accent: 'from-indigo-600 to-blue-500',
    description:
      'Build scalable full-stack web applications using React, Express REST APIs, Mongoose ODM, and production-ready authentication patterns.',
    syllabus: [
      { id: 'l1', title: 'Modern React Component Architecture', duration: '45m' },
      { id: 'l2', title: 'RESTful API Design with Express.js', duration: '55m' },
      { id: 'l3', title: 'MongoDB Schema Modeling & Indexing', duration: '60m' },
      { id: 'l4', title: 'JWT & Cookie-Based Auth Flows', duration: '50m' },
    ],
  },
  {
    id: 'course-ml-02',
    title: 'Applied Machine Learning & Recommendation Systems',
    category: 'Data Science & ML',
    categorySlug: 'data-science',
    level: 'Intermediate',
    instructor: 'Dr. Vikram Mehta',
    rating: 4.9,
    reviewCount: 289,
    durationHours: 20,
    totalLessons: 15,
    tags: ['Python', 'Recommendations', 'Similarity', 'Ranking'],
    accent: 'from-emerald-600 to-teal-500',
    description:
      'Design content-based and hybrid recommendation engines using feature weighting, cosine similarity, and normalized scoring pipelines.',
    syllabus: [
      { id: 'l1', title: 'User-Item Feature Representation', duration: '40m' },
      { id: 'l2', title: 'Weighted Multi-Factor Scoring', duration: '50m' },
      { id: 'l3', title: 'Cold-Start Strategies & Fallbacks', duration: '45m' },
    ],
  },
  {
    id: 'course-react-03',
    title: 'React 18 & Tailwind CSS: Production UI Systems',
    category: 'Web Development',
    categorySlug: 'web-dev',
    level: 'Beginner',
    instructor: 'Rohan Kulkarni',
    rating: 4.7,
    reviewCount: 415,
    durationHours: 14,
    totalLessons: 12,
    tags: ['React', 'Tailwind CSS', 'Accessibility', 'Vite'],
    accent: 'from-violet-600 to-purple-500',
    description:
      'Master responsive component systems, accessible form controls, and clean state management with Vite, React Router, and Tailwind CSS.',
    syllabus: [
      { id: 'l1', title: 'Utility-First Design Foundations', duration: '35m' },
      { id: 'l2', title: 'Composable Layouts & Navigation', duration: '45m' },
      { id: 'l3', title: 'Accessible Modals, Inputs & States', duration: '40m' },
    ],
  },
  {
    id: 'course-ds-04',
    title: 'Data Analytics & Visualization Foundations',
    category: 'Data Science & ML',
    categorySlug: 'data-science',
    level: 'Beginner',
    instructor: 'Priya Nair',
    rating: 4.6,
    reviewCount: 198,
    durationHours: 16,
    totalLessons: 14,
    tags: ['Analytics', 'Statistics', 'SQL', 'Dashboards'],
    accent: 'from-amber-500 to-orange-500',
    description:
      'Learn exploratory data analysis, core statistical metrics, and clear dashboard storytelling for product and engineering teams.',
    syllabus: [
      { id: 'l1', title: 'Data Cleaning & Normalization', duration: '45m' },
      { id: 'l2', title: 'KPI Design & Metric Selection', duration: '40m' },
    ],
  },
  {
    id: 'course-cloud-05',
    title: 'Cloud Deployment, Docker & CI/CD Pipelines',
    category: 'Cloud & DevOps',
    categorySlug: 'cloud-devops',
    level: 'Advanced',
    instructor: 'Siddharth Rao',
    rating: 4.8,
    reviewCount: 164,
    durationHours: 22,
    totalLessons: 16,
    tags: ['Docker', 'CI/CD', 'Render', 'Vercel'],
    accent: 'from-sky-600 to-cyan-500',
    description:
      'Automate builds, containerize Node.js services, and deploy full-stack web applications with zero-downtime release workflows.',
    syllabus: [
      { id: 'l1', title: 'Containerizing Express & Vite Apps', duration: '50m' },
      { id: 'l2', title: 'Environment Security & Secrets', duration: '40m' },
    ],
  },
  {
    id: 'course-ui-06',
    title: 'Product UI/UX Design for EdTech Platforms',
    category: 'UI/UX Design',
    categorySlug: 'ui-ux',
    level: 'Beginner',
    instructor: 'Meera Chatterjee',
    rating: 4.7,
    reviewCount: 226,
    durationHours: 12,
    totalLessons: 10,
    tags: ['UI/UX', 'Design Systems', 'Typography', 'Wireframing'],
    accent: 'from-rose-500 to-pink-500',
    description:
      'Create high-clarity learning interfaces, course cards, and progress visualizations focused on learner retention and usability.',
    syllabus: [
      { id: 'l1', title: 'Visual Hierarchy & EdTech Patterns', duration: '35m' },
      { id: 'l2', title: 'Responsive Grids & Mobile Flows', duration: '45m' },
    ],
  },
];

export const MOCK_ENROLLMENTS = [
  {
    courseId: 'course-mern-01',
    completedLessons: 12,
    totalLessons: 18,
    status: 'in-progress',
    lastAccessed: '2 hours ago',
  },
  {
    courseId: 'course-react-03',
    completedLessons: 12,
    totalLessons: 12,
    status: 'completed',
    lastAccessed: '2 days ago',
  },
  {
    courseId: 'course-ml-02',
    completedLessons: 5,
    totalLessons: 15,
    status: 'in-progress',
    lastAccessed: '4 days ago',
  },
];

export const MOCK_RECOMMENDATIONS = [
  {
    courseId: 'course-ml-02',
    score: 92,
    breakdown: { interest: 95, skill: 90, category: 90, tags: 88 },
    reason: 'Matches your interest in Recommendation Systems & Intermediate skill level',
  },
  {
    courseId: 'course-cloud-05',
    score: 84,
    breakdown: { interest: 82, skill: 80, category: 90, tags: 86 },
    reason: 'Complements your MERN stack path with deployment skills',
  },
  {
    courseId: 'course-ui-06',
    score: 78,
    breakdown: { interest: 76, skill: 85, category: 75, tags: 74 },
    reason: 'Aligned with your frontend UI & Design Systems tags',
  },
];

export const MOCK_ACTIVITIES = [
  {
    id: 'act-1',
    title: 'Completed lesson: MongoDB Schema Modeling & Indexing',
    courseTitle: 'Full-Stack MERN Engineering with Modern Patterns',
    timestamp: '2 hours ago',
    type: 'lesson',
  },
  {
    id: 'act-2',
    title: 'Finished 100% of course modules',
    courseTitle: 'React 18 & Tailwind CSS: Production UI Systems',
    timestamp: '2 days ago',
    type: 'completion',
  },
  {
    id: 'act-3',
    title: 'Enrolled in course',
    courseTitle: 'Applied Machine Learning & Recommendation Systems',
    timestamp: '4 days ago',
    type: 'enrollment',
  },
];

export const MOCK_ADMIN_STATS = [
  { label: 'Total Courses (Mock)', value: '6', helper: '4 categories active' },
  { label: 'Sample Enrollments', value: '1,634', helper: 'Frontend placeholder metric' },
  { label: 'Avg. Completion Rate', value: '74%', helper: 'Phase 9 will compute live' },
  { label: 'Platform Rating', value: '4.75', helper: 'Across mock catalog' },
];
