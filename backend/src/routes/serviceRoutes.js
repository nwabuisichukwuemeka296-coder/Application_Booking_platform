import { Router } from 'express';
import {
  createService,
  deleteService,
  getMyServices,
  updateService,
} from '../controllers/serviceController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, requireRole('provider'));

router.get('/mine', getMyServices);
router.post('/', createService);
router.put('/:id', updateService);
router.delete('/:id', deleteService);

export default router;
