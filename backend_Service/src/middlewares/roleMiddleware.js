const ADMIN_ROLES = ['SUPER_ADMIN', 'REVIEWER', 'SUPPORT', 'AD_MANAGER'];

const parsePermissions = (raw) => {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const roleGuard = (allowedRoles = ['SUPER_ADMIN', 'REVIEWER'], requiredPermission = null) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthorized. Authentication required.' });
    }

    if (req.user.role === 'SUPER_ADMIN') {
      return next();
    }

    if (allowedRoles.includes(req.user.role)) {
      return next();
    }

    if (requiredPermission && ADMIN_ROLES.includes(req.user.role)) {
      const perms = parsePermissions(req.user.admin_permissions);
      if (perms[requiredPermission] === true) {
        return next();
      }
    }

    return res.status(403).json({
      success: false,
      message: `Forbidden. Role '${req.user.role}' is not authorized to access this resource.`
    });
  };
};

roleGuard.parsePermissions = parsePermissions;
roleGuard.ADMIN_ROLES = ADMIN_ROLES;

module.exports = roleGuard;
