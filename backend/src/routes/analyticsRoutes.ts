import { Router } from 'express';
import { getDashboard, getCashierPerformance } from '../controllers/analyticsController';
import { getAiInsights, getAiForecast } from '../controllers/aiController';
import { protect, restrictTo } from '../middlewares/authMiddleware';

const router = Router();

router.use(protect); // Login talab

// GET /api/analytics/dashboard — KPI, low stock, top products, daily sales
router.get('/dashboard', getDashboard);

// GET /api/analytics/cashier-performance — Kassirlar leaderboard
router.get('/cashier-performance', restrictTo('ADMIN', 'MANAGER'), getCashierPerformance);

// GET /api/analytics/ai-insights — AI (Gemini) tahlili
router.get('/ai-insights', getAiInsights);

// GET /api/analytics/ai-forecast — AI (Gemini) prognozi
router.get('/ai-forecast', getAiForecast);

export default router;
