import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { mockProducts } from '@/lib/data/mockProducts';
import { getProductImageSrc } from '@/lib/productImage';
import { api } from '../api';
import { isAxiosError } from 'axios';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: unknown): boolean {
    return typeof value === 'string' && UUID_REGEX.test(value);
}

export interface Product {
    id: string;
    name: string;
    price: number;
    costPrice?: number;
    wholesalePrice?: number;
    image: string;
    category: string;
    sku: string;
    /** Optional machine-readable barcode (may mirror SKU) */
    barcode?: string;
    stock: number;
    branchStock?: Record<string, number>; // BranchID -> quantity mapping
}

interface InventoryRow {
    branch_id: string;
    quantity: number | string;
}

interface ApiCategoryRef {
    name?: string;
}

interface ApiProductRow {
    id: string;
    name: string;
    sku: string;
    barcode?: string;
    selling_price: number | string;
    cost_price?: number | string;
    category?: ApiCategoryRef;
    inventories?: InventoryRow[];
}

interface ProductsState {
    products: Product[];
    fetchProducts: (branchId?: string) => Promise<void>;
    addProduct: (product: Omit<Product, 'id' | 'stock'>) => Promise<{ success: boolean; message?: string }>;
    editProduct: (id: string, updated: Partial<Product>) => Promise<{ success: boolean; message?: string }>;
    deleteProduct: (id: string) => Promise<{ success: boolean; message?: string }>;
    /**
     * Qoldiqni mahalliy o‘zgartirish (qaytarish / inventarizatsiya).
     * `branchId` berilsa va mahsulotda shu filial `branchStock` da bo‘lsa — filial va jami `stock` yangilanadi.
     */
    updateStock: (productId: string, delta: number, branchId?: string | null) => void;
    /** After a completed sale: decrement branch row + jami qoldiq (UI "dona"). */
    deductStockForSale: (lines: { id: string; quantity: number }[], branchId: string | null) => void;
}

export const useProductsStore = create<ProductsState>()(
    persist(
        (set, get) => ({
            products: process.env.NEXT_PUBLIC_OFFLINE_MODE === 'true' ? mockProducts : [],
            fetchProducts: async (_branchId) => {
                // Demo / no backend: skip HTTP (avoids Axios "Network Error" overlay in dev)
                if (process.env.NEXT_PUBLIC_OFFLINE_MODE === 'true') {
                    return;
                }

                // Don't call API if not authenticated
                const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
                if (!token) return;

                try {
                    // Always fetch full inventories so branch-aware pages (inventory/stocktake/POS) stay consistent.
                    // Branch-specific filtering is done client-side via `branchStock[branchId]`.
                    const url = `/products`;
                    // Authorization: api interceptor already attaches Bearer token
                    const response = await api.get(url);
                    if (response.data.status === 'success') {
                        const rows = response.data.data as ApiProductRow[];
                        const mapped: Product[] = rows.map((p) => {
                            const branchStock: Record<string, number> = {};
                            let totalStock = 0;
                            if (p.inventories && Array.isArray(p.inventories)) {
                                p.inventories.forEach((inv) => {
                                    branchStock[inv.branch_id] = Number(inv.quantity);
                                    totalStock += Number(inv.quantity);
                                });
                            }
                            const label = encodeURIComponent((p.name || p.sku || 'Product').slice(0, 24));
                            return {
                                id: p.id,
                                name: p.name,
                                sku: p.sku,
                                barcode: p.barcode,
                                category: p.category?.name || 'Uncategorized',
                                price: Number(p.selling_price),
                                costPrice: p.cost_price !== undefined ? Number(p.cost_price) : undefined,
                                image: `https://placehold.co/200x200/2563eb/ffffff?text=${label}`,
                                stock: totalStock,
                                branchStock
                            };
                        });
                        set({ products: mapped });
                    }
                } catch (error: unknown) {
                    // No response = server down, wrong URL, or CORS — keep persisted / mock products
                    const isNetwork =
                        isAxiosError(error) &&
                        (error.code === 'ERR_NETWORK' ||
                            error.message === 'Network Error' ||
                            !error.response);
                    if (isNetwork) {
                        console.warn(
                            '[NextPOS] Backendga ulanib bo‘lmadi (mahsulotlar lokal saqlangan yoki mock). ' +
                                'Serverni ishga tushiring yoki .env.local da NEXT_PUBLIC_OFFLINE_MODE=true qo‘ying.',
                            api.defaults.baseURL
                        );
                    } else {
                        console.warn('Failed to fetch products', error);
                    }
                }
            },
            addProduct: async (product) => {
                try {
                    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
                    const payload: Record<string, unknown> = {
                        name: product.name,
                        sku: product.sku,
                        barcode: product.sku, // For now mapping barcode to SKU if undefined
                        cost_price: product.costPrice || Number(product.price) * 0.8,
                        selling_price: product.price,
                    };
                    // Backend expects category_id UUID. UI currently stores category names; omit until proper mapping exists.
                    if (isUuid(product.category)) {
                        payload.category_id = product.category;
                    }

                    const response = await api.post('/products', payload, {
                        headers: token ? { Authorization: `Bearer ${token}` } : {}
                    });
                    if (response.data.status === 'success') {
                        get().fetchProducts();
                        return { success: true };
                    }
                    return { success: false, message: 'Xatolik' };
                } catch (error: unknown) {
                    const msg = isAxiosError(error) ? (error.response?.data as { message?: string } | undefined)?.message : undefined;
                    return { success: false, message: msg || 'Tarmoq xatosi' };
                }
            },
            editProduct: async (id, updated) => {
                try {
                    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
                    // Map frontend Product fields to backend API format
                    const payload: Record<string, unknown> = {};
                    if (updated.name !== undefined) payload.name = updated.name;
                    if (updated.sku !== undefined) payload.sku = updated.sku;
                    if (updated.price !== undefined) payload.selling_price = updated.price;
                    if (updated.costPrice !== undefined) payload.cost_price = updated.costPrice;
                    if (updated.category !== undefined && isUuid(updated.category)) payload.category_id = updated.category;
                    const response = await api.put(`/products/${id}`, payload, {
                        headers: token ? { Authorization: `Bearer ${token}` } : {}
                    });
                    if (response.data.status === 'success') {
                        get().fetchProducts();
                        return { success: true };
                    }
                    return { success: false };
                } catch (error: unknown) {
                    const msg = isAxiosError(error) ? (error.response?.data as { message?: string } | undefined)?.message : undefined;
                    return { success: false, message: msg || 'Tarmoq xatosi' };
                }
            },
            deleteProduct: async (id) => {
                if (process.env.NEXT_PUBLIC_OFFLINE_MODE === 'true') {
                    set((state) => ({ products: state.products.filter((p) => p.id !== id) }));
                    return { success: true };
                }
                try {
                    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
                    const response = await api.delete(`/products/${id}`, {
                        headers: token ? { Authorization: `Bearer ${token}` } : {}
                    });
                    if (response.data.status === 'success') {
                        await get().fetchProducts();
                        return { success: true };
                    }
                    const msg = (response.data as { message?: string } | undefined)?.message;
                    return { success: false, message: msg || 'Mahsulotni o‘chirib bo‘lmadi' };
                } catch (error: unknown) {
                    const msg = isAxiosError(error)
                        ? (error.response?.data as { message?: string } | undefined)?.message
                        : undefined;
                    return { success: false, message: msg || 'Tarmoq xatosi' };
                }
            },

            updateStock: (productId, delta, branchId = null) => {
                set((state) => ({
                    products: state.products.map((p) => {
                        if (p.id !== productId) return p;

                        const hasBranch =
                            branchId &&
                            p.branchStock &&
                            p.branchStock[branchId] !== undefined;

                        if (hasBranch && p.branchStock && branchId) {
                            const nextBranch: Record<string, number> = { ...p.branchStock };
                            nextBranch[branchId] = Math.max(0, nextBranch[branchId] + delta);
                            const sumBranches = Object.values(nextBranch).reduce((a, b) => a + b, 0);
                            return {
                                ...p,
                                branchStock: nextBranch,
                                stock: sumBranches,
                            };
                        }

                        return {
                            ...p,
                            stock: Math.max(0, p.stock + delta),
                        };
                    }),
                }));
            },

            deductStockForSale: (lines, branchId) => {
                if (!lines.length) return;
                set((state) => ({
                    products: state.products.map((p) => {
                        const line = lines.find((l) => l.id === p.id);
                        if (!line || line.quantity <= 0) return p;

                        const qty = line.quantity;
                        const hasBranchMap =
                            p.branchStock &&
                            branchId &&
                            p.branchStock[branchId] !== undefined;

                        if (hasBranchMap && p.branchStock && branchId) {
                            const nextBranch: Record<string, number> = { ...p.branchStock };
                            nextBranch[branchId] = Math.max(0, nextBranch[branchId] - qty);
                            const sumBranches = Object.values(nextBranch).reduce((a, b) => a + b, 0);
                            return {
                                ...p,
                                branchStock: nextBranch,
                                stock: sumBranches,
                            };
                        }

                        return {
                            ...p,
                            stock: Math.max(0, p.stock - qty),
                        };
                    }),
                }));
            },
        }),
        {
            name: 'nextpos-products-storage',
            version: 4,
            migrate: (persistedState) => {
                if (process.env.NEXT_PUBLIC_OFFLINE_MODE === 'true') return persistedState;
                if (!persistedState || typeof persistedState !== 'object') return persistedState;
                const s = persistedState as Record<string, unknown>;
                const products = (s.products as unknown) as unknown[];
                if (!Array.isArray(products)) return persistedState;

                // Older versions stored mock products with ids like "p1". Clear them to avoid backend mismatch.
                const hasNonUuidIds = products.some((p) => {
                    if (!p || typeof p !== 'object') return true;
                    const id = (p as { id?: unknown }).id;
                    return !isUuid(id);
                });
                if (hasNonUuidIds) {
                    return { ...s, products: [] };
                }

                // v4: Next/Image crashes on "" or corrupted persisted `image` (e.g. {}).
                const nextProducts = products.map((p) => {
                    if (!p || typeof p !== 'object') return p;
                    const o = p as Record<string, unknown>;
                    const name =
                        typeof o.name === 'string' ? o.name : typeof o.sku === 'string' ? o.sku : 'Product';
                    return { ...o, image: getProductImageSrc(o.image, name) };
                });
                return { ...s, products: nextProducts };
            },
        }
    )
);
