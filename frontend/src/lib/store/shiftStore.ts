import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Shift {
    id: string;
    cashierName: string;
    startTime: string;
    endTime: string;
    initialCash: number;
    totalCashSales: number;
    totalCardSales: number;
    totalSplitSales: number;
    totalTransactions: number;
    totalRevenue: number;
    status: 'Closed';
}

interface ShiftState {
    isActive: boolean;
    currentShift: Partial<Shift> | null;
    closedShifts: Shift[];

    // Actions
    openShift: (cashierName: string, initialCash: number) => void;
    closeShift: (shiftData: Partial<Shift>) => void;
}

export const useShiftStore = create<ShiftState>()(
    persist(
        (set) => ({
            isActive: false,
            currentShift: null,
            closedShifts: [],

            openShift: (cashierName, initialCash) => set({
                isActive: true,
                currentShift: {
                    id: `SHIFT-${Date.now()}`,
                    cashierName,
                    initialCash,
                    startTime: new Date().toISOString(),
                }
            }),

            closeShift: (shiftData) => set((state) => {
                if (!state.currentShift) return state;

                const completedShift: Shift = {
                    ...(state.currentShift as Shift),
                    ...shiftData,
                    endTime: new Date().toISOString(),
                    status: 'Closed'
                };

                return {
                    isActive: false,
                    currentShift: null,
                    closedShifts: [completedShift, ...state.closedShifts]
                };
            }),
        }),
        {
            name: 'shift-storage',
        }
    )
);
