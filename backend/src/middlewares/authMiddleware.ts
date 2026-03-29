import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { logger } from '../utils/logger';
import { prisma } from '../db';

export interface AuthRequest extends Request {
    user?: {
        id: string;
        role: string;
        branchId?: string | null;
    };
}

export const protect = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    let token: string | undefined;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        try {
            token = req.headers.authorization.split(' ')[1];

            const secret = process.env.JWT_SECRET;
            if (!secret) {
                logger.error('auth/protect', 'JWT_SECRET environment variable is not set');
                res.status(500).json({ status: 'error', message: 'Server configuration error' });
                return;
            }

            const decoded = jwt.verify(token, secret) as {
                id: string;
                role: string;
                branchId?: string | null;
            };

            // Always load current user from DB for fresh role/branch/is_active state
            const user = await prisma.user.findUnique({
                where: { id: decoded.id },
                select: { id: true, role: true, branch_id: true, is_active: true },
            });

            if (!user || !user.is_active) {
                logger.warn('auth/protect', 'User not found or inactive', {
                    userId: decoded.id,
                    path: req.path,
                    method: req.method,
                    ip: req.ip,
                });
                res.status(401).json({ status: 'error', message: 'Not authorized — user inactive or not found' });
                return;
            }

            req.user = {
                id: user.id,
                role: user.role,
                branchId: user.branch_id,
            };

            next();
            return;
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : 'Unknown error';
            logger.warn('auth/protect', 'Token verification failed', {
                path: req.path,
                method: req.method,
                reason: message,
                ip: req.ip,
            });
            res.status(401).json({
                status: 'error',
                message: 'Not authorized — token invalid or expired',
            });
            return;
        }
    }

    if (!token) {
        logger.warn('auth/protect', 'No token provided', {
            path: req.path,
            method: req.method,
            ip: req.ip,
        });
        res.status(401).json({
            status: 'error',
            message: 'Not authorized — no token provided',
        });
        return;
    }
};

/** Restrict access to specific roles (e.g. Admin only) */
export const restrictTo = (...roles: string[]) => {
    return (req: AuthRequest, res: Response, next: NextFunction): void => {
        if (!req.user || !roles.includes(req.user.role)) {
            logger.warn('auth/restrict', 'Access denied — insufficient role', {
                userId: req.user?.id,
                userRole: req.user?.role,
                requiredRoles: roles,
                path: req.path,
            });
            res.status(403).json({
                status: 'error',
                message: 'You do not have permission to perform this action',
            });
            return;
        }
        next();
    };
};
