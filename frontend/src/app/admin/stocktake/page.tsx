"use client";

import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ClipboardCheck, Search, CheckCircle2, AlertTriangle, Package, Save } from "lucide-react";
import { useProductsStore, type Product } from "@/lib/store/productsStore";
import { useBranchStore } from "@/lib/store/branchStore";
import { useTranslation } from "@/lib/i18n/store";

/** Tizimda ko‘rsatiladigan qoldiq: filial bo‘yicha yoki barcha filiallar jami */
function getSystemStock(p: Product, branchKey: string): number {
    if (!branchKey || branchKey === "all") return p.stock;
    if (p.branchStock && p.branchStock[branchKey] !== undefined) {
        return p.branchStock[branchKey];
    }
    return p.stock;
}

interface StocktakeItem {
    productId: string;
    productName: string;
    sku: string;
    physicalCount: number | null;
}

type StocktakeRow = StocktakeItem & {
    systemStock: number;
    difference: number;
};

export default function StocktakePage() {
    const { products, updateStock } = useProductsStore();
    const { branches } = useBranchStore();
    const { t } = useTranslation();
    const [search, setSearch] = useState("");
    const [items, setItems] = useState<StocktakeItem[]>([]);
    const [started, setStarted] = useState(false);
    const [applied, setApplied] = useState(false);
    const [selectedBranchId, setSelectedBranchId] = useState<string>("all");

    const fmt = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n).replace(/,/g, ' ');

    const startStocktake = () => {
        setItems(products.map(p => ({
            productId: p.id,
            productName: p.name,
            sku: p.sku,
            physicalCount: null,
        })));
        setStarted(true);
        setApplied(false);
    };

    const productById = useMemo(() => {
        const map = new Map<string, Product>();
        products.forEach((p) => map.set(p.id, p));
        return map;
    }, [products]);

    // Live rows: system stock & difference are derived, not stored (avoids setState-in-effect)
    const liveItems: StocktakeRow[] = useMemo(() => {
        return items.map((item) => {
            const p = productById.get(item.productId);
            const systemStock = p ? getSystemStock(p, selectedBranchId) : 0;
            const difference = item.physicalCount !== null ? item.physicalCount - systemStock : 0;
            return { ...item, systemStock, difference };
        });
    }, [items, productById, selectedBranchId]);

    const updateCount = (productId: string, count: string) => {
        const parsed = count === '' ? null : Number.parseInt(count, 10);
        const val = parsed === null || Number.isNaN(parsed) ? null : parsed;
        setItems(prev => prev.map(item =>
            item.productId === productId
                ? { ...item, physicalCount: val }
                : item
        ));
    };

    const applyAdjustments = () => {
        const branchForApply =
            selectedBranchId === "all" ? null : selectedBranchId;
        liveItems.forEach((item) => {
            if (item.physicalCount !== null && item.difference !== 0) {
                updateStock(item.productId, item.difference, branchForApply);
            }
        });
        setApplied(true);
    };

    const countedItems = liveItems.filter(i => i.physicalCount !== null);
    const discrepancies = countedItems.filter(i => i.difference !== 0);
    const totalShortage = discrepancies.reduce((s, i) => s + (i.difference < 0 ? Math.abs(i.difference) : 0), 0);
    const totalSurplus = discrepancies.reduce((s, i) => s + (i.difference > 0 ? i.difference : 0), 0);

    const displayItems: StocktakeRow[] = useMemo(() => {
        if (!search) return liveItems;
        return liveItems.filter(i =>
            i.productName.toLowerCase().includes(search.toLowerCase()) ||
            i.sku.toLowerCase().includes(search.toLowerCase())
        );
    }, [liveItems, search]);

    return (
        <div className="p-8 space-y-6 max-w-7xl">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-black text-gray-800 dark:text-gray-100 tracking-tight">
                        {t("stocktakeTitle") || "Inventarizatsiya"}
                    </h1>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-500 mt-1">
                        {t("stocktakeDesc") || "Jismoniy hisob, farq tahlili va qoldiq tuzatish."}
                    </p>
                </div>
                {!started ? (
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-gray-600 dark:text-gray-400 whitespace-nowrap">
                                {t("branchLabel") || "Filial:"}
                            </span>
                            <select
                                className="h-10 min-w-[220px] px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium outline-none focus:border-blue-500 dark:text-gray-100"
                                value={selectedBranchId}
                                onChange={(e) => setSelectedBranchId(e.target.value)}
                            >
                                <option value="all">
                                    {t("allBranchesTotal") || "Barcha filiallar (jami)"}
                                </option>
                                {branches.map((b) => (
                                    <option key={b.id} value={b.id}>
                                        {b.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <Button onClick={startStocktake} className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl h-10 px-5">
                            <ClipboardCheck className="w-4 h-4 mr-2" />{t("startStocktake") || "Inventarizatsiyani boshlash"}
                        </Button>
                    </div>
                ) : (
                    <div className="flex gap-2">
                        <Button onClick={() => { setStarted(false); setItems([]); }} variant="outline" className="rounded-xl font-bold">
                            {t("cancel") || "Bekor qilish"}
                        </Button>
                        <Button onClick={applyAdjustments} disabled={applied || discrepancies.length === 0}
                            className="bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl h-10 px-5">
                            <Save className="w-4 h-4 mr-2" />{t("applyAdjustments") || "Tuzatishlarni qo'llash"}
                        </Button>
                    </div>
                )}
            </div>

            {/* Stats Cards */}
            {started && (
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400 -mt-2">
                    {selectedBranchId === "all"
                        ? "Tizimdagi qoldiq: barcha filiallar bo‘yicha jami."
                        : `Tizimdagi qoldiq: ${branches.find((b) => b.id === selectedBranchId)?.name ?? selectedBranchId} filiali.`}
                </p>
            )}

            {started && (
                <div className="grid grid-cols-5 gap-4">
                    <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-4 flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center"><Package className="w-5 h-5 text-blue-600" /></div><div><p className="text-xs text-gray-500 dark:text-gray-500">Jami</p><p className="text-xl font-black">{items.length}</p></div></CardContent></Card>
                    <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-4 flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center"><CheckCircle2 className="w-5 h-5 text-green-600" /></div><div><p className="text-xs text-gray-500 dark:text-gray-500">Hisoblangan</p><p className="text-xl font-black text-green-600">{countedItems.length}</p></div></CardContent></Card>
                    <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-4 flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-yellow-100 flex items-center justify-center"><AlertTriangle className="w-5 h-5 text-yellow-600" /></div><div><p className="text-xs text-gray-500 dark:text-gray-500">Farqlar</p><p className="text-xl font-black text-yellow-600">{discrepancies.length}</p></div></CardContent></Card>
                    <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-4 flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center"><span className="text-red-600 font-black text-sm">−</span></div><div><p className="text-xs text-gray-500 dark:text-gray-500">Kamomad</p><p className="text-xl font-black text-red-600">{fmt(totalShortage)}</p></div></CardContent></Card>
                    <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-4 flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center"><span className="text-emerald-600 font-black text-sm">+</span></div><div><p className="text-xs text-gray-500 dark:text-gray-500">Ortiqcha</p><p className="text-xl font-black text-emerald-600">{fmt(totalSurplus)}</p></div></CardContent></Card>
                </div>
            )}

            {/* Applied Success Banner */}
            {applied && (
                <div className="bg-green-50 border border-green-200 rounded-2xl p-4 flex items-center gap-3">
                    <CheckCircle2 className="w-6 h-6 text-green-600" />
                    <div>
                        <p className="font-bold text-green-700">Tuzatishlar muvaffaqiyatli qo&apos;llandi!</p>
                        <p className="text-sm text-green-600">{discrepancies.length} ta mahsulot qoldig&apos;i yangilandi.</p>
                    </div>
                </div>
            )}

            {/* Not Started View */}
            {!started && (
                <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm p-12 text-center">
                    <ClipboardCheck className="w-16 h-16 text-gray-200 mx-auto mb-4" />
                    <h3 className="text-lg font-bold text-gray-600 dark:text-gray-400 mb-2">Inventarizatsiya boshlang</h3>
                    <p className="text-sm text-gray-400 max-w-md mx-auto">
                        Barcha mahsulotlar ro&apos;yxati yuklanadi. Har bir mahsulotning haqiqiy qoldiqini kiriting, tizim farqlarni avtomatik hisoblaydi.
                    </p>
                </div>
            )}

            {/* Stocktake Table */}
            {started && (
                <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
                    <div className="p-4 border-b border-gray-100 dark:border-slate-800 bg-gray-50 dark:bg-slate-950/50">
                        <div className="relative w-80">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                            <Input placeholder="Mahsulot qidirish..." className="pl-9 rounded-xl h-10 font-medium" value={search} onChange={(e) => setSearch(e.target.value)} />
                        </div>
                    </div>
                    <Table>
                        <TableHeader><TableRow className="bg-gray-50 dark:bg-slate-950 hover:bg-gray-50 dark:bg-slate-950 border-b">
                            <TableHead className="font-bold text-gray-500 dark:text-gray-500 w-[120px]">SKU</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-500">Mahsulot</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-center">Tizimdagi qoldiq</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-center w-[160px]">Jismoniy hisob</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-center">Farq</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-center">Holat</TableHead>
                        </TableRow></TableHeader>
                        <TableBody>
                            {displayItems.map(item => (
                                <TableRow key={item.productId} className={`border-b transition-colors ${item.difference !== 0 ? (item.difference < 0 ? 'bg-red-50/30' : 'bg-green-50/30') : 'hover:bg-blue-50/20'}`}>
                                    <TableCell className="font-mono text-xs font-bold text-gray-400">{item.sku}</TableCell>
                                    <TableCell className="font-bold text-gray-900 dark:text-gray-50">{item.productName}</TableCell>
                                    <TableCell className="text-center font-bold text-gray-600 dark:text-gray-400">{item.systemStock}</TableCell>
                                    <TableCell className="text-center">
                                        <Input
                                            type="number"
                                            min={0}
                                            value={item.physicalCount ?? ''}
                                            onChange={(e) => updateCount(item.productId, e.target.value)}
                                            className="w-24 mx-auto text-center font-bold rounded-lg h-9"
                                            placeholder="—"
                                            disabled={applied}
                                        />
                                    </TableCell>
                                    <TableCell className="text-center">
                                        {item.physicalCount !== null && (
                                            <span className={`font-black ${item.difference > 0 ? 'text-emerald-600' : item.difference < 0 ? 'text-red-600' : 'text-gray-400'}`}>
                                                {item.difference > 0 ? `+${item.difference}` : item.difference === 0 ? '0' : item.difference}
                                            </span>
                                        )}
                                    </TableCell>
                                    <TableCell className="text-center">
                                        {item.physicalCount === null ? (
                                            <span className="px-2 py-0.5 rounded text-xs font-bold bg-gray-100 dark:bg-slate-900 text-gray-400">Kutmoqda</span>
                                        ) : item.difference === 0 ? (
                                            <span className="px-2 py-0.5 rounded text-xs font-bold bg-green-100 text-green-700">✓ To&apos;g&apos;ri</span>
                                        ) : item.difference < 0 ? (
                                            <span className="px-2 py-0.5 rounded text-xs font-bold bg-red-100 text-red-700">Kamomad</span>
                                        ) : (
                                            <span className="px-2 py-0.5 rounded text-xs font-bold bg-emerald-100 text-emerald-700">Ortiqcha</span>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            )}
        </div>
    );
}
