const USD_TO_NGN_RATE = 1500;

const AD_PLANS = {
  HOURLY: {
    tier: 'HOURLY',
    name: 'Hourly Spotlight',
    usd: 2,
    unitMs: 60 * 60 * 1000,
    maxUnits: 24,
    unitLabel: 'hour',
    priority: false
  },
  DAILY: {
    tier: 'DAILY',
    name: 'Daily Showcase',
    usd: 15,
    unitMs: 24 * 60 * 60 * 1000,
    maxUnits: 30,
    unitLabel: 'day',
    priority: false
  },
  WEEKLY: {
    tier: 'WEEKLY',
    name: 'Weekly Campaign',
    usd: 80,
    unitMs: 7 * 24 * 60 * 60 * 1000,
    maxUnits: 12,
    unitLabel: 'week',
    priority: false
  },
  MONTHLY: {
    tier: 'MONTHLY',
    name: 'Monthly Premium',
    usd: 250,
    unitMs: 30 * 24 * 60 * 60 * 1000,
    maxUnits: 12,
    unitLabel: 'month',
    priority: true
  },
  YEARLY: {
    tier: 'YEARLY',
    name: 'Annual Flagship Partner',
    usd: 2400,
    unitMs: 365 * 24 * 60 * 60 * 1000,
    maxUnits: 5,
    unitLabel: 'year',
    priority: true
  }
};

const VALID_PLACEMENTS = ['HERO_BANNER', 'SIDEBAR', 'DIRECTORY_FEED'];

function parseOptionalHour(val, min, max) {
  if (val === undefined || val === null || val === '') return null;
  const num = Number.parseInt(val, 10);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

function calculateAdQuote({ pricingTier, durationUnits = 1, dailyStartHour = null, dailyEndHour = null }) {
  const safeTier = AD_PLANS[pricingTier] ? pricingTier : 'MONTHLY';
  const plan = AD_PLANS[safeTier];

  let startHour = null;
  let endHour = null;
  let units = Math.min(plan.maxUnits, Math.max(1, Number.parseInt(durationUnits, 10) || 1));

  if (safeTier === 'HOURLY') {
    const parsedStart = parseOptionalHour(dailyStartHour, 0, 23);
    const parsedEnd = parseOptionalHour(dailyEndHour, 1, 24);
    if (parsedStart !== null && parsedEnd !== null && parsedEnd > parsedStart) {
      startHour = parsedStart;
      endHour = parsedEnd;
      units = Math.min(plan.maxUnits, Math.max(1, endHour - startHour));
    }
  }

  const amountUsd = Number((plan.usd * units).toFixed(2));
  const amountNgn = Math.round(amountUsd * USD_TO_NGN_RATE);

  return {
    plan,
    pricingTier: safeTier,
    durationUnits: units,
    dailyStartHour: startHour,
    dailyEndHour: endHour,
    amountUsd,
    amountNgn,
    durationMs: plan.unitMs * units,
    isPriority: plan.priority
  };
}

/**
 * Compute start and expiry timestamps for an approved ad campaign.
 * HOURLY campaigns align to the booked daily UTC window instead of expiring early if approved earlier in the day.
 */
function computeScheduleWindow(quote, now = new Date()) {
  if (
    quote.pricingTier === 'HOURLY' &&
    quote.dailyStartHour !== null &&
    quote.dailyEndHour !== null
  ) {
    const todayMidnightUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const todayStart = todayMidnightUtc + quote.dailyStartHour * 60 * 60 * 1000;
    const todayEnd = todayMidnightUtc + quote.dailyEndHour * 60 * 60 * 1000;
    const windowMs = todayEnd - todayStart;
    const nowMs = now.getTime();

    if (nowMs < todayStart) {
      return { startsAt: new Date(todayStart), expiresAt: new Date(todayEnd) };
    }
    if (nowMs < todayEnd && todayEnd - nowMs >= Math.min(30 * 60 * 1000, windowMs * 0.5)) {
      return { startsAt: now, expiresAt: new Date(todayEnd) };
    }
    const oneDayMs = 24 * 60 * 60 * 1000;
    return {
      startsAt: new Date(todayStart + oneDayMs),
      expiresAt: new Date(todayEnd + oneDayMs)
    };
  }

  return {
    startsAt: now,
    expiresAt: new Date(now.getTime() + quote.durationMs)
  };
}

module.exports = {
  USD_TO_NGN_RATE,
  AD_PLANS,
  VALID_PLACEMENTS,
  calculateAdQuote,
  computeScheduleWindow
};
