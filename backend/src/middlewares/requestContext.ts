import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';

/**
 * Adds request correlation id + start time.
 * Also returns the id back to clients via `x-request-id`.
 */
export function requestContext(req: Request, res: Response, next: NextFunction): void {
    req.id = req.id ?? (crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex'));
    req.startAt = Date.now();
    res.setHeader('x-request-id', req.id);
    next();
}

