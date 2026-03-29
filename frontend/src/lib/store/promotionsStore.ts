import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type PromoType = 'percentage' | 'fixed' | 'buy_x_get_y' | 'bundle';
export type PromoTarget = 'all' | 'category' | 'product';

export interface Promotion {
    id: string;
    name: string;
    description: string;
    type: PromoType;
    value: number; // % or fixed amount
    buyQty?: number; // for buy_x_get_y
    getQty?: number; // for buy_x_get_y
    bundleProductIds?: string[]; // for bundle deals
    bundlePrice?: number; // bundle price
    target: PromoTarget;
    targetId: string; // category id or product id (empty for 'all')
    startDate: string;
    endDate: string;
    isActive: boolean;
    minPurchaseAmount: number;
    maxDiscountAmount: number; // cap
    usageCount: number;
    createdAt: string;
}

interface PromotionsState {
    promotions: Promotion[];
    addPromotion: (promo: Omit<Promotion, 'id' | 'usageCount' | 'createdAt'>) => void;
    editPromotion: (id: string, updated: Partial<Promotion>) => void;
    deletePromotion: (id: string) => void;
    togglePromotion: (id: string) => void;
    getActivePromotions: () => Promotion[];
    incrementUsage: (id: string) => void;
}

const defaultPromotions: Promotion[] = [
    {
        id: 'PROMO-001',
        name: '10% Bahorgi chegirma',
        description: 'Barcha mahsulotlarga 10% chegirma',
        type: 'percentage',
        value: 10,
        target: 'all',
        targetId: '',
        startDate: '2025-03-01',
        endDate: '2025-03-31',
        isActive: true,
        minPurchaseAmount: 50_000,
        maxDiscountAmount: 500_000,
        usageCount: 23,
        createdAt: '2025-02-28T10:00:00Z',
    },
    {
        id: 'PROMO-002',
        name: '2+1 Ichimliklar aksiyasi',
        description: '2 ta ichimlik oling, 1 tasini bepul oling',
        type: 'buy_x_get_y',
        value: 0,
        buyQty: 2,
        getQty: 1,
        target: 'category',
        targetId: 'CAT-1',
        startDate: '2025-03-01',
        endDate: '2025-03-15',
        isActive: true,
        minPurchaseAmount: 0,
        maxDiscountAmount: 0,
        usageCount: 8,
        createdAt: '2025-02-28T10:00:00Z',
    },
    {
        id: 'PROMO-003',
        name: '50 000 chegirma',
        description: '200 000 so\'mdan ortiq xaridlarga 50 000 chegirma',
        type: 'fixed',
        value: 50_000,
        target: 'all',
        targetId: '',
        startDate: '2025-03-05',
        endDate: '2025-04-05',
        isActive: false,
        minPurchaseAmount: 200_000,
        maxDiscountAmount: 50_000,
        usageCount: 0,
        createdAt: '2025-03-04T10:00:00Z',
    },
];

export const usePromotionsStore = create<PromotionsState>()(
    persist(
        (set, get) => ({
            promotions: defaultPromotions,

            addPromotion: (promo) => set((state) => ({
                promotions: [...state.promotions, {
                    ...promo,
                    id: `PROMO-${Date.now()}`,
                    usageCount: 0,
                    createdAt: new Date().toISOString(),
                }]
            })),

            editPromotion: (id, updated) => set((state) => ({
                promotions: state.promotions.map(p => p.id === id ? { ...p, ...updated } : p)
            })),

            deletePromotion: (id) => set((state) => ({
                promotions: state.promotions.filter(p => p.id !== id)
            })),

            togglePromotion: (id) => set((state) => ({
                promotions: state.promotions.map(p =>
                    p.id === id ? { ...p, isActive: !p.isActive } : p
                )
            })),

            getActivePromotions: () => {
                const now = new Date().toISOString().split('T')[0];
                return get().promotions.filter(p =>
                    p.isActive && p.startDate <= now && p.endDate >= now
                );
            },

            incrementUsage: (id) => set((state) => ({
                promotions: state.promotions.map(p =>
                    p.id === id ? { ...p, usageCount: p.usageCount + 1 } : p
                )
            })),
        }),
        {
            name: 'nextpos-promotions-storage',
        }
    )
);
