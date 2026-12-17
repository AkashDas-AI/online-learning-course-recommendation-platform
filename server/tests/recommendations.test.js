import { jest } from '@jest/globals';
import mongoose from 'mongoose';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import User from '../models/User.js';
import {
  SAFE_RECOMMENDATION_COURSE_FIELDS,
  buildRecommendationReasons,
  calculateCategoryMatch,
  calculateInterestMatch,
  calculateSkillSuitability,
  calculateTagMatch,
  getPersonalizedRecommendationsService,
  rankRecommendations,
  scoreCourseForUser,
} from '../services/recommendationService.js';

const makeId = (hexTail) =>
  new mongoose.Types.ObjectId(`65f0000000000000000000${hexTail}`);

const buildCourseQueryChain = (resolvedValue) => {
  const chain = {
    select: jest.fn(() => chain),
    populate: jest.fn(() => chain),
  };
  chain.populate
    .mockReturnValueOnce(chain)
    .mockResolvedValueOnce(resolvedValue);
  return chain;
};

describe('Recommendation Engine Service (Phase 8 Task 1)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Component Scoring Functions', () => {
    it('calculates interest match case-insensitively, deduplicates interests, and avoids partial-word false positives', () => {
      const course = {
        title: 'JavaScript Fundamentals and Detail View',
        description: 'Build modern browser apps.',
        category: { name: 'Web Development' },
        tags: ['javascript', 'frontend'],
      };

      expect(
        calculateInterestMatch(
          { interests: ['  JavaScript ', 'javascript', 'WEB DEVELOPMENT'] },
          course
        )
      ).toBe(100);

      // "java" must not match "javascript", and "ai" must not match "detail"
      expect(
        calculateInterestMatch({ interests: ['java', 'ai'] }, course)
      ).toBe(0);

      expect(calculateInterestMatch({ interests: [] }, course)).toBe(0);
    });

    it('applies the skill-level suitability matrix and handles missing/invalid levels safely', () => {
      expect(calculateSkillSuitability('Beginner', 'Beginner')).toBe(100);
      expect(calculateSkillSuitability('Beginner', 'Intermediate')).toBe(65);
      expect(calculateSkillSuitability('Beginner', 'Advanced')).toBe(25);

      expect(calculateSkillSuitability('Intermediate', 'Beginner')).toBe(60);
      expect(calculateSkillSuitability('Intermediate', 'Intermediate')).toBe(100);
      expect(calculateSkillSuitability('Intermediate', 'Advanced')).toBe(75);

      expect(calculateSkillSuitability('Advanced', 'Beginner')).toBe(35);
      expect(calculateSkillSuitability('Advanced', 'Intermediate')).toBe(70);
      expect(calculateSkillSuitability('Advanced', 'Advanced')).toBe(100);

      expect(calculateSkillSuitability(undefined, 'Beginner')).toBe(0);
      expect(calculateSkillSuitability('Beginner', 'Expert')).toBe(0);
    });

    it('matches preferred ObjectId categories accurately and handles missing preferences', () => {
      const catA = makeId('10');
      const catB = makeId('11');

      expect(calculateCategoryMatch([catA], { _id: catA, name: 'Web' })).toBe(100);
      expect(calculateCategoryMatch([String(catA)], catA)).toBe(100);
      expect(calculateCategoryMatch([catB], { _id: catA, name: 'Web' })).toBe(0);
      expect(calculateCategoryMatch([], { _id: catA })).toBe(0);
    });

    it('calculates tag match without duplicate tag inflation and handles missing tags', () => {
      expect(
        calculateTagMatch(
          { interests: ['React', 'Node'] },
          ['react', 'REACT', 'react']
        )
      ).toBe(100);

      expect(
        calculateTagMatch({ interests: ['React', 'GraphQL'] }, ['react'])
      ).toBe(100);

      expect(
        calculateTagMatch({ interests: ['React', 'Docker'] }, ['react-native'])
      ).toBe(50);

      expect(calculateTagMatch({ interests: ['React'] }, [])).toBe(0);
    });

    it('computes weighted formula R = 0.40I + 0.25S + 0.20C + 0.15T within 0-100 and builds honest reasons', () => {
      const catId = makeId('10');
      const user = {
        skillLevel: 'Intermediate',
        interests: ['Express'],
        preferredCategories: [catId],
      };
      const course = {
        _id: makeId('21'),
        title: 'Express API Design',
        description: 'REST APIs with Express.',
        category: { _id: catId, name: 'Backend', slug: 'backend' },
        instructor: { _id: makeId('31'), name: 'Inst', email: 'secret@example.com' },
        level: 'Intermediate',
        tags: ['express'],
        durationHours: 10,
        totalLessons: 5,
        averageRating: 4.9,
        reviewCount: 20,
        isPublished: true,
        lessons: [{ title: 'Should not leak' }],
      };

      const result = scoreCourseForUser(user, course);
      expect(result.breakdown).toEqual({
        interestScore: 100,
        skillScore: 100,
        categoryScore: 100,
        tagScore: 100,
      });
      expect(result.score).toBe(100);
      expect(result.isColdStart).toBe(false);
      expect(result.reasons).toEqual([
        'Matches your interests',
        'Suitable for your skill level',
        'Matches your preferred category',
        'Includes tags related to your learning preferences',
      ]);
      // Sensitive/unnecessary fields excluded
      expect(result.course.lessons).toBeUndefined();
      expect(result.course.instructor.email).toBeUndefined();

      const zeroReasons = buildRecommendationReasons(
        { interestScore: 0, skillScore: 25, categoryScore: 0, tagScore: 0 },
        false
      );
      expect(zeroReasons).not.toContain('Matches your interests');
      expect(zeroReasons).not.toContain('Matches your preferred category');
    });
  });

  describe('Ranking, Cold-Start, Eligibility, and Security', () => {
    it('ranks higher scores first and breaks ties deterministically by rating, reviewCount, and course ID', () => {
      const idA = makeId('01');
      const idB = makeId('02');
      const idC = makeId('03');

      const ranked = rankRecommendations([
        { score: 50, course: { _id: idB, averageRating: 4.5, reviewCount: 10 } },
        { score: 50, course: { _id: idC, averageRating: 4.8, reviewCount: 5 } },
        { score: 80, course: { _id: idA, averageRating: 4.0, reviewCount: 1 } },
      ]);

      expect(ranked.map((r) => r.course._id)).toEqual([idA, idC, idB]);
    });

    it('excludes unpublished, duplicate, and already-enrolled courses for the authenticated student', async () => {
      const studentId = makeId('01');
      const enrolledCourseId = makeId('20');
      const eligibleCourseId = makeId('21');

      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: studentId,
          skillLevel: 'Beginner',
          interests: ['React'],
          preferredCategories: [],
        }),
      });

      const enrollmentFindSpy = jest
        .spyOn(Enrollment, 'find')
        .mockReturnValue({
          select: jest.fn().mockResolvedValue([{ course: enrolledCourseId }]),
        });

      const courseFindSpy = jest
        .spyOn(Course, 'find')
        .mockReturnValue(
          buildCourseQueryChain([
            {
              _id: eligibleCourseId,
              title: 'React Basics',
              description: 'Learn React components.',
              level: 'Beginner',
              tags: ['react'],
              averageRating: 4.7,
              reviewCount: 12,
              isPublished: true,
            },
            // Duplicate & unpublished defense-in-depth checks
            {
              _id: eligibleCourseId,
              title: 'React Basics',
              isPublished: true,
            },
            {
              _id: makeId('22'),
              title: 'Hidden Draft',
              isPublished: false,
            },
          ])
        );

      const res = await getPersonalizedRecommendationsService(studentId, { limit: 10 });

      expect(enrollmentFindSpy).toHaveBeenCalledWith({ student: studentId });
      expect(courseFindSpy).toHaveBeenCalledWith({
        isPublished: true,
        _id: { $nin: [String(enrolledCourseId)] },
      });
      expect(res.totalEligible).toBe(1);
      expect(res.recommendations).toHaveLength(1);
      expect(res.recommendations[0].course._id).toBe(String(eligibleCourseId));
      expect(SAFE_RECOMMENDATION_COURSE_FIELDS).not.toContain('lessons');
    });

    it('handles cold-start profiles, empty catalog, and missing student identity safely', async () => {
      await expect(getPersonalizedRecommendationsService(null)).rejects.toMatchObject({
        statusCode: 401,
        code: 'UNAUTHORIZED',
      });

      const studentId = makeId('02');
      jest.spyOn(User, 'findById').mockReturnValue({
        select: jest.fn().mockResolvedValue({
          _id: studentId,
          skillLevel: undefined,
          interests: [],
          preferredCategories: [],
        }),
      });
      jest.spyOn(Enrollment, 'find').mockReturnValue({
        select: jest.fn().mockResolvedValue([]),
      });
      jest
        .spyOn(Course, 'find')
        .mockReturnValue(
          buildCourseQueryChain([
            {
              _id: makeId('30'),
              title: 'Course Low Rating',
              level: 'Beginner',
              averageRating: 4.1,
              reviewCount: 5,
              isPublished: true,
            },
            {
              _id: makeId('31'),
              title: 'Course High Rating',
              level: 'Beginner',
              averageRating: 4.9,
              reviewCount: 50,
              isPublished: true,
            },
          ])
        );

      const coldStartRes = await getPersonalizedRecommendationsService(studentId);
      expect(coldStartRes.recommendations).toHaveLength(2);
      expect(coldStartRes.recommendations[0].isColdStart).toBe(true);
      expect(coldStartRes.recommendations[0].score).toBe(0);
      expect(coldStartRes.recommendations[0].course._id).toBe(String(makeId('31')));
    });
  });
});
