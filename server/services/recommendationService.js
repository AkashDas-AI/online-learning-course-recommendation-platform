import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';

export const WEIGHTS = {
  INTEREST: 0.4,
  SKILL: 0.25,
  CATEGORY: 0.2,
  TAG: 0.15,
};

export const SKILL_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

export const SKILL_SUITABILITY_MATRIX = {
  Beginner: {
    Beginner: 100,
    Intermediate: 65,
    Advanced: 25,
  },
  Intermediate: {
    Beginner: 60,
    Intermediate: 100,
    Advanced: 75,
  },
  Advanced: {
    Beginner: 35,
    Intermediate: 70,
    Advanced: 100,
  },
};

export const SAFE_RECOMMENDATION_COURSE_FIELDS =
  'title slug description category instructor level tags durationHours totalLessons averageRating reviewCount isPublished';

const clampScore = (value) => Math.min(100, Math.max(0, value));
const roundScore = (value) => Math.round(clampScore(value) * 100) / 100;

export const normalizeStringList = (values) => {
  if (!Array.isArray(values)) return [];
  const seen = new Set();
  const result = [];

  for (const item of values) {
    if (typeof item !== 'string') continue;
    const normalized = item.trim().toLowerCase().replace(/\s+/g, ' ');
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      result.push(normalized);
    }
  }
  return result;
};

const tokenizeText = (text) => {
  if (typeof text !== 'string' || !text.trim()) {
    return { tokenSet: new Set(), normalizedPhrase: ' ' };
  }
  const lowered = text.toLowerCase().replace(/\s+/g, ' ').trim();
  const rawTokens = lowered.match(/[a-z0-9+#.-]+/g) || [];
  const tokenSet = new Set(
    rawTokens.map((t) => t.replace(/^[.-]+|[.-]+$/g, '')).filter(Boolean)
  );
  const normalizedPhrase = ` ${lowered.replace(/[^a-z0-9+#]+/g, ' ').trim()} `;
  return { tokenSet, normalizedPhrase };
};

export const calculateInterestMatch = (userProfile = {}, course = {}) => {
  const combinedInterests = normalizeStringList([
    ...(Array.isArray(userProfile.interests) ? userProfile.interests : []),
    ...(Array.isArray(userProfile.learningGoals)
      ? userProfile.learningGoals
      : []),
  ]);

  if (combinedInterests.length === 0) return 0;

  const categoryName =
    course.category && typeof course.category === 'object'
      ? course.category.name || ''
      : '';
  const tagsText = Array.isArray(course.tags) ? course.tags.join(' ') : '';
  const combinedCourseText = [
    course.title || '',
    course.description || '',
    categoryName,
    tagsText,
  ].join(' ');

  const { tokenSet, normalizedPhrase } = tokenizeText(combinedCourseText);
  if (tokenSet.size === 0) return 0;

  let matchWeight = 0;

  for (const interest of combinedInterests) {
    const cleanPhrase = interest.replace(/[^a-z0-9+#]+/g, ' ').trim();
    const interestTokens = cleanPhrase.split(/\s+/).filter(Boolean);
    if (interestTokens.length === 0) continue;

    if (interestTokens.length === 1) {
      if (tokenSet.has(interestTokens[0])) {
        matchWeight += 1;
      }
    } else if (normalizedPhrase.includes(` ${cleanPhrase} `)) {
      matchWeight += 1;
    } else if (interestTokens.every((tok) => tokenSet.has(tok))) {
      matchWeight += 0.5;
    }
  }

  return roundScore((matchWeight / combinedInterests.length) * 100);
};

export const calculateSkillSuitability = (userSkillLevel, courseLevel) => {
  if (
    !SKILL_LEVELS.includes(userSkillLevel) ||
    !SKILL_LEVELS.includes(courseLevel)
  ) {
    return 0;
  }
  return SKILL_SUITABILITY_MATRIX[userSkillLevel][courseLevel];
};

export const calculateCategoryMatch = (preferredCategories, courseCategory) => {
  if (!Array.isArray(preferredCategories) || preferredCategories.length === 0) {
    return 0;
  }
  const courseCategoryId = String(
    courseCategory && typeof courseCategory === 'object'
      ? courseCategory._id || ''
      : courseCategory || ''
  );
  if (!courseCategoryId) return 0;

  const preferredSet = new Set(
    preferredCategories
      .map((cat) =>
        String(cat && typeof cat === 'object' ? cat._id || '' : cat || '')
      )
      .filter(Boolean)
  );

  return preferredSet.has(courseCategoryId) ? 100 : 0;
};

export const calculateTagMatch = (userProfile = {}, courseTags = []) => {
  const uniqueInterests = normalizeStringList([
    ...(Array.isArray(userProfile.interests) ? userProfile.interests : []),
    ...(Array.isArray(userProfile.learningGoals)
      ? userProfile.learningGoals
      : []),
  ]);
  const uniqueTags = normalizeStringList(courseTags);

  if (uniqueInterests.length === 0 || uniqueTags.length === 0) {
    return 0;
  }

  const interestSet = new Set(uniqueInterests);
  const interestTokenSet = new Set(
    uniqueInterests.flatMap((item) => item.split(/[^a-z0-9+#]+/).filter(Boolean))
  );

  let matchedWeight = 0;
  for (const tag of uniqueTags) {
    if (interestSet.has(tag)) {
      matchedWeight += 1;
    } else {
      const tagTokens = tag.split(/[^a-z0-9+#]+/).filter(Boolean);
      if (tagTokens.some((tok) => interestTokenSet.has(tok))) {
        matchedWeight += 0.5;
      }
    }
  }

  const denominator = Math.min(uniqueInterests.length, uniqueTags.length);
  return roundScore((matchedWeight / denominator) * 100);
};

export const buildRecommendationReasons = (breakdown, isColdStart = false) => {
  if (isColdStart) {
    return [
      'Popular published course (add interests or categories for personalized ranking)',
    ];
  }

  const reasons = [];
  if (breakdown.interestScore > 0) {
    reasons.push('Matches your interests');
  }
  if (breakdown.skillScore >= 70) {
    reasons.push('Suitable for your skill level');
  }
  if (breakdown.categoryScore > 0) {
    reasons.push('Matches your preferred category');
  }
  if (breakdown.tagScore > 0) {
    reasons.push('Includes tags related to your learning preferences');
  }

  if (reasons.length === 0) {
    reasons.push('Published course aligned with platform catalog quality');
  }

  return reasons;
};

const formatSafeCourse = (course) => ({
  _id: String(course._id),
  title: course.title || 'Untitled Course',
  slug: course.slug || '',
  description: course.description || '',
  category:
    course.category && typeof course.category === 'object'
      ? {
          _id: String(course.category._id),
          name: course.category.name || '',
          slug: course.category.slug || '',
        }
      : course.category
        ? String(course.category)
        : null,
  instructor:
    course.instructor && typeof course.instructor === 'object'
      ? {
          _id: String(course.instructor._id),
          name: course.instructor.name || 'Instructor',
        }
      : null,
  level: course.level || 'Beginner',
  tags: Array.isArray(course.tags) ? course.tags : [],
  durationHours: course.durationHours ?? 0,
  totalLessons: course.totalLessons ?? 0,
  averageRating: course.averageRating ?? 0,
  reviewCount: course.reviewCount ?? 0,
  isPublished: Boolean(course.isPublished),
});

export const scoreCourseForUser = (userProfile = {}, course = {}) => {
  const hasInterests =
    normalizeStringList(userProfile.interests).length > 0 ||
    normalizeStringList(userProfile.learningGoals).length > 0;
  const hasCategories =
    Array.isArray(userProfile.preferredCategories) &&
    userProfile.preferredCategories.length > 0;
  const hasSkillLevel = SKILL_LEVELS.includes(userProfile.skillLevel);
  const isColdStart = !hasInterests && !hasCategories && !hasSkillLevel;

  const interestScore = calculateInterestMatch(userProfile, course);
  const skillScore = calculateSkillSuitability(
    userProfile.skillLevel,
    course.level
  );
  const categoryScore = calculateCategoryMatch(
    userProfile.preferredCategories,
    course.category
  );
  const tagScore = calculateTagMatch(userProfile, course.tags);

  const weightedScore = roundScore(
    WEIGHTS.INTEREST * interestScore +
      WEIGHTS.SKILL * skillScore +
      WEIGHTS.CATEGORY * categoryScore +
      WEIGHTS.TAG * tagScore
  );

  const breakdown = {
    interestScore,
    skillScore,
    categoryScore,
    tagScore,
  };

  return {
    course: formatSafeCourse(course),
    score: weightedScore,
    breakdown,
    reasons: buildRecommendationReasons(breakdown, isColdStart),
    isColdStart,
  };
};

export const rankRecommendations = (scoredItems) =>
  [...scoredItems].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const ratingDiff =
      (b.course.averageRating ?? 0) - (a.course.averageRating ?? 0);
    if (ratingDiff !== 0) return ratingDiff;
    const reviewDiff =
      (b.course.reviewCount ?? 0) - (a.course.reviewCount ?? 0);
    if (reviewDiff !== 0) return reviewDiff;
    return String(a.course._id).localeCompare(String(b.course._id));
  });

export const getPersonalizedRecommendationsService = async (
  studentId,
  { limit = 10 } = {}
) => {
  if (!studentId) {
    throw new ApiError(
      401,
      'Authenticated student identity is required.',
      'UNAUTHORIZED'
    );
  }

  const userProfile = await User.findById(studentId).select(
    'skillLevel interests preferredCategories'
  );
  if (!userProfile) {
    throw new ApiError(404, 'Student account not found.', 'USER_NOT_FOUND');
  }

  // Exclude all courses where the student already has an enrollment record
  const enrollments = await Enrollment.find({ student: studentId }).select(
    'course'
  );
  const excludedIds = [];
  const excludedSet = new Set();
  for (const enrollment of enrollments || []) {
    const cId = enrollment?.course ? String(enrollment.course) : '';
    if (cId && !excludedSet.has(cId)) {
      excludedSet.add(cId);
      excludedIds.push(cId);
    }
  }

  const courseQuery = { isPublished: true };
  if (excludedIds.length > 0) {
    courseQuery._id = { $nin: excludedIds };
  }

  const eligibleCourses = await Course.find(courseQuery)
    .select(SAFE_RECOMMENDATION_COURSE_FIELDS)
    .populate('category', 'name slug')
    .populate('instructor', 'name');

  const seenCourseIds = new Set();
  const scored = [];

  for (const course of eligibleCourses || []) {
    if (!course || course.isPublished !== true) continue;
    const courseId = String(course._id || '');
    if (!courseId || seenCourseIds.has(courseId) || excludedSet.has(courseId)) {
      continue;
    }
    seenCourseIds.add(courseId);
    scored.push(scoreCourseForUser(userProfile, course));
  }

  const ranked = rankRecommendations(scored);
  const boundedLimit =
    Number.isInteger(limit) && limit >= 1 && limit <= 50 ? limit : 10;

  return {
    recommendations: ranked.slice(0, boundedLimit),
    totalEligible: ranked.length,
  };
};
