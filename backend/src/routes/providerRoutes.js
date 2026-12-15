import { Router } from 'express';
import {
  getProviderById,
  getProviderSlots,
  listCatalogServices,
  listProviders,
  updateMyProviderProfile,
} from '../controllers/providerController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', listProviders);
router.get('/catalog/services', listCatalogServices);
router.put('/me/profile', authenticate, requireRole('provider'), updateMyProviderProfile);
router.get('/:id/slots', getProviderSlots);
router.get('/:id', getProviderById);

export default router;
