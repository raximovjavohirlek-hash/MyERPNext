import './types/express';
import dotenv from 'dotenv';
import { logger } from './utils/logger';
import { createApp } from './app';

dotenv.config();

const PORT = process.env.PORT || 4000;
const app = createApp();

// ==========================================
// Process-level Error Guards
// ==========================================
process.on('unhandledRejection', (reason: unknown) => {
    logger.error('process/unhandledRejection', 'Unhandled Promise Rejection', {
        reason: reason instanceof Error ? reason.message : String(reason),
    });
});

process.on('uncaughtException', (err: Error) => {
    logger.error('process/uncaughtException', 'Uncaught Exception — shutting down', {
        error: err.message,
        stack: err.stack,
    });
    process.exit(1);
});

// Serverni ishga tushirish
app.listen(PORT, () => {
    logger.info('server/start', `NextPOS Backend running on http://localhost:${PORT}`, {
        port: PORT,
        env: process.env.NODE_ENV || 'development',
    });
    console.log(`\n========================================`);
    console.log(`🚀 NextPOS Backend Server Ishga Tushdi!`);
    console.log(`🌐 Manzil: http://localhost:${PORT}`);
    console.log(`========================================\n`);
});

