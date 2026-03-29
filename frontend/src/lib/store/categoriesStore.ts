import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Category {
    id: string;
    name: string;
    description: string;
    status: string;
    key: string;
    productsCount: number;
}

const defaultCategories: Category[] = [
    { id: "CAT-1", name: "Drinks", description: "Water, soda, juices", status: "Active", key: "drinks", productsCount: 12 },
    { id: "CAT-2", name: "Snacks", description: "Chips, nuts, chocolates", status: "Active", key: "snacks", productsCount: 25 },
    { id: "CAT-3", name: "Electronics", description: "Cables, chargers, peripherals", status: "Active", key: "electronics", productsCount: 8 },
    { id: "CAT-4", name: "Clothing", description: "T-shirts, caps, socks", status: "Active", key: "clothing", productsCount: 15 },
    { id: "CAT-5", name: "Groceries", description: "Daily essentials", status: "Active", key: "groceries", productsCount: 40 },
];

interface CategoriesState {
    categories: Category[];
    addCategory: (category: Omit<Category, 'id' | 'key'>) => void;
    editCategory: (id: string, updated: Partial<Category>) => void;
    deleteCategory: (id: string) => void;
}

export const useCategoriesStore = create<CategoriesState>()(
    persist(
        (set) => ({
            categories: defaultCategories,
            addCategory: (category) => set((state) => {
                const newId = `CAT-${Date.now()}`;
                const key = category.name.toLowerCase().replace(/\s+/g, '');
                return { categories: [...state.categories, { ...category, id: newId, key }] };
            }),
            editCategory: (id, updated) => set((state) => ({
                categories: state.categories.map(c => c.id === id ? { ...c, ...updated } : c)
            })),
            deleteCategory: (id) => set((state) => ({
                categories: state.categories.filter(c => c.id !== id)
            }))
        }),
        {
            name: 'nextpos-categories-storage',
        }
    )
);
