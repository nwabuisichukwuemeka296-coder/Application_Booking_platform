import { query } from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { normalizeTime, parseDateParts, rangesOverlap, timeToMinutes } from '../utils/time.js';

export async function getMyAvailability(req, res, next) {
  try {
    const providerId = req.user.provider_profile_id;
    const slots = await query(
      `SELECT id, provider_id, day_of_week, start_time, end_time, is_active
       FROM availability_slots
       WHERE provider_id = ?
       ORDER BY day_of_week ASC, start_time ASC`,
      [providerId]
    );
    res.json({ slots });
  } catch (error) {
    next(error);
  }
}

export async function createAvailabilitySlot(req, res, next) {
  try {
    const providerId = req.user.provider_profile_id;
    const dayOfWeek = Number(req.body.dayOfWeek);
    const startTime = normalizeTime(req.body.startTime);
    const endTime = normalizeTime(req.body.endTime);

    if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
      throw new AppError('dayOfWeek must be between 0 (Sunday) and 6 (Saturday).', 400, 'VALIDATION_ERROR');
    }
    if (!startTime || !endTime) {
      throw new AppError('Please provide valid startTime and endTime (HH:MM).', 400, 'VALIDATION_ERROR');
    }

    const startMin = timeToMinutes(startTime);
    const endMin = timeToMinutes(endTime);
    if (endMin - startMin < 30) {
      throw new AppError('Availability window must be at least 30 minutes long.', 400, 'VALIDATION_ERROR');
    }

    const existing = await query(
      `SELECT id, start_time, end_time
       FROM availability_slots
       WHERE provider_id = ? AND day_of_week = ? AND is_active = TRUE`,
      [providerId, dayOfWeek]
    );

    const overlaps = existing.some((slot) =>
      rangesOverlap(startMin, endMin, timeToMinutes(slot.start_time), timeToMinutes(slot.end_time))
    );
    if (overlaps) {
      throw new AppError(
        'This availability window overlaps an existing active window on the same day.',
        409,
        'AVAILABILITY_OVERLAP'
      );
    }

    const result = await query(
      `INSERT INTO availability_slots (provider_id, day_of_week, start_time, end_time, is_active)
       VALUES (?, ?, ?, ?, TRUE)`,
      [providerId, dayOfWeek, startTime, endTime]
    );

    const [created] = await query('SELECT * FROM availability_slots WHERE id = ? LIMIT 1', [
      result.insertId,
    ]);
    res.status(201).json({ slot: created });
  } catch (error) {
    next(error);
  }
}

export async function toggleAvailabilitySlot(req, res, next) {
  try {
    const providerId = req.user.provider_profile_id;
    const slotId = Number(req.params.id);

    const rows = await query(
      'SELECT * FROM availability_slots WHERE id = ? AND provider_id = ? LIMIT 1',
      [slotId, providerId]
    );
    if (rows.length === 0) {
      throw new AppError('Availability slot not found.', 404, 'SLOT_NOT_FOUND');
    }

    const slot = rows[0];
    const nextActive = !Boolean(slot.is_active);

    if (nextActive) {
      const peers = await query(
        `SELECT id, start_time, end_time
         FROM availability_slots
         WHERE provider_id = ? AND day_of_week = ? AND is_active = TRUE AND id != ?`,
        [providerId, slot.day_of_week, slotId]
      );
      const startMin = timeToMinutes(slot.start_time);
      const endMin = timeToMinutes(slot.end_time);
      const overlaps = peers.some((p) =>
        rangesOverlap(startMin, endMin, timeToMinutes(p.start_time), timeToMinutes(p.end_time))
      );
      if (overlaps) {
        throw new AppError(
          'Cannot activate this slot because it overlaps another active slot on this day.',
          409,
          'AVAILABILITY_OVERLAP'
        );
      }
    }

    await query('UPDATE availability_slots SET is_active = ? WHERE id = ?', [nextActive, slotId]);
    const [updated] = await query('SELECT * FROM availability_slots WHERE id = ? LIMIT 1', [slotId]);
    res.json({ slot: updated });
  } catch (error) {
    next(error);
  }
}

export async function deleteAvailabilitySlot(req, res, next) {
  try {
    const providerId = req.user.provider_profile_id;
    const slotId = Number(req.params.id);

    const result = await query(
      'DELETE FROM availability_slots WHERE id = ? AND provider_id = ?',
      [slotId, providerId]
    );
    if (result.affectedRows === 0) {
      throw new AppError('Availability slot not found.', 404, 'SLOT_NOT_FOUND');
    }

    res.json({ deleted: true });
  } catch (error) {
    next(error);
  }
}

export async function getMyBlockedDates(req, res, next) {
  try {
    const providerId = req.user.provider_profile_id;
    const blockedDates = await query(
      `SELECT id, provider_id, blocked_date, reason, created_at
       FROM blocked_dates
       WHERE provider_id = ?
       ORDER BY blocked_date ASC`,
      [providerId]
    );
    res.json({ blockedDates });
  } catch (error) {
    next(error);
  }
}

export async function createBlockedDate(req, res, next) {
  try {
    const providerId = req.user.provider_profile_id;
    const parsed = parseDateParts(req.body.blockedDate);
    const reason = typeof req.body.reason === 'string' ? req.body.reason.trim().slice(0, 180) : null;

    if (!parsed) {
      throw new AppError('Please provide a valid blockedDate in YYYY-MM-DD format.', 400, 'VALIDATION_ERROR');
    }

    const result = await query(
      `INSERT INTO blocked_dates (provider_id, blocked_date, reason)
       VALUES (?, ?, ?)`,
      [providerId, parsed.isoDate, reason || null]
    );

    const [created] = await query('SELECT * FROM blocked_dates WHERE id = ? LIMIT 1', [
      result.insertId,
    ]);
    res.status(201).json({ blockedDate: created });
  } catch (error) {
    next(error);
  }
}

export async function deleteBlockedDate(req, res, next) {
  try {
    const providerId = req.user.provider_profile_id;
    const id = Number(req.params.id);

    const result = await query(
      'DELETE FROM blocked_dates WHERE id = ? AND provider_id = ?',
      [id, providerId]
    );
    if (result.affectedRows === 0) {
      throw new AppError('Blocked date not found.', 404, 'BLOCKED_DATE_NOT_FOUND');
    }

    res.json({ deleted: true });
  } catch (error) {
    next(error);
  }
}
