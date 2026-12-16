import http from 'node:http';
import { pathToFileURL } from 'node:url';
import env from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import app from './app.js';

export const createShutdownHandler = ({
  server,
  disconnectDb = disconnectDatabase,
  onExit = (code) => process.exit(code),
  timeoutMs = 10000,
} = {}) => {
  let isShuttingDown = false;

  return async (signal) => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    console.log(`Received ${signal}. Closing HTTP server and database connection...`);

    const forceExitTimer = setTimeout(() => {
      console.error('Graceful shutdown timed out. Forcing exit.');
      onExit(1);
    }, timeoutMs);
    forceExitTimer.unref?.();

    let exitCode = 0;

    try {
      if (server?.listening) {
        await new Promise((resolve, reject) => {
          server.close((error) => {
            if (error) reject(error);
            else resolve();
          });
        });
        console.log('HTTP server closed.');
      }

      await disconnectDb();
    } catch (error) {
      console.error('Error during graceful shutdown:', error.message);
      exitCode = 1;
    } finally {
      clearTimeout(forceExitTimer);
      onExit(exitCode);
    }
  };
};

export const startServer = async ({
  appInstance = app,
  connectDb = connectDatabase,
  disconnectDb = disconnectDatabase,
  port = env.port,
  nodeEnv = env.nodeEnv,
  onExit = (code) => process.exit(code),
  registerSignals = true,
} = {}) => {
  try {
    await connectDb();
  } catch (error) {
    console.error('Database connection failed during startup:', error.message);
    onExit(1);
    return null;
  }

  const server = http.createServer(appInstance);
  const shutdown = createShutdownHandler({ server, disconnectDb, onExit });

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`Port ${port} is already in use.`);
    } else if (error.code === 'EACCES') {
      console.error(`Insufficient privileges to bind to port ${port}.`);
    } else {
      console.error('HTTP server startup error:', error.message);
    }
    shutdown('SERVER_ERROR');
  });

  if (registerSignals) {
    process.once('SIGINT', () => shutdown('SIGINT'));
    process.once('SIGTERM', () => shutdown('SIGTERM'));
  }

  await new Promise((resolve) => {
    server.listen(port, () => {
      console.log(`Server listening on port ${port} in ${nodeEnv} mode.`);
      resolve();
    });
  });

  return { server, shutdown };
};

const isDirectExecution =
  Boolean(process.argv[1]) &&
  pathToFileURL(process.argv[1]).href === import.meta.url;

if (isDirectExecution) {
  startServer();
}
