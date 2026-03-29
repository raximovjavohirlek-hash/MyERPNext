import { Request, Response } from 'express';
import { prisma } from '../db';
import { logger } from '../utils/logger';
import { resolveBranch } from '../utils/branchResolver';

// ─────────────────────────────────────────
// GET /api/returns
// ─────────────────────────────────────────
export const getReturns = async (req: Request | any, res: Response): Promise<void> => {
    try {
        const { branch_id } = req.query;

        const resolvedBranch = branch_id ? await resolveBranch(prisma, String(branch_id)) : null;
        if (branch_id && !resolvedBranch) {
            res.status(400).json({ status: 'error', message: 'Branch not found' });
            return;
        }

        const returns = await prisma.return.findMany({
            where: resolvedBranch
                ? { order: { branch_id: resolvedBranch.id } }
                : undefined,
            include: {
                cashier: { select: { name: true } },
                order: { select: { order_number: true, branch_id: true } },
                items: { include: { product: { select: { name: true, sku: true } } } },
            },
            orderBy: { created_at: 'desc' },
        });

        res.json({ status: 'success', data: returns });
    } catch (error) {
        logger.error('returns/getAll', 'Failed to fetch returns', {
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Qaytarishlarni olishda xatolik' });
    }
};

// ─────────────────────────────────────────
// POST /api/returns
// ─────────────────────────────────────────
export const createReturn = async (req: Request | any, res: Response): Promise<void> => {
    try {
        const { original_order_id, items, reason } = req.body;
        const cashier_id: string = req.user.id;

        // ── Required fields ─────────────────────────────────
        if (!original_order_id || typeof original_order_id !== 'string') {
            res.status(400).json({ status: 'error', message: 'original_order_id is required' });
            return;
        }

        if (!Array.isArray(items) || items.length === 0) {
            res.status(400).json({ status: 'error', message: 'items must be a non-empty array' });
            return;
        }

        // ── Validate each return item ────────────────────────
        for (let i = 0; i < items.length; i++) {
            const item = items[i];

            if (!item.product_id || typeof item.product_id !== 'string') {
                res.status(400).json({
                    status: 'error',
                    message: `items[${i}].product_id is required`,
                });
                return;
            }

            const qty = Number(item.quantity);
            if (!Number.isInteger(qty) || qty <= 0) {
                res.status(400).json({
                    status: 'error',
                    message: `items[${i}].quantity must be a positive integer`,
                });
                return;
            }
        }

        // ── Verify original order exists ─────────────────────
        const originalOrder = await prisma.order.findUnique({
            where: { id: original_order_id },
            include: { items: true },
        });

        if (!originalOrder) {
            res.status(404).json({ status: 'error', message: 'Asl buyurtma topilmadi' });
            return;
        }

        if (originalOrder.status === 'RETURNED') {
            res.status(400).json({ status: 'error', message: 'Bu buyurtma allaqachon qaytarilgan' });
            return;
        }

        // ── Verify return quantities don't exceed original ───
        for (const retItem of items) {
            const origItem = originalOrder.items.find(
                (oi) => oi.product_id === retItem.product_id
            );
            if (!origItem) {
                res.status(400).json({
                    status: 'error',
                    message: `Product ${retItem.product_id} was not in the original order`,
                });
                return;
            }
            if (Number(retItem.quantity) > origItem.quantity) {
                res.status(400).json({
                    status: 'error',
                    message: `Cannot return more than ordered: product ${retItem.product_id} (max ${origItem.quantity})`,
                });
                return;
            }
        }

        // ── Prisma transaction ───────────────────────────────
        const result = await prisma.$transaction(async (tx) => {
            const ret = await tx.return.create({
                data: {
                    original_order_id,
                    cashier_id,
                    reason: reason ? String(reason).trim() : 'Sabab ko\'rsatilmagan',
                    status: 'PROCESSED',
                    items: {
                        create: items.map((item: { product_id: string; quantity: number }) => ({
                            product_id: item.product_id,
                            quantity: Number(item.quantity),
                        })),
                    },
                },
                include: { items: { include: { product: true } } },
            });

            await tx.order.update({
                where: { id: original_order_id },
                data: { status: 'RETURNED' },
            });

            // Return items to inventory
            for (const item of items) {
                await tx.inventory.upsert({
                    where: {
                        product_id_branch_id: {
                            product_id: item.product_id,
                            branch_id: originalOrder.branch_id,
                        },
                    },
                    update: { quantity: { increment: Number(item.quantity) } },
                    create: {
                        product_id: item.product_id,
                        branch_id: originalOrder.branch_id,
                        quantity: Number(item.quantity),
                    },
                });
            }

            return ret;
        });

        logger.info('returns/create', 'Return processed', {
            return_id: result.id,
            original_order_id,
            cashier_id,
            item_count: items.length,
        });

        res.status(201).json({ status: 'success', data: result });
    } catch (error: any) {
        logger.error('returns/create', 'Failed to process return', {
            error: error instanceof Error ? error.message : String(error),
            original_order_id: req.body?.original_order_id,
        });
        res.status(500).json({ status: 'error', message: 'Qaytarishda xatolik yuz berdi' });
    }
};

// ─────────────────────────────────────────
// GET /api/returns/:id
// ─────────────────────────────────────────
export const getReturnById = async (req: Request, res: Response): Promise<void> => {
    try {
        const ret = await prisma.return.findUnique({
            where: { id: String(req.params.id) },
            include: {
                cashier: { select: { name: true } },
                order: true,
                items: { include: { product: true } },
            },
        });

        if (!ret) {
            res.status(404).json({ status: 'error', message: 'Qaytarish topilmadi' });
            return;
        }

        res.json({ status: 'success', data: ret });
    } catch (error) {
        logger.error('returns/getById', 'Failed to fetch return', {
            id: req.params.id,
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Server xatoligi' });
    }
};
