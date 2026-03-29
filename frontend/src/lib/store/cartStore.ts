import { create } from 'zustand';

export interface Product {
    id: string;
    name: string;
    price: number;
    stock: number;
    branchStock?: Record<string, number>;
    category: string;
    image: string;
    sku: string;
}

export interface CartItem extends Product {
    quantity: number;
}

export interface HeldCart {
    id: string;
    name: string;
    items: CartItem[];
    subtotal: number;
    tax: number;
    discountAmount: number;
    total: number;
    createdAt: string;
}

interface CartState {
    items: CartItem[];
    heldCarts: HeldCart[];
    subtotal: number;
    tax: number;
    total: number;
    discountType: 'percentage' | 'fixed' | 'none';
    discountValue: number;
    discountAmount: number;
    activeCartId: string | null;

    // Actions
    addItem: (product: Product) => void;
    removeItem: (id: string) => void;
    updateQuantity: (id: string, delta: number) => void;
    clearCart: () => void;
    applyDiscount: (type: 'percentage' | 'fixed' | 'none', value: number) => void;

    // Hold Sales Actions
    holdCart: (name: string) => void;
    resumeCart: (id: string) => void;
    deleteHeldCart: (id: string) => void;
}

const calculateTotals = (
    items: CartItem[],
    discountType: 'percentage' | 'fixed' | 'none' = 'none',
    discountValue: number = 0
) => {
    const subtotal = items.reduce((acc, item) => acc + (item.price * item.quantity), 0);

    let discountAmount = 0;
    if (discountType === 'percentage') {
        discountAmount = (subtotal * discountValue) / 100;
    } else if (discountType === 'fixed') {
        discountAmount = discountValue;
    }

    // Ensure discount doesn't exceed subtotal
    discountAmount = Math.min(discountAmount, subtotal);

    const total = subtotal - discountAmount;

    // Calculate inclusive 5% tax from the total payment amount
    // Formula: Tax = Total - (Total / 1.05)
    const tax = total - (total / 1.05);

    return { subtotal, tax, discountAmount, total };
};

export const useCartStore = create<CartState>((set) => ({
    items: [],
    heldCarts: [],
    subtotal: 0,
    tax: 0,
    total: 0,
    discountType: 'none',
    discountValue: 0,
    discountAmount: 0,
    activeCartId: null,

    addItem: (product) => set((state) => {
        const existingItem = state.items.find(item => item.id === product.id);
        let newItems;

        if (existingItem) {
            // Check stock before incrementing
            if (existingItem.quantity >= product.stock) {
                return state; // Do nothing if max stock is reached
            }
            newItems = state.items.map(item =>
                item.id === product.id
                    ? { ...item, quantity: item.quantity + 1 }
                    : item
            );
        } else {
            // Check stock before adding new item
            if (product.stock <= 0) {
                return state;
            }
            newItems = [...state.items, { ...product, quantity: 1 }];
        }

        return { items: newItems, ...calculateTotals(newItems, state.discountType, state.discountValue) };
    }),

    removeItem: (id) => set((state) => {
        const newItems = state.items.filter(item => item.id !== id);
        return { items: newItems, ...calculateTotals(newItems, state.discountType, state.discountValue) };
    }),

    updateQuantity: (id, delta) => set((state) => {
        const newItems = state.items.map(item => {
            if (item.id === id) {
                let newQuantity = item.quantity + delta;

                // Boundaries check
                if (newQuantity < 1) newQuantity = 1;
                if (newQuantity > item.stock) newQuantity = item.stock;

                return { ...item, quantity: newQuantity };
            }
            return item;
        });

        return { items: newItems, ...calculateTotals(newItems, state.discountType, state.discountValue) };
    }),

    clearCart: () => set({ items: [], subtotal: 0, tax: 0, total: 0, discountType: 'none', discountValue: 0, discountAmount: 0, activeCartId: null }),

    applyDiscount: (type, value) => set((state) => ({
        discountType: type,
        discountValue: value,
        ...calculateTotals(state.items, type, value)
    })),

    holdCart: (name) => set((state) => {
        if (state.items.length === 0) return state; // Don't hold empty cart

        const newHeldCart: HeldCart = {
            id: Date.now().toString(),
            name: name || `Cart ${state.heldCarts.length + 1}`,
            items: [...state.items],
            ...calculateTotals(state.items, state.discountType, state.discountValue),
            createdAt: new Date().toISOString(),
        };

        return {
            heldCarts: [...state.heldCarts, newHeldCart],
            items: [],
            subtotal: 0,
            tax: 0,
            total: 0,
            discountType: 'none',
            discountValue: 0,
            discountAmount: 0,
            activeCartId: null
        };
    }),

    resumeCart: (id) => set((state) => {
        const cartToResume = state.heldCarts.find(c => c.id === id);
        if (!cartToResume) return state;

        // Remove it from held carts
        const newHeldCarts = state.heldCarts.filter(c => c.id !== id);

        return {
            heldCarts: newHeldCarts,
            items: [...cartToResume.items],
            // Only resume items without persisting older discounts to avoid conflicts when cart sizes change contextually, 
            // or we recalculate. For a true POS, discount should be reapplied or saved correctly on the order. Reordering recalculates:
            ...calculateTotals(cartToResume.items, 'none', 0),
            discountType: 'none',
            discountValue: 0,
            activeCartId: cartToResume.id
        };
    }),

    deleteHeldCart: (id) => set((state) => ({
        heldCarts: state.heldCarts.filter(c => c.id !== id)
    })),

}));
