import { Request, Response } from 'express';
import { prisma } from '../db';
import { logger } from '../utils/logger';
import { apiBranchId, resolveBranch } from '../utils/branchResolver';

// ─────────────────────────────────────────
// GET /api/inventory/branch/:branchId
// ─────────────────────────────────────────
export const getInventoryByBranch = async (req: Request, res: Response): Promise<void> => {
    try {
        const resolvedBranch = await resolveBranch(prisma, String(req.params.branchId));
        if (!resolvedBranch) {
            res.status(400).json({ status: 'error', message: 'Branch not found' });
            return;
        }
        const branch_id = resolvedBranch.id;

        const inventory = await prisma.inventory.findMany({
            where: { branch_id },
            include: {
                product: { include: { category: true } },
            },
            orderBy: { product: { name: 'asc' } },
        });

        const data = (inventory as any[]).map((inv) => ({
            ...inv,
            branch_id: apiBranchId(resolvedBranch) || inv.branch_id,
        }));
        res.json({ status: 'success', data });
    } catch (error) {
        logger.error('inventory/getByBranch', 'Failed to fetch inventory', {
            branchId: req.params.branchId,
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to fetch inventory' });
    }
};

// ─────────────────────────────────────────
// PATCH /api/inventory/:id/quantity  (validation via validateBody in route)
// ─────────────────────────────────────────
export const updateInventoryQuantity = async (req: Request, res: Response): Promise<void> => {
    try {
        const id       = String(req.params.id);
        const quantity = Number(req.body.quantity); // already validated ≥ 0 integer by middleware

        const inventory = await prisma.inventory.update({
            where: { id },
            data: { quantity },
            include: { product: true },
        });

        logger.info('inventory/updateQuantity', 'Stock quantity updated', {
            id,
            product: inventory.product?.name,
            quantity,
        });

        res.json({ status: 'success', data: inventory });
    } catch (error: any) {
        if (error.code === 'P2025') {
            res.status(404).json({ status: 'error', message: 'Inventory record not found' });
            return;
        }
        logger.error('inventory/updateQuantity', 'Failed to update stock quantity', {
            id: req.params.id,
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to update stock quantity' });
    }
};

// ─────────────────────────────────────────
// POST /api/inventory/sync  (validation via validateBody in route)
// ─────────────────────────────────────────
export const syncInventory = async (req: Request, res: Response): Promise<void> => {
    try {
        const items = req.body.items as { id: string; quantity: number }[];
        // items already validated: non-empty array, each id is string, each quantity ≥ 0 integer

        const results: { id: string; success: boolean }[] = [];

        for (const item of items) {
            try {
                await prisma.inventory.update({
                    where: { id: item.id },
                    data: { quantity: Number(item.quantity) },
                });
                results.push({ id: item.id, success: true });
            } catch (innerErr: any) {
                if (innerErr.code === 'P2025') {
                    logger.warn('inventory/sync', 'Inventory record not found — skipping', {
                        id: item.id,
                    });
                    results.push({ id: item.id, success: false });
                } else {
                    throw innerErr; // escalate unexpected errors
                }
            }
        }

        const failed = results.filter((r) => !r.success).map((r) => r.id);

        logger.info('inventory/sync', 'Inventory synced', {
            total: items.length,
            succeeded: items.length - failed.length,
            failed: failed.length,
        });

        res.json({
            status: 'success',
            message: `Inventory synced — ${items.length - failed.length}/${items.length} updated`,
            ...(failed.length > 0 && { skipped: failed }),
        });
    } catch (error) {
        logger.error('inventory/sync', 'Failed to sync inventory', {
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to sync inventory' });
    }
};
