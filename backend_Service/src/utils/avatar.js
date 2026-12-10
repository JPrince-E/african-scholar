const API_PUBLIC_ORIGIN = (
  process.env.API_PUBLIC_URL || 'https://african-scholar-production.up.railway.app'
).replace(/\/+$/, '');

const DATA_IMAGE_MARKER = '__DATA_IMAGE__';

/**
 * Return a Sequelize attribute projection that replaces base64 data:image URLs
 * with a lightweight marker in SQL so PostgreSQL never ships multi-MB strings in JSON queries.
 */
const getSafeUserAvatarAttr = (sequelize, tableAlias = 'user') => {
  const col = sequelize.getDialect() === 'postgres'
    ? `"${tableAlias}"."avatar_url"`
    : `\`${tableAlias}\`.\`avatar_url\``;
  return [
    sequelize.literal(`CASE WHEN ${col} LIKE 'data:image/%' THEN '${DATA_IMAGE_MARKER}' ELSE ${col} END`),
    'avatar_url'
  ];
};

const isDataImageAvatar = (avatarUrl) =>
  typeof avatarUrl === 'string' &&
  (avatarUrl === DATA_IMAGE_MARKER || avatarUrl.startsWith('data:image/'));

/**
 * Resolve any inline data-image marker/URI into a cacheable HTTP image endpoint URL.
 */
const resolveAvatarUrl = (avatarUrl, { profileId, userId } = {}) => {
  if (!isDataImageAvatar(avatarUrl)) {
    return avatarUrl;
  }
  if (profileId) {
    return `${API_PUBLIC_ORIGIN}/api/profiles/${profileId}/avatar`;
  }
  if (userId) {
    return `${API_PUBLIC_ORIGIN}/api/auth/avatar/${userId}`;
  }
  return '/default-avatar.svg';
};

/**
 * Stream a stored data:image URI or redirect to an external/relative avatar URL.
 */
const sendStoredAvatarResponse = (res, rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return res.status(404).end();
  }

  if (rawUrl.startsWith('data:image/')) {
    const match = rawUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) return res.status(404).end();
    const buffer = Buffer.from(match[2], 'base64');
    res.setHeader('Content-Type', match[1]);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    return res.status(200).send(buffer);
  }

  if (/^https?:\/\//i.test(rawUrl) || rawUrl.startsWith('/')) {
    return res.redirect(302, rawUrl);
  }

  return res.status(404).end();
};

module.exports = {
  API_PUBLIC_ORIGIN,
  DATA_IMAGE_MARKER,
  getSafeUserAvatarAttr,
  isDataImageAvatar,
  resolveAvatarUrl,
  sendStoredAvatarResponse
};
