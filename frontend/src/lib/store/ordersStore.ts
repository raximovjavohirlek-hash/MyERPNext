import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { isAxiosError } from 'axios';
import { CartItem } from './cartStore';
import { api } from '../api';
import { useProductsStore } from './productsStore';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isUuid(value: unknown): boolean {
    return typeof value === 'string' && UUID_REGEX.test(value);
}

function normalizeSku(value: unknown): string {
    return String(value || '').trim().toUpperCase();
}

export interface Order {
    id: string;
    branchId: string;
    customer: string;
    items: CartItem[];
    subtotal: number;
    tax: number;
    discount: number;
    total: number;
    method: "Cash" | "Card" | "Split";
    date: string;
    status: "Completed" | "Refunded";
    cashierName?: string;
}

export interface CreatedOrderPayload {
    id: string;
    order_number?: string;
    [key: string]: unknown;
}

interface OrdersState {
    orders: Order[];
    addOrder: (order: Omit<Order, 'id' | 'date' | 'branchId'>, branchId: string) => Promise<{ success: boolean; data?: CreatedOrderPayload; message?: string }>;
    refundOrder: (id: string) => Promise<{ success: boolean }>;
    getOrdersByBranch: (branchId: string) => Promise<void>;
}

interface ApiOrderItem {
    product_id: string;
    quantity: number | string;
    price_at_sale: number | string;
    product?: { name?: string };
}

interface ApiOrderRow {
    id: string;
    branch_id: string;
    total_amount: number | string;
    discount: number | string;
    tax: number | string;
    subtotal?: number | string;
    payment_method: string;
    created_at: string;
    status: string;
    cashier?: { name?: string };
    items: ApiOrderItem[];
}

const mockInitialOrders: Order[] = [];

function newLocalOrderId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `ORD-${Date.now()}`;
}

export const useOrdersStore = create<OrdersState>()(
    persist(
        (set, get) => ({
            orders: mockInitialOrders,

            addOrder: async (order, branchId) => {
                if (!branchId) {
                    return { success: false, message: 'Filial tanlanmagan. Iltimos, filialni tanlang.' };
                }

                /** Demo / server yo‘q: buyurtmani faqat brauzerda saqlash */
                const persistOrderLocally = (): { success: boolean; data?: CreatedOrderPayload; message?: string } => {
                    const id = newLocalOrderId();
                    const newOrder: Order = {
                        id,
                        branchId,
                        customer: order.customer,
                        items: order.items,
                        subtotal: order.subtotal,
                        tax: order.tax,
                        discount: order.discount,
                        total: order.total,
                        method: order.method,
                        date: new Date().toISOString(),
                        status: 'Completed',
                        cashierName: order.cashierName,
                    };
                    set((state) => ({ orders: [newOrder, ...state.orders] }));
                    return { success: true, data: { id, order_number: id } };
                };

                if (process.env.NEXT_PUBLIC_OFFLINE_MODE === 'true') {
                    console.warn('[NextPOS] OFFLINE_MODE: buyurtma serverga yuborilmaydi, faqat lokal saqlanadi.');
                    return persistOrderLocally();
                }

                try {
                    // If cart still contains demo/mock ids (p1/p2/...), remap by SKU to backend UUID ids.
                    let idBySku: Map<string, string> | null = null;
                    const needsRemap = order.items.some((i) => !isUuid(i.id));
                    if (needsRemap) {
                        await useProductsStore.getState().fetchProducts();
                        const products = useProductsStore.getState().products;
                        idBySku = new Map<string, string>();
                        for (const p of products) {
                            const sku = normalizeSku((p as { sku?: unknown }).sku);
                            if (sku && isUuid(p.id)) {
                                idBySku.set(sku, p.id);
                            }
                        }
                    }

                    const mappedItems = order.items.map((i) => {
                        const sku = normalizeSku((i as { sku?: unknown }).sku);
                        const mappedId =
                            isUuid(i.id)
                                ? i.id
                                : (idBySku?.get(sku) ?? null);
                        return {
                            product_id: mappedId ?? i.id,
                            quantity: i.quantity,
                            price: i.price,
                            _unresolved: !mappedId && !isUuid(i.id),
                            _sku: sku,
                        };
                    });

                    const hasBackendIds = (idBySku?.size ?? 0) > 0;
                    const unresolved = mappedItems.filter((it) => !isUuid(it.product_id));
                    if (hasBackendIds && unresolved.length > 0) {
                        console.warn(
                            '[NextPOS] Checkout blocked — unresolved product ids:',
                            unresolved.map((u) => ({ sku: u._sku, product_id: u.product_id }))
                        );
                        return {
                            success: false,
                            message: "Katalog yangilanmagan (mahsulot mos kelmadi). Sahifani yangilang va qayta urinib ko‘ring.",
                        };
                    }

                    const payload = {
                        branch_id: branchId,
                        items: mappedItems.map(i => ({
                            product_id: i.product_id,
                            quantity: i.quantity,
                            price: i.price
                        })),
                        payment_method: order.method.toUpperCase(),
                        transactions: [{
                            amount: order.total,
                            payment_type: order.method === 'Split' ? 'MIXED' : order.method.toUpperCase()
                        }],
                        discount: order.discount,
                        // Tax is already inclusive in total_amount, send 0 to avoid double-counting on backend
                        tax: 0
                    };

                    console.log('[NextPOS] Sending order to API:', { branch_id: branchId, items: payload.items.length, total: order.total, method: payload.payment_method });
                    const response = await api.post('/orders', payload);
                    if (response.data.status === 'success') {
                        console.log('[NextPOS] Order created successfully:', response.data.data?.order_number);
                        get().getOrdersByBranch(branchId);
                        return { success: true, data: response.data.data };
                    }
                    console.warn('[NextPOS] Order API returned non-success:', response.data);
                    return { success: false, message: response.data?.message || 'Buyurtma yaratilmadi' };
                } catch (error: unknown) {
                    const isNetwork =
                        isAxiosError(error) &&
                        (error.code === 'ERR_NETWORK' ||
                            error.message === 'Network Error' ||
                            !error.response);
                    if (isNetwork) {
                        console.warn(
                            '[NextPOS] Serverga ulanib bo‘lmadi — buyurtma mahalliy saqlandi (demo). ' +
                                'Haqiqiy server uchun backendni ishga tushiring yoki NEXT_PUBLIC_OFFLINE_MODE=true.',
                            api.defaults.baseURL
                        );
                        return persistOrderLocally();
                    }
                    if (isAxiosError(error) && error.response) {
                        const body = error.response.data as { message?: string; missing?: unknown } | undefined;
                        const status = error.response.status;
                        let msg = body?.message || `HTTP ${status}`;
                        if (status === 400 && Array.isArray(body?.missing) && body!.missing.length > 0) {
                            // Most common real-world cause: frontend demo/mock catalog IDs don't exist in DB.
                            msg = "Katalog mos emas (mahsulot topilmadi). Mahsulotlarni yangilang va qayta urinib ko‘ring.";
                        }
                        console.warn('[NextPOS] Order create failed:', msg, body);
                        return { success: false, message: msg };
                    }

                    console.warn('[NextPOS] Failed to create order — unexpected error:', error);
                    return { success: false, message: 'Server xatoligi' };
                }
            },

            refundOrder: async (id) => {
                // To be implemented on backend, fallback for now:
                set((state) => ({
                    orders: state.orders.map(o => o.id === id ? { ...o, status: "Refunded" } : o)
                }));
                return { success: true };
            },

            getOrdersByBranch: async (branchId) => {
                if (process.env.NEXT_PUBLIC_OFFLINE_MODE === 'true') {
                    return;
                }

                const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
                if (!token) return;

                try {
                    const response = await api.get(`/orders?branch_id=${branchId}`);
                    if (response.data.status === 'success') {
                        const rows = response.data.data as ApiOrderRow[];
                        const mapped: Order[] = rows.map((o) => {
                            const items: CartItem[] = o.items.map((i) => ({
                                id: i.product_id,
                                name: i.product?.name || 'Mahsulot',
                                price: Number(i.price_at_sale),
                                quantity: Number(i.quantity),
                                stock: 0,
                                category: '',
                                image: '',
                                sku: ''
                            }));
                            const sumLines = items.reduce((acc, it) => acc + it.price * it.quantity, 0);
                            const tax = Number(o.tax);
                            const discount = Number(o.discount);
                            const total = Number(o.total_amount);
                            const subtotalFromApi = o.subtotal !== undefined ? Number(o.subtotal) : undefined;
                            const subtotal =
                                subtotalFromApi !== undefined && !Number.isNaN(subtotalFromApi)
                                    ? subtotalFromApi
                                    : Math.max(0, sumLines || total + discount - tax);

                            return {
                                id: o.id,
                                branchId: o.branch_id,
                                customer: o.cashier?.name || 'Mijoz',
                                items,
                                subtotal,
                                tax,
                                discount,
                                total,
                                method:
                                    o.payment_method === 'CARD'
                                        ? 'Card'
                                        : o.payment_method === 'SPLIT' || o.payment_method === 'MIXED'
                                          ? 'Split'
                                          : 'Cash',
                                date: o.created_at,
                                // Map both REFUNDED and RETURNED (backend uses RETURNED) to 'Refunded'
                                status: (o.status === 'REFUNDED' || o.status === 'RETURNED') ? 'Refunded' : 'Completed',
                                cashierName: o.cashier?.name
                            };
                        });
                        set({ orders: mapped });
                    }
                } catch (error: unknown) {
                    if (isAxiosError(error)) {
                        console.warn('getOrdersByBranch error:', error.message);
                    } else {
                        console.warn('getOrdersByBranch error:', error);
                    }
                }
            }
        }),
        {
            name: 'nextpos-orders-storage',
        }
    )
);
