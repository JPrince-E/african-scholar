const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { getJwtSecret } = require('../config/jwt');

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Access denied. No token provided.' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, getJwtSecret());

    // Keep auth verification lightweight: handlers only need identity/role, not profile joins or large avatars
    const user = await User.findByPk(decoded.id, {
      attributes: ['id', 'email', 'role', 'admin_permissions', 'is_verified', 'token_version']
    });

    if (!user) {
      return res.status(401).json({ success: false, message: 'User not found or token expired.' });
    }

    const currentVersion = user.token_version ?? 0;
    if ((typeof decoded.tv === 'number' && decoded.tv !== currentVersion) || (decoded.tv === undefined && currentVersion > 0)) {
      return res.status(401).json({ success: false, message: 'Session expired or revoked. Please sign in again.' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token.' });
  }
};

module.exports = authMiddleware;
