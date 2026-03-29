import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

/** A single field rule */
interface FieldRule {
    required?: boolean;
    type?: 'string' | 'number' | 'boolean' | 'array';
    minLength?: number;
    maxLength?: number;
    min?: number;           // For numbers: minimum value (inclusive)
    gt?: number;            // For numbers: must be strictly greater than
    regex?: RegExp;
    enum?: readonly string[];
    trim?: boolean;
    custom?: (value: unknown, body: Record<string, unknown>) => string | null; // returns error message or null
}

type Schema = Record<string, FieldRule>;

/**
 * Express middleware factory — validates req.body against a schema.
 * On failure: responds immediately with 400 { status: 'error', message, fields }.
 * On success: sanitizes the body in-place (trim strings) and calls next().
 */
export const validateBody = (schema: Schema, context = 'validate') => {
    return (req: Request, res: Response, next: NextFunction): void => {
        const body: Record<string, unknown> = req.body || {};
        const errors: { field: string; message: string }[] = [];

        for (const [field, rule] of Object.entries(schema)) {
            let value = body[field];

            // --- Trim strings in-place ---
            if (rule.trim && typeof value === 'string') {
                value = value.trim();
                body[field] = value;
            }

            // --- Required ---
            if (rule.required) {
                if (value === undefined || value === null || value === '') {
                    errors.push({ field, message: `${field} is required` });
                    continue;
                }
            }

            // Skip further checks if value is absent and not required
            if (value === undefined || value === null) continue;

            // --- Type check ---
            if (rule.type) {
                if (rule.type === 'array') {
                    if (!Array.isArray(value)) {
                        errors.push({ field, message: `${field} must be an array` });
                        continue;
                    }
                } else if (typeof value !== rule.type) {
                    errors.push({ field, message: `${field} must be of type ${rule.type}` });
                    continue;
                }
            }

            // --- String-specific ---
            if (typeof value === 'string') {
                if (rule.minLength !== undefined && value.length < rule.minLength) {
                    errors.push({ field, message: `${field} must be at least ${rule.minLength} character(s)` });
                }
                if (rule.maxLength !== undefined && value.length > rule.maxLength) {
                    errors.push({ field, message: `${field} must not exceed ${rule.maxLength} characters` });
                }
                if (rule.regex && !rule.regex.test(value)) {
                    errors.push({ field, message: `${field} format is invalid` });
                }
                if (rule.enum && !rule.enum.includes(value)) {
                    errors.push({ field, message: `${field} must be one of: ${rule.enum.join(', ')}` });
                }
            }

            // --- Number-specific ---
            const num = Number(value);
            if (rule.type === 'number' || (typeof value === 'number')) {
                if (isNaN(num)) {
                    errors.push({ field, message: `${field} must be a valid number` });
                } else {
                    if (rule.min !== undefined && num < rule.min) {
                        errors.push({ field, message: `${field} must be at least ${rule.min}` });
                    }
                    if (rule.gt !== undefined && num <= rule.gt) {
                        errors.push({ field, message: `${field} must be greater than ${rule.gt}` });
                    }
                }
            }

            // --- Array-specific ---
            if (Array.isArray(value) && value.length === 0) {
                if (rule.required) {
                    errors.push({ field, message: `${field} must not be empty` });
                }
            }

            // --- Custom validator ---
            if (rule.custom) {
                const customError = rule.custom(value, body);
                if (customError) {
                    errors.push({ field, message: customError });
                }
            }
        }

        if (errors.length > 0) {
            logger.warn(context, 'Validation failed', {
                path: req.path,
                method: req.method,
                errors,
            });
            res.status(400).json({
                status: 'error',
                message: errors[0].message,   // primary message for toast
                fields: errors,               // full list for field highlighting
            });
            return;
        }

        // Mutate req.body with trimmed values
        req.body = body;
        next();
    };
};

// =====================================================
// Reusable Schemas (kept here for single source of truth)
// =====================================================

/** POST /api/auth/login */
export const loginSchema: Schema = {
    username: { required: true, type: 'string', trim: true, minLength: 1 },
    password: { required: true, type: 'string', minLength: 1 },
};

/** POST /api/auth/session/resume */
export const resumeSessionSchema: Schema = {
    password: { required: true, type: 'string', trim: true, minLength: 1 },
};

/** POST /api/products */
export const createProductSchema: Schema = {
    name:          { required: true, type: 'string', trim: true, minLength: 1, maxLength: 200 },
    sku:           { required: true, type: 'string', trim: true, minLength: 1, maxLength: 100 },
    selling_price: {
        required: true,
        custom: (v) => {
            const n = Number(v);
            if (isNaN(n) || n <= 0) return 'selling_price must be greater than 0';
            return null;
        }
    },
    cost_price: {
        custom: (v) => {
            if (v === undefined || v === null || v === '') return null;
            const n = Number(v);
            if (isNaN(n) || n < 0) return 'cost_price must be 0 or greater';
            return null;
        }
    },
};

/** PUT /api/products/:id */
export const updateProductSchema: Schema = {
    name: {
        custom: (v) => {
            if (v === undefined || v === null) return null;
            if (typeof v !== 'string') return 'name must be a string';
            const t = v.trim();
            if (t.length < 1) return 'name must not be empty';
            if (t.length > 200) return 'name must not exceed 200 characters';
            return null;
        },
    },
    sku: {
        custom: (v) => {
            if (v === undefined || v === null) return null;
            if (typeof v !== 'string') return 'sku must be a string';
            const t = v.trim();
            if (t.length < 1) return 'sku must not be empty';
            if (t.length > 100) return 'sku must not exceed 100 characters';
            return null;
        },
    },
    barcode: {
        custom: (v) => {
            if (v === undefined || v === null || v === '') return null;
            if (typeof v !== 'string') return 'barcode must be a string';
            const t = v.trim();
            if (t.length > 64) return 'barcode must not exceed 64 characters';
            return null;
        },
    },
    description: {
        custom: (v) => {
            if (v === undefined || v === null) return null;
            if (v === '') return null;
            if (typeof v !== 'string') return 'description must be a string';
            if (v.trim().length > 2000) return 'description must not exceed 2000 characters';
            return null;
        },
    },
    category_id: {
        custom: (v) => {
            if (v === undefined || v === null || v === '') return null;
            if (typeof v !== 'string') return 'category_id must be a string';
            return null;
        },
    },
    selling_price: {
        custom: (v) => {
            if (v === undefined || v === null || v === '') return null;
            const n = Number(v);
            if (isNaN(n) || n <= 0) return 'selling_price must be greater than 0';
            return null;
        }
    },
    cost_price: {
        custom: (v) => {
            if (v === undefined || v === null || v === '') return null;
            const n = Number(v);
            if (isNaN(n) || n < 0) return 'cost_price must be 0 or greater';
            return null;
        }
    },
};

const USERNAME_REGEX = /^[a-z0-9_]+$/;

/** POST /api/users */
export const createUserSchema: Schema = {
    name:      { required: true, type: 'string', trim: true, minLength: 1, maxLength: 100 },
    username:  {
        required: true, type: 'string', trim: true, minLength: 3, maxLength: 50,
        regex: USERNAME_REGEX,
    },
    password:  { required: true, type: 'string', minLength: 6 },
    role:      { required: true, type: 'string', enum: ['ADMIN', 'MANAGER', 'CASHIER'] as const },
    branch_id: { required: true, type: 'string', minLength: 1 },
};

/** PUT /api/users/:id */
export const updateUserSchema: Schema = {
    username: {
        custom: (v) => {
            if (v === undefined || v === null || v === '') return null;
            if (typeof v !== 'string') return 'username must be a string';
            if (!USERNAME_REGEX.test(v.trim())) return 'username: only lowercase letters, numbers and underscores allowed';
            if (v.trim().length < 3) return 'username must be at least 3 characters';
            return null;
        }
    },
    password: {
        custom: (v) => {
            if (v === undefined || v === null || v === '') return null;
            if (typeof v !== 'string' || v.length < 6) return 'password must be at least 6 characters';
            return null;
        }
    },
    role: {
        custom: (v) => {
            if (v === undefined || v === null || v === '') return null;
            if (!['ADMIN', 'MANAGER', 'CASHIER'].includes(String(v))) return 'role must be ADMIN, MANAGER, or CASHIER';
            return null;
        }
    },
};

/** POST /api/orders */
export const createOrderSchema: Schema = {
    branch_id:      { required: true, type: 'string', minLength: 1 },
    items: {
        required: true,
        type: 'array',
        custom: (v) => {
            if (!Array.isArray(v) || v.length === 0) return 'items must be a non-empty array';
            for (let i = 0; i < v.length; i++) {
                const item = (v as any[])[i];
                if (!item?.product_id || typeof item.product_id !== 'string') {
                    return `items[${i}].product_id is required and must be a string`;
                }
                const qty = Number(item.quantity);
                if (item.quantity === undefined || isNaN(qty) || !Number.isInteger(qty) || qty <= 0) {
                    return `items[${i}].quantity must be a positive integer`;
                }
                const price = Number(item.price);
                if (item.price === undefined || isNaN(price) || price < 0) {
                    return `items[${i}].price must be 0 or greater`;
                }
            }
            return null;
        }
    },
    payment_method: {
        required: true, type: 'string',
        // Frontend uses "SPLIT" while DB uses "MIXED" — accept both.
        enum: ['CASH', 'CARD', 'MIXED', 'SPLIT'] as const
    },
    transactions: {
        required: true,
        type: 'array',
        custom: (v) => {
            if (!Array.isArray(v) || v.length === 0) return 'transactions must be a non-empty array';
            for (let i = 0; i < v.length; i++) {
                const t = (v as any[])[i];
                const amount = Number(t?.amount);
                if (t?.amount === undefined || isNaN(amount) || amount < 0) {
                    return `transactions[${i}].amount must be 0 or greater`;
                }
                const paymentType = String(t?.payment_type || '').trim();
                if (!paymentType) {
                    return `transactions[${i}].payment_type is required`;
                }
            }
            return null;
        }
    },
    discount: {
        custom: (v) => {
            if (v === undefined || v === null || v === '') return null;
            const n = Number(v);
            if (isNaN(n) || n < 0) return 'discount must be 0 or greater';
            return null;
        }
    },
    tax: {
        custom: (v) => {
            if (v === undefined || v === null || v === '') return null;
            const n = Number(v);
            if (isNaN(n) || n < 0) return 'tax must be 0 or greater';
            return null;
        }
    },
};

/** POST /api/returns */
export const createReturnSchema: Schema = {
    original_order_id: { required: true, type: 'string', minLength: 1 },
    items: {
        required: true,
        type: 'array',
        custom: (v) => {
            if (!Array.isArray(v) || v.length === 0) return 'items must be a non-empty array';
            for (let i = 0; i < v.length; i++) {
                const item = (v as any[])[i];
                if (!item?.product_id || typeof item.product_id !== 'string') {
                    return `items[${i}].product_id is required and must be a string`;
                }
                const qty = Number(item.quantity);
                if (item.quantity === undefined || isNaN(qty) || !Number.isInteger(qty) || qty <= 0) {
                    return `items[${i}].quantity must be a positive integer`;
                }
            }
            return null;
        }
    },
    reason: {
        custom: (v) => {
            if (v === undefined || v === null || v === '') return null;
            if (typeof v !== 'string') return 'reason must be a string';
            if (v.trim().length > 500) return 'reason must not exceed 500 characters';
            return null;
        }
    },
};

/** POST /api/branches */
export const createBranchSchema: Schema = {
    name: { required: true, type: 'string', trim: true, minLength: 1, maxLength: 100 },
};

/** PUT /api/branches/:id */
export const updateBranchSchema: Schema = {
    name: {
        custom: (v) => {
            if (v === undefined || v === null || v === '') return null;
            if (typeof v !== 'string') return 'name must be a string';
            if (v.trim().length < 1) return 'name must not be empty';
            if (v.trim().length > 100) return 'name must not exceed 100 characters';
            return null;
        }
    },
    address: {
        custom: (v) => {
            if (v === undefined || v === null || v === '') return null;
            if (typeof v !== 'string') return 'address must be a string';
            if (v.trim().length > 200) return 'address must not exceed 200 characters';
            return null;
        }
    },
    contact_info: {
        custom: (v) => {
            if (v === undefined || v === null || v === '') return null;
            if (typeof v !== 'string') return 'contact_info must be a string';
            if (v.trim().length > 100) return 'contact_info must not exceed 100 characters';
            return null;
        }
    },
};

/** POST /api/categories */
export const createCategorySchema: Schema = {
    name: { required: true, type: 'string', trim: true, minLength: 1, maxLength: 100 },
    description: {
        custom: (v) => {
            if (v === undefined || v === null || v === '') return null;
            if (typeof v !== 'string') return 'description must be a string';
            if (v.trim().length > 500) return 'description must not exceed 500 characters';
            return null;
        }
    },
};

/** PUT /api/categories/:id */
export const updateCategorySchema: Schema = {
    name: {
        custom: (v) => {
            if (v === undefined || v === null || v === '') return null;
            if (typeof v !== 'string') return 'name must be a string';
            if (v.trim().length < 1) return 'name must not be empty';
            if (v.trim().length > 100) return 'name must not exceed 100 characters';
            return null;
        }
    },
    description: {
        custom: (v) => {
            if (v === undefined || v === null) return null;
            if (v === '') return null;
            if (typeof v !== 'string') return 'description must be a string';
            if (v.trim().length > 500) return 'description must not exceed 500 characters';
            return null;
        }
    },
};

const PHONE_REGEX = /^\+?[0-9\s\-()]{7,20}$/;

/** POST /api/customers */
export const createCustomerSchema: Schema = {
    name:  { required: true, type: 'string', trim: true, minLength: 1, maxLength: 100 },
    phone: {
        required: true,
        custom: (v) => {
            if (v === undefined || v === null || v === '') return 'phone is required';
            if (typeof v !== 'string') return 'phone must be a string';
            const t = v.trim();
            if (!PHONE_REGEX.test(t)) return 'phone format is invalid (e.g. +998901234567)';
            return null;
        }
    },
};

/** PUT /api/customers/:id */
export const updateCustomerSchema: Schema = {
    name: {
        custom: (v) => {
            if (v === undefined || v === null || v === '') return null;
            if (typeof v !== 'string') return 'name must be a string';
            if (v.trim().length < 1) return 'name must not be empty';
            if (v.trim().length > 100) return 'name must not exceed 100 characters';
            return null;
        }
    },
    phone: {
        custom: (v) => {
            if (v === undefined || v === null || v === '') return null;
            if (typeof v !== 'string') return 'phone must be a string';
            if (!PHONE_REGEX.test(v.trim())) return 'phone format is invalid (e.g. +998901234567)';
            return null;
        }
    },
};

/** PATCH /api/inventory/:id/quantity */
export const updateInventorySchema: Schema = {
    quantity: {
        required: true,
        custom: (v) => {
            const n = Number(v);
            if (v === undefined || v === null || v === '') return 'quantity is required';
            if (isNaN(n) || !Number.isInteger(n)) return 'quantity must be an integer';
            if (n < 0) return 'quantity must be 0 or greater';
            return null;
        }
    },
};

/** POST /api/inventory/sync */
export const syncInventorySchema: Schema = {
    items: {
        required: true,
        type: 'array',
        custom: (v) => {
            if (!Array.isArray(v) || v.length === 0) return 'items must be a non-empty array';
            for (let i = 0; i < (v as any[]).length; i++) {
                const item = (v as any[])[i];
                if (!item.id || typeof item.id !== 'string') {
                    return `items[${i}].id is required and must be a string`;
                }
                const qty = Number(item.quantity);
                if (item.quantity === undefined || isNaN(qty) || !Number.isInteger(qty) || qty < 0) {
                    return `items[${i}].quantity must be a non-negative integer`;
                }
            }
            return null;
        }
    },
};
