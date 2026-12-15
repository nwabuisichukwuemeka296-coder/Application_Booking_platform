import { query, withTransaction } from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import {
  findOverlappingBooking,
  formatTimeShort,
  isSlotWithinAvailability,
  minutesToTime,
  normalizeTime,
  parseDateParts,
  timeToMinutes,
} from '../utils/time.js';

function isPastDateTime(dateStr, startMinutes, now = new Date()) {
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  if (dateStr < todayIso) return true;
  if (dateStr > todayIso) return false;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return startMinutes <= nowMinutes;
}

export async function createAppointment(req, res, next) {
  try {
    const customerId = req.user.id;
    const providerId = Number(req.body.providerId);
    const serviceId = Number(req.body.serviceId);
    const parsedDate = parseDateParts(req.body.appointmentDate);
    const startTime = normalizeTime(req.body.startTime);
    const customerNotes =
      typeof req.body.customerNotes === 'string' ? req.body.customerNotes.trim().slice(0, 500) : null;

    if (!Number.isInteger(providerId) || providerId <= 0) {
      throw new AppError('Valid providerId is required.', 400, 'VALIDATION_ERROR');
    }
    if (!Number.isInteger(serviceId) || serviceId <= 0) {
      throw new AppError('Valid serviceId is required.', 400, 'VALIDATION_ERROR');
    }
    if (!parsedDate) {
      throw new AppError('Please provide appointmentDate in YYYY-MM-DD format.', 400, 'VALIDATION_ERROR');
    }
    if (!startTime) {
      throw new AppError('Please provide a valid startTime (HH:MM).', 400, 'VALIDATION_ERROR');
    }

    const startMin = timeToMinutes(startTime);
    if (isPastDateTime(parsedDate.isoDate, startMin)) {
      throw new AppError('Cannot book an appointment in the past.', 400, 'PAST_BOOKING');
    }

    const createdAppointment = await withTransaction(async (conn) => {
      const [providers] = await conn.execute(
        'SELECT id, user_id, business_name FROM provider_profiles WHERE id = ? LIMIT 1',
        [providerId]
      );
      if (providers.length === 0) {
        throw new AppError('Service provider not found.', 404, 'PROVIDER_NOT_FOUND');
      }
      if (providers[0].user_id === customerId) {
        throw new AppError('You cannot book an appointment with your own provider profile.', 400, 'SELF_BOOKING');
      }

      const [services] = await conn.execute(
        `SELECT id, title, duration_minutes, price
         FROM services
         WHERE id = ? AND provider_id = ? AND is_active = TRUE
         LIMIT 1`,
        [serviceId, providerId]
      );
      if (services.length === 0) {
        throw new AppError('Selected service is unavailable or does not belong to this provider.', 404, 'SERVICE_NOT_FOUND');
      }

      const service = services[0];
      const endMin = startMin + Number(service.duration_minutes);
      const endTime = minutesToTime(endMin);
      if (!endTime) {
        throw new AppError('Appointment end time exceeds the end of the day.', 400, 'INVALID_TIME_WINDOW');
      }

      const [blockedRows] = await conn.execute(
        'SELECT id, reason FROM blocked_dates WHERE provider_id = ? AND blocked_date = ? LIMIT 1',
        [providerId, parsedDate.isoDate]
      );
      if (blockedRows.length > 0) {
        throw new AppError(
          `Provider is unavailable on ${parsedDate.isoDate}${
            blockedRows[0].reason ? ` (${blockedRows[0].reason})` : ''
          }.`,
          409,
          'DATE_BLOCKED'
        );
      }

      const [availabilityWindows] = await conn.execute(
        `SELECT id, start_time, end_time
         FROM availability_slots
         WHERE provider_id = ? AND day_of_week = ? AND is_active = TRUE`,
        [providerId, parsedDate.dayOfWeek]
      );

      if (!isSlotWithinAvailability(startMin, endMin, availabilityWindows)) {
        throw new AppError(
          'Requested time falls outside the provider working hours for this day.',
          409,
          'OUTSIDE_AVAILABILITY'
        );
      }

      const [providerBookings] = await conn.execute(
        `SELECT id, start_time, end_time, status
         FROM appointments
         WHERE provider_id = ? AND appointment_date = ? AND status IN ('pending', 'confirmed')
         FOR UPDATE`,
        [providerId, parsedDate.isoDate]
      );

      const providerConflict = findOverlappingBooking(startMin, endMin, providerBookings);
      if (providerConflict) {
        throw new AppError(
          `Time conflict: provider already has a ${providerConflict.status} booking from ${formatTimeShort(
            providerConflict.start_time
          )} to ${formatTimeShort(providerConflict.end_time)}.`,
          409,
          'APPOINTMENT_CONFLICT'
        );
      }

      const [customerBookings] = await conn.execute(
        `SELECT id, start_time, end_time, status
         FROM appointments
         WHERE customer_id = ? AND appointment_date = ? AND status IN ('pending', 'confirmed')
         FOR UPDATE`,
        [customerId, parsedDate.isoDate]
      );

      const customerConflict = findOverlappingBooking(startMin, endMin, customerBookings);
      if (customerConflict) {
        throw new AppError(
          `You already have an appointment from ${formatTimeShort(
            customerConflict.start_time
          )} to ${formatTimeShort(customerConflict.end_time)} on ${parsedDate.isoDate}.`,
          409,
          'CUSTOMER_CONFLICT'
        );
      }

      const [insertRes] = await conn.execute(
        `INSERT INTO appointments
         (customer_id, provider_id, service_id, appointment_date, start_time, end_time, total_price, status, customer_notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
        [
          customerId,
          providerId,
          serviceId,
          parsedDate.isoDate,
          startTime,
          endTime,
          service.price,
          customerNotes || null,
        ]
      );

      const [rows] = await conn.execute(
        `SELECT a.*, s.title AS service_title, s.duration_minutes,
                p.business_name, p.category, p.location, p.service_mode,
                pu.full_name AS provider_name, pu.avatar_color AS provider_avatar_color,
                cu.full_name AS customer_name, cu.email AS customer_email, cu.phone AS customer_phone
         FROM appointments a
         INNER JOIN services s ON s.id = a.service_id
         INNER JOIN provider_profiles p ON p.id = a.provider_id
         INNER JOIN users pu ON pu.id = p.user_id
         INNER JOIN users cu ON cu.id = a.customer_id
         WHERE a.id = ?
         LIMIT 1`,
        [insertRes.insertId]
      );

      return rows[0];
    });

    res.status(201).json({ appointment: createdAppointment });
  } catch (error) {
    next(error);
  }
}

export async function getMyAppointments(req, res, next) {
  try {
    const { status = '', timeframe = '' } = req.query;
    const isProvider = req.user.role === 'provider' && req.query.as !== 'customer';

    const whereClause = isProvider ? 'a.provider_id = ?' : 'a.customer_id = ?';
    const scopeId = isProvider ? req.user.provider_profile_id : req.user.id;

    const conditions = [whereClause];
    const params = [scopeId];

    if (status && ['pending', 'confirmed', 'completed', 'cancelled', 'declined'].includes(status)) {
      conditions.push('a.status = ?');
      params.push(status);
    }

    if (timeframe === 'upcoming') {
      conditions.push("a.appointment_date >= CURDATE() AND a.status IN ('pending', 'confirmed')");
    } else if (timeframe === 'history') {
      conditions.push("(a.appointment_date < CURDATE() OR a.status IN ('completed', 'cancelled', 'declined'))");
    }

    const appointments = await query(
      `SELECT
         a.id,
         a.customer_id,
         a.provider_id,
         a.service_id,
         a.appointment_date,
         a.start_time,
         a.end_time,
         a.total_price,
         a.status,
         a.customer_notes,
         a.cancellation_reason,
         a.cancelled_by,
         a.created_at,
         s.title AS service_title,
         s.duration_minutes,
         p.business_name,
         p.category,
         p.location,
         p.service_mode,
         pu.full_name AS provider_name,
         pu.avatar_color AS provider_avatar_color,
         pu.phone AS provider_phone,
         cu.full_name AS customer_name,
         cu.email AS customer_email,
         cu.phone AS customer_phone,
         cu.avatar_color AS customer_avatar_color
       FROM appointments a
       INNER JOIN services s ON s.id = a.service_id
       INNER JOIN provider_profiles p ON p.id = a.provider_id
       INNER JOIN users pu ON pu.id = p.user_id
       INNER JOIN users cu ON cu.id = a.customer_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY a.appointment_date DESC, a.start_time DESC`,
      params
    );

    const summary = appointments.reduce(
      (acc, item) => {
        acc.total += 1;
        acc[item.status] = (acc[item.status] || 0) + 1;
        if (item.status === 'completed' || item.status === 'confirmed') {
          acc.revenueOrSpend += Number(item.total_price || 0);
        }
        return acc;
      },
      { total: 0, pending: 0, confirmed: 0, completed: 0, cancelled: 0, declined: 0, revenueOrSpend: 0 }
    );

    res.json({ appointments, summary });
  } catch (error) {
    next(error);
  }
}

export async function updateAppointmentStatus(req, res, next) {
  try {
    const appointmentId = Number(req.params.id);
    const { status: nextStatus, reason = '' } = req.body;

    if (!Number.isInteger(appointmentId) || appointmentId <= 0) {
      throw new AppError('Invalid appointment ID.', 400, 'VALIDATION_ERROR');
    }

    if (!['confirmed', 'declined', 'completed', 'cancelled'].includes(nextStatus)) {
      throw new AppError('Invalid status update.', 400, 'VALIDATION_ERROR');
    }

    const updated = await withTransaction(async (conn) => {
      const [rows] = await conn.execute(
        'SELECT * FROM appointments WHERE id = ? FOR UPDATE',
        [appointmentId]
      );
      if (rows.length === 0) {
        throw new AppError('Appointment not found.', 404, 'APPOINTMENT_NOT_FOUND');
      }

      const appt = rows[0];
      const isOwningCustomer = appt.customer_id === req.user.id;
      const isOwningProvider =
        req.user.role === 'provider' && appt.provider_id === req.user.provider_profile_id;

      if (!isOwningCustomer && !isOwningProvider) {
        throw new AppError('You do not have permission to update this appointment.', 403, 'FORBIDDEN');
      }

      if (['confirmed', 'declined', 'completed'].includes(nextStatus) && !isOwningProvider) {
        throw new AppError('Only the service provider can confirm, decline, or complete an appointment.', 403, 'FORBIDDEN');
      }

      const allowedTransitions = {
        pending: ['confirmed', 'declined', 'cancelled'],
        confirmed: ['completed', 'cancelled'],
        completed: [],
        cancelled: [],
        declined: [],
      };

      if (!allowedTransitions[appt.status]?.includes(nextStatus)) {
        throw new AppError(
          `Cannot change appointment status from "${appt.status}" to "${nextStatus}".`,
          400,
          'INVALID_TRANSITION'
        );
      }

      if (nextStatus === 'confirmed') {
        const [peers] = await conn.execute(
          `SELECT id, start_time, end_time
           FROM appointments
           WHERE provider_id = ? AND appointment_date = ? AND status = 'confirmed' AND id != ?
           FOR UPDATE`,
          [appt.provider_id, appt.appointment_date, appt.id]
        );
        const conflict = findOverlappingBooking(
          timeToMinutes(appt.start_time),
          timeToMinutes(appt.end_time),
          peers
        );
        if (conflict) {
          throw new AppError(
            `Cannot confirm: conflicts with another confirmed appointment (${formatTimeShort(
              conflict.start_time
            )} - ${formatTimeShort(conflict.end_time)}).`,
            409,
            'APPOINTMENT_CONFLICT'
          );
        }
      }

      const cancellationReason =
        nextStatus === 'cancelled' || nextStatus === 'declined'
          ? reason.trim().slice(0, 255) || null
          : appt.cancellation_reason;
      const cancelledBy =
        nextStatus === 'cancelled'
          ? isOwningProvider
            ? 'provider'
            : 'customer'
          : appt.cancelled_by;

      await conn.execute(
        `UPDATE appointments
         SET status = ?, cancellation_reason = ?, cancelled_by = ?
         WHERE id = ?`,
        [nextStatus, cancellationReason, cancelledBy, appointmentId]
      );

      const [refetched] = await conn.execute(
        `SELECT a.*, s.title AS service_title, s.duration_minutes,
                p.business_name, p.category, p.location, p.service_mode,
                pu.full_name AS provider_name, pu.avatar_color AS provider_avatar_color,
                cu.full_name AS customer_name, cu.email AS customer_email, cu.phone AS customer_phone
         FROM appointments a
         INNER JOIN services s ON s.id = a.service_id
         INNER JOIN provider_profiles p ON p.id = a.provider_id
         INNER JOIN users pu ON pu.id = p.user_id
         INNER JOIN users cu ON cu.id = a.customer_id
         WHERE a.id = ?
         LIMIT 1`,
        [appointmentId]
      );

      return refetched[0];
    });

    res.json({ appointment: updated });
  } catch (error) {
    next(error);
  }
}
