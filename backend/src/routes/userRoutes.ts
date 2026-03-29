import { Router } from 'express';
import { getUsers, createUser, updateUser, deleteUser } from '../controllers/userController';
import { protect, restrictTo } from '../middlewares/authMiddleware';
import { validateBody, createUserSchema, updateUserSchema } from '../middlewares/validateMiddleware';

const router = Router();

router.use(protect);

router.route('/')
    .get(getUsers)
    .post(
        restrictTo('ADMIN', 'MANAGER'),
        validateBody(createUserSchema, 'users/create'),
        createUser
    );

router.route('/:id')
    .put(
        restrictTo('ADMIN', 'MANAGER'),
        validateBody(updateUserSchema, 'users/update'),
        updateUser
    )
    .delete(restrictTo('ADMIN'), deleteUser);

export default router;
