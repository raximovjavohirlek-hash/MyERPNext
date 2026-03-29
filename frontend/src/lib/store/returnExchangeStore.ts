import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface ReturnItem {
    id: string;
    orderId: string;
    productId: string;
    productName: string;
    quantity: number;
    originalPrice: number;
    originalTotal: number;
    returnedAt: string;
    reason: string;
    type: 'Return' | 'Exchange';
    status: 'Pending' | 'Completed' | 'Cancelled';
    refundAmount?: number;
    exchangeProductId?: string;
    exchangeProductName?: string;
    notes?: string;
}

interface ReturnExchangeState {
    returns: ReturnItem[];
    
    // Actions
    createReturn: (
        orderId: string,
        productId: string,
        productName: string,
        quantity: number,
        originalPrice: number,
        reason: string,
        type: 'Return' | 'Exchange',
        exchangeProductId?: string,
        exchangeProductName?: string
    ) => string;
    
    updateReturnStatus: (id: string, status: 'Pending' | 'Completed' | 'Cancelled') => void;
    updateReturnNotes: (id: string, notes: string) => void;
    getReturnsByOrder: (orderId: string) => ReturnItem[];
    getReturnsByProduct: (productId: string) => ReturnItem[];
    getReturnsByStatus: (status: 'Pending' | 'Completed' | 'Cancelled') => ReturnItem[];
    getCompletedReturns: () => ReturnItem[];
    getPendingReturns: () => ReturnItem[];
    cancelReturn: (id: string) => void;
    getReturnValue: (id: string) => number;
}

export const useReturnExchangeStore = create<ReturnExchangeState>()(
    persist(
        (set, get) => ({
            returns: [],

            createReturn: (
                orderId,
                productId,
                productName,
                quantity,
                originalPrice,
                reason,
                type,
                exchangeProductId,
                exchangeProductName
            ) => {
                const id = `RET-${Date.now()}`;
                const originalTotal = originalPrice * quantity;
                const refundAmount = type === 'Return' ? originalTotal : 0;

                const newReturn: ReturnItem = {
                    id,
                    orderId,
                    productId,
                    productName,
                    quantity,
                    originalPrice,
                    originalTotal,
                    returnedAt: new Date().toISOString(),
                    reason,
                    type,
                    status: 'Pending',
                    refundAmount,
                    exchangeProductId,
                    exchangeProductName,
                };

                set((state) => ({ returns: [...state.returns, newReturn] }));
                return id;
            },

            updateReturnStatus: (id, status) => {
                set((state) => ({
                    returns: state.returns.map(r => r.id === id ? { ...r, status } : r)
                }));
            },

            updateReturnNotes: (id, notes) => {
                set((state) => ({
                    returns: state.returns.map(r => r.id === id ? { ...r, notes } : r)
                }));
            },

            getReturnsByOrder: (orderId) => {
                return get().returns.filter(r => r.orderId === orderId);
            },

            getReturnsByProduct: (productId) => {
                return get().returns.filter(r => r.productId === productId);
            },

            getReturnsByStatus: (status) => {
                return get().returns.filter(r => r.status === status);
            },

            getCompletedReturns: () => {
                return get().returns.filter(r => r.status === 'Completed');
            },

            getPendingReturns: () => {
                return get().returns.filter(r => r.status === 'Pending');
            },

            cancelReturn: (id) => {
                set((state) => ({
                    returns: state.returns.map(r => r.id === id ? { ...r, status: 'Cancelled' } : r)
                }));
            },

            getReturnValue: (id) => {
                const returnItem = get().returns.find(r => r.id === id);
                return returnItem?.refundAmount || 0;
            },
        }),
        {
            name: 'return-exchange-storage',
        }
    )
);
