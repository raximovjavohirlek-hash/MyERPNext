import { Router } from 'express';
import { getReturns, createReturn, getReturnById } from '../controllers/returnController';
import { protect } from '../middlewares/authMiddleware';
import { validateBody, createReturnSchema } from '../middlewares/validateMiddleware';

const router = Router();

router.use(protect); // All return endpoints require authentication

router.get('/', getReturns);
router.get('/:id', getReturnById);
router.post(
    '/',
    validateBody(createReturnSchema, 'returns/create'),
    createReturn,
);

export default router;
