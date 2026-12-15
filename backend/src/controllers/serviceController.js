import { query } from '../config/db.js';
import { AppError } from '../utils/AppError.js';

export async function getMyServices(req, res, next) {
  try {
    const providerId = req.user.provider_profile_id;
    const services = await query(
      `SELECT id, provider_id, title, description, duration_minutes, price, is_active, created_at
       FROM services
       WHERE provider_id = ?
       ORDER BY is_active DESC, id DESC`,
      [providerId]
    );
    res.json({ services });
  } catch (error) {
    next(error);
  }
}

export async function createService(req, res, next) {
  try {
    const providerId = req.user.provider_profile_id;
    const { title, description = '', durationMinutes, price } = req.body;

    if (!title || title.trim().length < 2) {
      throw new AppError('Service title must be at least 2 characters.', 400, 'VALIDATION_ERROR');
    }

    const duration = Number(durationMinutes);
    if (!Number.isInteger(duration) || duration < 15 || duration > 480) {
      throw new AppError('Duration must be a whole number between 15 and 480 minutes.', 400, 'VALIDATION_ERROR');
    }

    const numericPrice = Number(price);
    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      throw new AppError('Price must be a valid non-negative number.', 400, 'VALIDATION_ERROR');
    }

    const result = await query(
      `INSERT INTO services (provider_id, title, description, duration_minutes, price, is_active)
       VALUES (?, ?, ?, ?, ?, TRUE)`,
      [providerId, title.trim(), description.trim(), duration, numericPrice.toFixed(2)]
    );

    const [service] = await query('SELECT * FROM services WHERE id = ? LIMIT 1', [result.insertId]);
    res.status(201).json({ service });
  } catch (error) {
    next(error);
  }
}

export async function updateService(req, res, next) {
  try {
    const providerId = req.user.provider_profile_id;
    const serviceId = Number(req.params.id);

    const existing = await query(
      'SELECT * FROM services WHERE id = ? AND provider_id = ? LIMIT 1',
      [serviceId, providerId]
    );
    if (existing.length === 0) {
      throw new AppError('Service not found.', 404, 'SERVICE_NOT_FOUND');
    }

    const current = existing[0];
    const title = req.body.title !== undefined ? req.body.title.trim() : current.title;
    const description =
      req.body.description !== undefined ? req.body.description.trim() : current.description;
    const durationMinutes =
      req.body.durationMinutes !== undefined
        ? Number(req.body.durationMinutes)
        : current.duration_minutes;
    const price = req.body.price !== undefined ? Number(req.body.price) : Number(current.price);
    const isActive =
      req.body.isActive !== undefined ? Boolean(req.body.isActive) : Boolean(current.is_active);

    if (!title || title.length < 2) {
      throw new AppError('Service title must be at least 2 characters.', 400, 'VALIDATION_ERROR');
    }
    if (!Number.isInteger(durationMinutes) || durationMinutes < 15 || durationMinutes > 480) {
      throw new AppError('Duration must be between 15 and 480 minutes.', 400, 'VALIDATION_ERROR');
    }
    if (Number.isNaN(price) || price < 0) {
      throw new AppError('Price must be a valid non-negative number.', 400, 'VALIDATION_ERROR');
    }

    await query(
      `UPDATE services
       SET title = ?, description = ?, duration_minutes = ?, price = ?, is_active = ?
       WHERE id = ? AND provider_id = ?`,
      [title, description, durationMinutes, price.toFixed(2), isActive, serviceId, providerId]
    );

    const [updated] = await query('SELECT * FROM services WHERE id = ? LIMIT 1', [serviceId]);
    res.json({ service: updated });
  } catch (error) {
    next(error);
  }
}

export async function deleteService(req, res, next) {
  try {
    const providerId = req.user.provider_profile_id;
    const serviceId = Number(req.params.id);

    const existing = await query(
      'SELECT id FROM services WHERE id = ? AND provider_id = ? LIMIT 1',
      [serviceId, providerId]
    );
    if (existing.length === 0) {
      throw new AppError('Service not found.', 404, 'SERVICE_NOT_FOUND');
    }

    const activeRefs = await query(
      `SELECT COUNT(*) AS cnt FROM appointments
       WHERE service_id = ? AND status IN ('pending', 'confirmed')`,
      [serviceId]
    );
    if (activeRefs[0].cnt > 0) {
      throw new AppError(
        'This service has pending or confirmed appointments. Pause it instead of deleting.',
        409,
        'SERVICE_IN_USE'
      );
    }

    const anyRefs = await query('SELECT COUNT(*) AS cnt FROM appointments WHERE service_id = ?', [
      serviceId,
    ]);
    if (anyRefs[0].cnt > 0) {
      await query('UPDATE services SET is_active = FALSE WHERE id = ?', [serviceId]);
      return res.json({
        archived: true,
        message: 'Service has past booking history and was archived.',
      });
    }

    await query('DELETE FROM services WHERE id = ? AND provider_id = ?', [serviceId, providerId]);
    res.json({ deleted: true, message: 'Service deleted.' });
  } catch (error) {
    next(error);
  }
}
