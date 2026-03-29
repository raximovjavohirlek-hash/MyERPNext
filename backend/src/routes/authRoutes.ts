import { Router } from 'express';
import { login, getMe, pauseSession, resumeSession } from '../controllers/authController';
import { protect } from '../middlewares/authMiddleware';
import { validateBody, loginSchema, resumeSessionSchema } from '../middlewares/validateMiddleware';

const router = Router();

router.post('/login', validateBody(loginSchema, 'auth/login'), login);
router.get('/me', protect, getMe);
router.post('/session/pause', protect, pauseSession);
router.post('/session/resume', protect, validateBody(resumeSessionSchema, 'auth/session/resume'), resumeSession);

export default router;
