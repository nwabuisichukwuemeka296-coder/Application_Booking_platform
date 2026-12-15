import bcrypt from 'bcrypt';
import { query, withTransaction } from '../config/db.js';
import { signAuthToken } from '../middleware/auth.js';
import { AppError } from '../utils/AppError.js';

const AVATAR_COLORS = ['#2563eb', '#0d9488', '#4f46e5', '#db2777', '#ea580c', '#0f766e'];
const VALID_CATEGORIES = ['Tutor', 'Barber', 'Photographer', 'Fitness', 'Consultant', 'Wellness', 'Other'];
const VALID_MODES = ['in_person', 'online', 'both'];

function sanitizeUser(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    phone: row.phone,
    avatarColor: row.avatar_color,
    providerProfileId: row.provider_profile_id || null,
    createdAt: row.created_at,
  };
}

export async function register(req, res, next) {
  try {
    const {
      fullName,
      email,
      password,
      role = 'customer',
      phone = null,
      businessName,
      category = 'Other',
      headline = '',
      location = 'Remote & Local',
      serviceMode = 'both',
      hourlyRate = 0,
    } = req.body;

    if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
      throw new AppError('Full name must be at least 2 characters.', 400, 'VALIDATION_ERROR');
    }

    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      throw new AppError('Please provide a valid email address.', 400, 'VALIDATION_ERROR');
    }

    if (!password || typeof password !== 'string' || password.length < 6) {
      throw new AppError('Password must be at least 6 characters long.', 400, 'VALIDATION_ERROR');
    }

    if (!['customer', 'provider'].includes(role)) {
      throw new AppError('Role must be either customer or provider.', 400, 'VALIDATION_ERROR');
    }

    if (role === 'provider' && (!businessName || businessName.trim().length < 2)) {
      throw new AppError('Business or studio name is required for providers.', 400, 'VALIDATION_ERROR');
    }

    const existing = await query('SELECT id FROM users WHERE email = ? LIMIT 1', [normalizedEmail]);
    if (existing.length > 0) {
      throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    const safeCategory = VALID_CATEGORIES.includes(category) ? category : 'Other';
    const safeMode = VALID_MODES.includes(serviceMode) ? serviceMode : 'both';
    const safeRate = Math.max(0, Number(hourlyRate) || 0);

    const createdUser = await withTransaction(async (conn) => {
      const [userRes] = await conn.execute(
        `INSERT INTO users (full_name, email, password_hash, role, phone, avatar_color)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [fullName.trim(), normalizedEmail, passwordHash, role, phone ? phone.trim() : null, avatarColor]
      );

      let providerProfileId = null;
      if (role === 'provider') {
        const [profRes] = await conn.execute(
          `INSERT INTO provider_profiles
           (user_id, business_name, category, headline, bio, location, service_mode, experience_years, hourly_rate, is_verified)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
          [
            userRes.insertId,
            businessName.trim(),
            safeCategory,
            headline.trim() || `${safeCategory} Professional`,
            '',
            location.trim() || 'Remote & Local',
            safeMode,
            1,
            safeRate,
          ]
        );
        providerProfileId = profRes.insertId;
      }

      return {
        id: userRes.insertId,
        full_name: fullName.trim(),
        email: normalizedEmail,
        role,
        phone: phone ? phone.trim() : null,
        avatar_color: avatarColor,
        provider_profile_id: providerProfileId,
        created_at: new Date().toISOString(),
      };
    });

    const token = signAuthToken(createdUser);
    res.status(201).json({
      token,
      user: sanitizeUser(createdUser),
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (!normalizedEmail || !password) {
      throw new AppError('Email and password are required.', 400, 'VALIDATION_ERROR');
    }

    const rows = await query(
      `SELECT u.id, u.full_name, u.email, u.password_hash, u.role, u.phone, u.avatar_color, u.created_at,
              p.id AS provider_profile_id
       FROM users u
       LEFT JOIN provider_profiles p ON p.user_id = u.id
       WHERE u.email = ?
       LIMIT 1`,
      [normalizedEmail]
    );

    if (rows.length === 0) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const userRow = rows[0];
    const passwordMatches = await bcrypt.compare(password, userRow.password_hash);
    if (!passwordMatches) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const token = signAuthToken(userRow);
    res.json({
      token,
      user: sanitizeUser(userRow),
    });
  } catch (error) {
    next(error);
  }
}

export async function me(req, res, next) {
  try {
    let providerProfile = null;
    if (req.user.role === 'provider') {
      const profiles = await query(
        `SELECT id, user_id, business_name, category, headline, bio, location, service_mode,
                experience_years, hourly_rate, is_verified, created_at
         FROM provider_profiles
         WHERE user_id = ?
         LIMIT 1`,
        [req.user.id]
      );
      providerProfile = profiles[0] || null;
    }

    res.json({
      user: sanitizeUser(req.user),
      providerProfile,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAccount(req, res, next) {
  try {
    const { fullName, phone } = req.body;
    if (!fullName || fullName.trim().length < 2) {
      throw new AppError('Full name must be at least 2 characters.', 400, 'VALIDATION_ERROR');
    }

    await query('UPDATE users SET full_name = ?, phone = ? WHERE id = ?', [
      fullName.trim(),
      phone ? phone.trim() : null,
      req.user.id,
    ]);

    const updated = await query(
      `SELECT u.id, u.full_name, u.email, u.role, u.phone, u.avatar_color, u.created_at,
              p.id AS provider_profile_id
       FROM users u
       LEFT JOIN provider_profiles p ON p.user_id = u.id
       WHERE u.id = ?
       LIMIT 1`,
      [req.user.id]
    );

    res.json({ user: sanitizeUser(updated[0]) });
  } catch (error) {
    next(error);
  }
}
