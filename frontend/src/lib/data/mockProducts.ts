import { Product } from '../store/productsStore';

export const mockProducts: Product[] = [
    {
        id: 'p1',
        name: 'Coca Cola 1L',
        price: 12000,
        stock: 50,
        branchStock: { 'BRANCH-001': 20, 'BRANCH-002': 15, 'BRANCH-003': 15 },
        category: 'Drinks',
        image: 'https://placehold.co/200x200/ef4444/ffffff?text=Coca+Cola',
        sku: 'DRK-001'
    },
    {
        id: 'p2',
        name: 'Fanta Orange 1L',
        price: 12000,
        stock: 45,
        branchStock: { 'BRANCH-001': 25, 'BRANCH-002': 10, 'BRANCH-003': 10 },
        category: 'Drinks',
        image: 'https://placehold.co/200x200/f97316/ffffff?text=Fanta',
        sku: 'DRK-002'
    },
    {
        id: 'p3',
        name: 'Lays Classic 120g',
        price: 15000,
        stock: 30,
        branchStock: { 'BRANCH-001': 15, 'BRANCH-002': 10, 'BRANCH-003': 5 },
        category: 'Snacks',
        image: 'https://placehold.co/200x200/eab308/ffffff?text=Lays',
        sku: 'SNK-001'
    },
    {
        id: 'p4',
        name: 'Snickers Bar',
        price: 8000,
        stock: 100,
        branchStock: { 'BRANCH-001': 50, 'BRANCH-002': 25, 'BRANCH-003': 25 },
        category: 'Snacks',
        image: 'https://placehold.co/200x200/8b5cf6/ffffff?text=Snickers',
        sku: 'SNK-002'
    },
    {
        id: 'p5',
        name: 'Apple MacBook Pro 14',
        price: 25000000,
        stock: 5,
        branchStock: { 'BRANCH-001': 3, 'BRANCH-002': 1, 'BRANCH-003': 1 },
        category: 'Electronics',
        image: 'https://placehold.co/200x200/94a3b8/ffffff?text=MacBook',
        sku: 'ELC-001'
    },
    {
        id: 'p6',
        name: 'Logitech Mouse M350',
        price: 280000,
        stock: 15,
        branchStock: { 'BRANCH-001': 5, 'BRANCH-002': 5, 'BRANCH-003': 5 },
        category: 'Electronics',
        image: 'https://placehold.co/200x200/cbd5e1/475569?text=Mouse',
        sku: 'ELC-002'
    },
    {
        id: 'p7',
        name: 'Cotton T-Shirt (White)',
        price: 120000,
        stock: 25,
        branchStock: { 'BRANCH-001': 10, 'BRANCH-002': 10, 'BRANCH-003': 5 },
        category: 'Clothing',
        image: 'https://placehold.co/200x200/f8fafc/0f172a?text=T-Shirt',
        sku: 'CLO-001'
    },
    {
        id: 'p8',
        name: 'Denim Jeans (Blue)',
        price: 350000,
        stock: 18,
        branchStock: { 'BRANCH-001': 8, 'BRANCH-002': 5, 'BRANCH-003': 5 },
        category: 'Clothing',
        image: 'https://placehold.co/200x200/3b82f6/ffffff?text=Jeans',
        sku: 'CLO-002'
    },
];
