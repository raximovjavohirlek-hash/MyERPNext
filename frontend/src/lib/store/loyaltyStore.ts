import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { LoyaltyTier } from './customersStore';

export interface TierConfig {
    name: LoyaltyTier;
    minPoints: number;
    pointMultiplier: number;
    cashbackPercent: number;
    color: string;
}

export interface LoyaltySettings {
    isEnabled: boolean;
    pointsPerUZS: number; // e.g., 1 point per 1000 UZS → value = 1000
    pointValueUZS: number; // e.g., 1 point = 10 UZS → value = 10
    tiers: TierConfig[];
    birthdayBonusPoints: number;
    doubleDaysEnabled: boolean;
    doubleDays: string[]; // ISO date strings
}

interface LoyaltyState {
    settings: LoyaltySettings;
    updateSettings: (updates: Partial<LoyaltySettings>) => void;
    calculatePointsEarned: (amount: number, tier: LoyaltyTier) => number;
    calculateDiscountFromPoints: (points: number) => number;
    getTierConfig: (tier: LoyaltyTier) => TierConfig;
}

const defaultTiers: TierConfig[] = [
    { name: 'Bronze', minPoints: 0, pointMultiplier: 1.0, cashbackPercent: 1, color: '#CD7F32' },
    { name: 'Silver', minPoints: 5000, pointMultiplier: 1.5, cashbackPercent: 2, color: '#C0C0C0' },
    { name: 'Gold', minPoints: 15000, pointMultiplier: 2.0, cashbackPercent: 3, color: '#FFD700' },
    { name: 'Platinum', minPoints: 50000, pointMultiplier: 3.0, cashbackPercent: 5, color: '#E5E4E2' },
];

export const useLoyaltyStore = create<LoyaltyState>()(
    persist(
        (set, get) => ({
            settings: {
                isEnabled: true,
                pointsPerUZS: 1000, // 1 point per 1000 UZS spent
                pointValueUZS: 10, // 1 point = 10 UZS discount
                tiers: defaultTiers,
                birthdayBonusPoints: 500,
                doubleDaysEnabled: false,
                doubleDays: [],
            },

            updateSettings: (updates) => set((state) => ({
                settings: { ...state.settings, ...updates }
            })),

            calculatePointsEarned: (amount, tier) => {
                const { settings } = get();
                if (!settings.isEnabled) return 0;
                const tierConfig = settings.tiers.find(t => t.name === tier) || settings.tiers[0];
                const basePoints = Math.floor(amount / settings.pointsPerUZS);
                let multiplier = tierConfig.pointMultiplier;

                // Check double days
                if (settings.doubleDaysEnabled) {
                    const today = new Date().toISOString().split('T')[0];
                    if (settings.doubleDays.includes(today)) {
                        multiplier *= 2;
                    }
                }

                return Math.floor(basePoints * multiplier);
            },

            calculateDiscountFromPoints: (points) => {
                const { settings } = get();
                return points * settings.pointValueUZS;
            },

            getTierConfig: (tier) => {
                const { settings } = get();
                return settings.tiers.find(t => t.name === tier) || settings.tiers[0];
            },
        }),
        {
            name: 'nextpos-loyalty-storage',
        }
    )
);
