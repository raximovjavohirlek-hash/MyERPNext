import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import authRoutes from './routes/authRoutes';
import branchRoutes from './routes/branchRoutes';
import productRoutes from './routes/productRoutes';
import categoryRoutes from './routes/categoryRoutes';
import inventoryRoutes from './routes/inventoryRoutes';
import orderRoutes from './routes/orderRoutes';
import customerRoutes from './routes/customerRoutes';
import userRoutes from './routes/userRoutes';
import returnRoutes from './routes/returnRoutes';
import analyticsRoutes from './routes/analyticsRoutes';
import { logger } from './utils/logger';
import { prisma } from './db';
import { requestContext } from './middlewares/requestContext';
import { httpLogger } from './middlewares/httpLogger';

export function createApp(): Express {
    const app: Express = express();

    // Correlation id + request timing
    app.use(requestContext);

    // Security headers
    app.use(helmet());

    // CORS (tighten in production)
    app.use(cors({
        origin: '*',
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    }));

    // JSON body parser (limit prevents accidental huge payloads)
    app.use(express.json({ limit: '1mb' }));
    app.use(express.urlencoded({ extended: true, limit: '1mb' }));

    // Structured HTTP logs (skip in tests to keep output clean)
    if (process.env.NODE_ENV !== 'test') {
        app.use(httpLogger);
    }

    // Routes
    app.use('/api/auth', authRoutes);
    app.use('/api/branches', branchRoutes);
    app.use('/api/products', productRoutes);
    app.use('/api/categories', categoryRoutes);
    app.use('/api/inventory', inventoryRoutes);
    app.use('/api/orders', orderRoutes);
    app.use('/api/customers', customerRoutes);
    app.use('/api/users', userRoutes);
    app.use('/api/returns', returnRoutes);
    app.use('/api/analytics', analyticsRoutes);

    // Health check endpoint
    app.get('/api/health', async (req: Request, res: Response) => {
        try {
            await prisma.$queryRaw`SELECT 1`;
            res.status(200).json({
                status: 'success',
                message: 'Server is running and Database is connected! 🚀',
                requestId: req.id,
                timestamp: new Date().toISOString(),
            });
        } catch (error) {
            res.status(500).json({
                status: 'error',
                message: 'Server is running but Database connection FAILED. ❌',
                requestId: req.id,
                timestamp: new Date().toISOString(),
            });
        }
    });

    // Not found
    app.all('*', (req: Request, res: Response) => {
        res.status(404).json({
            status: 'error',
            message: `Bunday API yo'li (Endpoint) topilmadi: ${req.originalUrl}`,
            requestId: req.id,
        });
    });

    // Global error handler
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    app.use((err: Error, req: Request, res: Response, _next: NextFunction) => {
        logger.error('server/unhandledError', err.message, {
            requestId: req.id,
            path: req.path,
            method: req.method,
            stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
        });
        res.status(500).json({
            status: 'error',
            message: 'Internal Server Error',
            requestId: req.id,
            error: process.env.NODE_ENV === 'development' ? err.message : undefined,
        });
    });

    return app;
}

