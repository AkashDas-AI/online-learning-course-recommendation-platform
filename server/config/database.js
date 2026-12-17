import dns from 'node:dns';
import mongoose from 'mongoose';
import env from './env.js';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let connectionPromise = null;
let listenersRegistered = false;

const registerConnectionEvents = (connection = mongoose.connection) => {
  if (listenersRegistered && connection === mongoose.connection) return;
  if (connection === mongoose.connection) {
    listenersRegistered = true;
  }

  connection.on('connected', () => {
    console.log('MongoDB connection established.');
  });

  connection.on('error', (error) => {
    console.error('MongoDB connection error:', error.message);
  });

  connection.on('disconnected', () => {
    console.warn('MongoDB connection closed.');
  });

  connection.on('reconnected', () => {
    console.log('MongoDB reconnected.');
  });
};

export const getDatabaseState = (dbClient = mongoose) => {
  const readyState = dbClient.connection.readyState;
  return {
    readyState,
    status: READY_STATE_LABELS[readyState] || 'unknown',
  };
};

export const applyDnsServers = (
  servers = env.dnsServers,
  dnsClient = dns
) => {
  if (Array.isArray(servers) && servers.length > 0) {
    dnsClient.setServers([...servers]);
  }
};

export const connectDatabase = async (
  uri = env.mongodbUri,
  dbClient = mongoose,
  dnsClient = dns
) => {
  if (dbClient.connection.readyState === 1) {
    return dbClient.connection;
  }

  if (connectionPromise && dbClient === mongoose) {
    return connectionPromise;
  }

  if (
    typeof uri !== 'string' ||
    (!uri.startsWith('mongodb://') && !uri.startsWith('mongodb+srv://'))
  ) {
    throw new Error(
      'Cannot connect to MongoDB: missing or invalid MONGODB_URI.'
    );
  }

  applyDnsServers(env.dnsServers, dnsClient);
  registerConnectionEvents(dbClient.connection);

  const pending = dbClient
    .connect(uri, {
      serverSelectionTimeoutMS: env.mongoServerSelectionTimeoutMs,
      socketTimeoutMS: env.mongoSocketTimeoutMs,
    })
    .then(() => dbClient.connection)
    .finally(() => {
      if (dbClient === mongoose) {
        connectionPromise = null;
      }
    });

  if (dbClient === mongoose) {
    connectionPromise = pending;
  }

  return pending;
};

export const disconnectDatabase = async (dbClient = mongoose) => {
  if (dbClient.connection.readyState === 0) {
    return;
  }

  await dbClient.disconnect();
};
