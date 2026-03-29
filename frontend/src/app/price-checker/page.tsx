"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Search, Package, ScanLine } from "lucide-react";
import { useProductsStore, type Product } from "@/lib/store/productsStore";

export default function PriceCheckerPage() {
    const [query, setQuery] = useState("");
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const { products } = useProductsStore();
    const inputRef = useRef<HTMLInputElement>(null);

    const fmt = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n).replace(/,/g, ' ');

    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    const findMatch = useCallback(
        (q: string) => {
            const t = q.trim().toLowerCase();
            if (t.length < 3) return null;
            return (
                products.find(
                    (p) => p.sku.toLowerCase() === t || p.name.toLowerCase().includes(t)
                ) ?? null
            );
        },
        [products]
    );

    const handleQueryChange = (raw: string) => {
        setQuery(raw);
        setSelectedProduct(findMatch(raw));
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            const match = findMatch(query);
            if (match) setSelectedProduct(match);
        }
        if (e.key === 'Escape') {
            setQuery('');
            setSelectedProduct(null);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex flex-col items-center justify-center p-8 relative overflow-hidden">
            {/* Background decorations */}
            <div className="absolute top-0 left-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl" />
            <div className="absolute bottom-0 right-0 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl" />

            {/* Header */}
            <div className="text-center mb-12 relative z-10">
                <div className="inline-flex items-center gap-3 bg-white/5 backdrop-blur-md px-6 py-3 rounded-2xl border border-white/10 mb-6">
                    <ScanLine className="w-6 h-6 text-blue-400" />
                    <span className="text-white/80 font-bold text-lg">Prays-Checker</span>
                </div>
                <h1 className="text-5xl font-black text-white mb-3">Narxni tekshirish</h1>
                <p className="text-white/40 text-lg">Shtrix-kodni skanerlang yoki mahsulot nomini kiriting</p>
            </div>

            {/* Search Bar */}
            <div className="relative w-full max-w-2xl z-10 mb-12">
                <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-6 h-6 text-white/30" />
                <input
                    ref={inputRef}
                    value={query}
                    onChange={(e) => handleQueryChange(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Shtrix-kod yoki mahsulot nomi..."
                    className="w-full h-16 pl-16 pr-6 bg-white/5 backdrop-blur-md border-2 border-white/10 rounded-2xl text-white text-xl font-medium placeholder:text-white/20 focus:outline-none focus:border-blue-500/50 focus:ring-4 focus:ring-blue-500/10 transition-all"
                    autoComplete="off"
                />
            </div>

            {/* Product Display */}
            {selectedProduct ? (
                <div className="w-full max-w-2xl z-10 animate-in fade-in slide-in-from-bottom-4 duration-300">
                    <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-8 shadow-2xl">
                        <div className="flex items-start gap-6">
                            <div className="w-32 h-32 bg-white/10 rounded-2xl flex items-center justify-center flex-shrink-0">
                                {selectedProduct.image ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={selectedProduct.image} alt={selectedProduct.name} className="w-28 h-28 object-contain rounded-xl" />
                                ) : (
                                    <Package className="w-12 h-12 text-white/20" />
                                )}
                            </div>
                            <div className="flex-1 min-w-0">
                                <span className="text-xs font-bold text-blue-400 bg-blue-500/10 px-3 py-1 rounded-lg uppercase tracking-wider">{selectedProduct.category}</span>
                                <h2 className="text-3xl font-black text-white mt-3 mb-4">{selectedProduct.name}</h2>
                                <div className="flex gap-4 text-sm">
                                    <span className="text-white/40 font-mono">{selectedProduct.sku}</span>
                                    <span className={`font-bold ${selectedProduct.stock > 10 ? 'text-green-400' : selectedProduct.stock > 0 ? 'text-yellow-400' : 'text-red-400'}`}>
                                        {selectedProduct.stock > 0 ? `✓ Mavjud (${selectedProduct.stock} dona)` : '✗ Tugagan'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Price Display */}
                        <div className="mt-8 bg-gradient-to-r from-blue-600/20 to-purple-600/20 rounded-2xl p-6 border border-white/5">
                            <p className="text-white/40 text-sm font-bold mb-1">NARXI</p>
                            <div className="flex items-baseline gap-2">
                                <span className="text-6xl font-black text-white">{fmt(selectedProduct.price)}</span>
                                <span className="text-2xl font-bold text-white/40">UZS</span>
                            </div>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="w-full max-w-2xl z-10 text-center">
                    <div className="bg-white/5 backdrop-blur-md border border-white/5 rounded-3xl p-12">
                        <ScanLine className="w-20 h-20 text-white/10 mx-auto mb-4" />
                        <p className="text-white/20 text-lg font-medium">Mahsulotni qidiring</p>
                    </div>
                </div>
            )}

            {/* Quick Results */}
            {query.length >= 2 && !selectedProduct && (
                <div className="w-full max-w-2xl z-10 mt-4">
                    <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl overflow-hidden">
                        {products.filter(p => p.name.toLowerCase().includes(query.toLowerCase()) || p.sku.toLowerCase().includes(query.toLowerCase())).slice(0, 5).map(p => (
                            <button key={p.id} onClick={() => { setSelectedProduct(p); setQuery(p.name); }}
                                className="w-full flex items-center gap-4 p-4 hover:bg-white/5 transition-colors text-left border-b border-white/5 last:border-0">
                                <Package className="w-5 h-5 text-white/20" />
                                <div className="flex-1 min-w-0">
                                    <p className="font-bold text-white truncate">{p.name}</p>
                                    <p className="text-xs text-white/30">{p.sku}</p>
                                </div>
                                <span className="font-black text-white">{fmt(p.price)} UZS</span>
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* Bottom hint */}
            <p className="fixed bottom-6 text-white/10 text-sm font-medium z-10">ESC — tozalash • ENTER — qidirish</p>
        </div>
    );
}
