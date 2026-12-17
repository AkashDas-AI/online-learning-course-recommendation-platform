import Category from '../models/Category.js';
import Course from '../models/Course.js';

export const listPublicCategoriesService = async () => {
  const courseCollectionName = Course.collection?.name || 'courses';

  const categories = await Category.aggregate([
    { $match: { isActive: true } },
    { $sort: { name: 1 } },
    {
      $lookup: {
        from: courseCollectionName,
        let: { categoryId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$category', '$$categoryId'] },
                  { $eq: ['$isPublished', true] },
                ],
              },
            },
          },
          { $count: 'count' },
        ],
        as: 'courseStats',
      },
    },
    {
      $project: {
        _id: 1,
        name: 1,
        slug: 1,
        description: 1,
        publishedCourseCount: {
          $ifNull: [{ $arrayElemAt: ['$courseStats.count', 0] }, 0],
        },
      },
    },
  ]);

  return categories;
};
