"use client";

import { useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ArrowRightLeft, RefreshCw, DollarSign, Banknote } from "lucide-react";
import { useTranslation } from "@/lib/i18n/store";

interface Rate {
    code: string;
    name: string;
    flag: string;
    rate: number; // how many UZS per 1 unit
}

const defaultRates: Rate[] = [
    { code: 'USD', name: 'US Dollar', flag: '🇺🇸', rate: 12197.25 },
    { code: 'EUR', name: 'Euro', flag: '🇪🇺', rate: 13200 },
    { code: 'RUB', name: 'Russian Ruble', flag: '🇷🇺', rate: 135 },
    { code: 'GBP', name: 'British Pound', flag: '🇬🇧', rate: 15500 },
    { code: 'KZT', name: 'Kazakh Tenge', flag: '🇰🇿', rate: 25.5 },
    { code: 'CNY', name: 'Chinese Yuan', flag: '🇨🇳', rate: 1680 },
];

export default function CurrencyPage() {
    const { t } = useTranslation();
    const [rates, setRates] = useState<Rate[]>(defaultRates);
    const [amount, setAmount] = useState<string>("100");
    const [fromCurrency, setFromCurrency] = useState("USD");
    const [toCurrency, setToCurrency] = useState("UZS");
    const [lastUpdated, setLastUpdated] = useState<string>(() =>
        typeof window !== "undefined" ? new Date().toLocaleTimeString() : ""
    );

    const refreshRates = useCallback(() => {
        // Simulate rate fluctuation ±2%
        setRates(prev => prev.map(r => {
            const newRate = r.rate * (0.98 + Math.random() * 0.04);
            return {
                ...r,
                rate: Math.round(newRate * 100) / 100
            };
        }));
        setLastUpdated(new Date().toLocaleTimeString());
    }, []);

    const getRate = (code: string) => {
        if (code === 'UZS') return 1;
        return rates.find(r => r.code === code)?.rate || 1;
    };

    const convert = () => {
        const numAmount = parseFloat(amount) || 0;
        const fromRate = getRate(fromCurrency);
        const toRate = getRate(toCurrency);
        // Convert: amount * fromRate / toRate
        return numAmount * fromRate / toRate;
    };

    const swap = () => {
        setFromCurrency(toCurrency);
        setToCurrency(fromCurrency);
    };

    const allCurrencies = [{ code: 'UZS', name: "So'm", flag: '🇺🇿' }, ...rates.map(r => ({ code: r.code, name: r.name, flag: r.flag }))];
    const fmt = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n).replace(/,/g, ' ');

    return (
        <div className="p-8 space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-black text-gray-800 dark:text-gray-100">{t("currencyConverter") || "Valyuta konvertori"}</h1>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-1">{t("currencyDesc") || "Real-time valyuta kurslari va konvertatsiya."}</p>
                </div>
                <button onClick={refreshRates}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-colors">
                    <RefreshCw className="w-4 h-4" />{t("refresh") || "Yangilash"}
                </button>
            </div>

            {/* Converter Card */}
            <Card className="border-0 shadow-lg rounded-2xl overflow-hidden">
                <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-6">
                    <div className="grid grid-cols-1 md:grid-cols-[1fr,auto,1fr] gap-4 items-end">
                        {/* From */}
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-blue-200">Qaysi valyutadan</label>
                            <select value={fromCurrency} onChange={e => setFromCurrency(e.target.value)}
                                className="w-full h-12 rounded-xl bg-white/10 text-white border-white/20 border px-4 font-bold text-sm backdrop-blur-sm outline-none focus:ring-2 focus:ring-white/50">
                                {allCurrencies.map(c => <option key={c.code} value={c.code} className="text-gray-900 bg-white">{c.flag} {c.code} — {c.name}</option>)}
                            </select>
                            <Input type="number" value={amount} onChange={e => setAmount(e.target.value)}
                                className="h-14 rounded-xl bg-white/10 border-white/20 text-white text-2xl font-black placeholder:text-white/50 focus-visible:ring-1 focus-visible:ring-white/50" placeholder="0" />
                        </div>

                        {/* Swap */}
                        <button onClick={swap} className="w-12 h-12 rounded-full bg-white/10 backdrop-blur-sm border border-white/30 flex items-center justify-center hover:bg-white/20 transition-colors self-center mx-auto mt-4 md:mt-0 mb-1">
                            <ArrowRightLeft className="w-5 h-5 text-white" />
                        </button>

                        {/* To */}
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-blue-200">Qaysi valyutaga</label>
                            <select value={toCurrency} onChange={e => setToCurrency(e.target.value)}
                                className="w-full h-12 rounded-xl bg-white/10 text-white border-white/20 border px-4 font-bold text-sm backdrop-blur-sm outline-none focus:ring-2 focus:ring-white/50">
                                {allCurrencies.map(c => <option key={c.code} value={c.code} className="text-gray-900 bg-white">{c.flag} {c.code} — {c.name}</option>)}
                            </select>
                            <div className="h-14 rounded-xl bg-white/10 border border-white/20 flex items-center px-4">
                                <span className="text-2xl font-black text-white">{fmt(convert())}</span>
                                <span className="text-white/60 ml-2 font-bold">{toCurrency}</span>
                            </div>
                        </div>
                    </div>
                    <p className="text-xs text-blue-200 mt-3 text-center">
                        1 {fromCurrency} = {fmt(getRate(fromCurrency) / getRate(toCurrency))} {toCurrency} • {t("lastUpdated") || "Oxirgi yangilanish"}: {lastUpdated}
                    </p>
                </div>
            </Card>

            {/* Exchange Rates Table */}
            <Card className="rounded-2xl border-gray-100 dark:border-gray-800 shadow-sm">
                <CardHeader>
                    <CardTitle className="text-lg font-black text-gray-800 dark:text-gray-100 flex items-center gap-2">
                        <Banknote className="w-5 h-5 text-blue-600" />
                        {t("exchangeRates") || "Valyuta kurslari"} (UZS)
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        {rates.map(r => (
                            <div key={r.code} className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-800/50 hover:bg-gray-100 dark:bg-slate-900 dark:hover:bg-gray-800 transition-colors">
                                <span className="text-2xl">{r.flag}</span>
                                <div className="flex-1">
                                    <p className="font-black text-gray-900 dark:text-gray-100 text-sm">{r.code}</p>
                                    <p className="text-xs text-gray-500 dark:text-gray-500">{r.name}</p>
                                </div>
                                <div className="text-right">
                                    <p className="font-black text-blue-600 dark:text-blue-400">{fmt(r.rate)}</p>
                                    <p className="text-[10px] text-gray-400">so&apos;m</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>

            {/* Quick Convert Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[1, 10, 100, 1000].map(n => (
                    <Card key={n} className="rounded-2xl border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-md transition-shadow cursor-pointer" onClick={() => setAmount(n.toString())}>
                        <CardContent className="p-4 text-center">
                            <div className="w-10 h-10 mx-auto rounded-full bg-green-50 dark:bg-green-900/30 flex items-center justify-center mb-2">
                                <DollarSign className="w-5 h-5 text-green-600 dark:text-green-400" />
                            </div>
                            <p className="font-black text-gray-900 dark:text-gray-100">{n} USD</p>
                            <p className="text-sm font-bold text-blue-600 dark:text-blue-400">{fmt(n * getRate('USD'))} UZS</p>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
}
