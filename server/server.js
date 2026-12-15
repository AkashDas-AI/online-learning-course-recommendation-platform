import http from 'node:http';
import env from './config/env.js';
import app from './app.js';

const server = http.createServer(app);

let isShuttingDown = false;

const shutdown = (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`Received ${signal}. Closing HTTP server gracefully...`);

  const forceExitTimer = setTimeout(() => {
    console.error('Graceful shutdown timed out. Forcing exit.');
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  server.close((error) => {
    clearTimeout(forceExitTimer);
    if (error) {
      console.error('Error while closing HTTP server:', error.message);
      process.exit(1);
    }
    console.log('HTTP server closed.');
    process.exit(0);
  });
};

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${env.port} is already in use.`);
  } else if (error.code === 'EACCES') {
    console.error(`Insufficient privileges to bind to port ${env.port}.`);
  } else {
    console.error('HTTP server startup error:', error.message);
  }
  process.exit(1);
});

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

server.listen(env.port, () => {
  console.log(`Server listening on port ${env.port} in ${env.nodeEnv} mode.`);
});
