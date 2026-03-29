import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type TransactionType = 'income' | 'expense';
export type ExpenseCategory = 'rent' | 'salary' | 'utilities' | 'supplies' | 'tax' | 'transport' | 'marketing' | 'other';
export type IncomeCategory = 'sales' | 'refund_in' | 'investment' | 'other_income';
export type PaymentMethod = 'cash' | 'card' | 'transfer' | 'other';

export interface FinanceTransaction {
    id: string;
    type: TransactionType;
    category: ExpenseCategory | IncomeCategory;
    amount: number;
    description: string;
    paymentMethod: PaymentMethod;
    date: string;
    createdBy: string;
}

interface FinanceState {
    transactions: FinanceTransaction[];
    addTransaction: (tx: Omit<FinanceTransaction, 'id' | 'date'>) => void;
    deleteTransaction: (id: string) => void;
    editTransaction: (id: string, updated: Partial<FinanceTransaction>) => void;
    getTotalIncome: (startDate?: string, endDate?: string) => number;
    getTotalExpense: (startDate?: string, endDate?: string) => number;
    getBalance: () => number;
    getByDateRange: (startDate: string, endDate: string) => FinanceTransaction[];
    getByCategory: (category: string) => FinanceTransaction[];
}

const defaultTransactions: FinanceTransaction[] = [
    {
        id: 'FIN-001',
        type: 'income',
        category: 'sales',
        amount: 12_500_000,
        description: 'Kunlik savdo tushumi',
        paymentMethod: 'cash',
        date: '2025-03-01T18:00:00Z',
        createdBy: 'Admin',
    },
    {
        id: 'FIN-002',
        type: 'expense',
        category: 'rent',
        amount: 3_000_000,
        description: 'Mart oyi ijara haqi',
        paymentMethod: 'transfer',
        date: '2025-03-01T09:00:00Z',
        createdBy: 'Admin',
    },
    {
        id: 'FIN-003',
        type: 'expense',
        category: 'utilities',
        amount: 450_000,
        description: 'Elektr energiya to\'lovi',
        paymentMethod: 'card',
        date: '2025-03-02T11:00:00Z',
        createdBy: 'Admin',
    },
    {
        id: 'FIN-004',
        type: 'expense',
        category: 'salary',
        amount: 8_000_000,
        description: 'Fevral oyi maoshlari',
        paymentMethod: 'transfer',
        date: '2025-03-01T10:00:00Z',
        createdBy: 'Admin',
    },
    {
        id: 'FIN-005',
        type: 'income',
        category: 'sales',
        amount: 9_800_000,
        description: 'Kunlik savdo tushumi',
        paymentMethod: 'cash',
        date: '2025-03-02T18:00:00Z',
        createdBy: 'Admin',
    },
];

export const useFinanceStore = create<FinanceState>()(
    persist(
        (set, get) => ({
            transactions: defaultTransactions,

            addTransaction: (tx) => set((state) => {
                const newTx: FinanceTransaction = {
                    ...tx,
                    id: `FIN-${Date.now()}`,
                    date: new Date().toISOString(),
                };
                return { transactions: [newTx, ...state.transactions] };
            }),

            deleteTransaction: (id) => set((state) => ({
                transactions: state.transactions.filter(t => t.id !== id)
            })),

            editTransaction: (id, updated) => set((state) => ({
                transactions: state.transactions.map(t => t.id === id ? { ...t, ...updated } : t)
            })),

            getTotalIncome: (startDate?, endDate?) => {
                let txs = get().transactions.filter(t => t.type === 'income');
                if (startDate) txs = txs.filter(t => t.date >= startDate);
                if (endDate) txs = txs.filter(t => t.date <= endDate);
                return txs.reduce((sum, t) => sum + t.amount, 0);
            },

            getTotalExpense: (startDate?, endDate?) => {
                let txs = get().transactions.filter(t => t.type === 'expense');
                if (startDate) txs = txs.filter(t => t.date >= startDate);
                if (endDate) txs = txs.filter(t => t.date <= endDate);
                return txs.reduce((sum, t) => sum + t.amount, 0);
            },

            getBalance: () => {
                const { transactions } = get();
                const income = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
                const expense = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
                return income - expense;
            },

            getByDateRange: (startDate, endDate) => {
                return get().transactions.filter(t => t.date >= startDate && t.date <= endDate);
            },

            getByCategory: (category) => {
                return get().transactions.filter(t => t.category === category);
            },
        }),
        {
            name: 'nextpos-finance-storage',
        }
    )
);
