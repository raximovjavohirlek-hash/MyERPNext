import { Router } from 'express';
import { getCategories, createCategory, updateCategory, deleteCategory } from '../controllers/categoryController';
import { protect, restrictTo } from '../middlewares/authMiddleware';
import {
    validateBody,
    createCategorySchema,
    updateCategorySchema,
} from '../middlewares/validateMiddleware';

const router = Router();

router.use(protect);

router.route('/')
    .get(getCategories)
    .post(
        restrictTo('ADMIN', 'MANAGER'),
        validateBody(createCategorySchema, 'categories/create'),
        createCategory,
    );

router.route('/:id')
    .put(
        restrictTo('ADMIN', 'MANAGER'),
        validateBody(updateCategorySchema, 'categories/update'),
        updateCategory,
    )
    .delete(restrictTo('ADMIN', 'MANAGER'), deleteCategory);

export default router;
