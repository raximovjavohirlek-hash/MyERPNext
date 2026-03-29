import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Branch {
    id: string;
    name: string;
    code: string;
    location: string;
    address: string;
    phone: string;
    manager: string;
    status: 'Active' | 'Inactive';
    createdAt: string;
}

interface BranchState {
    branches: Branch[];
    currentBranchId: string | null;
    
    // Actions
    addBranch: (branch: Omit<Branch, 'id' | 'createdAt'>) => string;
    editBranch: (id: string, updated: Partial<Branch>) => void;
    deleteBranch: (id: string) => void;
    setCurrentBranch: (branchId: string) => void;
    getCurrentBranch: () => Branch | null;
    getAllBranches: () => Branch[];
}

const defaultBranches: Branch[] = [
    {
        id: 'BRANCH-001',
        name: 'Main Store',
        code: 'MS-001',
        location: 'Downtown',
        address: '123 Main Street, City Center',
        phone: '+1-555-0001',
        manager: 'John Smith',
        status: 'Active',
        createdAt: new Date().toISOString(),
    },
    {
        id: 'BRANCH-002',
        name: 'West Branch',
        code: 'WB-002',
        location: 'West Side',
        address: '456 West Avenue, West District',
        phone: '+1-555-0002',
        manager: 'Sarah Johnson',
        status: 'Active',
        createdAt: new Date().toISOString(),
    },
    {
        id: 'BRANCH-003',
        name: 'East Branch',
        code: 'EB-003',
        location: 'East Side',
        address: '789 East Road, East District',
        phone: '+1-555-0003',
        manager: 'Mike Davis',
        status: 'Active',
        createdAt: new Date().toISOString(),
    },
];

export const useBranchStore = create<BranchState>()(
    persist(
        (set, get) => ({
            branches: defaultBranches,
            currentBranchId: 'BRANCH-001',

            addBranch: (branch) => {
                const newId = `BRANCH-${String(get().branches.length + 1).padStart(3, '0')}`;
                const newBranch: Branch = {
                    ...branch,
                    id: newId,
                    createdAt: new Date().toISOString(),
                };
                set((state) => ({ branches: [...state.branches, newBranch] }));
                return newId;
            },

            editBranch: (id, updated) => {
                set((state) => ({
                    branches: state.branches.map(b => b.id === id ? { ...b, ...updated } : b)
                }));
            },

            deleteBranch: (id) => {
                set((state) => {
                    const filteredBranches = state.branches.filter(b => b.id !== id);
                    // If deleted branch was current, switch to first available
                    const newCurrentBranchId = state.currentBranchId === id && filteredBranches.length > 0
                        ? filteredBranches[0].id
                        : state.currentBranchId;
                    
                    return {
                        branches: filteredBranches,
                        currentBranchId: newCurrentBranchId,
                    };
                });
            },

            setCurrentBranch: (branchId) => {
                const { branches } = get();
                if (branches.find(b => b.id === branchId)) {
                    set({ currentBranchId: branchId });
                }
            },

            getCurrentBranch: () => {
                const { branches, currentBranchId } = get();
                return currentBranchId ? branches.find(b => b.id === currentBranchId) || null : null;
            },

            getAllBranches: () => {
                return get().branches;
            },
        }),
        {
            name: 'branch-storage',
        }
    )
);
