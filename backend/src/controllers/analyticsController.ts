import { Request, Response } from 'express';
import { prisma } from '../db';
import { logger } from '../utils/logger';
import { resolveBranch } from '../utils/branchResolver';

// ========================================
// GET /api/analytics/dashboard
// ========================================
export const getDashboard = async (req: Request | any, res: Response): Promise<void> => {
    try {
        const { branch_id, period = '30' } = req.query;
        // Clamp period to 1–365 to prevent edge-case queries
        const rawDays = parseInt(String(period), 10);
        const days = isNaN(rawDays) ? 30 : Math.min(Math.max(rawDays, 1), 365);
        const fromDate = new Date();
        fromDate.setDate(fromDate.getDate() - days);

        const resolvedBranch = branch_id ? await resolveBranch(prisma, String(branch_id)) : null;
        if (branch_id && !resolvedBranch) {
            res.status(400).json({ status: 'error', message: 'Branch not found' });
            return;
        }

        // ADMIN hammani ko'radi, MANAGER faqat o'z filialini
        const branchFilter = resolvedBranch
            ? { branch_id: resolvedBranch.id }
            : req.user.role !== 'ADMIN'
                ? { branch_id: req.user.branchId }
                : {};

        const whereClause = {
            ...branchFilter,
            created_at: { gte: fromDate }
        };

        // Barcha so'rovlar parallel
        const [
            revenueAgg,
            orderCount,
            refundCount,
            lowStock,
            topProducts,
            dailySales,
            branchSales
        ] = await Promise.all([
            // 1. Jami daromad
            prisma.order.aggregate({
                where: { ...whereClause, status: 'COMPLETED' },
                _sum: { total_amount: true },
                _avg: { total_amount: true }
            }),

            // 2. Jami buyurtmalar soni
            prisma.order.count({
                where: { ...whereClause, status: 'COMPLETED' }
            }),

            // 3. Qaytarishlar soni
            prisma.order.count({
                where: { ...branchFilter, status: 'RETURNED' }
            }),

            // 4. Kam qolgan mahsulotlar (low stock <= 5)
            prisma.inventory.findMany({
                where: {
                    ...(resolvedBranch ? { branch_id: resolvedBranch.id } : {}),
                    quantity: { lte: 5 }
                },
                include: {
                    product: { select: { name: true, sku: true } },
                    branch: { select: { name: true } }
                },
                orderBy: { quantity: 'asc' },
                take: 10
            }),

            // 5. Eng ko'p sotilgan mahsulotlar (Top 5)
            prisma.orderItem.groupBy({
                by: ['product_id'],
                where: { order: { ...whereClause, status: 'COMPLETED' } },
                _sum: { quantity: true, subtotal: true },
                orderBy: { _sum: { quantity: 'desc' } },
                take: 5
            }),

            // 6. Kunlik savdo (so'nggi 7 kun)
            prisma.order.groupBy({
                by: ['created_at'],
                where: {
                    ...branchFilter,
                    status: 'COMPLETED',
                    created_at: {
                        gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
                    }
                },
                _sum: { total_amount: true },
                _count: true,
                orderBy: { created_at: 'asc' }
            }),

            // 7. Filiallar bo'yicha daromad (faqat ADMIN)
            req.user.role === 'ADMIN' ? prisma.order.groupBy({
                by: ['branch_id'],
                where: { status: 'COMPLETED', created_at: { gte: fromDate } },
                _sum: { total_amount: true },
                _count: true
            }) : null
        ]);

        // Top mahsulotlarni to'liq ma'lumot bilan olish
        const productIds = topProducts.map((p: any) => p.product_id);
        const products = await prisma.product.findMany({
            where: { id: { in: productIds } },
            select: { id: true, name: true, sku: true }
        });
        const topProductsEnriched = topProducts.map((p: any) => ({
            ...p,
            product: products.find((pr) => pr.id === p.product_id)
        }));

        // Filiallar nomlarini olish
        let branchSalesData = null;
        if (branchSales && Array.isArray(branchSales)) {
            const branchIds = (branchSales as any[]).map((b: any) => b.branch_id);
            const branches = await prisma.branch.findMany({
                where: { id: { in: branchIds } },
                select: { id: true, name: true }
            });
            branchSalesData = (branchSales as any[]).map((b: any) => ({
                ...b,
                branch: branches.find((br) => br.id === b.branch_id)
            }));
        }

        res.json({
            status: 'success',
            data: {
                period: `${days} kun`,
                kpi: {
                    totalRevenue: revenueAgg._sum.total_amount || 0,
                    averageOrderValue: revenueAgg._avg.total_amount || 0,
                    totalOrders: orderCount,
                    refundCount,
                    refundRate: orderCount > 0 ? ((refundCount / orderCount) * 100).toFixed(1) : '0'
                },
                lowStock,
                topProducts: topProductsEnriched,
                dailySales,
                branchSales: branchSalesData
            }
        });
    } catch (error: any) {
        logger.error('analytics/dashboard', 'Failed to build dashboard', {
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Analytics data could not be loaded' });
    }
};

// ========================================
// GET /api/analytics/cashier-performance
// ========================================
export const getCashierPerformance = async (req: Request | any, res: Response): Promise<void> => {
    try {
        const { branch_id, from, to } = req.query;

        const resolvedBranch = branch_id ? await resolveBranch(prisma, String(branch_id)) : null;
        if (branch_id && !resolvedBranch) {
            res.status(400).json({ status: 'error', message: 'Branch not found' });
            return;
        }

        const dateFilter: any = {};
        if (from) {
            const fromTs = Date.parse(String(from));
            if (isNaN(fromTs)) {
                res.status(400).json({ status: 'error', message: 'Invalid \'from\' date format' });
                return;
            }
            dateFilter.gte = new Date(fromTs);
        }
        if (to) {
            const toTs = Date.parse(String(to));
            if (isNaN(toTs)) {
                res.status(400).json({ status: 'error', message: 'Invalid \'to\' date format' });
                return;
            }
            const toDate = new Date(toTs);
            toDate.setHours(23, 59, 59, 999);
            dateFilter.lte = toDate;
        }

        const cashierStats = await prisma.order.groupBy({
            by: ['cashier_id'],
            where: {
                ...(resolvedBranch ? { branch_id: resolvedBranch.id } : {}),
                status: 'COMPLETED',
                ...(Object.keys(dateFilter).length ? { created_at: dateFilter } : {})
            },
            _sum: { total_amount: true },
            _count: true
        });

        const cashierIds = cashierStats.map((s: any) => s.cashier_id);
        const cashiers = await prisma.user.findMany({
            where: { id: { in: cashierIds } },
            select: { id: true, name: true, role: true }
        });

        const enriched = cashierStats.map((s: any) => ({
            ...s,
            cashier: cashiers.find((c) => c.id === s.cashier_id),
            avgTransaction: s._count > 0 ? s._sum.total_amount / s._count : 0
        })).sort((a: any, b: any) => b._sum.total_amount - a._sum.total_amount);

        res.json({ status: 'success', data: enriched });
    } catch (error) {
        logger.error('analytics/cashierPerformance', 'Failed to fetch cashier performance', {
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to fetch cashier performance' });
    }
};
