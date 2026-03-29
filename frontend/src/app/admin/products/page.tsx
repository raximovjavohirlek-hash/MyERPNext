"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Search, Filter, Edit, Trash2, TrendingUp, TrendingDown, X } from "lucide-react";
import Image from "next/image";
import { useProductsStore, Product } from "@/lib/store/productsStore";
import { useTranslation } from "@/lib/i18n/store";
import { AddProductModal } from "@/components/admin/AddProductModal";
import { EditProductModal } from "@/components/admin/EditProductModal";
import { BulkImportModal } from "@/components/admin/BulkImportModal";
import { BarcodePrintModal } from "@/components/admin/BarcodePrintModal";
import { toast } from "sonner";
import { getProductImageSrc } from "@/lib/productImage";

type StockFilter = 'all' | 'low' | 'out';

export default function AdminProductsPage() {
    const [search, setSearch] = useState("");
    const [editingProduct, setEditingProduct] = useState<Product | null>(null);
    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const [categoryFilter, setCategoryFilter] = useState("");
    const [stockFilter, setStockFilter] = useState<StockFilter>('all');
    const { products, fetchProducts, deleteProduct } = useProductsStore();
    const { t } = useTranslation();

    useEffect(() => {
        fetchProducts();
    }, [fetchProducts]);

    // Unique categories from products
    const categories = Array.from(new Set(products.map(p => p.category))).sort();

    const filteredProducts = products.filter(p => {
        const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase()) || p.sku.toLowerCase().includes(search.toLowerCase());
        const matchesCategory = !categoryFilter || p.category === categoryFilter;
        const matchesStock =
            stockFilter === 'all' ? true :
            stockFilter === 'low' ? p.stock > 0 && p.stock <= 20 :
            stockFilter === 'out' ? p.stock === 0 : true;
        return matchesSearch && matchesCategory && matchesStock;
    });

    const fmt = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n).replace(/,/g, ' ');

    const totalProducts = filteredProducts.length;
    const totalCostValue = filteredProducts.reduce((s, p) => s + (p.costPrice || 0) * p.stock, 0);
    const totalSellingValue = filteredProducts.reduce((s, p) => s + p.price * p.stock, 0);
    const totalPotentialProfit = totalSellingValue - totalCostValue;

    const activeFiltersCount = (categoryFilter ? 1 : 0) + (stockFilter !== 'all' ? 1 : 0);

    const clearFilters = () => {
        setCategoryFilter("");
        setStockFilter('all');
        setIsFilterOpen(false);
    };

    return (
        <div className="p-8 space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-black text-gray-800 dark:text-gray-100 tracking-tight">{t("productsData")}</h1>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-1">{t("manageCatalog")}</p>
                </div>
                <div className="flex gap-2">
                    <BarcodePrintModal />
                    <BulkImportModal />
                    <AddProductModal />
                </div>
            </div>

            {/* Summary Stats */}
            <div className="grid grid-cols-4 gap-3">
                <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-xl px-4 py-3">
                    <p className="text-[10px] font-bold text-gray-500 dark:text-gray-500 uppercase">{t("totalProducts") || "Jami mahsulotlar"}</p>
                    <p className="text-xl font-black text-gray-900 dark:text-gray-100">{totalProducts}</p>
                </div>
                <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-xl px-4 py-3">
                    <p className="text-[10px] font-bold text-gray-500 dark:text-gray-500 uppercase">{t("totalInvestment") || "Jami kiritilgan"}</p>
                    <p className="text-xl font-black text-orange-600 dark:text-orange-400">{fmt(totalCostValue)}<span className="text-xs ml-1 text-gray-400">{t("currency")}</span></p>
                </div>
                <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-xl px-4 py-3">
                    <p className="text-[10px] font-bold text-gray-500 dark:text-gray-500 uppercase">{t("totalSellingValue") || "Ombor qiymati"}</p>
                    <p className="text-xl font-black text-blue-600 dark:text-blue-400">{fmt(totalSellingValue)}<span className="text-xs ml-1 text-gray-400">{t("currency")}</span></p>
                </div>
                <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-xl px-4 py-3">
                    <p className="text-[10px] font-bold text-gray-500 dark:text-gray-500 uppercase">{t("expectedProfit") || "Kutilgan foyda"}</p>
                    <p className={`text-xl font-black ${totalPotentialProfit >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                        {totalPotentialProfit >= 0 ? '+' : ''}{fmt(totalPotentialProfit)}<span className="text-xs ml-1 text-gray-400">{t("currency")}</span>
                    </p>
                </div>
            </div>

            <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl shadow-sm overflow-hidden flex flex-col">
                {/* Table Toolbar */}
                <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex gap-4 items-center bg-gray-50 dark:bg-slate-950/50 dark:bg-gray-800/50">
                    <div className="relative w-80">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                        <Input
                            placeholder={t("searchProducts")}
                            className="pl-9 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 focus:border-blue-500 dark:text-gray-100 rounded-xl h-10 font-medium"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>

                    {/* Filter Button + Dropdown */}
                    <div className="relative">
                        <Button
                            variant="outline"
                            onClick={() => setIsFilterOpen(!isFilterOpen)}
                            className={`h-10 rounded-xl font-bold border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors ${activeFiltersCount > 0 ? 'border-blue-500 text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20' : 'text-gray-600 dark:text-gray-300'}`}
                        >
                            <Filter className="w-4 h-4 mr-2" />
                            {t("filter")}
                            {activeFiltersCount > 0 && (
                                <span className="ml-2 bg-blue-600 text-white text-[10px] font-black rounded-full w-4 h-4 flex items-center justify-center">
                                    {activeFiltersCount}
                                </span>
                            )}
                        </Button>

                        {isFilterOpen && (
                            <div className="absolute top-12 left-0 z-20 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-2xl shadow-xl p-4 w-72 space-y-4">
                                <div className="flex items-center justify-between">
                                    <p className="text-sm font-bold text-gray-800 dark:text-gray-200">{t('filter') || 'Filter'}</p>
                                    <button onClick={() => setIsFilterOpen(false)} className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400">
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>

                                {/* Category filter */}
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wide">{t('category') || 'Category'}</label>
                                    <select
                                        value={categoryFilter}
                                        onChange={e => setCategoryFilter(e.target.value)}
                                        className="w-full rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 px-3 py-2 text-sm text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    >
                                        <option value="">{t('allCategories') || 'All Categories'}</option>
                                        {categories.map(c => (
                                            <option key={c} value={c}>{c}</option>
                                        ))}
                                    </select>
                                </div>

                                {/* Stock filter */}
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wide">{t('stockLevel') || 'Stock Level'}</label>
                                    <div className="grid grid-cols-3 gap-2">
                                        {(['all', 'low', 'out'] as StockFilter[]).map(opt => (
                                            <button
                                                key={opt}
                                                onClick={() => setStockFilter(opt)}
                                                className={`px-2 py-1.5 rounded-lg text-xs font-bold transition-colors ${stockFilter === opt
                                                    ? 'bg-blue-600 text-white'
                                                    : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-slate-700'
                                                }`}
                                            >
                                                {opt === 'all' ? (t('all') || 'All') : opt === 'low' ? (t('lowStock') || 'Low') : (t('outOfStock') || 'Out')}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {activeFiltersCount > 0 && (
                                    <button onClick={clearFilters} className="w-full text-xs font-bold text-red-500 hover:text-red-700 py-1 transition-colors">
                                        {t('clearFilters') || 'Clear all filters'}
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Active filter chips */}
                    {activeFiltersCount > 0 && (
                        <div className="flex gap-2 flex-1">
                            {categoryFilter && (
                                <span className="flex items-center gap-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 text-xs font-bold px-2.5 py-1 rounded-full">
                                    {categoryFilter}
                                    <button onClick={() => setCategoryFilter("")} className="hover:text-blue-900 dark:hover:text-blue-200"><X className="w-3 h-3" /></button>
                                </span>
                            )}
                            {stockFilter !== 'all' && (
                                <span className="flex items-center gap-1 bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400 text-xs font-bold px-2.5 py-1 rounded-full">
                                    {stockFilter === 'low' ? (t('lowStock') || 'Low Stock') : (t('outOfStock') || 'Out of Stock')}
                                    <button onClick={() => setStockFilter('all')} className="hover:text-orange-900 dark:hover:text-orange-200"><X className="w-3 h-3" /></button>
                                </span>
                            )}
                        </div>
                    )}
                </div>

                {/* Data Table */}
                <Table>
                    <TableHeader>
                        <TableRow className="bg-gray-50 dark:bg-gray-800/80 hover:bg-gray-50 dark:bg-slate-950 dark:hover:bg-gray-800/80 border-b dark:border-gray-800">
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400 w-[250px]">{t("product")}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400">{t("sku")}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400">{t("category")}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400 text-right">{t("costPrice") || "Tannarx"}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400 text-right">{t("sellingPrice") || "Sotish"}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400 text-right">{t("profit") || "Foyda"}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400 text-center">{t("stock")}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400 text-right w-[100px]"></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filteredProducts.map((product) => {
                            const cost = product.costPrice || 0;
                            const profit = product.price - cost;
                            const margin = product.price > 0 ? ((profit / product.price) * 100) : 0;
                            const imageSrc = getProductImageSrc(product.image, product.name || product.sku);

                            return (
                                <TableRow key={product.id} className="hover:bg-blue-50/30 dark:hover:bg-blue-900/20 transition-colors group border-b dark:border-gray-800">
                                    <TableCell>
                                        <div className="flex items-center gap-3">
                                            <div className="relative w-10 h-10 rounded-lg bg-gray-100 dark:bg-gray-800 overflow-hidden border border-gray-200 dark:border-gray-700 shrink-0">
                                                <Image src={imageSrc} alt={product.name} fill className="object-cover" unoptimized />
                                            </div>
                                            <span className="font-bold text-gray-800 dark:text-gray-200">{product.name}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-gray-500 dark:text-gray-400 font-mono text-xs font-bold">{product.sku}</TableCell>
                                    <TableCell>
                                        <span className="bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 px-2.5 py-1 rounded-md text-xs font-bold">
                                            {t(product.category.toLowerCase()) || product.category}
                                        </span>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        {cost > 0 ? (
                                            <span className="font-bold text-orange-600 dark:text-orange-400 text-sm">{fmt(cost)}</span>
                                        ) : (
                                            <span className="text-gray-300 dark:text-gray-600 text-xs">—</span>
                                        )}
                                    </TableCell>
                                    <TableCell className="text-right font-black text-gray-900 dark:text-gray-100">
                                        {fmt(product.price)} <span className="text-xs text-gray-400 font-medium">{t("currency")}</span>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        {cost > 0 ? (
                                            <div className="flex items-center justify-end gap-1">
                                                {profit > 0 ? <TrendingUp className="w-3 h-3 text-green-500" /> : <TrendingDown className="w-3 h-3 text-red-500" />}
                                                <span className={`font-black text-sm ${profit > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                                    {profit > 0 ? '+' : ''}{fmt(profit)}
                                                </span>
                                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ml-1 ${profit > 0 ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}`}>
                                                    {margin.toFixed(0)}%
                                                </span>
                                            </div>
                                        ) : (
                                            <span className="text-gray-300 dark:text-gray-600 text-xs">—</span>
                                        )}
                                    </TableCell>
                                    <TableCell className="text-center">
                                        <div className="flex items-center justify-center">
                                            <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${product.stock === 0 ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' : product.stock <= 20 ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' : 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'}`}>
                                                {product.stock} {t("pcs")}
                                            </span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <Button variant="ghost" size="icon" onClick={() => setEditingProduct(product)} className="h-8 w-8 text-blue-600 hover:bg-blue-100 dark:text-blue-400 dark:hover:bg-blue-900/30 rounded-lg">
                                                <Edit className="w-4 h-4" />
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={async () => {
                                                    const res = await deleteProduct(product.id);
                                                    if (res.success) {
                                                        toast.success(`"${product.name}" ${t('productDeleted') || "o'chirildi"}`);
                                                    } else {
                                                        toast.error(res.message || t('deleteFailed') || 'O‘chirib bo‘lmadi');
                                                    }
                                                }}
                                                className="h-8 w-8 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                        {filteredProducts.length === 0 && (
                            <TableRow>
                                <TableCell colSpan={8} className="h-40 text-center text-gray-400 font-medium border-b-0">
                                    {activeFiltersCount > 0 ? (t('noProductsMatchFilter') || 'No products match the selected filters') : `${t("noProductsFound")} "${search}"`}
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>

            <EditProductModal
                product={editingProduct}
                open={!!editingProduct}
                onClose={() => { setEditingProduct(null); toast.success(t('productUpdated') || "Mahsulot yangilandi"); }}
            />
        </div>
    );
}
