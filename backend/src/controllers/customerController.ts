import { Request, Response } from 'express';
import { prisma } from '../db';
import { logger } from '../utils/logger';

// ─────────────────────────────────────────
// GET /api/customers
// ─────────────────────────────────────────
export const getCustomers = async (req: Request, res: Response): Promise<void> => {
    try {
        const { search } = req.query;
        const whereClause: any = {};

        if (search) {
            whereClause.OR = [
                { name:  { contains: String(search), mode: 'insensitive' } },
                { phone: { contains: String(search) } },
            ];
        }

        const customers = await prisma.customer.findMany({
            where: whereClause,
            orderBy: { created_at: 'desc' },
        });

        res.json({ status: 'success', data: customers });
    } catch (error) {
        logger.error('customers/getAll', 'Failed to fetch customers', {
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to fetch customers' });
    }
};

// ─────────────────────────────────────────
// POST /api/customers  (validation via validateBody in route)
// ─────────────────────────────────────────
export const createCustomer = async (req: Request, res: Response): Promise<void> => {
    try {
        const name  = String(req.body.name).trim();
        const phone = String(req.body.phone).trim();

        const customer = await prisma.customer.create({
            data: { name, phone },
        });

        logger.info('customers/create', 'Customer created', {
            id: customer.id,
            name: customer.name,
        });

        res.status(201).json({ status: 'success', data: customer });
    } catch (error: any) {
        if (error.code === 'P2002') {
            logger.warn('customers/create', 'Duplicate phone number', {
                phone: req.body.phone,
            });
            res.status(400).json({ status: 'error', message: 'Phone number already registered' });
            return;
        }
        logger.error('customers/create', 'Failed to create customer', {
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to create customer' });
    }
};

// ─────────────────────────────────────────
// PUT /api/customers/:id  (validation via validateBody in route)
// ─────────────────────────────────────────
export const updateCustomer = async (req: Request, res: Response): Promise<void> => {
    try {
        const data: Record<string, unknown> = {};
        if (req.body.name  !== undefined) data.name  = String(req.body.name).trim();
        if (req.body.phone !== undefined) data.phone = String(req.body.phone).trim();

        if (Object.keys(data).length === 0) {
            res.status(400).json({ status: 'error', message: 'No fields provided to update' });
            return;
        }

        const customer = await prisma.customer.update({
            where: { id: String(req.params.id) },
            data,
        });

        logger.info('customers/update', 'Customer updated', { id: customer.id });

        res.json({ status: 'success', data: customer });
    } catch (error: any) {
        if (error.code === 'P2025') {
            res.status(404).json({ status: 'error', message: 'Customer not found' });
            return;
        }
        if (error.code === 'P2002') {
            res.status(400).json({ status: 'error', message: 'Phone number already registered to another customer' });
            return;
        }
        logger.error('customers/update', 'Failed to update customer', {
            id: req.params.id,
            error: error instanceof Error ? error.message : String(error),
        });
        res.status(500).json({ status: 'error', message: 'Failed to update customer' });
    }
};
