import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  backendEnv,
  getConfiguredCorsOrigins,
  getConfigGaps,
  isCourierWebhookConfigured,
  isLiveDatabaseConfigured,
  isPersistentFinanceEnabled,
  assertProductionConfig,
} from './config/env.js';
import { aiRouter } from './modules/ai/aiRoutes.js';
import { aiConnectRouter } from './modules/ai-connect/routes/aiConnectRoutes.js';
import { messagingRouter } from './modules/messaging/messagingRoutes.js';
import { wholesaleRouter } from './modules/wholesale/wholesaleRoutes.js';
import { walletRouter } from './modules/wallet/walletRoutes.js';
import { escrowRouter } from './modules/escrow/escrowRoutes.js';
import { orderRouter } from './modules/orders/orderRoutes.js';
import { logisticsRouter } from './modules/logistics/logisticsRoutes.js';
import { vendorRouter } from './modules/vendors/vendorRoutes.js';
import { retailRouter } from './modules/retail/retailRoutes.js';
import { authRouter } from './modules/auth/authRoutes.js';
import { catalogRouter } from './modules/catalog/catalogRoutes.js';
import { analyticsRouter } from './modules/analytics/analyticsRoutes.js';
import { notificationRouter } from './modules/notifications/notificationRoutes.js';
import { paymentRouter } from './modules/payment/paymentRoutes.js';
import rfqRouter from './modules/rfq/rfqRoutes.js';
import identityRouter from './modules/identity/identityRoutes.js';
import storageRouter from './modules/storage/storageRoutes.js';
import { socialRouter } from './modules/social/socialRoutes.js';
import { contentTypeRouter } from './modules/content-types/contentTypeRoutes.js';
import { contentRouter } from './modules/content/contentRoutes.js';
import { demandRouter } from './modules/content-demand/demandRoutes.js';
import { youtubeRouter } from './modules/youtube/youtubeRoutes.js';
import { composerAiRouter } from './modules/composer-ai/composerAiRoutes.js';
import { contentJobRouter } from './modules/content-jobs/jobRoutes.js';
import { startContentLifecycleScheduler } from './modules/content-jobs/lifecycleJobService.js';
import { resolveFirebaseProjectId } from './middleware/requireFirebaseAuth.js';
import { aiRateLimiter, authRateLimiter, generalRateLimiter } from './middleware/rateLimit.js';
import { sanitizeApiInputs } from './middleware/sanitize.js';
import { securityHeadersMiddleware } from './middleware/securityHeaders.js';
import { auditMiddleware } from './middleware/audit.js';
import { checkDatabaseConnection, supabaseAdmin } from './services/dbService.js';
import { logger } from './services/logger.js';
import {
  assertAiVaultReadyForProduction,
  isVaultConfiguredForProduction,
} from './modules/ai-connect/security/credentialVault.js';
import { asyncRoute, isMissingSchemaTableError } from './utils/asyncRoute.js';
import { isAllowedApiOrigin } from './utils/cors.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const portArgIndex = process.argv.indexOf('--port');
const eqPortArg = process.argv.find((arg) => arg.startsWith('--port='));
const cliPort = eqPortArg
  ? Number(eqPortArg.slice('--port='.length))
  : portArgIndex !== -1
    ? Number(process.argv[portArgIndex + 1])
    : Number.NaN;
const PORT = Number.isFinite(cliPort) && cliPort > 0 ? cliPort : backendEnv.port;

app.set('trust proxy', 1);
app.use(securityHeadersMiddleware);

const configuredOrigins = getConfiguredCorsOrigins();

app.use('/api', (req, res, next) => {
  const corsMiddleware = cors({
    origin: (origin, callback) => {
      if (isAllowedApiOrigin(origin, req, configuredOrigins, backendEnv.isProduction)) {
        callback(null, true);
        return;
      }
      callback(new Error('Origin is not allowed by CORS.'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'X-Idempotency-Key',
      'X-Courier-Signature',
      'X-Payment-Signature',
      'X-Webhook-Signature',
      'X-Courier-Secret',
      'X-Payment-Secret',
    ],
  });
  corsMiddleware(req, res, next);
});

app.use(
  express.json({
    limit: '10mb',
    verify: (req, _res, buf) => {
      (req as Request & { rawBody?: Buffer }).rawBody = buf;
    },
  })
);

const assetCandidates = [
  path.resolve(__dirname, 'apps/frontend/src/assets'),
  path.resolve(__dirname, '../frontend/src/assets'),
  path.resolve(process.cwd(), 'apps/frontend/src/assets'),
  path.resolve(process.cwd(), 'src/assets'),
];
const assetPath = assetCandidates.find((c) => fs.existsSync(c));
if (assetPath) {
  app.use('/src/assets', express.static(assetPath));
}

app.use('/api', sanitizeApiInputs);
app.use('/api', auditMiddleware);
app.use('/api', generalRateLimiter);

app.use('/api/ai', aiRateLimiter, aiRouter);
app.use('/api/ai/connect', aiRateLimiter, aiConnectRouter);
app.use('/api/messages', messagingRouter);
app.use('/api/wholesale', wholesaleRouter);
app.use('/api/wallet', walletRouter);
app.use('/api/escrow', escrowRouter);
app.use('/api/orders', orderRouter);
app.use('/api/logistics', logisticsRouter);
app.use('/api/vendors', vendorRouter);
app.use('/api/retail', retailRouter);
app.use('/api/auth', authRateLimiter, authRouter);
app.use('/api/catalog', catalogRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/notifications', notificationRouter);
app.use('/api/payment', paymentRouter);
app.use('/api/rfq', rfqRouter);
app.use('/api/forecasting', rfqRouter);
app.use('/api/identity', identityRouter);
app.use('/api/storage', storageRouter);

app.use('/api/v1/ai/connect', aiRateLimiter, aiConnectRouter);
app.use('/api/v1/ai', aiRateLimiter, aiRouter);
app.use('/api/v1/messages', messagingRouter);
app.use('/api/v1/wholesale', wholesaleRouter);
app.use('/api/v1/wallet', walletRouter);
app.use('/api/v1/escrow', escrowRouter);
app.use('/api/v1/orders', orderRouter);
app.use('/api/v1/logistics', logisticsRouter);
app.use('/api/v1/vendors', vendorRouter);
app.use('/api/v1/retail', retailRouter);
app.use('/api/v1/auth', authRateLimiter, authRouter);
app.use('/api/v1/catalog', catalogRouter);
app.use('/api/v1/analytics', analyticsRouter);
app.use('/api/v1/notifications', notificationRouter);
app.use('/api/v1/payment', paymentRouter);
app.use('/api/v1/rfq', rfqRouter);
app.use('/api/v1/forecasting', rfqRouter);
app.use('/api/v1/identity', identityRouter);
app.use('/api/v1/verifications', identityRouter);
app.use('/api/v1/storage', storageRouter);
app.use('/api/feed', socialRouter);
app.use('/api/social', socialRouter);
app.use('/api/v1/feed', socialRouter);
app.use('/api/v1/social', socialRouter);
app.use('/api/content-types', contentTypeRouter);
app.use('/api/v1/content-types', contentTypeRouter);
app.use('/api/content', contentRouter);
app.use('/api/v1/content', contentRouter);
app.use('/api/demands', demandRouter);
app.use('/api/v1/demands', demandRouter);
app.use('/api/youtube', youtubeRouter);
app.use('/api/v1/youtube', youtubeRouter);
app.use('/api/composer-ai', aiRateLimiter, composerAiRouter);
app.use('/api/v1/composer-ai', aiRateLimiter, composerAiRouter);
app.use('/api/jobs/content-lifecycle', contentJobRouter);
app.use('/api/v1/jobs/content-lifecycle', contentJobRouter);

const handleHealthCheck = async (_req: Request, res: Response) => {
  const dbStatus = await checkDatabaseConnection();
  const configWarnings = assertProductionConfig();
  const configGaps = getConfigGaps();
  res.json({
    status: 'ok',
    version: '1.7.0',
    environment: process.env.NODE_ENV || 'development',
    architecture: {
      backend: 'Render Web Service (Node.js/Express)',
      database: dbStatus,
      prismaConfigured: Boolean(process.env.DATABASE_URL),
      supabaseAdminConfigured: Boolean(supabaseAdmin) && isLiveDatabaseConfigured(),
      persistentFinanceReady: isPersistentFinanceEnabled(),
      aiVaultConfigured: isVaultConfiguredForProduction(),
      courierWebhooksReady: isCourierWebhookConfigured(),
      firebaseProject: resolveFirebaseProjectId() || backendEnv.firebaseProjectId,
      storageBackend: supabaseAdmin ? 'Supabase Storage (Signed Assets)' : 'Filename Fallback (No Cloud Bucket)',
      auth: 'Firebase Authentication (Spark Free Tier)',
      frontend: 'Vercel (Vite React SPA)',
      firebaseHostingRequired: false,
    },
    configGaps,
    configWarnings,
  });
};

app.get(['/api/health', '/api/v1/health'], asyncRoute(handleHealthCheck));

async function startServer() {
  try {
    await assertAiVaultReadyForProduction();
  } catch (vaultErr) {
    const hasExplicitKey = Boolean(process.env.AI_VAULT_MASTER_KEY?.trim());
    const isCloudRunManaged = Boolean(
      process.env.K_SERVICE ||
        process.env.K_REVISION ||
        process.env.K_CONFIGURATION ||
        process.env.CLOUD_RUN_JOB
    );
    if (!hasExplicitKey && isCloudRunManaged && process.env.AI_VAULT_STRICT_BOOT !== 'true') {
      logger.warn(
        '[CredentialVault] AI_VAULT_MASTER_KEY is unset on Cloud Run; booting with BYOK vault locked (fail-closed until configured).',
        {
          module: 'server',
          error: vaultErr instanceof Error ? vaultErr.message : String(vaultErr),
        }
      );
    } else {
      throw vaultErr;
    }
  }
  const bootWarnings = assertProductionConfig();
  for (const w of bootWarnings) {
    logger.info(`[config] ${w}`, { module: 'server' });
  }
  startContentLifecycleScheduler(60_000);

  let viteInstance: { close: () => Promise<void> } | null = null;

  if (process.env.NODE_ENV === 'production') {
    const distCandidates = [
      path.resolve(__dirname, 'dist'),
      path.resolve(process.cwd(), 'dist'),
      path.resolve(__dirname, 'apps/frontend/dist'),
      path.resolve(__dirname, '../frontend/dist'),
      path.resolve(process.cwd(), 'apps/frontend/dist'),
    ];
    const distPath = distCandidates.find((candidate) => fs.existsSync(candidate)) || distCandidates[0];
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (req: Request, res: Response) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'API route not found.' });
          return;
        }
        res.sendFile(path.resolve(distPath, 'index.html'));
      });
    }
  } else {
    const frontendCandidates = [
      path.resolve(__dirname, '../frontend'),
      path.resolve(__dirname, 'apps/frontend'),
      path.resolve(process.cwd(), 'apps/frontend'),
    ];
    const frontendRoot = frontendCandidates.find((c) => fs.existsSync(c)) || frontendCandidates[0];
    const configFile = path.resolve(frontendRoot, 'vite.config.ts');
    const { createServer } = await import('vite');
    const vite = await createServer({
      root: frontendRoot,
      configFile: configFile,
      server: {
        middlewareMode: true,
        host: '0.0.0.0',
        port: PORT,
        strictPort: false,
        allowedHosts: true,
        proxy: {},
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    viteInstance = vite;

    app.use('/api', (_req: Request, res: Response) => {
      res.status(404).json({ error: 'API route not found.' });
    });

    app.use(async (req: Request, res: Response, next) => {
      if (req.method === 'GET' && req.path === '/@vite/client') {
        try {
          const transformed = await vite.transformRequest('/@vite/client');
          if (transformed?.code) {
            const safeClientCode = transformed.code.replace(
              /transport\.connect\([^;]*\);/,
              '/* HMR WebSocket connection disabled */'
            );
            res
              .status(200)
              .set({
                'Content-Type': 'application/javascript; charset=utf-8',
                'Cache-Control': 'no-cache',
              })
              .send(safeClientCode);
            return;
          }
        } catch {
          // Fall through
        }
      }
      next();
    });

    app.use(vite.middlewares);
  }

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    if (res.headersSent) return;
    if (err?.message === 'Origin is not allowed by CORS.') {
      res.status(403).json({ error: 'Origin is not allowed by CORS.' });
      return;
    }
    if (err?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON request payload.' });
      return;
    }
    if (err?.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request payload is too large.' });
      return;
    }
    if (isMissingSchemaTableError(err)) {
      logger.info('server.schema_migration_pending', {
        module: 'server',
        reason: 'universal_content_migration_pending',
        migration: '20261202_universal_content_publishing.sql',
      });
      res.status(503).json({
        success: false,
        migrationPending: true,
        error: 'Database schema migration pending for this feature.',
      });
      return;
    }
    logger.error('server.unhandled_error', {
      module: 'server',
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({ error: 'Internal server error.' });
  });

  const listenWithRetry = (attempt = 0): void => {
    const httpServer = app.listen(PORT, '0.0.0.0', () => {
      logger.info('PaikarMart Super App Server started', { module: 'server', port: PORT });
    });

    httpServer.on('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE' && attempt < 6) {
        logger.info(`Port ${PORT} busy, retrying listen (attempt ${attempt + 1})`, { module: 'server' });
        setTimeout(() => listenWithRetry(attempt + 1), 400);
        return;
      }
      logger.error('server.listen_failed', {
        module: 'server',
        port: PORT,
        code: err.code,
        error: err.message,
      });
      process.exit(1);
    });

    const shutdown = async () => {
      try {
        httpServer.close();
      } catch {
        // ignore
      }
      if (viteInstance) {
        try {
          await viteInstance.close();
        } catch {
          // ignore
        }
      }
      process.exit(0);
    };

    process.once('SIGTERM', () => {
      void shutdown();
    });
    process.once('SIGINT', () => {
      void shutdown();
    });
  };

  listenWithRetry();
}

process.on('unhandledRejection', (reason) => {
  logger.error('server.unhandled_rejection', {
    module: 'server',
    error: reason instanceof Error ? reason.message : String(reason),
  });
});

startServer().catch((err) => {
  logger.error('server.startup_failed', {
    module: 'server',
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
