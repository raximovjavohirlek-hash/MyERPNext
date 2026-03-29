import { Router } from 'express';
import { getProducts, getProductById, createProduct, updateProduct, deleteProduct } from '../controllers/productController';
import { protect, restrictTo } from '../middlewares/authMiddleware';
import { validateBody, createProductSchema, updateProductSchema } from '../middlewares/validateMiddleware';

const router = Router();

router.use(protect);

router.route('/')
    .get(getProducts)
    .post(
        restrictTo('ADMIN', 'MANAGER'),
        validateBody(createProductSchema, 'products/create'),
        createProduct
    );

router.route('/:id')
    .get(getProductById)
    .put(
        restrictTo('ADMIN', 'MANAGER'),
        validateBody(updateProductSchema, 'products/update'),
        updateProduct
    )
    .delete(restrictTo('ADMIN', 'MANAGER'), deleteProduct);

export default router;
