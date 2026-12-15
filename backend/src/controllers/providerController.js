import { query } from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { buildBookableSlots, parseDateParts } from '../utils/time.js';

export async function listProviders(req, res, next) {
  try {
    const { search = '', category = '', mode = '', maxPrice = '' } = req.query;

    const conditions = ['1 = 1'];
    const params = [];

    if (search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push(
        '(p.business_name LIKE ? OR p.headline LIKE ? OR p.bio LIKE ? OR u.full_name LIKE ? OR p.category LIKE ?)'
      );
      params.push(term, term, term, term, term);
    }

    if (category.trim() && category !== 'All') {
      conditions.push('p.category = ?');
      params.push(category.trim());
    }

    if (mode.trim() && ['in_person', 'online', 'both'].includes(mode.trim())) {
      if (mode.trim() !== 'both') {
        conditions.push('(p.service_mode = ? OR p.service_mode = ?)');
        params.push(mode.trim(), 'both');
      }
    }

    const sql = `
      SELECT
        p.id,
        p.user_id,
        u.full_name,
        u.avatar_color,
        p.business_name,
        p.category,
        p.headline,
        p.bio,
        p.location,
        p.service_mode,
        p.experience_years,
        p.hourly_rate,
        p.is_verified,
        COUNT(DISTINCT s.id) AS active_services_count,
        COALESCE(MIN(s.price), p.hourly_rate) AS starting_price,
        COUNT(DISTINCT CASE WHEN a.status = 'completed' THEN a.id END) AS completed_bookings_count,
        COUNT(DISTINCT av.id) AS active_days_count
      FROM provider_profiles p
      INNER JOIN users u ON u.id = p.user_id
      LEFT JOIN services s ON s.provider_id = p.id AND s.is_active = TRUE
      LEFT JOIN availability_slots av ON av.provider_id = p.id AND av.is_active = TRUE
      LEFT JOIN appointments a ON a.provider_id = p.id
      WHERE ${conditions.join(' AND ')}
      GROUP BY p.id
      HAVING 1 = 1 ${maxPrice !== '' && !Number.isNaN(Number(maxPrice)) ? 'AND starting_price <= ?' : ''}
      ORDER BY p.is_verified DESC, completed_bookings_count DESC, p.id ASC
    `;

    if (maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
      params.push(Number(maxPrice));
    }

    const providers = await query(sql, params);
    res.json({ providers });
  } catch (error) {
    next(error);
  }
}

export async function listCatalogServices(req, res, next) {
  try {
    const { search = '', category = '', mode = '' } = req.query;
    const conditions = ['s.is_active = TRUE'];
    const params = [];

    if (search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push(
        '(s.title LIKE ? OR s.description LIKE ? OR p.business_name LIKE ? OR p.category LIKE ?)'
      );
      params.push(term, term, term, term);
    }

    if (category.trim() && category !== 'All') {
      conditions.push('p.category = ?');
      params.push(category.trim());
    }

    if (mode.trim() && ['in_person', 'online'].includes(mode.trim())) {
      conditions.push('(p.service_mode = ? OR p.service_mode = ?)');
      params.push(mode.trim(), 'both');
    }

    const services = await query(
      `SELECT
         s.id,
         s.provider_id,
         s.title,
         s.description,
         s.duration_minutes,
         s.price,
         p.business_name,
         p.category,
         p.location,
         p.service_mode,
         p.is_verified,
         u.full_name AS provider_name,
         u.avatar_color
       FROM services s
       INNER JOIN provider_profiles p ON p.id = s.provider_id
       INNER JOIN users u ON u.id = p.user_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY p.is_verified DESC, s.id ASC`,
      params
    );

    res.json({ services });
  } catch (error) {
    next(error);
  }
}

export async function getProviderById(req, res, next) {
  try {
    const providerId = Number(req.params.id);
    if (!Number.isInteger(providerId) || providerId <= 0) {
      throw new AppError('Invalid provider ID.', 400, 'VALIDATION_ERROR');
    }

    const rows = await query(
      `SELECT
         p.id,
         p.user_id,
         u.full_name,
         u.email,
         u.phone,
         u.avatar_color,
         p.business_name,
         p.category,
         p.headline,
         p.bio,
         p.location,
         p.service_mode,
         p.experience_years,
         p.hourly_rate,
         p.is_verified,
         COUNT(DISTINCT CASE WHEN a.status = 'completed' THEN a.id END) AS completed_bookings_count
       FROM provider_profiles p
       INNER JOIN users u ON u.id = p.user_id
       LEFT JOIN appointments a ON a.provider_id = p.id
       WHERE p.id = ?
       GROUP BY p.id
       LIMIT 1`,
      [providerId]
    );

    if (rows.length === 0) {
      throw new AppError('Provider profile not found.', 404, 'PROVIDER_NOT_FOUND');
    }

    const services = await query(
      `SELECT id, provider_id, title, description, duration_minutes, price, is_active
       FROM services
       WHERE provider_id = ? AND is_active = TRUE
       ORDER BY price ASC, id ASC`,
      [providerId]
    );

    const availability = await query(
      `SELECT id, provider_id, day_of_week, start_time, end_time, is_active
       FROM availability_slots
       WHERE provider_id = ? AND is_active = TRUE
       ORDER BY day_of_week ASC, start_time ASC`,
      [providerId]
    );

    res.json({
      provider: rows[0],
      services,
      availability,
    });
  } catch (error) {
    next(error);
  }
}

export async function getProviderSlots(req, res, next) {
  try {
    const providerId = Number(req.params.id);
    const { date, serviceId } = req.query;

    if (!Number.isInteger(providerId) || providerId <= 0) {
      throw new AppError('Invalid provider ID.', 400, 'VALIDATION_ERROR');
    }

    const parsedDate = parseDateParts(date);
    if (!parsedDate) {
      throw new AppError('Please provide a valid date in YYYY-MM-DD format.', 400, 'VALIDATION_ERROR');
    }

    let durationMinutes = 60;
    if (serviceId) {
      const svcRows = await query(
        'SELECT duration_minutes FROM services WHERE id = ? AND provider_id = ? AND is_active = TRUE LIMIT 1',
        [Number(serviceId), providerId]
      );
      if (svcRows.length === 0) {
        throw new AppError('Selected service was not found for this provider.', 404, 'SERVICE_NOT_FOUND');
      }
      durationMinutes = svcRows[0].duration_minutes;
    }

    const blockedRows = await query(
      `SELECT id, reason FROM blocked_dates WHERE provider_id = ? AND blocked_date = ? LIMIT 1`,
      [providerId, parsedDate.isoDate]
    );

    if (blockedRows.length > 0) {
      return res.json({
        date: parsedDate.isoDate,
        dayOfWeek: parsedDate.dayOfWeek,
        durationMinutes,
        blocked: true,
        blockedReason: blockedRows[0].reason || 'Provider unavailable on this date',
        slots: [],
      });
    }

    const availabilityWindows = await query(
      `SELECT id, start_time, end_time
       FROM availability_slots
       WHERE provider_id = ? AND day_of_week = ? AND is_active = TRUE
       ORDER BY start_time ASC`,
      [providerId, parsedDate.dayOfWeek]
    );

    const activeAppointments = await query(
      `SELECT id, start_time, end_time, status
       FROM appointments
       WHERE provider_id = ? AND appointment_date = ? AND status IN ('pending', 'confirmed')
       ORDER BY start_time ASC`,
      [providerId, parsedDate.isoDate]
    );

    const slots = buildBookableSlots({
      dateStr: parsedDate.isoDate,
      durationMinutes,
      availabilityWindows,
      activeAppointments,
    });

    res.json({
      date: parsedDate.isoDate,
      dayOfWeek: parsedDate.dayOfWeek,
      durationMinutes,
      slots,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateMyProviderProfile(req, res, next) {
  try {
    const providerId = req.user.provider_profile_id;
    if (!providerId) {
      throw new AppError('Provider profile not found for this user.', 404, 'PROVIDER_NOT_FOUND');
    }

    const {
      businessName,
      category,
      headline = '',
      bio = '',
      location = 'Remote & Local',
      serviceMode = 'both',
      experienceYears = 1,
      hourlyRate = 0,
    } = req.body;

    if (!businessName || businessName.trim().length < 2) {
      throw new AppError('Business name must be at least 2 characters.', 400, 'VALIDATION_ERROR');
    }

    if (!['in_person', 'online', 'both'].includes(serviceMode)) {
      throw new AppError('Invalid service mode.', 400, 'VALIDATION_ERROR');
    }

    await query(
      `UPDATE provider_profiles
       SET business_name = ?, category = ?, headline = ?, bio = ?, location = ?,
           service_mode = ?, experience_years = ?, hourly_rate = ?
       WHERE id = ?`,
      [
        businessName.trim(),
        (category || 'Other').trim(),
        headline.trim(),
        bio.trim(),
        location.trim(),
        serviceMode,
        Math.max(0, Number(experienceYears) || 0),
        Math.max(0, Number(hourlyRate) || 0),
        providerId,
      ]
    );

    const [updated] = await query('SELECT * FROM provider_profiles WHERE id = ? LIMIT 1', [providerId]);
    res.json({ providerProfile: updated });
  } catch (error) {
    next(error);
  }
}
