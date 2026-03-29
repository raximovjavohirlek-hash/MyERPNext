import { Router } from 'express';
import { getCustomers, createCustomer, updateCustomer } from '../controllers/customerController';
import { protect } from '../middlewares/authMiddleware';
import {
    validateBody,
    createCustomerSchema,
    updateCustomerSchema,
} from '../middlewares/validateMiddleware';

const router = Router();

router.use(protect); // Only authenticated users can access CRM

router.route('/')
    .get(getCustomers)
    .post(
        validateBody(createCustomerSchema, 'customers/create'),
        createCustomer,
    );

router.route('/:id')
    .put(
        validateBody(updateCustomerSchema, 'customers/update'),
        updateCustomer,
    );

export default router;
