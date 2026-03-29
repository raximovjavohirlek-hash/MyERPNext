import { create } from 'zustand';
import { api } from '@/lib/api';

export type LoyaltyTier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum';

export interface CustomerPurchase {
    orderId: string;
    amount: number;
    date: string;
    pointsEarned: number;
}

export interface Customer {
    id: string;
    branchId?: string;
    name: string;
    phone: string;
    email: string;
    birthday: string;
    tags: string[];
    notes: string;
    totalSpent: number;
    visitCount: number;
    loyaltyPoints: number;
    tier: LoyaltyTier;
    purchases: CustomerPurchase[];
    createdAt: string;
}

interface CustomersState {
    customers: Customer[];
    isLoading: boolean;
    fetchCustomers: (branchId?: string) => Promise<void>;
    addCustomer: (customer: Omit<Customer, 'id' | 'totalSpent' | 'visitCount' | 'loyaltyPoints' | 'tier' | 'purchases' | 'createdAt'>, branchId?: string) => Promise<void>;
    editCustomer: (id: string, updated: Partial<Customer>) => Promise<void>;
    deleteCustomer: (id: string) => Promise<void>;
    addPurchase: (customerId: string, orderId: string, amount: number, pointsEarned: number) => void;
    redeemPoints: (customerId: string, points: number) => void;
    getCustomerById: (id: string) => Customer | undefined;
    getCustomersByBranch: (branchId: string) => Customer[];
}

function calculateTier(points: number): LoyaltyTier {
    if (points >= 50000) return 'Platinum';
    if (points >= 15000) return 'Gold';
    if (points >= 5000) return 'Silver';
    return 'Bronze';
}

function getToken(): string | null {
    if (typeof window === 'undefined') return null;
    const direct = localStorage.getItem('token');
    if (direct) return direct;
    try {
        const raw = localStorage.getItem('cashier-storage');
        if (raw) {
            const parsed = JSON.parse(raw) as { state?: { token?: string } };
            return parsed?.state?.token ?? null;
        }
    } catch {
        /* ignore */
    }
    return null;
}

interface BackendCustomer {
    id: string;
    branch_id?: string;
    name: string;
    phone?: string;
    email?: string;
    birthday?: string;
    tags?: string | string[];
    notes?: string;
    total_spent?: number;
    visit_count?: number;
    loyalty_points?: number;
    created_at?: string;
}

// Backend Customer → Frontend Customer convert qilish
function mapBackendCustomer(bc: BackendCustomer): Customer {
    return {
        id: bc.id,
        branchId: bc.branch_id,
        name: bc.name,
        phone: bc.phone || '',
        email: bc.email || '',
        birthday: bc.birthday || '',
        tags: bc.tags ? (typeof bc.tags === 'string' ? bc.tags.split(',') : bc.tags) : [],
        notes: bc.notes || '',
        totalSpent: bc.total_spent || 0,
        visitCount: bc.visit_count || 0,
        loyaltyPoints: bc.loyalty_points || 0,
        tier: calculateTier(bc.loyalty_points || 0),
        purchases: [],
        createdAt: bc.created_at || new Date().toISOString(),
    };
}

export const useCustomersStore = create<CustomersState>()((set, get) => ({
    customers: [],
    isLoading: false,

    fetchCustomers: async (branchId?: string) => {
        const token = getToken();
        if (!token) return;
        set({ isLoading: true });
        try {
            const params = branchId ? { branch_id: branchId } : {};
            const res = await api.get('/customers', { params });
            const list = (res.data?.data ?? []) as BackendCustomer[];
            const mapped = list.map(mapBackendCustomer);
            set({ customers: mapped });
        } catch (err) {
            console.error('fetchCustomers error:', err);
        } finally {
            set({ isLoading: false });
        }
    },

    addCustomer: async (customer, branchId) => {
        try {
            const payload = {
                name: customer.name,
                phone: customer.phone,
                email: customer.email || undefined,
                notes: customer.notes || undefined,
                branch_id: branchId,
            };
            const res = await api.post('/customers', payload);
            const mapped = mapBackendCustomer(res.data.data as BackendCustomer);
            set((state) => ({ customers: [...state.customers, mapped] }));
        } catch (err) {
            console.error('addCustomer error:', err);
            throw err;
        }
    },

    editCustomer: async (id, updated) => {
        try {
            const res = await api.put(`/customers/${id}`, updated);
            const mapped = mapBackendCustomer(res.data.data as BackendCustomer);
            set((state) => ({
                customers: state.customers.map((c) => (c.id === id ? mapped : c)),
            }));
        } catch (err) {
            console.error('editCustomer error:', err);
            throw err;
        }
    },

    deleteCustomer: async (id) => {
        try {
            await api.delete(`/customers/${id}`);
            set((state) => ({ customers: state.customers.filter((c) => c.id !== id) }));
        } catch (err) {
            console.error('deleteCustomer error:', err);
            throw err;
        }
    },

    addPurchase: (customerId, orderId, amount, pointsEarned) =>
        set((state) => ({
            customers: state.customers.map((c) => {
                if (c.id !== customerId) return c;
                const newPoints = c.loyaltyPoints + pointsEarned;
                return {
                    ...c,
                    totalSpent: c.totalSpent + amount,
                    visitCount: c.visitCount + 1,
                    loyaltyPoints: newPoints,
                    tier: calculateTier(newPoints),
                    purchases: [
                        { orderId, amount, date: new Date().toISOString(), pointsEarned },
                        ...c.purchases,
                    ].slice(0, 100),
                };
            }),
        })),

    redeemPoints: (customerId, points) =>
        set((state) => ({
            customers: state.customers.map((c) => {
                if (c.id !== customerId) return c;
                const newPoints = Math.max(0, c.loyaltyPoints - points);
                return { ...c, loyaltyPoints: newPoints, tier: calculateTier(newPoints) };
            }),
        })),

    getCustomerById: (id) => get().customers.find((c) => c.id === id),

    getCustomersByBranch: (branchId) =>
        get().customers.filter((c) => !c.branchId || c.branchId === branchId),
}));
