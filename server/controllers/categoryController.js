import { listPublicCategoriesService } from '../services/categoryService.js';

export const listPublicCategories = async (_req, res, next) => {
  try {
    const categories = await listPublicCategoriesService();
    return res.status(200).json({
      success: true,
      message: 'Categories retrieved.',
      data: { categories },
    });
  } catch (error) {
    return next(error);
  }
};
