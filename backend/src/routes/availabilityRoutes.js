import { Router } from 'express';
import {
  createAvailabilitySlot,
  createBlockedDate,
  deleteAvailabilitySlot,
  deleteBlockedDate,
  getMyAvailability,
  getMyBlockedDates,
  toggleAvailabilitySlot,
} from '../controllers/availabilityController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, requireRole('provider'));

router.get('/mine', getMyAvailability);
router.post('/', createAvailabilitySlot);
router.patch('/:id/toggle', toggleAvailabilitySlot);
router.delete('/:id', deleteAvailabilitySlot);

router.get('/blocked-dates', getMyBlockedDates);
router.post('/blocked-dates', createBlockedDate);
router.delete('/blocked-dates/:id', deleteBlockedDate);

export default router;
