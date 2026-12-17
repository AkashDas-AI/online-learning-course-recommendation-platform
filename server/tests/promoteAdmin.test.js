import { jest } from '@jest/globals';
import {
  parseAdminCliArgs,
  promoteUserToAdmin,
} from '../scripts/promoteAdmin.js';

describe('Development Admin Promotion Utility (promoteAdmin.js)', () => {
  const makeMocks = (userDoc = null) => {
    const connectDb = jest.fn().mockResolvedValue();
    const disconnectDb = jest.fn().mockResolvedValue();
    const userModel = {
      findOne: jest.fn().mockResolvedValue(userDoc),
    };
    return { connectDb, disconnectDb, userModel };
  };

  describe('CLI Argument & Env Parsing', () => {
    it('parses --email, positional email, PROMOTE_ADMIN_EMAIL env, and --confirm while rejecting --role', () => {
      expect(
        parseAdminCliArgs(['--email=Admin.Candidate@Example.com', '--confirm'], {})
      ).toEqual({
        email: 'Admin.Candidate@Example.com',
        confirm: true,
      });

      expect(
        parseAdminCliArgs(['--confirm'], {
          PROMOTE_ADMIN_EMAIL: 'env.admin@example.com',
        })
      ).toEqual({
        email: 'env.admin@example.com',
        confirm: true,
      });

      expect(() =>
        parseAdminCliArgs(['--email=a@b.com', '--role=student', '--confirm'], {})
      ).toThrow('Arbitrary role arguments are not permitted');
    });
  });

  describe('Environment, Confirmation & Email Safeguards', () => {
    it('refuses to run in production or test environments before connecting to DB', async () => {
      const { connectDb, disconnectDb, userModel } = makeMocks();

      await expect(
        promoteUserToAdmin({
          email: 'user@example.com',
          confirm: true,
          nodeEnv: 'production',
          userModel,
          connectDb,
          disconnectDb,
        })
      ).rejects.toThrow('restricted to NODE_ENV=development');

      await expect(
        promoteUserToAdmin({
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
        promoteUserToAdmin({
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

    it('rejects missing or malformed email arguments without connecting to DB', async () => {
      const { connectDb, disconnectDb, userModel } = makeMocks();

      await expect(
        promoteUserToAdmin({
          email: '',
          confirm: true,
          nodeEnv: 'development',
          userModel,
          connectDb,
          disconnectDb,
        })
      ).rejects.toThrow('valid registered email address');

      await expect(
        promoteUserToAdmin({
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

  describe('Account Validation, Promotion & Cleanup', () => {
    it('promotes an existing active account to admin while preserving all other fields', async () => {
      const saveMock = jest.fn().mockResolvedValue(true);
      const userDoc = {
        _id: '65f000000000000000000091',
        name: 'Instructor Two',
        email: 'instructor.test2@example.com',
        passwordHash: '$2b$12$preservedHashValue',
        role: 'instructor',
        skillLevel: 'Advanced',
        interests: ['Cloud'],
        isActive: true,
        policyVersion: '2026-12-v1',
        save: saveMock,
      };
      const { connectDb, disconnectDb, userModel } = makeMocks(userDoc);

      const result = await promoteUserToAdmin({
        email: '  INSTRUCTOR.Test2@Example.com ',
        confirm: true,
        nodeEnv: 'development',
        userModel,
        connectDb,
        disconnectDb,
      });

      expect(connectDb).toHaveBeenCalledTimes(1);
      expect(userModel.findOne).toHaveBeenCalledWith({
        email: 'instructor.test2@example.com',
      });
      expect(saveMock).toHaveBeenCalledTimes(1);
      expect(userDoc.role).toBe('admin');
      expect(userDoc.passwordHash).toBe('$2b$12$preservedHashValue');
      expect(userDoc.name).toBe('Instructor Two');
      expect(userDoc.skillLevel).toBe('Advanced');
      expect(result).toEqual({
        status: 'promoted',
        id: '65f000000000000000000091',
        email: 'instructor.test2@example.com',
        previousRole: 'instructor',
        role: 'admin',
        message: 'Account promoted from instructor to admin.',
      });
      expect(result.passwordHash).toBeUndefined();
      expect(disconnectDb).toHaveBeenCalledTimes(1);
    });

    it('rejects missing account and always closes DB connection', async () => {
      const { connectDb, disconnectDb, userModel } = makeMocks(null);

      await expect(
        promoteUserToAdmin({
          email: 'missing@example.com',
          confirm: true,
          nodeEnv: 'development',
          userModel,
          connectDb,
          disconnectDb,
        })
      ).rejects.toThrow('No registered user found');

      expect(connectDb).toHaveBeenCalledTimes(1);
      expect(disconnectDb).toHaveBeenCalledTimes(1);
    });

    it('rejects inactive account without saving and closes DB connection', async () => {
      const saveMock = jest.fn();
      const userDoc = {
        _id: '65f000000000000000000092',
        email: 'inactive@example.com',
        role: 'student',
        isActive: false,
        save: saveMock,
      };
      const { connectDb, disconnectDb, userModel } = makeMocks(userDoc);

      await expect(
        promoteUserToAdmin({
          email: 'inactive@example.com',
          confirm: true,
          nodeEnv: 'development',
          userModel,
          connectDb,
          disconnectDb,
        })
      ).rejects.toThrow('Account is inactive');

      expect(saveMock).not.toHaveBeenCalled();
      expect(disconnectDb).toHaveBeenCalledTimes(1);
    });

    it('is idempotent when account already has the admin role', async () => {
      const saveMock = jest.fn();
      const userDoc = {
        _id: '65f000000000000000000093',
        email: 'admin@example.com',
        role: 'admin',
        isActive: true,
        save: saveMock,
      };
      const { connectDb, disconnectDb, userModel } = makeMocks(userDoc);

      const result = await promoteUserToAdmin({
        email: 'admin@example.com',
        confirm: true,
        nodeEnv: 'development',
        userModel,
        connectDb,
        disconnectDb,
      });

      expect(saveMock).not.toHaveBeenCalled();
      expect(result.status).toBe('unchanged');
      expect(result.role).toBe('admin');
      expect(disconnectDb).toHaveBeenCalledTimes(1);
    });
  });
});
