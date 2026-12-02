console.log('Starting app.js');
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import fs from 'fs';

// Load .env from workspace root and current directory
const rootEnvPath = path.resolve(process.cwd(), '../.env');
if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
}
dotenv.config(); // also loads local .env if present

import logger from './config/logger.js';
import { connectDB } from './config/db.js';
import { Job } from './models/Job.js';
import { markEmailAsBounced } from './services/mail/imapReplyTracker.js';
import { queueManager } from './services/queue/queueService.js';
import { startFolderWatcher } from './services/importer/folderWatcher.js';

import statsRoutes from './routes/statsRoutes.js';
import jobRoutes from './routes/jobRoutes.js';
import queueRoutes from './routes/queueRoutes.js';
import emailRoutes from './routes/emailRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import importRoutes from './routes/importRoutes.js';
import jobgptRoutes from './routes/jobgptRoutes.js';
import pdfRoutes from './routes/pdfRoutes.js';
import learningRoutes from './routes/learningRoutes.js';
import financeRoutes from './routes/financeRoutes.js';
import sensorRoutes, { sensorIngestRouter } from './routes/sensorRoutes.js';
import authRoutes from './routes/authRoutes.js';
import freelanceRoutes from './routes/freelanceRoutes.js';
import { requireAuth } from './middleware/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const app = express();

// Middlewares
// In production set CLIENT_ORIGIN (comma-separated) to lock CORS to your deployed frontend.
const allowedOrigins = (process.env.CLIENT_ORIGIN || '').split(',').map((o) => o.trim()).filter(Boolean);
app.disable('x-powered-by');
app.set('trust proxy', process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY : false);
app.use(cors(allowedOrigins.length ? { origin: allowedOrigins } : undefined));
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
  });
  next();
});
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, res, next) => {
  if (!req.url.startsWith('/api/stats')) {
    logger.debug({ method: req.method, url: req.url }, 'Incoming request');
  }
  next();
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    service: 'JOB APPLICATION MAILER',
  });
});

// Public auth endpoints (login), then everything else requires a valid session
app.use('/api/auth', authRoutes);
// ESP32 ingestion: own device-key auth, intentionally before the owner-session gate
app.use('/api/poc-sensor', sensorIngestRouter);
app.use('/api', requireAuth);

// Mount Routes
app.use('/api/freelance', freelanceRoutes);
app.use('/api/learning', learningRoutes);
app.use('/api/finance', financeRoutes);
app.use('/api/poc-sensor', sensorRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/queue', queueRoutes);
app.use('/api/emails', emailRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/imports', importRoutes);
app.use('/api/jobgpt', jobgptRoutes);
app.use('/api/pdf', pdfRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
  logger.error({ err: err.message, stack: err.stack }, 'Unhandled error in request');
  res.status(err.status || 500).json({
    success: false,
    error: err.message || 'Internal Server Error',
  });
});

// Start Server helper
export async function startServer(port = process.env.PORT || 5080, host = process.env.HOST || '127.0.0.1') {
  try {
    await connectDB();
    await queueManager.recoverOrphanedJobs();
    queueManager.initScheduler();

    // Auto-record known bounce addresses if not already recorded or update if queued
    try {
      const existingAnsorbit = await Job.findOne({
        $or: [
          { normalizedHrEmail: 'dev@ansorbit.com' },
          { hrEmail: 'dev@ansorbit.com' },
        ],
      });
      if (!existingAnsorbit) {
        await markEmailAsBounced({
          email: 'dev@ansorbit.com',
          reason: '550 5.1.1 User does not exist - Address not found',
          rawError: 'The response from the remote server was: 550 5.1.1 User does not exist - Address not found',
        });
        logger.info('[Init] Successfully recorded dev@ansorbit.com as BOUNCED');
      }

      // Automatically update or record careers@novasolutions.tech as BOUNCED to purge from queue
      const existingNova = await Job.findOne({
        $or: [
          { normalizedHrEmail: 'careers@novasolutions.tech' },
          { hrEmail: 'careers@novasolutions.tech' },
        ],
      });
      if (!existingNova || existingNova.status !== 'BOUNCED') {
        await markEmailAsBounced({
          email: 'careers@novasolutions.tech',
          jobId: existingNova?._id,
          reason: "DNS Error: DNS type 'mx' lookup of novasolutions.tech responded with code SERVFAIL",
          rawError: "The response was: DNS Error: DNS type 'mx' lookup of novasolutions.tech responded with code SERVFAIL",
        });
        logger.info('[Init] Successfully recorded careers@novasolutions.tech as BOUNCED (DNS SERVFAIL)');
      }
    } catch (seedErr) {
      logger.debug({ err: seedErr.message }, '[Init] Skip auto-record');
    }


    // Start incoming folder watcher
    startFolderWatcher();

    const server = app.listen(port, host, () => {
      logger.info(`==================================================`);
      logger.info(`  JOB APPLICATION MAILER SERVER STARTED`);
      logger.info(`  Listening on: http://${host}:${port}`);
      logger.info(`  Environment: ${process.env.NODE_ENV || 'development'}`);
      logger.info(`  Dry Run Mode: ${process.env.DRY_RUN !== 'false' ? 'ENABLED' : 'DISABLED'}`);
      logger.info(`==================================================`);
    });

    // Gracefully release port on nodemon restart and termination
    process.once('SIGUSR2', () => {
      server.close(() => {
        process.kill(process.pid, 'SIGUSR2');
      });
    });

    process.on('SIGINT', () => {
      server.close(() => process.exit(0));
    });

    process.on('SIGTERM', () => {
      server.close(() => process.exit(0));
    });

    return server;
  } catch (error) {
    logger.error({ err: error.message }, 'Failed to start server');
    throw error;
  }
}

// Only start listener if run directly
if (process.env.NODE_ENV !== 'test') {
  startServer().catch((err) => {
    logger.error(err, 'Server startup fatal error');
    process.exit(1);
  });
}

export default app;
