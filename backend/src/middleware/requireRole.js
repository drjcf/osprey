/**
 * Role-based access control middleware.
 * Checks Firebase custom claims for the required role.
 *
 * Must be used AFTER authMiddleware (requires req.user).
 *
 * @param {...string} roles - Allowed roles (e.g., 'educator', 'admin')
 * @returns {Function} Express middleware
 *
 * @example
 *   router.post('/', requireRole('educator', 'admin'), handler);
 */
// Roles that always have full access (mapped to 'admin' internally)
const SUPERUSER_ROLES = ['admin', 'superadmin'];

function requireRole(...roles) {
  return (req, res, next) => {
    const userRole = req.user?.role || 'student';
    // Superuser roles bypass all checks
    if (SUPERUSER_ROLES.includes(userRole)) {
      return next();
    }
    if (!roles.includes(userRole)) {
      return res.status(403).json({
        error: 'Insufficient permissions',
        required: roles,
        current: userRole,
      });
    }
    next();
  };
}

module.exports = { requireRole };
