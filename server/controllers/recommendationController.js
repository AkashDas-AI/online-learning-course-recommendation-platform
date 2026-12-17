import { getPersonalizedRecommendationsService } from '../services/recommendationService.js';

export const getPersonalizedRecommendations = async (req, res, next) => {
  try {
    const limit = req.query.limit ?? 10;
    const result = await getPersonalizedRecommendationsService(req.user.id, {
      limit,
    });

    return res.status(200).json({
      success: true,
      message: 'Personalized recommendations retrieved.',
      data: {
        recommendations: result.recommendations,
        meta: {
          limit,
          count: result.recommendations.length,
          totalEligible: result.totalEligible,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};
