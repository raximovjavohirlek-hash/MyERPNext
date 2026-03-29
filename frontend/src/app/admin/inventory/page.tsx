"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import Image from "next/image";
import { Edit, Filter, Search } from "lucide-react";
import { useProductsStore, type Product } from "@/lib/store/productsStore";
import { useBranchStore } from "@/lib/store/branchStore";
import { useTranslation } from "@/lib/i18n/store";
import { getProductImageSrc } from "@/lib/productImage";
import { AddCategoryModal } from "@/components/admin/AddCategoryModal";

export default function AdminInventoryPage() {
    const [search, setSearch] = useState("");
    const [selectedBranchId, setSelectedBranchId] = useState<string>("all");
    const { products, fetchProducts } = useProductsStore();
    const { branches } = useBranchStore();
    const { t } = useTranslation();

    useEffect(() => {
        fetchProducts(selectedBranchId);
    }, [selectedBranchId, fetchProducts]);


    const filteredProducts = products.filter(p =>
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.sku.toLowerCase().includes(search.toLowerCase())
    );

    const getProductStock = (product: Product, branchId: string) => {
        if (branchId === "all") return product.stock;
        return product.branchStock?.[branchId] || 0;
    };

    return (
        <div className="p-8 space-y-6 max-w-6xl">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-black text-gray-800 dark:text-gray-100 tracking-tight">{t("inventoryCategories") || "Inventory & Categories"}</h1>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-1">{t("manageInventoryCategories") || "Manage product classification and stock units."}</p>
                </div>
                <AddCategoryModal />
            </div>

            <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl shadow-sm overflow-hidden flex flex-col">
                {/* Table Toolbar */}
                <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex flex-wrap gap-4 items-center bg-gray-50 dark:bg-slate-950/50 dark:bg-gray-800/50">
                    <div className="relative w-80">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                        <Input
                            placeholder={t("searchProduct") || "Search products..."}
                            className="pl-9 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 focus:border-blue-500 dark:text-gray-100 rounded-xl h-10 font-medium"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>

                    <div className="flex items-center gap-2 ml-auto">
                        <span className="text-sm font-medium text-gray-600 dark:text-gray-400">{t("branchLabel") || "Branch:"}</span>
                        <select
                            className="h-10 px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium outline-none focus:border-blue-500"
                            value={selectedBranchId}
                            onChange={(e) => setSelectedBranchId(e.target.value)}
                        >
                            <option value="all">{t("allBranchesTotal") || "All Branches (Total)"}</option>
                            {branches.map(b => (
                                <option key={b.id} value={b.id}>{b.name}</option>
                            ))}
                        </select>
                    </div>

                    <Button variant="outline" className="h-10 rounded-xl text-gray-600 dark:text-gray-300 font-bold border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:bg-slate-950 dark:hover:bg-gray-700">
                        <Filter className="w-4 h-4 mr-2" />
                        {t("filter") || "Filter"}
                    </Button>
                </div>

                {/* Data Table */}
                <Table>
                    <TableHeader>
                        <TableRow className="bg-gray-50 dark:bg-gray-800/80 hover:bg-gray-50 dark:bg-slate-950 dark:hover:bg-gray-800/80 border-b dark:border-gray-800">
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400 w-[120px]">{t("sku") || "SKU"}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400">{t("productName") || "Product Name"}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400">{t("category") || "Category"}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400 text-center">{t("stock") || "Stock Level"}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400 text-center">{t("status") || "Status"}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-400 text-right w-[120px]"></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filteredProducts.map((product) => {
                            const currentStock = getProductStock(product, selectedBranchId);
                            const stockStatus = currentStock <= 10 ? 'lowStockLabel' : (currentStock > 0 ? 'inStockLabel' : 'outOfStockLabel');
                            const imageSrc = getProductImageSrc(product.image, product.name || product.sku);

                            return (
                                <TableRow key={product.id} className="hover:bg-blue-50/30 dark:hover:bg-blue-900/20 transition-colors group border-b dark:border-gray-800">
                                    <TableCell className="font-mono text-xs font-bold text-gray-400 dark:text-gray-500">{product.sku}</TableCell>
                                    <TableCell className="font-bold text-gray-900 dark:text-gray-100 flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-md overflow-hidden bg-gray-100 flex items-center justify-center shrink-0">
                                            <Image src={imageSrc} alt={product.name} width={40} height={40} unoptimized className="w-full h-full object-cover" />
                                        </div>
                                        {t(product.name) || product.name}
                                    </TableCell>
                                    <TableCell className="text-gray-500 dark:text-gray-400 font-medium text-sm">{product.category}</TableCell>
                                    <TableCell className="text-center font-bold text-gray-600 dark:text-gray-300">
                                        <span className={`text-lg ${currentStock <= 10 ? 'text-red-500' : ''}`}>{currentStock}</span>
                                    </TableCell>
                                    <TableCell className="text-center">
                                        <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${stockStatus === 'inStockLabel' ? 'bg-green-100 text-green-700' :
                                            stockStatus === 'lowStockLabel' ? 'bg-amber-100 text-amber-700' :
                                                'bg-red-100 text-red-700'
                                            }`}>
                                            {t(stockStatus)}
                                        </span>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <Button variant="ghost" size="icon" className="h-8 w-8 text-blue-600 hover:bg-blue-100 dark:text-blue-400 dark:hover:bg-blue-900/30 rounded-lg">
                                                <Edit className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                        {filteredProducts.length === 0 && (
                            <TableRow>
                                <TableCell colSpan={6} className="h-40 text-center text-gray-400 font-medium border-b-0">
                                    {t("noProductsFound") || "No products found matching"} &quot;{search}&quot;
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
