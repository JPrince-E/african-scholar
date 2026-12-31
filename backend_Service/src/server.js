require('dotenv').config();
const { Sentry, isSentryEnabled } = require('./config/sentry');
const { metricsMiddleware, metricsHandler } = require('./config/metrics');
const express = require('express');
const compression = require('compression');
const cors = require('cors');
const path = require('path');

const { sequelize } = require('./models');

// Route imports
const authRoutes = require('./routes/authRoutes');
const profileRoutes = require('./routes/profileRoutes');
const awardRoutes = require('./routes/awardRoutes');
const adminRoutes = require('./routes/adminRoutes');
const sponsorRoutes = require('./routes/sponsorRoutes');
const uploadRoutes = require('./routes/uploadRoutes');
const publicationRoutes = require('./routes/publicationRoutes');
const verifyRoutes = require('./routes/verifyRoutes');
const refereeRoutes = require('./routes/refereeRoutes');
const juryRoutes = require('./routes/juryRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const advertisementRoutes = require('./routes/advertisementRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const seoRoutes = require('./routes/seoRoutes');
const contactRoutes = require('./routes/contactRoutes');
const initiativeRoutes = require('./routes/initiativeRoutes');
const supportRoutes = require('./routes/supportRoutes');
const { ensureAdvertisementSchema, runAdLifecycleAutomation } = require('./controllers/advertisementController');
const { ensureInitiativesSchemaAndSeed } = require('./controllers/initiativeController');

const app = express();
const PORT = process.env.PORT || 5000;

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Baseline HTTP security headers across API and SEO responses
app.use((req, res, next) => {
  res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (req.path.startsWith('/api/seo/render')) {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self' https:; img-src * data:; style-src 'self' 'unsafe-inline' https:; script-src 'self' 'unsafe-inline'; frame-ancestors 'none'"
    );
  } else {
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  }
  next();
});

// Compress all JSON/text responses for fast page & directory loading
app.use(compression({ threshold: 1024 }));

// CORS setup supporting both user and admin portals and subdomains
const allowedOrigins = [
  'https://www.panafricanscholars.com',
  'https://panafricanscholars.com',
  'https://admin.panafricanscholars.com',
  'http://localhost:3000',
  'http://localhost:3001',
  'http://admin.localhost:3001',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:3001',
  process.env.CANONICAL_SITE_URL,
  process.env.USER_CLIENT_URL,
  process.env.ADMIN_CLIENT_URL,
  process.env.ADMIN_SUBDOMAIN_URL,
  process.env.CLIENT_URL
].filter(Boolean);

const isAllowedOrigin = (origin) => {
  if (!origin) return true; // Non-browser tools, curl, server-to-server webhooks
  if (allowedOrigins.some((allowed) => origin === allowed || origin.startsWith(`${allowed}/`))) {
    return true;
  }
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
    return true;
  }
  if (/^https:\/\/african-scholar[a-z0-9-]*\.vercel\.app$/i.test(origin)) {
    return true;
  }
  return false;
};

app.use(cors({
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true
}));

app.use(express.json({
  limit: '50mb',
  verify: (req, res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Track Prometheus HTTP metrics for Grafana dashboards
app.use(metricsMiddleware);

// Static uploads folder fallback (hardened against inline script execution)
app.use(
  '/uploads',
  (req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    next();
  },
  express.static(path.join(__dirname, '../uploads'))
);

// Prometheus metrics endpoint for Grafana / Grafana Cloud Alloy
app.get('/metrics', metricsHandler);

// Health check & root service status
app.get('/', (req, res) => {
  res.json({
    status: 'online',
    service: 'Pan-African Scholars API'
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    platform: 'Pan-African Scholars API',
    monitoring: {
      sentry: isSentryEnabled,
      prometheus: true
    },
    timestamp: new Date().toISOString()
  });
});

// Public read-only catalog cache headers for fast client & CDN repeat loads
app.use(['/api/awards', '/api/sponsors', '/api/analytics/continental-stats', '/api/initiatives'], (req, res, next) => {
  if (req.method === 'GET') {
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
  }
  next();
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/profiles', profileRoutes);
app.use('/api/awards', awardRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/sponsors', sponsorRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/publications', publicationRoutes);
app.use('/api/verify', verifyRoutes);
app.use('/api/referees', refereeRoutes);
app.use('/api/jury', juryRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/advertisements', advertisementRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/seo', seoRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/initiatives', initiativeRoutes);
app.use('/api/support', supportRoutes);


// Sentry Express error handler (must sit before custom error middleware)
if (isSentryEnabled) {
  Sentry.setupExpressErrorHandler(app);
}

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Error:', err);
  res.status(500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

// Database sync and server start
const startServer = async () => {
  try {
    await sequelize.authenticate();
    console.log(`✅ Connected to ${sequelize.getDialect()} database.`);

    // Sync database schema (alter ensures columns and tables are created without dropping)
    await sequelize.sync({ alter: false });
    await ensureAdvertisementSchema();
    await ensureInitiativesSchemaAndSeed();
    console.log('✅ Database models synchronized.');

    // Ensure high-speed ranking & directory filter indexes exist without blocking boot
    const dialect = sequelize.getDialect();
    if (dialect === 'postgres') {
      const pgGuards = [
        `ALTER TYPE "enum_users_role" ADD VALUE IF NOT EXISTS 'PARTNER'`,
        `ALTER TYPE "enum_users_role" ADD VALUE IF NOT EXISTS 'SUPPORT'`,
        `ALTER TYPE "enum_users_role" ADD VALUE IF NOT EXISTS 'AD_MANAGER'`,
        `ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0`,
        `ALTER TABLE users ADD COLUMN IF NOT EXISTS normalized_email VARCHAR(255)`,
        `ALTER TABLE users ADD COLUMN IF NOT EXISTS admin_permissions TEXT`,
        `ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verification_token_hash VARCHAR(255)`,
        `ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verification_expires_at TIMESTAMPTZ`,
        `ALTER TABLE users ADD COLUMN IF NOT EXISTS pending_email VARCHAR(255)`,
        `ALTER TABLE users ADD COLUMN IF NOT EXISTS pending_email_token_hash VARCHAR(255)`,
        `ALTER TABLE users ADD COLUMN IF NOT EXISTS pending_email_expires_at TIMESTAMPTZ`,
        `ALTER TABLE scholar_profiles ADD COLUMN IF NOT EXISTS residence_country VARCHAR(255)`,
        `CREATE INDEX IF NOT EXISTS idx_users_normalized_email ON users (normalized_email)`,
        `CREATE UNIQUE INDEX IF NOT EXISTS idx_award_apps_user_award_unique ON award_applications (user_id, award_id)`,
        `CREATE UNIQUE INDEX IF NOT EXISTS idx_award_apps_paid_ref_unique ON award_applications (payment_reference) WHERE payment_status = 'PAID' AND payment_reference IS NOT NULL`,
        `CREATE UNIQUE INDEX IF NOT EXISTS idx_ads_paid_ref_unique ON advertisements (payment_reference) WHERE payment_status = 'PAID' AND payment_reference IS NOT NULL`,
        `CREATE EXTENSION IF NOT EXISTS pg_trgm`,
        `CREATE INDEX IF NOT EXISTS idx_scholar_profiles_trgm_first ON scholar_profiles USING gin (first_name gin_trgm_ops)`,
        `CREATE INDEX IF NOT EXISTS idx_scholar_profiles_trgm_surname ON scholar_profiles USING gin (surname gin_trgm_ops)`,
        `CREATE INDEX IF NOT EXISTS idx_scholar_profiles_trgm_uni ON scholar_profiles USING gin (university_name gin_trgm_ops)`
      ];
      for (const sql of pgGuards) {
        await sequelize.query(sql).catch((err) => {
          console.warn('Postgres schema/index notice:', err.message);
        });
      }
    }
    if (dialect === 'postgres' || dialect === 'sqlite') {
      const indexSqls = [
        'CREATE INDEX IF NOT EXISTS idx_scholar_profiles_citations ON scholar_profiles (citations_count DESC)',
        'CREATE INDEX IF NOT EXISTS idx_scholar_profiles_hindex ON scholar_profiles (google_h_index DESC)',
        'CREATE INDEX IF NOT EXISTS idx_scholar_profiles_pubs ON scholar_profiles (publications_count DESC)',
        'CREATE INDEX IF NOT EXISTS idx_scholar_profiles_country ON scholar_profiles (country)',
        'CREATE INDEX IF NOT EXISTS idx_scholar_profiles_university ON scholar_profiles (university_name)'
      ];
      for (const sql of indexSqls) {
        await sequelize.query(sql).catch((err) => {
          console.warn('Index setup notice:', err.message);
        });
      }
    }

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 Pan-African Scholars API running on http://0.0.0.0:${PORT}`);
    });

    // Automated post-approval ad lifecycle sweeper (expires ended campaigns every 5 minutes)
    runAdLifecycleAutomation().catch(() => {});
    const adLifecycleTimer = setInterval(() => {
      runAdLifecycleAutomation().catch((err) => {
        console.warn('Scheduled ad lifecycle sweep warning:', err.message);
      });
    }, 5 * 60 * 1000);
    if (typeof adLifecycleTimer.unref === 'function') {
      adLifecycleTimer.unref();
    }

    // Automated cleanup for abandoned unverified accounts (>14 days old)
    const cleanupStaleUnverified = async () => {
      try {
        const cutoff = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
        await sequelize.query(
          `DELETE FROM users WHERE is_verified = FALSE AND role IN ('SCHOLAR', 'PARTNER') AND created_at < :cutoff`,
          { replacements: { cutoff } }
        );
      } catch (err) {
        console.warn('Unverified cleanup warning:', err.message);
      }
    };
    const initialCleanupTimer = setTimeout(cleanupStaleUnverified, 60 * 1000);
    if (typeof initialCleanupTimer.unref === 'function') initialCleanupTimer.unref();
    const dailyCleanupTimer = setInterval(cleanupStaleUnverified, 24 * 60 * 60 * 1000);
    if (typeof dailyCleanupTimer.unref === 'function') dailyCleanupTimer.unref();
  } catch (error) {
    console.error('❌ Failed to start backend server:', error);
    process.exit(1);
  }
};

startServer();
