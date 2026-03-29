import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../db';
import { logger } from '../utils/logger';
import { normalizeUsername } from '../utils/normalize';

const generateToken = (id: string, role: string, branchId?: string | null): string => {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('JWT_SECRET environment variable is not configured');
    return jwt.sign({ id, role, branchId }, secret, { expiresIn: '7d' });
};

// ─────────────────────────────────────────
// POST /api/auth/login
// ─────────────────────────────────────────
export const login = async (req: Request, res: Response): Promise<void> => {
    const username = normalizeUsername(req.body.username);
    const password = typeof req.body.password === 'string' ? req.body.password.trim() : '';

    if (!username || !password) {
        logger.warn('auth/login', 'Missing credentials', { ip: req.ip });
        res.status(400).json({
            status: 'error',
            message: 'username and password are required',
        });
        return;
    }

    try {
        const user = await prisma.user.findUnique({
            where: { username },
            include: { branch: { select: { code: true } } },
        });

        if (!user) {
            logger.warn('auth/login', 'User not found', { username, ip: req.ip });
            res.status(401).json({
                status: 'error',
                message: 'Foydalanuvchi topilmadi yoki login noto\'g\'ri',
            });
            return;
        }

        const isMatch = await bcrypt.compare(password, user.password_hash);

        if (!isMatch) {
            logger.warn('auth/login', 'Invalid password', { username, ip: req.ip });
            res.status(401).json({
                status: 'error',
                message: 'Parol noto\'g\'ri',
            });
            return;
        }

        const token = generateToken(user.id, user.role, user.branch_id);

        logger.info('auth/login', 'Login success', {
            username: user.username,
            role: user.role,
            userId: user.id,
            ip: req.ip,
        });

        res.json({
            status: 'success',
            data: {
                id: user.id,
                name: user.name,
                username: user.username,
                role: user.role,
                // Frontend branch store uses "BRANCH-001" style ids.
                branchId: user.branch?.code || user.branch_id,
                token,
            },
        });
    } catch (error) {
        logger.error('auth/login', 'Server error during login', {
            username,
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Serverda xatolik yuz berdi' });
    }
};

// ─────────────────────────────────────────
// GET /api/auth/me
// ─────────────────────────────────────────
export const getMe = async (req: Request | any, res: Response): Promise<void> => {
    try {
        const user = await prisma.user.findUnique({
            where: { id: req.user.id },
            select: {
                id: true,
                name: true,
                username: true,
                role: true,
                branch_id: true,
                branch: true,
            },
        });

        if (!user) {
            res.status(404).json({ status: 'error', message: 'Foydalanuvchi topilmadi' });
            return;
        }

        res.json({ status: 'success', data: user });
    } catch (error) {
        logger.error('auth/me', 'Failed to fetch current user', {
            userId: (req as any).user?.id,
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Server xatoligi' });
    }
};

// ─────────────────────────────────────────
// POST /api/auth/session/pause
// ─────────────────────────────────────────
export const pauseSession = async (req: Request | any, res: Response): Promise<void> => {
    try {
        const cashier_id = req.user.id;

        const openShift = await prisma.shift.findFirst({
            where: { cashier_id, status: 'OPEN' },
        });

        if (openShift) {
            await prisma.shift.update({
                where: { id: openShift.id },
                data: { status: 'PAUSED' },
            });
            logger.info('auth/session/pause', 'Session paused', { cashier_id, shiftId: openShift.id });
        } else {
            logger.warn('auth/session/pause', 'No open shift found to pause', { cashier_id });
        }

        res.json({
            status: 'success',
            message: 'Sessiya to\'xtatildi. Davom ettirish uchun parol kiriting.',
            paused: true,
        });
    } catch (error) {
        logger.error('auth/session/pause', 'Failed to pause session', {
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Sessiyani to\'xtatishda xatolik' });
    }
};

// ─────────────────────────────────────────
// POST /api/auth/session/resume
// ─────────────────────────────────────────
export const resumeSession = async (req: Request | any, res: Response): Promise<void> => {
    try {
        const password = typeof req.body.password === 'string' ? req.body.password.trim() : '';
        const cashier_id = req.user.id;

        if (!password) {
            res.status(400).json({ status: 'error', message: 'Parol kiritilishi shart' });
            return;
        }

        const user = await prisma.user.findUnique({ where: { id: cashier_id } });
        if (!user) {
            res.status(404).json({ status: 'error', message: 'Foydalanuvchi topilmadi' });
            return;
        }

        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            logger.warn('auth/session/resume', 'Wrong password on session resume', { cashier_id });
            res.status(401).json({ status: 'error', message: 'Parol noto\'g\'ri. Sessiya ochilmadi.' });
            return;
        }

        const pausedShift = await prisma.shift.findFirst({
            where: { cashier_id, status: 'PAUSED' },
        });

        if (pausedShift) {
            await prisma.shift.update({
                where: { id: pausedShift.id },
                data: { status: 'OPEN' },
            });
            logger.info('auth/session/resume', 'Session resumed', { cashier_id, shiftId: pausedShift.id });
        }

        res.json({ status: 'success', message: 'Sessiya tiklandi!', resumed: true });
    } catch (error) {
        logger.error('auth/session/resume', 'Failed to resume session', {
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Sessiyani tiklashda xatolik' });
    }
};
