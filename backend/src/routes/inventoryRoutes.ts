import { Router } from 'express';
import {
    getInventoryByBranch,
    updateInventoryQuantity,
    syncInventory,
} from '../controllers/inventoryController';
import { protect, restrictTo } from '../middlewares/authMiddleware';
import {
    validateBody,
    updateInventorySchema,
    syncInventorySchema,
} from '../middlewares/validateMiddleware';

const router = Router();

router.use(protect);
// Note: 'AUDITOR' removed — it does not exist in the Prisma Role enum (ADMIN | MANAGER | CASHIER)
router.use(restrictTo('ADMIN', 'MANAGER'));

router.get('/branch/:branchId', getInventoryByBranch);

router.patch(
    '/:id/quantity',
    validateBody(updateInventorySchema, 'inventory/updateQuantity'),
    updateInventoryQuantity,
);

router.post(
    '/sync',
    validateBody(syncInventorySchema, 'inventory/sync'),
    syncInventory,
);

export default router;
