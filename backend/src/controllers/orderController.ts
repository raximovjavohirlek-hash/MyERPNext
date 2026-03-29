import { Request, Response } from 'express';
import { prisma } from '../db';
import { logger } from '../utils/logger';
import crypto from 'crypto';
import { apiBranchId, resolveBranch } from '../utils/branchResolver';

const VALID_PAYMENT_METHODS = ['CASH', 'CARD', 'MIXED', 'SPLIT'] as const;
type PaymentMethod = typeof VALID_PAYMENT_METHODS[number];

function normalizePaymentMethod(method: PaymentMethod): 'CASH' | 'CARD' | 'MIXED' {
    return method === 'SPLIT' ? 'MIXED' : method;
}

function amountsClose(a: number, b: number, epsilon = 0.01): boolean {
    return Math.abs(a - b) <= epsilon;
}

// ─────────────────────────────────────────
// GET /api/orders
// ─────────────────────────────────────────
export const getOrders = async (req: Request | any, res: Response): Promise<void> => {
    try {
        const { branch_id, status } = req.query;

        const whereClause: Record<string, unknown> = {};
        // Non-admin users only see their own branch
        if (req.user?.role !== 'ADMIN') {
            whereClause.branch_id = req.user?.branchId;
        } else if (branch_id) {
            const branch = await resolveBranch(prisma, String(branch_id));
            if (!branch) {
                res.status(400).json({ status: 'error', message: 'Branch not found' });
                return;
            }
            whereClause.branch_id = branch.id;
        }
        if (status)    whereClause.status    = String(status);

        const orders = await prisma.order.findMany({
            where: whereClause as any,
            include: {
                cashier: { select: { name: true } },
                items: { include: { product: true } },
                transactions: true,
                branch: { select: { code: true, name: true } },
            },
            orderBy: { created_at: 'desc' },
        });

        const data = (orders as any[]).map((o) => ({
            ...o,
            branch_id: o.branch?.code || o.branch_id,
        }));

        res.json({ status: 'success', data });
    } catch (error) {
        logger.error('orders/getAll', 'Failed to fetch orders', {
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to fetch orders' });
    }
};

// ─────────────────────────────────────────
// GET /api/orders/:id
// ─────────────────────────────────────────
export const getOrderById = async (req: Request | any, res: Response): Promise<void> => {
    try {
        const order = await prisma.order.findUnique({
            where: { id: String(req.params.id) },
            include: {
                cashier: { select: { name: true } },
                items: { include: { product: true } },
                transactions: true,
                branch: true,
            },
        });

        if (!order) {
            res.status(404).json({ status: 'error', message: 'Order not found' });
            return;
        }

        if (req.user?.role !== 'ADMIN' && req.user?.branchId && order.branch_id !== req.user.branchId) {
            res.status(403).json({ status: 'error', message: 'You do not have access to this order' });
            return;
        }

        const data = {
            ...order,
            branch_id: (order as any).branch?.code || order.branch_id,
        };
        res.json({ status: 'success', data });
    } catch (error) {
        logger.error('orders/getById', 'Failed to fetch order', {
            id: req.params.id,
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Server error' });
    }
};

// ─────────────────────────────────────────
// POST /api/orders  (schema validation in route)
// ─────────────────────────────────────────
export const createOrder = async (req: Request | any, res: Response): Promise<void> => {
    try {
        const {
            branch_id,
            items,
            payment_method,
            transactions,
            discount = 0,
            tax = 0,
        } = req.body;
        const cashier_id: string = req.user.id;

        const resolvedBranch = await resolveBranch(prisma, String(branch_id));
        if (!resolvedBranch) {
            res.status(400).json({ status: 'error', message: 'Branch not found' });
            return;
        }
        const dbBranchId = resolvedBranch.id;
        const apiBranch = apiBranchId(resolvedBranch) || String(branch_id);

        // Non-admin users can only create orders for their own branch
        if (req.user?.role !== 'ADMIN' && req.user?.branchId && String(req.user.branchId) !== dbBranchId) {
            res.status(403).json({ status: 'error', message: 'You cannot create orders for another branch' });
            return;
        }

        // ── Validate items array ────────────────────────────
        if (!Array.isArray(items) || items.length === 0) {
            res.status(400).json({ status: 'error', message: 'items must be a non-empty array' });
            return;
        }

        // ── Validate + normalize payment method ──────────────
        const paymentRaw = String(payment_method).toUpperCase() as PaymentMethod;
        if (!VALID_PAYMENT_METHODS.includes(paymentRaw)) {
            res.status(400).json({
                status: 'error',
                message: `payment_method must be one of: ${VALID_PAYMENT_METHODS.join(', ')}`,
            });
            return;
        }
        const normalizedPayment = normalizePaymentMethod(paymentRaw);

        // ── Validate discount/tax (non-negative numbers) ─────
        const cleanDiscount = Number(discount);
        if (isNaN(cleanDiscount) || cleanDiscount < 0) {
            res.status(400).json({ status: 'error', message: 'discount must be 0 or greater' });
            return;
        }
        const cleanTax = Number(tax);
        if (isNaN(cleanTax) || cleanTax < 0) {
            res.status(400).json({ status: 'error', message: 'tax must be 0 or greater' });
            return;
        }

        // ── Normalize items (merge duplicates) ───────────────
        const merged = new Map<string, { product_id: string; quantity: number; price: number }>();
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            if (!item?.product_id || typeof item.product_id !== 'string') {
                res.status(400).json({
                    status: 'error',
                    message: `items[${i}].product_id is required and must be a string`,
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

            const price = Number(item.price);
            if (isNaN(price) || price < 0) {
                res.status(400).json({
                    status: 'error',
                    message: `items[${i}].price must be 0 or greater`,
                });
                return;
            }

            const existing = merged.get(item.product_id);
            if (existing) {
                if (!amountsClose(existing.price, price)) {
                    res.status(400).json({
                        status: 'error',
                        message: `items[${i}].price does not match other lines for this product`,
                    });
                    return;
                }
                existing.quantity += qty;
            } else {
                merged.set(item.product_id, { product_id: item.product_id, quantity: qty, price });
            }
        }

        const normalizedItems = Array.from(merged.values());

        // ── Validate transactions array ──────────────────────
        if (!Array.isArray(transactions) || transactions.length === 0) {
            res.status(400).json({ status: 'error', message: 'transactions must be a non-empty array' });
            return;
        }

        const mappedTransactions: { amount: number; payment_type: string }[] = [];
        for (let i = 0; i < transactions.length; i++) {
            const t = transactions[i];
            const amount = Number(t?.amount);
            const payment_type = String(t?.payment_type || '').toUpperCase();
            if (isNaN(amount) || amount < 0) {
                res.status(400).json({ status: 'error', message: `transactions[${i}].amount must be 0 or greater` });
                return;
            }
            if (!payment_type) {
                res.status(400).json({ status: 'error', message: `transactions[${i}].payment_type is required` });
                return;
            }
            mappedTransactions.push({ amount, payment_type });
        }

        // ── Compute totals (frontend: tax is inclusive) ───────
        const subtotal = normalizedItems.reduce((s, it) => s + it.quantity * it.price, 0);
        if (cleanDiscount > subtotal) {
            res.status(400).json({ status: 'error', message: 'discount cannot exceed subtotal' });
            return;
        }
        const total_amount = Math.max(0, subtotal - cleanDiscount);

        if (cleanTax > total_amount) {
            res.status(400).json({ status: 'error', message: 'tax cannot exceed total amount' });
            return;
        }

        const transactionsSum = mappedTransactions.reduce((s, t: any) => s + Number(t.amount), 0);
        if (!amountsClose(transactionsSum, total_amount)) {
            res.status(400).json({
                status: 'error',
                message: 'Sum of transactions must equal total amount',
            });
            return;
        }

        // ── Extra sync: non-mixed payment must have matching types ─────
        if (normalizedPayment === 'CASH' && mappedTransactions.some((t: any) => t.payment_type !== 'CASH')) {
            res.status(400).json({ status: 'error', message: 'payment_method CASH requires CASH transactions' });
            return;
        }
        if (normalizedPayment === 'CARD' && mappedTransactions.some((t: any) => t.payment_type !== 'CARD')) {
            res.status(400).json({ status: 'error', message: 'payment_method CARD requires CARD transactions' });
            return;
        }

        // ── Race-safe order number ───────────────────────────
        const orderNumber = `ORD-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

        const productIds = normalizedItems.map((i) => i.product_id);

        // ── Prisma transaction ───────────────────────────────
        const result = await prisma.$transaction(async (tx) => {
            // Branch exists?
            const branch = await tx.branch.findUnique({ where: { id: dbBranchId }, select: { id: true } });
            if (!branch) {
                throw { kind: 'BRANCH_NOT_FOUND' as const };
            }

            // Products exist?
            const foundProducts = await tx.product.findMany({
                where: { id: { in: productIds } },
                select: { id: true },
            });
            const foundSet = new Set(foundProducts.map((p) => p.id));
            const missing = productIds.filter((id) => !foundSet.has(id));
            if (missing.length > 0) {
                throw { kind: 'PRODUCT_NOT_FOUND' as const, productIds: missing };
            }

            // Decrement inventory atomically with stock check (prevents race conditions)
            for (const item of normalizedItems) {
                const updated = await tx.inventory.updateMany({
                    where: {
                        product_id: item.product_id,
                        branch_id: dbBranchId,
                        quantity: { gte: item.quantity },
                    },
                    data: { quantity: { decrement: item.quantity } },
                });
                if (updated.count === 0) {
                    throw { kind: 'INSUFFICIENT_STOCK' as const, productId: item.product_id };
                }
            }

            // Create order once inventory is reserved (transaction rolls back on any failure)
            const order = await tx.order.create({
                data: {
                    order_number: orderNumber,
                    branch_id: dbBranchId,
                    cashier_id,
                    total_amount,
                    discount: cleanDiscount,
                    tax: cleanTax,
                    payment_method: normalizedPayment,
                    status: 'COMPLETED',
                    items: {
                        create: normalizedItems.map((it) => ({
                            product_id: it.product_id,
                            quantity: it.quantity,
                            price_at_sale: it.price,
                            subtotal: it.quantity * it.price,
                        })),
                    },
                    transactions: {
                        create: mappedTransactions.map((t) => ({
                            amount: Number(t.amount),
                            payment_type: String(t.payment_type),
                        })),
                    },
                },
                include: { items: true, transactions: true },
            });

            return order;
        });

        logger.info('orders/create', 'Order created', {
            order_number: orderNumber,
            cashier_id,
            branch_id: apiBranch,
            item_count: normalizedItems.length,
            total_amount,
            payment_method: normalizedPayment,
        });

        res.status(201).json({
            status: 'success',
            data: {
                ...result,
                branch_id: apiBranch,
            },
        });
    } catch (error: any) {
        // Known typed failures from transaction (validation / race-safe checks)
        if (error?.kind === 'BRANCH_NOT_FOUND') {
            res.status(400).json({ status: 'error', message: 'Branch not found' });
            return;
        }
        if (error?.kind === 'PRODUCT_NOT_FOUND') {
            res.status(400).json({
                status: 'error',
                message: 'One or more products were not found',
                missing: error.productIds,
            });
            return;
        }
        if (error?.kind === 'INSUFFICIENT_STOCK') {
            res.status(409).json({
                status: 'error',
                message: 'Insufficient stock for one or more products',
                productId: error.productId,
            });
            return;
        }

        logger.error('orders/create', 'Failed to create order', {
            error: error instanceof Error ? error.message : String(error),
            code: error.code,
            cashier_id: (req as any).user?.id,
        });
        res.status(500).json({ status: 'error', message: 'Failed to create order' });
    }
};
