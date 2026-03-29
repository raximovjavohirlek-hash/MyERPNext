"use client";

import { useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Upload, FileSpreadsheet, CheckCircle2, AlertTriangle, X, Download } from "lucide-react";
import { useProductsStore, Product } from "@/lib/store/productsStore";
import { useTranslation } from "@/lib/i18n/store";

type ImportStep = 'upload' | 'mapping' | 'preview' | 'done';

interface ParsedRow {
    [key: string]: string;
}

export function BulkImportModal() {
    const [open, setOpen] = useState(false);
    const [step, setStep] = useState<ImportStep>('upload');
    const [fileName, setFileName] = useState('');
    const [headers, setHeaders] = useState<string[]>([]);
    const [rows, setRows] = useState<ParsedRow[]>([]);
    const [mapping, setMapping] = useState<Record<string, string>>({});
    const [importedCount, setImportedCount] = useState(0);
    const [errorCount, setErrorCount] = useState(0);
    const fileRef = useRef<HTMLInputElement>(null);
    const { addProduct } = useProductsStore();
    const { t } = useTranslation();

    const productFields = [
        { key: 'name', label: 'Nomi', required: true },
        { key: 'price', label: 'Narxi', required: true },
        { key: 'sku', label: 'SKU / Shtrix-kod', required: false },
        { key: 'category', label: 'Kategoriya', required: false },
        { key: 'stock', label: 'Qoldiq', required: false },
        { key: 'image', label: 'Rasm URL', required: false },
    ];

    const handleFile = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setFileName(file.name);

        if (file.name.endsWith('.csv')) {
            const text = await file.text();
            const lines = text.split('\n').filter(l => l.trim());
            const hdrs = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
            setHeaders(hdrs);
            const parsed = lines.slice(1).map(line => {
                const vals = line.split(',').map(v => v.trim().replace(/"/g, ''));
                const row: ParsedRow = {};
                hdrs.forEach((h, i) => { row[h] = vals[i] || ''; });
                return row;
            });
            setRows(parsed);
        } else {
            try {
                const XLSX = await import('xlsx');
                const data = await file.arrayBuffer();
                const workbook = XLSX.read(data);
                const sheet = workbook.Sheets[workbook.SheetNames[0]];
                const jsonData = XLSX.utils.sheet_to_json<ParsedRow>(sheet, { defval: '' });
                if (jsonData.length > 0) {
                    setHeaders(Object.keys(jsonData[0]));
                    setRows(jsonData.map(r => {
                        const row: ParsedRow = {};
                        Object.entries(r).forEach(([k, v]) => { row[k] = String(v); });
                        return row;
                    }));
                }
            } catch {
                alert('Excel faylni o\'qishda xatolik!');
                return;
            }
        }

        // Auto-map common column names
        const autoMap: Record<string, string> = {};
        const headerLower = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, '');
        const hdrsList = headers.length > 0 ? headers : [];
        hdrsList.forEach(h => {
            const hl = headerLower(h);
            if (hl.includes('name') || hl.includes('nom') || hl.includes('наименование')) autoMap['name'] = h;
            if (hl.includes('price') || hl.includes('narx') || hl.includes('цена')) autoMap['price'] = h;
            if (hl.includes('sku') || hl.includes('barcode') || hl.includes('штрих')) autoMap['sku'] = h;
            if (hl.includes('categ') || hl.includes('kateg') || hl.includes('категория')) autoMap['category'] = h;
            if (hl.includes('stock') || hl.includes('qoldiq') || hl.includes('остаток') || hl.includes('qty')) autoMap['stock'] = h;
        });
        setMapping(autoMap);
        setStep('mapping');
    }, [headers]);

    const handleImport = () => {
        let imported = 0;
        let errors = 0;
        rows.forEach(row => {
            try {
                const name = row[mapping['name']] || '';
                const price = parseFloat(row[mapping['price']] || '0');
                if (!name || isNaN(price)) { errors++; return; }

                const product: Omit<Product, 'id'> = {
                    name,
                    price,
                    sku: row[mapping['sku']] || `SKU-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    category: row[mapping['category']] || 'Boshqa',
                    stock: parseInt(row[mapping['stock']] || '0') || 0,
                    image: row[mapping['image']] || '',
                };
                addProduct(product);
                imported++;
            } catch { errors++; }
        });
        setImportedCount(imported);
        setErrorCount(errors);
        setStep('done');
    };

    const downloadTemplate = () => {
        const csv = 'Nomi,Narxi,SKU,Kategoriya,Qoldiq\nMahsulot 1,15000,SKU001,Oziq-ovqat,100\nMahsulot 2,25000,SKU002,Ichimliklar,50';
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = 'import_template.csv'; a.click();
        URL.revokeObjectURL(url);
    };

    const reset = () => {
        setStep('upload'); setFileName(''); setHeaders([]); setRows([]); setMapping({});
        setImportedCount(0); setErrorCount(0);
    };

    if (!open) {
        return (
            <Button onClick={() => { reset(); setOpen(true); }} className="bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl h-10 px-4">
                <Upload className="w-4 h-4 mr-2" />{t("bulkImport") || "Import"}
            </Button>
        );
    }

    return (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[85vh] overflow-hidden flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-slate-800">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
                            <FileSpreadsheet className="w-5 h-5 text-green-600" />
                        </div>
                        <div>
                            <h2 className="font-black text-gray-900 dark:text-gray-50">{t("bulkImportTitle") || "Ommaviy Import"}</h2>
                            <p className="text-xs text-gray-400">Excel/CSV fayldan mahsulot qo&apos;shish</p>
                        </div>
                    </div>
                    <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600 dark:text-gray-400"><X className="w-5 h-5" /></button>
                </div>

                {/* Progress Steps */}
                <div className="px-5 py-3 bg-gray-50 dark:bg-slate-950 flex items-center gap-3">
                    {['upload', 'mapping', 'preview', 'done'].map((s, i) => (
                        <div key={s} className="flex items-center gap-2">
                            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${step === s ? 'bg-blue-600 text-white' : i < ['upload', 'mapping', 'preview', 'done'].indexOf(step) ? 'bg-green-500 text-white' : 'bg-gray-200 dark:bg-slate-800 text-gray-500 dark:text-gray-500'}`}>
                                {i < ['upload', 'mapping', 'preview', 'done'].indexOf(step) ? '✓' : i + 1}
                            </div>
                            <span className={`text-xs font-bold ${step === s ? 'text-blue-600' : 'text-gray-400'}`}>
                                {s === 'upload' ? 'Fayl' : s === 'mapping' ? 'Xaritalash' : s === 'preview' ? 'Ko\'rish' : 'Tayyor'}
                            </span>
                            {i < 3 && <div className="w-8 h-0.5 bg-gray-200 dark:bg-slate-800" />}
                        </div>
                    ))}
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-5">
                    {/* Step 1: Upload */}
                    {step === 'upload' && (
                        <div className="space-y-4">
                            <div
                                onClick={() => fileRef.current?.click()}
                                className="border-2 border-dashed border-gray-200 dark:border-slate-800 rounded-2xl p-12 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50/30 transition-all"
                            >
                                <Upload className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                                <p className="font-bold text-gray-600 dark:text-gray-400">Faylni bu yerga tashlang yoki bosing</p>
                                <p className="text-xs text-gray-400 mt-1">.xlsx, .xls, .csv formatlar qo&apos;llab-quvvatlanadi</p>
                                <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} className="hidden" />
                            </div>
                            <Button onClick={downloadTemplate} variant="outline" className="w-full rounded-xl font-bold">
                                <Download className="w-4 h-4 mr-2" />Shablon yuklab olish (CSV)
                            </Button>
                        </div>
                    )}

                    {/* Step 2: Column Mapping */}
                    {step === 'mapping' && (
                        <div className="space-y-4">
                            <div className="bg-blue-50 p-3 rounded-xl text-sm text-blue-700">
                                <strong>{fileName}</strong> — {rows.length} ta qator topildi, {headers.length} ta ustun
                            </div>
                            <div className="space-y-3">
                                {productFields.map(field => (
                                    <div key={field.key} className="flex items-center gap-4">
                                        <label className="w-40 font-bold text-sm text-gray-700 dark:text-gray-300">
                                            {field.label} {field.required && <span className="text-red-500">*</span>}
                                        </label>
                                        <select
                                            value={mapping[field.key] || ''}
                                            onChange={(e) => setMapping(m => ({ ...m, [field.key]: e.target.value }))}
                                            className="flex-1 h-10 rounded-xl border border-gray-200 dark:border-slate-800 px-3 text-sm font-medium bg-white dark:bg-slate-950"
                                        >
                                            <option value="">— Tanlang —</option>
                                            {headers.map(h => <option key={h} value={h}>{h}</option>)}
                                        </select>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Step 3: Preview */}
                    {step === 'preview' && (
                        <div className="space-y-4">
                            <p className="text-sm text-gray-500 dark:text-gray-500">Birinchi 10 ta qator ko&apos;rsatilmoqda ({rows.length} ta jami)</p>
                            <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-slate-800">
                                <Table>
                                    <TableHeader><TableRow className="bg-gray-50 dark:bg-slate-950">
                                        {productFields.filter(f => mapping[f.key]).map(f => (
                                            <TableHead key={f.key} className="font-bold text-xs text-gray-500 dark:text-gray-500">{f.label}</TableHead>
                                        ))}
                                    </TableRow></TableHeader>
                                    <TableBody>
                                        {rows.slice(0, 10).map((row, i) => (
                                            <TableRow key={i}>
                                                {productFields.filter(f => mapping[f.key]).map(f => (
                                                    <TableCell key={f.key} className="text-sm">{row[mapping[f.key]] || '-'}</TableCell>
                                                ))}
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        </div>
                    )}

                    {/* Step 4: Done */}
                    {step === 'done' && (
                        <div className="text-center py-8 space-y-4">
                            <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto" />
                            <h3 className="text-xl font-black text-gray-900 dark:text-gray-50">Import yakunlandi!</h3>
                            <div className="flex justify-center gap-6">
                                <div className="bg-green-50 px-6 py-3 rounded-xl">
                                    <p className="text-2xl font-black text-green-600">{importedCount}</p>
                                    <p className="text-xs text-green-600 font-bold">Muvaffaqiyatli</p>
                                </div>
                                {errorCount > 0 && (
                                    <div className="bg-red-50 px-6 py-3 rounded-xl">
                                        <p className="text-2xl font-black text-red-600">{errorCount}</p>
                                        <p className="text-xs text-red-600 font-bold">Xatolik</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="p-5 border-t border-gray-100 dark:border-slate-800 flex justify-between">
                    <Button onClick={() => { if (step === 'mapping') setStep('upload'); else if (step === 'preview') setStep('mapping'); }}
                        variant="outline" className="rounded-xl font-bold" disabled={step === 'upload' || step === 'done'}>
                        Orqaga
                    </Button>
                    <div className="flex gap-2">
                        {step === 'mapping' && (
                            <Button onClick={() => setStep('preview')} disabled={!mapping['name'] || !mapping['price']}
                                className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl">
                                Ko&apos;rish →
                            </Button>
                        )}
                        {step === 'preview' && (
                            <Button onClick={handleImport} className="bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl">
                                <Upload className="w-4 h-4 mr-2" />{rows.length} ta mahsulot import qilish
                            </Button>
                        )}
                        {step === 'done' && (
                            <Button onClick={() => setOpen(false)} className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl">
                                Yopish
                            </Button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
