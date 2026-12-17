import apiClient from './apiClient';
import { normalizeCourse } from './courseService';

export const normalizeRecommendation = (raw) => {
  if (!raw || typeof raw !== 'object') return null;

  const course = normalizeCourse(raw.course);
  if (!course || !course.id) return null;

  const breakdown = raw.breakdown && typeof raw.breakdown === 'object' ? raw.breakdown : {};

  return {
    course,
    score: typeof raw.score === 'number' ? raw.score : 0,
    breakdown: {
      interestScore: Number(breakdown.interestScore ?? 0),
      skillScore: Number(breakdown.skillScore ?? 0),
      categoryScore: Number(breakdown.categoryScore ?? 0),
      tagScore: Number(breakdown.tagScore ?? 0),
    },
    reasons: Array.isArray(raw.reasons) ? raw.reasons.filter((r) => typeof r === 'string') : [],
    isColdStart: Boolean(raw.isColdStart),
  };
};

export const recommendationService = {
  async getRecommendations({ limit = 10 } = {}, signal) {
    const params = {};
    if (Number.isInteger(limit) && limit >= 1 && limit <= 50) {
      params.limit = limit;
    }

    const response = await apiClient.get('/recommendations', { params, signal });
    const payload = response.data?.data;

    if (!payload || !Array.isArray(payload.recommendations)) {
      throw new Error('Received an unexpected recommendation response from the server.');
    }

    const recommendations = payload.recommendations
      .map(normalizeRecommendation)
      .filter(Boolean);

    return {
      recommendations,
      meta: payload.meta || {
        limit: params.limit ?? 10,
        count: recommendations.length,
        totalEligible: recommendations.length,
      },
    };
  },
};

export default recommendationService;
