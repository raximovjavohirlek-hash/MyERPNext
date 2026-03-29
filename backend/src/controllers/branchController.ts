import { Request, Response } from 'express';
import { prisma } from '../db';
import { logger } from '../utils/logger';

// ─────────────────────────────────────────
// GET /api/branches
// ─────────────────────────────────────────
export const getBranches = async (req: Request, res: Response): Promise<void> => {
    try {
        const branches = await prisma.branch.findMany({
            include: { tenantSettings: true },
        });
        res.json({ status: 'success', data: branches });
    } catch (error) {
        logger.error('branches/getAll', 'Failed to fetch branches', {
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to fetch branches' });
    }
};

// ─────────────────────────────────────────
// GET /api/branches/:id
// ─────────────────────────────────────────
export const getBranchById = async (req: Request, res: Response): Promise<void> => {
    try {
        const branch = await prisma.branch.findUnique({
            where: { id: String(req.params.id) },
            include: { tenantSettings: true },
        });

        if (!branch) {
            res.status(404).json({ status: 'error', message: 'Branch not found' });
            return;
        }

        res.json({ status: 'success', data: branch });
    } catch (error) {
        logger.error('branches/getById', 'Failed to fetch branch', {
            id: req.params.id,
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Server error' });
    }
};

// ─────────────────────────────────────────
// POST /api/branches  (validation via validateBody in route)
// ─────────────────────────────────────────
export const createBranch = async (req: Request, res: Response): Promise<void> => {
    try {
        const { name, address, contact_info } = req.body;

        const cleanName = String(name).trim();
        if (!cleanName) {
            res.status(400).json({ status: 'error', message: 'Branch name is required' });
            return;
        }

        const branch = await prisma.$transaction(async (tx) => {
            const existing = await tx.branch.findMany({
                where: { code: { startsWith: 'BRANCH-' } },
                select: { code: true },
            });
            const max = existing.reduce((acc, b) => {
                const code = b.code || '';
                const num = parseInt(code.replace('BRANCH-', ''), 10);
                return Number.isFinite(num) ? Math.max(acc, num) : acc;
            }, 0);
            const nextCode = `BRANCH-${String(max + 1).padStart(3, '0')}`;

            const created = await tx.branch.create({
                data: {
                    code: nextCode,
                    name: cleanName,
                    address: address ? String(address).trim() : null,
                    contact_info: contact_info ? String(contact_info).trim() : null,
                    tenantSettings: {
                        create: {
                            store_name: cleanName,
                            currency: 'UZS',
                        },
                    },
                },
                include: { tenantSettings: true },
            });

            // Ensure every product has an inventory row for the new branch (0 by default)
            const products = await tx.product.findMany({ select: { id: true } });
            if (products.length > 0) {
                await tx.inventory.createMany({
                    data: products.map((p) => ({
                        product_id: p.id,
                        branch_id: created.id,
                        quantity: 0,
                    })),
                });
            }

            return created;
        });

        logger.info('branches/create', 'Branch created', { id: branch.id, name: branch.name });

        res.status(201).json({ status: 'success', data: branch });
    } catch (error) {
        logger.error('branches/create', 'Failed to create branch', {
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to create branch' });
    }
};

// ─────────────────────────────────────────
// PUT /api/branches/:id
// ─────────────────────────────────────────
export const updateBranch = async (req: Request, res: Response): Promise<void> => {
    try {
        const { name, address, contact_info } = req.body;

        const data: Record<string, unknown> = {};
        if (name !== undefined) {
            const cleanName = String(name).trim();
            if (!cleanName) {
                res.status(400).json({ status: 'error', message: 'Branch name cannot be empty' });
                return;
            }
            data.name = cleanName;
        }
        if (address !== undefined)      data.address = address ? String(address).trim() : null;
        if (contact_info !== undefined) data.contact_info = contact_info ? String(contact_info).trim() : null;

        if (Object.keys(data).length === 0) {
            res.status(400).json({ status: 'error', message: 'No fields provided to update' });
            return;
        }

        const branch = await prisma.branch.update({
            where: { id: String(req.params.id) },
            data: data as any,
        });

        logger.info('branches/update', 'Branch updated', { id: branch.id, name: branch.name });

        res.json({ status: 'success', data: branch });
    } catch (error: any) {
        if (error.code === 'P2025') {
            res.status(404).json({ status: 'error', message: 'Branch not found' });
            return;
        }
        logger.error('branches/update', 'Failed to update branch', {
            id: req.params.id,
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to update branch' });
    }
};

// ─────────────────────────────────────────
// DELETE /api/branches/:id
// ─────────────────────────────────────────
export const deleteBranch = async (req: Request, res: Response): Promise<void> => {
    try {
        const branchId = String(req.params.id);

        const existing = await prisma.branch.findUnique({ where: { id: branchId }, select: { id: true } });
        if (!existing) {
            res.status(404).json({ status: 'error', message: 'Branch not found' });
            return;
        }

        // Only allow deleting a branch if it has no users and no orders.
        // (Inventories + tenantSettings are safe to remove with the branch.)
        const [ordersCount, usersCount] = await Promise.all([
            prisma.order.count({ where: { branch_id: branchId } }),
            prisma.user.count({ where: { branch_id: branchId } }),
        ]);

        if (ordersCount > 0 || usersCount > 0) {
            res.status(409).json({
                status: 'error',
                message: 'Branch cannot be deleted — it has associated orders or users',
            });
            return;
        }

        await prisma.$transaction(async (tx) => {
            await tx.inventory.deleteMany({ where: { branch_id: branchId } });
            await tx.tenantSettings.delete({ where: { branch_id: branchId } }).catch(() => null);
            await tx.branch.delete({ where: { id: branchId } });
        });

        logger.info('branches/delete', 'Branch deleted', { id: req.params.id });

        res.json({ status: 'success', message: 'Branch removed' });
    } catch (error: any) {
        if (error.code === 'P2003' || error.code === 'P2014') {
            res.status(409).json({
                status: 'error',
                message: 'Branch cannot be deleted — it has associated orders, users, or inventory',
            });
            return;
        }
        logger.error('branches/delete', 'Failed to delete branch', {
            id: req.params.id,
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Current branch cannot be deleted because it has dependencies' });
    }
};
