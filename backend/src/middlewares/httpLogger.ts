import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

const SENSITIVE_KEYS = new Set(['password', 'token', 'authorization']);

function redact(value: unknown): unknown {
    if (value === null || value === undefined) return value;
    if (Array.isArray(value)) return value.map(redact);
    if (typeof value === 'object') {
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
            if (SENSITIVE_KEYS.has(k.toLowerCase())) {
                out[k] = '[REDACTED]';
            } else {
                out[k] = redact(v);
            }
        }
        return out;
    }
    return value;
}

function safeBody(req: Request): unknown {
    // Only log JSON bodies (avoid logging buffers / form-data)
    const contentType = String(req.headers['content-type'] || '');
    if (!contentType.includes('application/json')) return undefined;
    if (req.method === 'GET' || req.method === 'HEAD') return undefined;
    return redact(req.body);
}

/**
 * Structured request/response logging.
 * Logs payload (redacted), status code, duration, and request id.
 */
export function httpLogger(req: Request, res: Response, next: NextFunction): void {
    const requestId = req.id;
    const userAtStart = (req as any).user as { id?: string; role?: string } | undefined;

    logger.info('http/request', 'Incoming request', {
        requestId,
        method: req.method,
        path: req.originalUrl,
        ip: req.ip,
        userId: userAtStart?.id,
        userRole: userAtStart?.role,
        query: req.query,
        body: safeBody(req),
    });

    res.on('finish', () => {
        const userAtEnd = (req as any).user as { id?: string; role?: string } | undefined;
        const durationMs = typeof req.startAt === 'number' ? Date.now() - req.startAt : undefined;
        logger.info('http/response', 'Request completed', {
            requestId,
            method: req.method,
            path: req.originalUrl,
            userId: userAtEnd?.id,
            userRole: userAtEnd?.role,
            statusCode: res.statusCode,
            durationMs,
        });
    });

    next();
}

