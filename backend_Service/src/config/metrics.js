const client = require('prom-client');

const register = new client.Registry();

register.setDefaultLabels({
  app: 'african-scholar-backend'
});

client.collectDefaultMetrics({ register });

const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests handled by the API',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register]
});

const httpRequestDurationSeconds = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register]
});

const httpRequestsInFlight = new client.Gauge({
  name: 'http_requests_in_flight',
  help: 'Current number of in-flight HTTP requests',
  registers: [register]
});

const resolveRouteLabel = (req) => {
  if (req.route && req.route.path) {
    return `${req.baseUrl || ''}${req.route.path}`;
  }
  if (req.path === '/metrics' || req.path === '/api/health') {
    return req.path;
  }
  return 'unmatched';
};

const metricsMiddleware = (req, res, next) => {
  if (req.path === '/metrics') {
    return next();
  }

  const startNs = process.hrtime.bigint();
  httpRequestsInFlight.inc();

  res.on('finish', () => {
    httpRequestsInFlight.dec();
    const durationSec = Number(process.hrtime.bigint() - startNs) / 1e9;
    const labels = {
      method: req.method,
      route: resolveRouteLabel(req),
      status_code: String(res.statusCode)
    };
    httpRequestsTotal.inc(labels);
    httpRequestDurationSeconds.observe(labels, durationSec);
  });

  next();
};

const metricsHandler = async (req, res) => {
  const requiredToken = (process.env.METRICS_BEARER_TOKEN || '').trim();
  if (requiredToken) {
    const authHeader = req.headers.authorization || '';
    if (authHeader !== `Bearer ${requiredToken}`) {
      return res.status(401).json({ success: false, message: 'Unauthorized metrics access' });
    }
  }

  try {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  register,
  metricsMiddleware,
  metricsHandler
};
