import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type SalaryStatus = 'Pending' | 'Paid' | 'Partial';

export interface SalaryRecord {
    id: string;
    staffId: string;
    staffName: string;
    month: string; // format: "2025-03"
    baseSalary: number;
    bonus: number;
    deductions: number;
    totalPaid: number;
    paidDate: string;
    status: SalaryStatus;
    notes: string;
}

interface SalaryState {
    records: SalaryRecord[];
    addRecord: (record: Omit<SalaryRecord, 'id'>) => void;
    editRecord: (id: string, updated: Partial<SalaryRecord>) => void;
    deleteRecord: (id: string) => void;
    markAsPaid: (id: string) => void;
    getByMonth: (month: string) => SalaryRecord[];
    getByStaff: (staffId: string) => SalaryRecord[];
    getMonthlyTotal: (month: string) => { totalBase: number; totalBonus: number; totalDeductions: number; totalPaid: number };
}

const defaultRecords: SalaryRecord[] = [
    {
        id: 'SAL-001',
        staffId: 'EMP-001',
        staffName: 'Jane Doe',
        month: '2025-02',
        baseSalary: 3_000_000,
        bonus: 500_000,
        deductions: 0,
        totalPaid: 3_500_000,
        paidDate: '2025-03-01T10:00:00Z',
        status: 'Paid',
        notes: '',
    },
    {
        id: 'SAL-002',
        staffId: 'EMP-002',
        staffName: 'John Smith',
        month: '2025-02',
        baseSalary: 4_500_000,
        bonus: 0,
        deductions: 200_000,
        totalPaid: 4_300_000,
        paidDate: '2025-03-01T10:00:00Z',
        status: 'Paid',
        notes: 'Jarima chegirildi',
    },
    {
        id: 'SAL-003',
        staffId: 'EMP-001',
        staffName: 'Jane Doe',
        month: '2025-03',
        baseSalary: 3_000_000,
        bonus: 0,
        deductions: 0,
        totalPaid: 0,
        paidDate: '',
        status: 'Pending',
        notes: '',
    },
];

export const useSalaryStore = create<SalaryState>()(
    persist(
        (set, get) => ({
            records: defaultRecords,

            addRecord: (record) => set((state) => ({
                records: [...state.records, { ...record, id: `SAL-${Date.now()}` }]
            })),

            editRecord: (id, updated) => set((state) => ({
                records: state.records.map(r => r.id === id ? { ...r, ...updated } : r)
            })),

            deleteRecord: (id) => set((state) => ({
                records: state.records.filter(r => r.id !== id)
            })),

            markAsPaid: (id) => set((state) => ({
                records: state.records.map(r => {
                    if (r.id !== id) return r;
                    const totalPaid = r.baseSalary + r.bonus - r.deductions;
                    return {
                        ...r,
                        totalPaid,
                        paidDate: new Date().toISOString(),
                        status: 'Paid' as SalaryStatus,
                    };
                })
            })),

            getByMonth: (month) => get().records.filter(r => r.month === month),

            getByStaff: (staffId) => get().records.filter(r => r.staffId === staffId),

            getMonthlyTotal: (month) => {
                const monthly = get().records.filter(r => r.month === month);
                return {
                    totalBase: monthly.reduce((s, r) => s + r.baseSalary, 0),
                    totalBonus: monthly.reduce((s, r) => s + r.bonus, 0),
                    totalDeductions: monthly.reduce((s, r) => s + r.deductions, 0),
                    totalPaid: monthly.reduce((s, r) => s + r.totalPaid, 0),
                };
            },
        }),
        {
            name: 'nextpos-salary-storage',
        }
    )
);
