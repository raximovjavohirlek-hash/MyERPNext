import { Router } from 'express';
import { getOrders, getOrderById, createOrder } from '../controllers/orderController';
import { protect } from '../middlewares/authMiddleware';
import { validateBody, createOrderSchema } from '../middlewares/validateMiddleware';

const router = Router();

router.use(protect);

router.route('/')
    .get(getOrders)
    .post(validateBody(createOrderSchema, 'orders/create'), createOrder);

router.route('/:id')
    .get(getOrderById);

export default router;
