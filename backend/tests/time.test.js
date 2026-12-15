import assert from 'node:assert/strict';
import test from 'node:test';
import bcrypt from 'bcrypt';
import {
  buildBookableSlots,
  findOverlappingBooking,
  isSlotWithinAvailability,
  minutesToTime,
  normalizeTime,
  parseDateParts,
  rangesOverlap,
  timeToMinutes,
} from '../src/utils/time.js';

test('normalizes and converts times accurately', () => {
  assert.equal(normalizeTime('9:30'), null);
  assert.equal(normalizeTime('09:30'), '09:30:00');
  assert.equal(normalizeTime('14:45:00'), '14:45:00');
  assert.equal(timeToMinutes('09:30'), 570);
  assert.equal(minutesToTime(570), '09:30:00');
  assert.equal(minutesToTime(24 * 60), null);
});

test('parses valid dates and rejects invalid calendar dates', () => {
  const valid = parseDateParts('2026-12-21');
  assert.ok(valid);
  assert.equal(valid.dayOfWeek, 1); // Monday
  assert.equal(parseDateParts('2026-02-30'), null);
  assert.equal(parseDateParts('not-a-date'), null);
});

test('detects overlapping ranges while allowing back-to-back bookings', () => {
  assert.equal(rangesOverlap(600, 660, 660, 720), false); // 10:00-11:00 and 11:00-12:00
  assert.equal(rangesOverlap(600, 660, 630, 690), true);  // 10:00-11:00 and 10:30-11:30
  assert.equal(rangesOverlap(600, 720, 630, 660), true);  // enclosing range

  const windows = [{ start_time: '09:00:00', end_time: '17:00:00' }];
  assert.equal(isSlotWithinAvailability(540, 600, windows), true);
  assert.equal(isSlotWithinAvailability(510, 570, windows), false);
  assert.equal(isSlotWithinAvailability(990, 1050, windows), false);

  const existing = [{ id: 1, start_time: '10:00:00', end_time: '11:00:00', status: 'confirmed' }];
  assert.equal(findOverlappingBooking(660, 720, existing), null);
  assert.ok(findOverlappingBooking(630, 690, existing));
});

test('buildBookableSlots flags conflicting slots as booked', () => {
  const slots = buildBookableSlots({
    dateStr: '2099-05-10',
    durationMinutes: 60,
    availabilityWindows: [{ start_time: '09:00:00', end_time: '12:00:00' }],
    activeAppointments: [{ id: 10, start_time: '10:00:00', end_time: '11:00:00', status: 'confirmed' }],
    now: new Date('2026-12-15T08:00:00'),
    stepMinutes: 30,
  });

  const byStart = Object.fromEntries(slots.map((s) => [s.label, s]));
  assert.equal(byStart['09:00'].available, true);
  assert.equal(byStart['09:30'].available, false);
  assert.equal(byStart['09:30'].reason, 'booked');
  assert.equal(byStart['10:00'].available, false);
  assert.equal(byStart['10:30'].available, false);
  assert.equal(byStart['11:00'].available, true);
});

test('bcrypt hashes and verifies passwords', async () => {
  const hash = await bcrypt.hash('Password123!', 10);
  assert.notEqual(hash, 'Password123!');
  assert.equal(await bcrypt.compare('Password123!', hash), true);
  assert.equal(await bcrypt.compare('WrongPass', hash), false);
});
