import { Request, Response } from 'express';
import { prisma } from '../db';
import { logger } from '../utils/logger';
import { resolveBranch } from '../utils/branchResolver';

// ─────────────────────────────────────────
// GET /api/products
// ─────────────────────────────────────────
export const getProducts = async (req: Request, res: Response): Promise<void> => {
    try {
        const { search, category_id, branch_id } = req.query;

        const whereClause: Record<string, unknown> = {};

        if (search) {
            whereClause.OR = [
                { name: { contains: String(search), mode: 'insensitive' } },
                { sku: { contains: String(search), mode: 'insensitive' } },
                { barcode: { contains: String(search) } },
            ];
        }

        if (category_id) {
            whereClause.category_id = String(category_id);
        }

        const resolvedBranch = branch_id ? await resolveBranch(prisma, String(branch_id)) : null;
        if (branch_id && !resolvedBranch) {
            res.status(400).json({ status: 'error', message: 'Branch not found' });
            return;
        }

        const products = await prisma.product.findMany({
            where: whereClause as any,
            include: {
                category: true,
                inventories: resolvedBranch
                    ? {
                        where: { branch_id: resolvedBranch.id },
                        include: { branch: { select: { code: true } } },
                    }
                    : {
                        include: { branch: { select: { code: true } } },
                    },
            },
            orderBy: { created_at: 'desc' },
        });

        const data = (products as any[]).map((p) => ({
            ...p,
            inventories: Array.isArray(p.inventories)
                ? p.inventories.map((inv: any) => ({
                    ...inv,
                    branch_id: inv.branch?.code || inv.branch_id,
                    branch: undefined,
                }))
                : p.inventories,
        }));

        res.json({ status: 'success', data });
    } catch (error) {
        logger.error('products/getAll', 'Failed to fetch products', {
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to fetch products' });
    }
};

// ─────────────────────────────────────────
// GET /api/products/:id
// ─────────────────────────────────────────
export const getProductById = async (req: Request, res: Response): Promise<void> => {
    try {
        const product = await prisma.product.findUnique({
            where: { id: String(req.params.id) },
            include: {
                category: true,
                inventories: { include: { branch: { select: { code: true, name: true } } } },
            },
        });

        if (!product) {
            res.status(404).json({ status: 'error', message: 'Product not found' });
            return;
        }

        const data = product
            ? {
                ...product,
                inventories: Array.isArray((product as any).inventories)
                    ? (product as any).inventories.map((inv: any) => ({
                        ...inv,
                        branch_id: inv.branch?.code || inv.branch_id,
                    }))
                    : (product as any).inventories,
            }
            : product;

        res.json({ status: 'success', data });
    } catch (error) {
        logger.error('products/getById', 'Failed to fetch product', {
            id: req.params.id,
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Server error' });
    }
};

// ─────────────────────────────────────────
// POST /api/products  (validation handled in route via validateBody)
// ─────────────────────────────────────────
export const createProduct = async (req: Request, res: Response): Promise<void> => {
    try {
        const {
            name,
            sku,
            barcode,
            description,
            category_id,
            cost_price,
            selling_price,
        } = req.body;

        // Sanitize strings (middleware already trimmed, but guard here too)
        const cleanName = String(name).trim();
        const cleanSku = String(sku).trim().toUpperCase();
        const cleanDescription = description ? String(description).trim() : null;
        const cleanCostPrice = cost_price !== undefined && cost_price !== '' ? Number(cost_price) : 0;
        const cleanSellingPrice = Number(selling_price);

        // Extra safety — selling price must be positive (caught by middleware, but double-check)
        if (cleanSellingPrice <= 0) {
            res.status(400).json({ status: 'error', message: 'selling_price must be greater than 0' });
            return;
        }

        const product = await prisma.product.create({
            data: {
                name: cleanName,
                sku: cleanSku,
                barcode: barcode ? String(barcode).trim() : null,
                description: cleanDescription,
                category_id: category_id || null,
                cost_price: cleanCostPrice,
                selling_price: cleanSellingPrice,
            },
            include: { category: true },
        });

        // Auto-create zero-inventory record for all branches
        const branches = await prisma.branch.findMany();
        if (branches.length > 0) {
            await prisma.inventory.createMany({
                data: branches.map((b) => ({
                    product_id: product.id,
                    branch_id: b.id,
                    quantity: 0,
                })),
            });
        }

        logger.info('products/create', 'Product created', {
            id: product.id,
            name: product.name,
            sku: product.sku,
            selling_price: product.selling_price,
        });

        res.status(201).json({ status: 'success', data: product });
    } catch (error: any) {
        if (error.code === 'P2002') {
            logger.warn('products/create', 'Duplicate SKU or barcode', {
                sku: req.body.sku,
                error: error.message,
            });
            res.status(400).json({ status: 'error', message: 'SKU or Barcode already exists' });
            return;
        }
        logger.error('products/create', 'Failed to create product', {
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to create product' });
    }
};

// ─────────────────────────────────────────
// PUT /api/products/:id  (validation handled in route via validateBody)
// ─────────────────────────────────────────
export const updateProduct = async (req: Request, res: Response): Promise<void> => {
    try {
        const {
            name,
            sku,
            barcode,
            description,
            category_id,
            cost_price,
            selling_price,
        } = req.body;

        // Build update payload — only include defined fields
        const data: Record<string, unknown> = {};
        if (name !== undefined)          data.name = String(name).trim();
        if (sku !== undefined)           data.sku = String(sku).trim().toUpperCase();
        if (barcode !== undefined)       data.barcode = barcode ? String(barcode).trim() : null;
        if (description !== undefined)   data.description = description ? String(description).trim() : null;
        if (category_id !== undefined)   data.category_id = category_id || null;
        if (selling_price !== undefined) {
            const sp = Number(selling_price);
            if (sp <= 0) {
                res.status(400).json({ status: 'error', message: 'selling_price must be greater than 0' });
                return;
            }
            data.selling_price = sp;
        }
        if (cost_price !== undefined)    data.cost_price = cost_price !== '' ? Number(cost_price) : null;

        if (Object.keys(data).length === 0) {
            res.status(400).json({ status: 'error', message: 'No fields provided to update' });
            return;
        }

        const product = await prisma.product.update({
            where: { id: String(req.params.id) },
            data: data as any,
            include: { category: true },
        });

        logger.info('products/update', 'Product updated', { id: product.id, name: product.name });

        res.json({ status: 'success', data: product });
    } catch (error: any) {
        if (error.code === 'P2025') {
            res.status(404).json({ status: 'error', message: 'Product not found' });
            return;
        }
        if (error.code === 'P2002') {
            res.status(400).json({ status: 'error', message: 'SKU or Barcode already exists' });
            return;
        }
        logger.error('products/update', 'Failed to update product', {
            id: req.params.id,
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to update product' });
    }
};

// ─────────────────────────────────────────
// DELETE /api/products/:id
// ─────────────────────────────────────────
export const deleteProduct = async (req: Request, res: Response): Promise<void> => {
    try {
        // Delete inventory records first to avoid FK constraint
        await prisma.inventory.deleteMany({ where: { product_id: String(req.params.id) } });

        await prisma.product.delete({ where: { id: String(req.params.id) } });

        logger.info('products/delete', 'Product deleted', { id: req.params.id });

        res.json({ status: 'success', message: 'Product removed' });
    } catch (error: any) {
        if (error.code === 'P2003' || error.code === 'P2014') {
            res.status(400).json({
                status: 'error',
                message: 'Bu mahsulot buyurtma yoki qaytarishlarda ishlatilgan. Avval ularni o\'chirib tashlang.',
            });
            return;
        }
        if (error.code === 'P2025') {
            res.status(404).json({ status: 'error', message: 'Product not found' });
            return;
        }
        logger.error('products/delete', 'Failed to delete product', {
            id: req.params.id,
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Mahsulotni o\'chirishda xatolik yuz berdi' });
    }
};
