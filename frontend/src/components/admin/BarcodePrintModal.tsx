"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Barcode, Printer, X, Check, Package } from "lucide-react";
import { useProductsStore } from "@/lib/store/productsStore";
import { useTranslation } from "@/lib/i18n/store";

export function BarcodePrintModal() {
    const [open, setOpen] = useState(false);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [labelCount, setLabelCount] = useState<Record<string, number>>({});
    const [search, setSearch] = useState('');
    const { products } = useProductsStore();
    const { t } = useTranslation();

    const fmt = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n).replace(/,/g, ' ');

    const filteredProducts = products.filter(p =>
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.sku.toLowerCase().includes(search.toLowerCase())
    );

    const toggleProduct = (id: string) => {
        const newSet = new Set(selectedIds);
        if (newSet.has(id)) { newSet.delete(id); } else { newSet.add(id); }
        setSelectedIds(newSet);
        if (!labelCount[id]) setLabelCount(prev => ({ ...prev, [id]: 1 }));
    };

    const handlePrint = () => {
        const printWindow = window.open('', '_blank', 'width=600,height=800');
        if (!printWindow) return;

        const labels = products
            .filter(p => selectedIds.has(p.id))
            .flatMap(p => {
                const count = labelCount[p.id] || 1;
                return Array.from({ length: count }, () => p);
            });

        printWindow.document.write(`
            <html><head><title>Barcode Labels</title>
            <style>
                * { margin: 0; padding: 0; box-sizing: border-box; }
                body { font-family: 'Courier New', monospace; }
                .label { width: 58mm; height: 30mm; border: 1px dashed #ccc; padding: 2mm; display: inline-flex; flex-direction: column; justify-content: space-between; page-break-inside: avoid; margin: 1mm; }
                .name { font-size: 9px; font-weight: bold; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
                .price { font-size: 14px; font-weight: 900; }
                .barcode { font-family: 'Libre Barcode 128', 'Courier New'; font-size: 36px; letter-spacing: 2px; text-align: center; }
                .sku { font-size: 8px; text-align: center; color: #666; }
                @media print { .label { border: 1px solid #000; } }
            </style>
            <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Libre+Barcode+128&display=swap">
            </head><body>
            ${labels.map(p => `
                <div class="label">
                    <div class="name">${p.name}</div>
                    <div class="price">${fmt(p.price)} UZS</div>
                    <div class="barcode">${p.sku}</div>
                    <div class="sku">${p.sku}</div>
                </div>
            `).join('')}
            <script>setTimeout(() => { window.print(); }, 1000);</script>
            </body></html>
        `);
        printWindow.document.close();
    };

    const totalLabels = [...selectedIds].reduce((s, id) => s + (labelCount[id] || 1), 0);

    if (!open) {
        return (
            <Button onClick={() => { setOpen(true); setSelectedIds(new Set()); setSearch(''); }}
                variant="outline" className="rounded-xl font-bold h-10 px-4">
                <Barcode className="w-4 h-4 mr-2" />{t("printBarcodes") || "Shtrix-kod"}
            </Button>
        );
    }

    return (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
                <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-slate-800">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center"><Barcode className="w-5 h-5 text-blue-600" /></div>
                        <div>
                            <h2 className="font-black text-gray-900 dark:text-gray-50">{t("barcodePrintTitle") || "Shtrix-kod chop etish"}</h2>
                            <p className="text-xs text-gray-400">Mahsulotlarni tanlang va etiketka chop eting</p>
                        </div>
                    </div>
                    <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600 dark:text-gray-400"><X className="w-5 h-5" /></button>
                </div>

                <div className="p-4 border-b border-gray-100 dark:border-slate-800 bg-gray-50 dark:bg-slate-950/50">
                    <input
                        placeholder="Mahsulot qidirish..."
                        className="w-full h-10 rounded-xl border border-gray-200 dark:border-slate-800 px-4 text-sm font-medium"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2">
                    {filteredProducts.map(p => (
                        <div key={p.id} onClick={() => toggleProduct(p.id)}
                            className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer transition ${selectedIds.has(p.id) ? 'bg-blue-50 border-2 border-blue-300' : 'bg-gray-50 dark:bg-slate-950 border-2 border-transparent hover:border-gray-200 dark:border-slate-800'}`}>
                            <div className={`w-6 h-6 rounded-md flex items-center justify-center ${selectedIds.has(p.id) ? 'bg-blue-600' : 'bg-gray-200 dark:bg-slate-800'}`}>
                                {selectedIds.has(p.id) && <Check className="w-4 h-4 text-white" />}
                            </div>
                            <Package className="w-5 h-5 text-gray-400" />
                            <div className="flex-1 min-w-0">
                                <p className="font-bold text-sm text-gray-900 dark:text-gray-50 truncate">{p.name}</p>
                                <p className="text-xs text-gray-400">{p.sku}</p>
                            </div>
                            <p className="font-bold text-sm text-gray-700 dark:text-gray-300">{fmt(p.price)} UZS</p>
                            {selectedIds.has(p.id) && (
                                <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                    <button onClick={() => setLabelCount(prev => ({ ...prev, [p.id]: Math.max(1, (prev[p.id] || 1) - 1) }))} className="w-7 h-7 rounded-lg bg-gray-200 dark:bg-slate-800 text-gray-600 dark:text-gray-400 font-bold text-sm">−</button>
                                    <span className="w-8 text-center font-bold text-sm">{labelCount[p.id] || 1}</span>
                                    <button onClick={() => setLabelCount(prev => ({ ...prev, [p.id]: (prev[p.id] || 1) + 1 }))} className="w-7 h-7 rounded-lg bg-blue-600 text-white font-bold text-sm">+</button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>

                <div className="p-4 border-t border-gray-100 dark:border-slate-800 flex items-center justify-between">
                    <p className="text-sm text-gray-500 dark:text-gray-500 font-medium">{selectedIds.size} mahsulot, {totalLabels} etiketka</p>
                    <Button onClick={handlePrint} disabled={selectedIds.size === 0}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl px-6">
                        <Printer className="w-4 h-4 mr-2" />Chop etish
                    </Button>
                </div>
            </div>
        </div>
    );
}
