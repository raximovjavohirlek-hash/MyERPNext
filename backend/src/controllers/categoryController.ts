import { Request, Response } from 'express';
import { prisma } from '../db';
import { logger } from '../utils/logger';

// ─────────────────────────────────────────
// GET /api/categories
// ─────────────────────────────────────────
export const getCategories = async (req: Request, res: Response): Promise<void> => {
    try {
        const categories = await prisma.category.findMany({
            orderBy: { name: 'asc' },
        });
        res.json({ status: 'success', data: categories });
    } catch (error) {
        logger.error('categories/getAll', 'Failed to fetch categories', {
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to fetch categories' });
    }
};

// ─────────────────────────────────────────
// POST /api/categories  (validation via validateBody in route)
// ─────────────────────────────────────────
export const createCategory = async (req: Request, res: Response): Promise<void> => {
    try {
        const name = String(req.body.name).trim();
        const description = req.body.description ? String(req.body.description).trim() : null;

        const category = await prisma.category.create({
            data: { name, description },
        });

        logger.info('categories/create', 'Category created', {
            id: category.id,
            name: category.name,
        });

        res.status(201).json({ status: 'success', data: category });
    } catch (error: any) {
        if (error.code === 'P2002') {
            logger.warn('categories/create', 'Duplicate category name', {
                name: req.body.name,
            });
            res.status(400).json({ status: 'error', message: 'A category with this name already exists' });
            return;
        }
        logger.error('categories/create', 'Failed to create category', {
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to create category' });
    }
};

// ─────────────────────────────────────────
// PUT /api/categories/:id  (validation via validateBody in route)
// ─────────────────────────────────────────
export const updateCategory = async (req: Request, res: Response): Promise<void> => {
    try {
        const data: Record<string, unknown> = {};

        if (req.body.name !== undefined) {
            data.name = String(req.body.name).trim();
        }
        if (req.body.description !== undefined) {
            data.description = req.body.description ? String(req.body.description).trim() : null;
        }

        if (Object.keys(data).length === 0) {
            res.status(400).json({ status: 'error', message: 'No fields provided to update' });
            return;
        }

        const category = await prisma.category.update({
            where: { id: String(req.params.id) },
            data,
        });

        logger.info('categories/update', 'Category updated', {
            id: category.id,
            name: category.name,
        });

        res.json({ status: 'success', data: category });
    } catch (error: any) {
        if (error.code === 'P2025') {
            res.status(404).json({ status: 'error', message: 'Category not found' });
            return;
        }
        if (error.code === 'P2002') {
            res.status(400).json({ status: 'error', message: 'A category with this name already exists' });
            return;
        }
        logger.error('categories/update', 'Failed to update category', {
            id: req.params.id,
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to update category' });
    }
};

// ─────────────────────────────────────────
// DELETE /api/categories/:id
// ─────────────────────────────────────────
export const deleteCategory = async (req: Request, res: Response): Promise<void> => {
    try {
        await prisma.category.delete({
            where: { id: String(req.params.id) },
        });

        logger.info('categories/delete', 'Category deleted', { id: req.params.id });

        res.json({ status: 'success', message: 'Category removed' });
    } catch (error: any) {
        if (error.code === 'P2025') {
            res.status(404).json({ status: 'error', message: 'Category not found' });
            return;
        }
        if (error.code === 'P2003' || error.code === 'P2014') {
            logger.warn('categories/delete', 'Cannot delete — category has products', {
                id: req.params.id,
            });
            res.status(409).json({
                status: 'error',
                message: 'Cannot delete category — it has associated products. Reassign products first.',
            });
            return;
        }
        logger.error('categories/delete', 'Failed to delete category', {
            id: req.params.id,
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to delete category' });
    }
};
