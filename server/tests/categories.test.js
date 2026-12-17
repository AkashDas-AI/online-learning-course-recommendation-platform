import { jest } from '@jest/globals';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import env from '../config/env.js';
import Category from '../models/Category.js';
import User from '../models/User.js';
import { signAuthToken } from '../utils/token.js';

const makeId = (tail) => new mongoose.Types.ObjectId(`65f0000000000000000000${tail}`);

describe('Public Categories API (GET /api/categories)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('allows guest access, runs active+published aggregation sorted by name, and includes zero-count categories', async () => {
    const sampleCategories = [
      {
        _id: makeId('13'),
        name: 'Cloud and DevOps',
        slug: 'cloud-devops',
        description: 'Cloud infra',
        publishedCourseCount: 0,
      },
      {
        _id: makeId('11'),
        name: 'Web Development',
        slug: 'web-development',
        description: 'Full-stack web',
        publishedCourseCount: 2,
      },
    ];

    const aggSpy = jest
      .spyOn(Category, 'aggregate')
      .mockResolvedValueOnce(sampleCategories);

    const response = await request(app).get('/api/categories');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.categories).toHaveLength(2);
    expect(response.body.data.categories[0]).toMatchObject({
      name: 'Cloud and DevOps',
      slug: 'cloud-devops',
      publishedCourseCount: 0,
    });
    expect(response.body.data.categories[1]).toMatchObject({
      name: 'Web Development',
      slug: 'web-development',
      publishedCourseCount: 2,
    });

    const pipeline = aggSpy.mock.calls[0][0];
    expect(pipeline[0]).toEqual({ $match: { isActive: true } });
    expect(pipeline[1]).toEqual({ $sort: { name: 1 } });
    expect(JSON.stringify(pipeline[2])).toContain('"$isPublished",true');
    expect(pipeline[3]).toEqual({
      $project: {
        _id: 1,
        name: 1,
        slug: 1,
        description: 1,
        publishedCourseCount: {
          $ifNull: [{ $arrayElemAt: ['$courseStats.count', 0] }, 0],
        },
      },
    });

    for (const cat of response.body.data.categories) {
      expect(Object.keys(cat).sort()).toEqual([
        '_id',
        'description',
        'name',
        'publishedCourseCount',
        'slug',
      ]);
      expect(cat.isActive).toBeUndefined();
      expect(cat.__v).toBeUndefined();
    }
  });

  it('allows authenticated users to access GET /api/categories', async () => {
    const userId = makeId('01');
    const token = signAuthToken({ _id: userId, role: 'student', tokenVersion: 0 });
    jest.spyOn(User, 'findById').mockResolvedValue({
      _id: userId,
      role: 'student',
      tokenVersion: 0,
      isActive: true,
    });
    jest.spyOn(Category, 'aggregate').mockResolvedValueOnce([]);

    const response = await request(app)
      .get('/api/categories')
      .set('Cookie', [`${env.cookieName}=${token}`]);

    expect(response.status).toBe(200);
    expect(response.body.data.categories).toEqual([]);
  });

  it('forwards database aggregation errors through centralized error handling', async () => {
    jest
      .spyOn(Category, 'aggregate')
      .mockRejectedValueOnce(new Error('Database aggregation failed'));

    const response = await request(app).get('/api/categories');

    expect(response.status).toBe(500);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('INTERNAL_SERVER_ERROR');
  });

  it('ignores unexpected or spoofed query parameters such as isActive=false and still enforces active-only match', async () => {
    const aggSpy = jest.spyOn(Category, 'aggregate').mockResolvedValueOnce([]);

    const response = await request(app).get(
      '/api/categories?isActive=false&includeInactive=true'
    );

    expect(response.status).toBe(200);
    expect(aggSpy.mock.calls[0][0][0]).toEqual({ $match: { isActive: true } });
  });
});
