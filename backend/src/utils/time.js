const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function normalizeTime(timeStr) {
  if (typeof timeStr !== 'string') return null;
  const match = TIME_RE.exec(timeStr.trim());
  if (!match) return null;
  const hh = match[1];
  const mm = match[2];
  const ss = match[3] || '00';
  return `${hh}:${mm}:${ss}`;
}

export function timeToMinutes(timeStr) {
  const normalized = normalizeTime(timeStr);
  if (!normalized) return null;
  const [hh, mm] = normalized.split(':').map(Number);
  return hh * 60 + mm;
}

export function minutesToTime(totalMinutes) {
  if (!Number.isInteger(totalMinutes) || totalMinutes < 0 || totalMinutes >= 24 * 60) {
    return null;
  }
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  return `${hh}:${mm}:00`;
}

export function formatTimeShort(timeStr) {
  const normalized = normalizeTime(timeStr);
  return normalized ? normalized.slice(0, 5) : '';
}

export function rangesOverlap(startA, endA, startB, endB) {
  return startA < endB && endA > startB;
}

export function parseDateParts(dateStr) {
  if (typeof dateStr !== 'string') return null;
  const match = DATE_RE.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }
  return {
    year,
    month,
    day,
    dayOfWeek: utcDate.getUTCDay(), // 0 = Sunday .. 6 = Saturday
    isoDate: dateStr.trim(),
  };
}

export function isSlotWithinAvailability(startMin, endMin, availabilityWindows) {
  return availabilityWindows.some((win) => {
    const winStart = timeToMinutes(win.start_time);
    const winEnd = timeToMinutes(win.end_time);
    return winStart !== null && winEnd !== null && startMin >= winStart && endMin <= winEnd;
  });
}

export function findOverlappingBooking(startMin, endMin, activeAppointments) {
  return activeAppointments.find((appt) => {
    const apptStart = timeToMinutes(appt.start_time);
    const apptEnd = timeToMinutes(appt.end_time);
    if (apptStart === null || apptEnd === null) return false;
    return rangesOverlap(startMin, endMin, apptStart, apptEnd);
  }) || null;
}

export function buildBookableSlots({
  dateStr,
  durationMinutes,
  availabilityWindows,
  activeAppointments,
  now = new Date(),
  stepMinutes = 30,
}) {
  const parsed = parseDateParts(dateStr);
  if (!parsed || !Number.isInteger(durationMinutes) || durationMinutes <= 0) {
    return [];
  }

  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const isToday = parsed.isoDate === todayIso;
  const isPastDay = parsed.isoDate < todayIso;
  const currentMin = now.getHours() * 60 + now.getMinutes();

  if (isPastDay) {
    return [];
  }

  const slots = [];
  const seenStart = new Set();

  const sortedWindows = [...availabilityWindows].sort(
    (a, b) => timeToMinutes(a.start_time) - timeToMinutes(b.start_time)
  );

  for (const win of sortedWindows) {
    const winStart = timeToMinutes(win.start_time);
    const winEnd = timeToMinutes(win.end_time);
    if (winStart === null || winEnd === null) continue;

    for (let cursor = winStart; cursor + durationMinutes <= winEnd; cursor += stepMinutes) {
      if (seenStart.has(cursor)) continue;
      seenStart.add(cursor);

      const slotEnd = cursor + durationMinutes;
      const isPastTime = isToday && cursor <= currentMin + 15;
      const conflict = findOverlappingBooking(cursor, slotEnd, activeAppointments);

      slots.push({
        start_time: minutesToTime(cursor),
        end_time: minutesToTime(slotEnd),
        label: formatTimeShort(minutesToTime(cursor)),
        end_label: formatTimeShort(minutesToTime(slotEnd)),
        available: !isPastTime && !conflict,
        reason: isPastTime ? 'past' : conflict ? 'booked' : null,
      });
    }
  }

  return slots;
}
