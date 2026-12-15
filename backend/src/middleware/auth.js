import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import { AppError } from '../utils/AppError.js';

export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      email: user.email,
    },
    process.env.JWT_SECRET || 'dev_secret',
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

export async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      throw new AppError('Authentication required. Please sign in.', 401, 'UNAUTHORIZED');
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET || 'dev_secret');
    const rows = await query(
      `SELECT u.id, u.full_name, u.email, u.role, u.phone, u.avatar_color, u.created_at,
              p.id AS provider_profile_id
       FROM users u
       LEFT JOIN provider_profiles p ON p.user_id = u.id
       WHERE u.id = ?
       LIMIT 1`,
      [payload.sub]
    );

    if (rows.length === 0) {
      throw new AppError('User account no longer exists.', 401, 'UNAUTHORIZED');
    }

    req.user = rows[0];
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return next(new AppError('Session expired or invalid. Please sign in again.', 401, 'INVALID_TOKEN'));
    }
    next(error);
  }
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          `Access restricted to ${allowedRoles.join(' or ')} accounts.`,
          403,
          'FORBIDDEN'
        )
      );
    }
    next();
  };
}
