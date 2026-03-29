import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface SupplierTransaction {
    id: string;
    type: 'payment' | 'delivery' | 'return' | 'debt';
    amount: number;
    description: string;
    date: string;
}

export interface Supplier {
    id: string;
    name: string;
    company: string;
    phone: string;
    email: string;
    address: string;
    balance: number; // positive = we owe them, negative = they owe us
    transactions: SupplierTransaction[];
    status: 'Active' | 'Inactive';
    createdAt: string;
}

interface SuppliersState {
    suppliers: Supplier[];
    addSupplier: (supplier: Omit<Supplier, 'id' | 'balance' | 'transactions' | 'createdAt'>) => void;
    editSupplier: (id: string, updated: Partial<Supplier>) => void;
    deleteSupplier: (id: string) => void;
    addTransaction: (supplierId: string, transaction: Omit<SupplierTransaction, 'id' | 'date'>) => void;
}

const defaultSuppliers: Supplier[] = [
    {
        id: 'SUP-001',
        name: 'Anvar Rahimov',
        company: 'Fresh Foods LLC',
        phone: '+998 90 111 22 33',
        email: 'anvar@freshfoods.uz',
        address: 'Toshkent, Chilonzor',
        balance: 5_400_000,
        transactions: [
            { id: 'ST-001', type: 'delivery', amount: 8_000_000, description: 'Oziq-ovqat yetkazildi', date: '2025-02-15T10:00:00Z' },
            { id: 'ST-002', type: 'payment', amount: -2_600_000, description: 'Qisman to\'lov', date: '2025-02-20T14:00:00Z' },
        ],
        status: 'Active',
        createdAt: '2024-03-01T08:00:00Z',
    },
    {
        id: 'SUP-002',
        name: 'Sardor Aliyev',
        company: 'Tech Supply Co',
        phone: '+998 91 444 55 66',
        email: 'sardor@techsupply.uz',
        address: 'Toshkent, Sergeli',
        balance: 0,
        transactions: [],
        status: 'Active',
        createdAt: '2024-06-15T08:00:00Z',
    },
];

export const useSuppliersStore = create<SuppliersState>()(
    persist(
        (set) => ({
            suppliers: defaultSuppliers,

            addSupplier: (supplier) => set((state) => {
                const newId = `SUP-${String(state.suppliers.length + 1).padStart(3, '0')}`;
                return {
                    suppliers: [...state.suppliers, {
                        ...supplier,
                        id: newId,
                        balance: 0,
                        transactions: [],
                        createdAt: new Date().toISOString(),
                    }]
                };
            }),

            editSupplier: (id, updated) => set((state) => ({
                suppliers: state.suppliers.map(s => s.id === id ? { ...s, ...updated } : s)
            })),

            deleteSupplier: (id) => set((state) => ({
                suppliers: state.suppliers.filter(s => s.id !== id)
            })),

            addTransaction: (supplierId, transaction) => set((state) => ({
                suppliers: state.suppliers.map(s => {
                    if (s.id !== supplierId) return s;
                    const newTx: SupplierTransaction = {
                        ...transaction,
                        id: `ST-${Date.now()}`,
                        date: new Date().toISOString(),
                    };
                    const balanceChange = transaction.type === 'payment' ? -Math.abs(transaction.amount) :
                        transaction.type === 'return' ? -Math.abs(transaction.amount) :
                            Math.abs(transaction.amount);
                    return {
                        ...s,
                        balance: s.balance + balanceChange,
                        transactions: [newTx, ...s.transactions],
                    };
                })
            })),
        }),
        {
            name: 'nextpos-suppliers-storage',
        }
    )
);
