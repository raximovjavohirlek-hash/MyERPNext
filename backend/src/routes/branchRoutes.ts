import { Router } from 'express';
import { getBranches, getBranchById, createBranch, updateBranch, deleteBranch } from '../controllers/branchController';
import { protect, restrictTo } from '../middlewares/authMiddleware';
import { validateBody, createBranchSchema, updateBranchSchema } from '../middlewares/validateMiddleware';

const router = Router();

// Hamma route larni JWT tokenlik himoya qilamiz
router.use(protect);

router.route('/')
    .get(getBranches)
    .post(restrictTo('ADMIN'), validateBody(createBranchSchema, 'branches/create'), createBranch);

router.route('/:id')
    .get(getBranchById)
    .put(restrictTo('ADMIN'), validateBody(updateBranchSchema, 'branches/update'), updateBranch)
    .delete(restrictTo('ADMIN'), deleteBranch);

export default router;
