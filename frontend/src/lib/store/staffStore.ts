import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface StaffMember {
    id: string;
    name: string;
    role: "Cashier" | "Manager" | "Auditor";
    location: string;
    status: "Active" | "Suspended" | "Offline";
    lastLogin: string;
}

const defaultStaff: StaffMember[] = [
    { id: "EMP-001", name: "Jane Doe", role: "Cashier", location: "Main Store", status: "Active", lastLogin: "2 mins ago" },
    { id: "EMP-002", name: "John Smith", role: "Manager", location: "Main Store", status: "Active", lastLogin: "1 hour ago" },
    { id: "EMP-003", name: "Ali Valiyev", role: "Cashier", location: "Branch 02", status: "Offline", lastLogin: "Yesterday" }
];

interface StaffState {
    staff: StaffMember[];
    addStaff: (person: Omit<StaffMember, 'id' | 'lastLogin'>) => void;
    editStaff: (id: string, updated: Partial<StaffMember>) => void;
    deleteStaff: (id: string) => void;
}

export const useStaffStore = create<StaffState>()(
    persist(
        (set) => ({
            staff: defaultStaff,
            addStaff: (person) => set((state) => {
                const newId = `EMP-00${state.staff.length + 1}`;
                return { staff: [...state.staff, { ...person, id: newId, lastLogin: "Never" }] };
            }),
            editStaff: (id, updated) => set((state) => ({
                staff: state.staff.map(s => s.id === id ? { ...s, ...updated } : s)
            })),
            deleteStaff: (id) => set((state) => ({
                staff: state.staff.filter(s => s.id !== id)
            }))
        }),
        {
            name: 'nextpos-staff-storage',
        }
    )
);
