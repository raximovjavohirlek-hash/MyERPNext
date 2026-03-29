import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { prisma } from '../db';
import { logger } from '../utils/logger';
import { normalizeUsername } from '../utils/normalize';
import { resolveBranch } from '../utils/branchResolver';

const USERNAME_REGEX = /^[a-z0-9_]+$/;

// ─────────────────────────────────────────
// GET /api/users
// ─────────────────────────────────────────
export const getUsers = async (req: Request | any, res: Response): Promise<void> => {
    try {
        const { branch_id, role } = req.query;
        const whereClause: Record<string, unknown> = {};

        // Non-admin users only see their own branch
        if (req.user.role !== 'ADMIN') {
            whereClause.branch_id = req.user.branchId;
        } else if (branch_id) {
            const branch = await resolveBranch(prisma, String(branch_id));
            if (!branch) {
                res.status(400).json({ status: 'error', message: 'Branch not found' });
                return;
            }
            whereClause.branch_id = branch.id;
        }

        if (role) {
            whereClause.role = String(role);
        }

        const users = await prisma.user.findMany({
            where: whereClause as any,
            select: {
                id: true,
                name: true,
                username: true,
                phone: true,
                role: true,
                is_active: true,
                branch_id: true,
                branch: { select: { id: true, name: true, code: true } },
                created_at: true,
            },
            orderBy: { created_at: 'desc' },
        });

        const data = (users as any[]).map((u) => ({
            ...u,
            // Frontend uses BRANCH-001 style ids. Still accept UUID in requests server-side.
            branch_id: u.branch?.code || u.branch_id,
        }));

        res.json({ status: 'success', data });
    } catch (error) {
        logger.error('users/getAll', 'Failed to fetch users', {
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to fetch staff list' });
    }
};

// ─────────────────────────────────────────
// POST /api/users  (validation via validateBody in route)
// ─────────────────────────────────────────
export const createUser = async (req: Request, res: Response): Promise<void> => {
    try {
        const { name, username, phone, password, role, branch_id } = req.body;

        // Sanitize (middleware already trimmed, but guard here)
        const cleanName     = String(name).trim();
        const cleanUsername = normalizeUsername(username);
        const cleanRole     = String(role).toUpperCase();

        // Username regex (matches frontend: ^[a-z0-9_]+$)
        if (!USERNAME_REGEX.test(cleanUsername)) {
            res.status(400).json({
                status: 'error',
                message: 'username: only lowercase letters, numbers and underscores allowed (e.g. john_doe)',
            });
            return;
        }

        // Password minimum — 6 chars (matches frontend)
        if (!password || String(password).length < 6) {
            res.status(400).json({
                status: 'error',
                message: 'Password must be at least 6 characters',
            });
            return;
        }

        // Role must be valid
        const validRoles = ['ADMIN', 'MANAGER', 'CASHIER'];
        if (!validRoles.includes(cleanRole)) {
            res.status(400).json({
                status: 'error',
                message: `role must be one of: ${validRoles.join(', ')}`,
            });
            return;
        }

        const branch = await resolveBranch(prisma, String(branch_id));
        if (!branch) {
            res.status(400).json({ status: 'error', message: 'Branch not found' });
            return;
        }

        const password_hash = await bcrypt.hash(String(password), 12);

        const user = await prisma.user.create({
            data: {
                name: cleanName,
                username: cleanUsername,
                phone: phone ? String(phone).trim() : null,
                password_hash,
                role: cleanRole as Role,
                branch_id: branch.id,
            },
            select: {
                id: true,
                name: true,
                username: true,
                role: true,
                branch_id: true,
            },
        });

        logger.info('users/create', 'User created', {
            id: user.id,
            username: user.username,
            role: user.role,
        });

        res.status(201).json({ status: 'success', data: user });
    } catch (error: any) {
        if (error.code === 'P2002') {
            logger.warn('users/create', 'Duplicate username or phone', {
                username: req.body.username,
            });
            res.status(400).json({
                status: 'error',
                message: 'Username yoki telefon raqam allaqachon ishlatilgan',
            });
            return;
        }
        logger.error('users/create', 'Failed to create user', {
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Xodim yaratishda xatolik' });
    }
};

// ─────────────────────────────────────────
// PUT /api/users/:id
// ─────────────────────────────────────────
export const updateUser = async (req: Request, res: Response): Promise<void> => {
    try {
        const { name, username, phone, role, branch_id, is_active, password } = req.body;

        const data: Record<string, unknown> = {};

        if (name !== undefined)      data.name = String(name).trim();
        if (phone !== undefined)     data.phone = phone ? String(phone).trim() : null;
        if (branch_id !== undefined) {
            if (branch_id === null || branch_id === '') {
                data.branch_id = null;
            } else {
                const branch = await resolveBranch(prisma, String(branch_id));
                if (!branch) {
                    res.status(400).json({ status: 'error', message: 'Branch not found' });
                    return;
                }
                data.branch_id = branch.id;
            }
        }
        if (is_active !== undefined) data.is_active = Boolean(is_active);

        if (username !== undefined) {
            const cleanUsername = normalizeUsername(username);
            if (!USERNAME_REGEX.test(cleanUsername) || cleanUsername.length < 3) {
                res.status(400).json({
                    status: 'error',
                    message: 'username: only lowercase letters, numbers and underscores, minimum 3 characters',
                });
                return;
            }
            data.username = cleanUsername;
        }

        if (role !== undefined) {
            const cleanRole = String(role).toUpperCase();
            if (!['ADMIN', 'MANAGER', 'CASHIER'].includes(cleanRole)) {
                res.status(400).json({ status: 'error', message: 'Invalid role' });
                return;
            }
            data.role = cleanRole;
        }

        // Password reset via update
        if (password !== undefined && password !== '') {
            if (String(password).length < 6) {
                res.status(400).json({ status: 'error', message: 'Password must be at least 6 characters' });
                return;
            }
            data.password_hash = await bcrypt.hash(String(password), 12);
        }

        if (Object.keys(data).length === 0) {
            res.status(400).json({ status: 'error', message: 'No fields provided to update' });
            return;
        }

        const user = await prisma.user.update({
            where: { id: String(req.params.id) },
            data: data as any,
            select: {
                id: true,
                name: true,
                username: true,
                role: true,
                branch_id: true,
                is_active: true,
            },
        });

        logger.info('users/update', 'User updated', { id: user.id, username: user.username });

        res.json({ status: 'success', data: user });
    } catch (error: any) {
        if (error.code === 'P2025') {
            res.status(404).json({ status: 'error', message: 'User not found' });
            return;
        }
        if (error.code === 'P2002') {
            res.status(400).json({
                status: 'error',
                message: 'Username or phone number already associated with another account',
            });
            return;
        }
        logger.error('users/update', 'Failed to update user', {
            id: req.params.id,
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to update staff member' });
    }
};

// ─────────────────────────────────────────
// DELETE /api/users/:id
// ─────────────────────────────────────────
export const deleteUser = async (req: Request, res: Response): Promise<void> => {
    try {
        await prisma.user.delete({ where: { id: String(req.params.id) } });

        logger.info('users/delete', 'User deleted', { id: req.params.id });

        res.json({ status: 'success', message: 'Staff member removed' });
    } catch (error: any) {
        if (error.code === 'P2025') {
            res.status(404).json({ status: 'error', message: 'User not found' });
            return;
        }
        if (error.code === 'P2003' || error.code === 'P2014') {
            logger.warn('users/delete', 'Cannot delete user — has active history. Deactivate instead.', {
                id: req.params.id,
            });
            res.status(409).json({
                status: 'error',
                message: 'Cannot delete user — has active order history. Deactivate instead by setting is_active=false.',
            });
            return;
        }
        logger.error('users/delete', 'Failed to delete user', {
            id: req.params.id,
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to delete staff member' });
    }
};
