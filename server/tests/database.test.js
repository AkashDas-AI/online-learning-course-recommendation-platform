import { jest } from '@jest/globals';
import mongoose from 'mongoose';
import {
  connectDatabase,
  disconnectDatabase,
  getDatabaseState,
} from '../config/database.js';
import { createShutdownHandler, startServer } from '../server.js';
import env from '../config/env.js';

describe('Database Configuration & Connection Foundation', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Environment Configuration (env.js)', () => {
    it('allows unset MONGODB_URI in test mode while providing timeout defaults', () => {
      expect(env.isTest).toBe(true);
      expect(env.mongodbUri).toBeNull();
      expect(env.mongoServerSelectionTimeoutMs).toBe(5000);
      expect(env.mongoSocketTimeoutMs).toBe(45000);
    });
  });

  describe('connectDatabase & disconnectDatabase', () => {
    it('rejects missing or malformed URIs without invoking mongoose.connect or leaking URI', async () => {
      const connectSpy = jest.spyOn(mongoose, 'connect');
      const secretUri = 'https://user:supersecret@cluster.example.com/db';

      await expect(connectDatabase(null)).rejects.toThrow(
        'Cannot connect to MongoDB: missing or invalid MONGODB_URI.'
      );
      await expect(connectDatabase(secretUri)).rejects.toThrow(
        'Cannot connect to MongoDB: missing or invalid MONGODB_URI.'
      );
      expect(connectSpy).not.toHaveBeenCalled();
    });

    it('connects with configured timeouts and deduplicates concurrent calls', async () => {
      let resolveConnect;
      const pendingConnect = new Promise((resolve) => {
        resolveConnect = resolve;
      });
      const connectSpy = jest
        .spyOn(mongoose, 'connect')
        .mockReturnValue(pendingConnect);

      const firstPromise = connectDatabase('mongodb://127.0.0.1:27017/testdb');
      const secondPromise = connectDatabase('mongodb://127.0.0.1:27017/testdb');

      expect(connectSpy).toHaveBeenCalledTimes(1);
      expect(connectSpy).toHaveBeenCalledWith(
        'mongodb://127.0.0.1:27017/testdb',
        {
          serverSelectionTimeoutMS: env.mongoServerSelectionTimeoutMs,
          socketTimeoutMS: env.mongoSocketTimeoutMs,
        }
      );

      resolveConnect(mongoose);
      await Promise.all([firstPromise, secondPromise]);
    });

    it('skips mongoose.connect when already connected', async () => {
      const mockClient = {
        connection: { readyState: 1, on: jest.fn() },
        connect: jest.fn(),
      };

      const conn = await connectDatabase(
        'mongodb://127.0.0.1:27017/testdb',
        mockClient
      );
      expect(conn).toBe(mockClient.connection);
      expect(mockClient.connect).not.toHaveBeenCalled();
      expect(getDatabaseState(mockClient)).toEqual({
        readyState: 1,
        status: 'connected',
      });
    });

    it('disconnectDatabase is a safe no-op when already disconnected and disconnects when connected', async () => {
      const disconnectedClient = {
        connection: { readyState: 0 },
        disconnect: jest.fn().mockResolvedValue(),
      };
      const connectedClient = {
        connection: { readyState: 1 },
        disconnect: jest.fn().mockResolvedValue(),
      };

      await disconnectDatabase(disconnectedClient);
      expect(disconnectedClient.disconnect).not.toHaveBeenCalled();

      await disconnectDatabase(connectedClient);
      expect(connectedClient.disconnect).toHaveBeenCalledTimes(1);
    });
  });

  describe('Server Startup & Graceful Shutdown Lifecycle', () => {
    it('does not start HTTP server and exits with code 1 when database connection fails', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      const connectDb = jest
        .fn()
        .mockRejectedValue(new Error('Connection refused'));
      const onExit = jest.fn();

      const result = await startServer({
        connectDb,
        port: 0,
        onExit,
        registerSignals: false,
      });

      expect(connectDb).toHaveBeenCalledTimes(1);
      expect(result).toBeNull();
      expect(onExit).toHaveBeenCalledWith(1);
    });

    it('starts HTTP server after DB connects and shuts down cleanly', async () => {
      jest.spyOn(console, 'log').mockImplementation(() => {});
      const connectDb = jest.fn().mockResolvedValue();
      const disconnectDb = jest.fn().mockResolvedValue();
      const onExit = jest.fn();

      const started = await startServer({
        connectDb,
        disconnectDb,
        port: 0,
        nodeEnv: 'test',
        onExit,
        registerSignals: false,
      });

      expect(connectDb).toHaveBeenCalledTimes(1);
      expect(started?.server.listening).toBe(true);

      await started.shutdown('SIGTERM');
      expect(started.server.listening).toBe(false);
      expect(disconnectDb).toHaveBeenCalledTimes(1);
      expect(onExit).toHaveBeenCalledWith(0);
    });

    it('shutdown handler is idempotent and safe when server is not listening', async () => {
      jest.spyOn(console, 'log').mockImplementation(() => {});
      const disconnectDb = jest.fn().mockResolvedValue();
      const onExit = jest.fn();

      const shutdown = createShutdownHandler({
        server: { listening: false },
        disconnectDb,
        onExit,
      });

      await shutdown('SIGINT');
      await shutdown('SIGTERM');

      expect(disconnectDb).toHaveBeenCalledTimes(1);
      expect(onExit).toHaveBeenCalledTimes(1);
      expect(onExit).toHaveBeenCalledWith(0);
    });
  });
});
