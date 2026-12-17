import { jest } from '@jest/globals';
import {
  parseCliArgs,
  promoteStudentToInstructor,
} from '../scripts/promoteInstructor.js';

describe('Development Instructor Promotion Utility (promoteInstructor.js)', () => {
  const makeMocks = (userDoc = null) => {
    const connectDb = jest.fn().mockResolvedValue();
    const disconnectDb = jest.fn().mockResolvedValue();
    const userModel = {
      findOne: jest.fn().mockResolvedValue(userDoc),
    };
    return { connectDb, disconnectDb, userModel };
  };

  describe('CLI Argument Parsing', () => {
    it('parses --email and --confirm flags and rejects arbitrary --role flags', () => {
      expect(
        parseCliArgs(['--email=Instructor@Example.com', '--confirm'])
      ).toEqual({
        email: 'Instructor@Example.com',
        confirm: true,
      });

      expect(() =>
        parseCliArgs(['--email=a@b.com', '--role=admin', '--confirm'])
      ).toThrow('Arbitrary role arguments are not permitted');
    });
  });

  describe('Environment & Confirmation Safeguards', () => {
    it('refuses to run in production or non-development environments before connecting to DB', async () => {
      const { connectDb, disconnectDb, userModel } = makeMocks();

      await expect(
        promoteStudentToInstructor({
          email: 'user@example.com',
          confirm: true,
          nodeEnv: 'production',
          userModel,
          connectDb,
          disconnectDb,
        })
      ).rejects.toThrow('restricted to NODE_ENV=development');

      await expect(
        promoteStudentToInstructor({
          email: 'user@example.com',
          confirm: true,
          nodeEnv: 'test',
          userModel,
          connectDb,
          disconnectDb,
        })
      ).rejects.toThrow('restricted to NODE_ENV=development');

      expect(connectDb).not.toHaveBeenCalled();
      expect(userModel.findOne).not.toHaveBeenCalled();
    });

    it('refuses to run without explicit --confirm safeguard', async () => {
      const { connectDb, disconnectDb, userModel } = makeMocks();

      await expect(
        promoteStudentToInstructor({
          email: 'user@example.com',
          confirm: false,
          nodeEnv: 'development',
          userModel,
          connectDb,
          disconnectDb,
        })
      ).rejects.toThrow('Confirmation flag required');

      expect(connectDb).not.toHaveBeenCalled();
    });

    it('rejects missing or malformed email arguments without touching DB', async () => {
      const { connectDb, disconnectDb, userModel } = makeMocks();

      await expect(
        promoteStudentToInstructor({
          email: '',
          confirm: true,
          nodeEnv: 'development',
          userModel,
          connectDb,
          disconnectDb,
        })
      ).rejects.toThrow('valid registered email address');

      await expect(
        promoteStudentToInstructor({
          email: 'invalid-email',
          confirm: true,
          nodeEnv: 'development',
          userModel,
          connectDb,
          disconnectDb,
        })
      ).rejects.toThrow('valid registered email address');

      expect(connectDb).not.toHaveBeenCalled();
    });
  });

  describe('Promotion, Idempotency & Admin Protection', () => {
    it('promotes an existing student to instructor while preserving all other account fields', async () => {
      const saveMock = jest.fn().mockResolvedValue(true);
      const userDoc = {
        _id: '65f000000000000000000088',
        name: 'Instructor Test',
        email: 'instructor.test@example.com',
        passwordHash: '$2b$12$preservedHashValue',
        role: 'student',
        skillLevel: 'Intermediate',
        interests: ['MERN', 'AI'],
        isActive: true,
        termsAcceptedAt: new Date('2026-12-17T00:00:00.000Z'),
        policyVersion: '2026-12-v1',
        save: saveMock,
      };
      const { connectDb, disconnectDb, userModel } = makeMocks(userDoc);

      const result = await promoteStudentToInstructor({
        email: '  INSTRUCTOR.Test@Example.com ',
        confirm: true,
        nodeEnv: 'development',
        userModel,
        connectDb,
        disconnectDb,
      });

      expect(connectDb).toHaveBeenCalledTimes(1);
      expect(userModel.findOne).toHaveBeenCalledWith({
        email: 'instructor.test@example.com',
      });
      expect(saveMock).toHaveBeenCalledTimes(1);
      expect(userDoc.role).toBe('instructor');
      expect(userDoc.name).toBe('Instructor Test');
      expect(userDoc.passwordHash).toBe('$2b$12$preservedHashValue');
      expect(userDoc.skillLevel).toBe('Intermediate');
      expect(userDoc.interests).toEqual(['MERN', 'AI']);
      expect(userDoc.policyVersion).toBe('2026-12-v1');
      expect(result).toEqual({
        status: 'promoted',
        id: '65f000000000000000000088',
        email: 'instructor.test@example.com',
        role: 'instructor',
        message: 'Student account promoted to instructor.',
      });
      expect(disconnectDb).toHaveBeenCalledTimes(1);
    });

    it('is idempotent when account is already an instructor', async () => {
      const saveMock = jest.fn();
      const userDoc = {
        _id: '65f000000000000000000089',
        email: 'already@example.com',
        role: 'instructor',
        save: saveMock,
      };
      const { connectDb, disconnectDb, userModel } = makeMocks(userDoc);

      const result = await promoteStudentToInstructor({
        email: 'already@example.com',
        confirm: true,
        nodeEnv: 'development',
        userModel,
        connectDb,
        disconnectDb,
      });

      expect(saveMock).not.toHaveBeenCalled();
      expect(result.status).toBe('unchanged');
      expect(result.role).toBe('instructor');
      expect(disconnectDb).toHaveBeenCalledTimes(1);
    });

    it('refuses to modify an administrator account and closes DB cleanly', async () => {
      const saveMock = jest.fn();
      const adminDoc = {
        _id: '65f000000000000000000090',
        email: 'admin@example.com',
        role: 'admin',
        save: saveMock,
      };
      const { connectDb, disconnectDb, userModel } = makeMocks(adminDoc);

      await expect(
        promoteStudentToInstructor({
          email: 'admin@example.com',
          confirm: true,
          nodeEnv: 'development',
          userModel,
          connectDb,
          disconnectDb,
        })
      ).rejects.toThrow('Refusing to modify administrator account');

      expect(saveMock).not.toHaveBeenCalled();
      expect(adminDoc.role).toBe('admin');
      expect(disconnectDb).toHaveBeenCalledTimes(1);
    });

    it('handles missing user safely and closes DB connection', async () => {
      const { connectDb, disconnectDb, userModel } = makeMocks(null);

      await expect(
        promoteStudentToInstructor({
          email: 'missing@example.com',
          confirm: true,
          nodeEnv: 'development',
          userModel,
          connectDb,
          disconnectDb,
        })
      ).rejects.toThrow('No registered user found');

      expect(disconnectDb).toHaveBeenCalledTimes(1);
    });
  });
});
