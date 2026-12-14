import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const API_BASE = __ENV.BASE_API_URL || 'https://african-scholar-production.up.railway.app';
const WEB_BASE = __ENV.BASE_WEB_URL || 'https://www.panafricanscholars.com';
const MAX_VUS = Number(__ENV.K6_MAX_VUS || 15);

export const errorRate = new Rate('errors');
export const directoryDuration = new Trend('directory_duration');

export const options = {
  stages: [
    { duration: '15s', target: Math.max(2, Math.floor(MAX_VUS / 3)) },
    { duration: '30s', target: MAX_VUS },
    { duration: '15s', target: 0 }
  ],
  thresholds: {
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(95)<2000'],
    errors: ['rate<0.02']
  }
};

export default function () {
  const healthRes = http.get(`${API_BASE}/api/health`);
  const healthOk = check(healthRes, {
    'health status 200': (r) => r.status === 200
  });
  errorRate.add(!healthOk);

  const dirRes = http.get(`${API_BASE}/api/profiles/directory?page=1&limit=24&sortBy=citations_count`);
  directoryDuration.add(dirRes.timings.duration);
  const dirOk = check(dirRes, {
    'directory status 200': (r) => r.status === 200,
    'directory returns total & scholars': (r) => {
      try {
        const body = r.json();
        return body && body.success === true && typeof body.total === 'number' && Array.isArray(body.scholars);
      } catch (_) {
        return false;
      }
    }
  });
  errorRate.add(!dirOk);

  const sheetRes = http.get(`${API_BASE}/api/profiles/directory-sheet?band=1&bandSize=1000`);
  const sheetOk = check(sheetRes, {
    'directory sheet status 200': (r) => r.status === 200
  });
  errorRate.add(!sheetOk);

  const awardsRes = http.get(`${API_BASE}/api/awards`);
  const awardsOk = check(awardsRes, {
    'awards status 200': (r) => r.status === 200
  });
  errorRate.add(!awardsOk);

  const statsRes = http.get(`${API_BASE}/api/analytics/continental-stats`);
  const statsOk = check(statsRes, {
    'continental stats status 200': (r) => r.status === 200
  });
  errorRate.add(!statsOk);

  const adsRes = http.get(`${API_BASE}/api/advertisements/active`);
  const adsOk = check(adsRes, {
    'active ads status 200': (r) => r.status === 200
  });
  errorRate.add(!adsOk);

  if (!__ENV.SKIP_WEB) {
    const webRes = http.get(`${WEB_BASE}/`);
    const webOk = check(webRes, {
      'web homepage status 200': (r) => r.status === 200
    });
    errorRate.add(!webOk);
  }

  sleep(1);
}
