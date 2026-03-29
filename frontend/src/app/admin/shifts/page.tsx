"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    History, Clock, DollarSign, CreditCard, Banknote, Users, ShoppingCart,
    ArrowDownToLine, ChevronDown, ChevronUp, CalendarDays
} from "lucide-react";
import { useShiftStore, Shift } from "@/lib/store/shiftStore";
import { useTranslation } from "@/lib/i18n/store";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";

export default function ShiftHistoryPage() {
    const { t, language } = useTranslation();
    const { closedShifts, isActive, currentShift } = useShiftStore();
    const [search, setSearch] = useState("");
    const [dateFilter, setDateFilter] = useState("");
    const [expandedShift, setExpandedShift] = useState<string | null>(null);

    const filteredShifts = useMemo(() => {
        return closedShifts.filter(s => {
            const matchName = !search || s.cashierName.toLowerCase().includes(search.toLowerCase());
            const matchDate = !dateFilter || s.startTime.startsWith(dateFilter);
            return matchName && matchDate;
        });
    }, [closedShifts, search, dateFilter]);

    const totalRevenue = filteredShifts.reduce((s, sh) => s + sh.totalRevenue, 0);
    const totalTransactions = filteredShifts.reduce((s, sh) => s + sh.totalTransactions, 0);
    const totalCash = filteredShifts.reduce((s, sh) => s + sh.totalCashSales, 0);
    const totalCard = filteredShifts.reduce((s, sh) => s + sh.totalCardSales, 0);

    const fmt = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n).replace(/,/g, ' ');

    const formatTime = (iso: string) => {
        if (!iso) return '—';
        const d = new Date(iso);
        return d.toLocaleString(language === 'ru' ? 'ru-RU' : 'uz-UZ', {
            day: '2-digit', month: '2-digit', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        });
    };

    const getDuration = (start: string, end: string) => {
        const diff = new Date(end).getTime() - new Date(start).getTime();
        const h = Math.floor(diff / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        return `${h}${t("hour") || "s"} ${m}${t("min") || "m"}`;
    };

    const exportToExcel = () => {
        const data = filteredShifts.map(s => ({
            'Kassir': s.cashierName,
            'Boshlash': formatTime(s.startTime),
            'Tugash': formatTime(s.endTime),
            'Naqd': s.totalCashSales,
            'Karta': s.totalCardSales,
            'Jami': s.totalRevenue,
            'Tranzaksiyalar': s.totalTransactions,
        }));
        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Smenalar");
        const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
        saveAs(new Blob([buf]), `Shift_History_${new Date().toISOString().slice(0, 10)}.xlsx`);
    };

    const statCards = [
        { label: t("totalRevenue") || "Jami tushum", value: `${fmt(totalRevenue)} ${t("currency")}`, icon: DollarSign, color: 'blue' },
        { label: t("totalShifts") || "Jami smenalar", value: filteredShifts.length.toString(), icon: History, color: 'purple' },
        { label: t("totalTransactions") || "Tranzaksiyalar", value: totalTransactions.toString(), icon: ShoppingCart, color: 'green' },
        { label: t("cashVsCard") || "Naqd / Karta", value: `${fmt(totalCash)} / ${fmt(totalCard)}`, icon: CreditCard, color: 'orange' },
    ];

    const colorMap: Record<string, string> = {
        blue: 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
        purple: 'bg-purple-50 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400',
        green: 'bg-green-50 text-green-600 dark:bg-green-900/30 dark:text-green-400',
        orange: 'bg-orange-50 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400',
    };

    return (
        <div className="p-8 space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-black text-gray-800 dark:text-gray-100">{t("shiftHistory") || "Smenalar tarixi"}</h1>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-1">{t("shiftHistoryDesc") || "Barcha ochilgan va yopilgan smenalar tarixi."}</p>
                </div>
                <Button onClick={exportToExcel} variant="outline" className="rounded-xl font-bold">
                    <ArrowDownToLine className="w-4 h-4 mr-2" />Excel
                </Button>
            </div>

            {/* Current Active Shift */}
            {isActive && currentShift && (
                <div className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-2 border-green-200 dark:border-green-800 p-4 rounded-2xl flex items-center gap-4">
                    <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse" />
                    <div className="flex-1">
                        <p className="font-black text-green-700 dark:text-green-400">{t("activeShift") || "Faol smena"}</p>
                        <p className="text-sm text-green-600 dark:text-green-500">{currentShift.cashierName} — {formatTime(currentShift.startTime || '')}</p>
                    </div>
                    <Clock className="w-5 h-5 text-green-500" />
                </div>
            )}

            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {statCards.map(c => (
                    <Card key={c.label} className="rounded-2xl border-gray-100 dark:border-gray-800 shadow-sm">
                        <CardContent className="p-4 flex items-center gap-3">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${colorMap[c.color]}`}>
                                <c.icon className="w-5 h-5" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-gray-500 dark:text-gray-400">{c.label}</p>
                                <p className="text-lg font-black text-gray-900 dark:text-gray-100">{c.value}</p>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Filters */}
            <div className="flex gap-3">
                <Input placeholder={t("searchCashier") || "Kassir qidirish..."} value={search} onChange={e => setSearch(e.target.value)}
                    className="w-60 rounded-xl h-10 font-medium bg-white dark:bg-gray-800" />
                <Input type="date" value={dateFilter} onChange={e => setDateFilter(e.target.value)}
                    className="w-44 rounded-xl h-10 bg-white dark:bg-gray-800" />
            </div>

            {/* Shift List */}
            <div className="space-y-3">
                {filteredShifts.length === 0 && (
                    <Card className="rounded-2xl border-gray-100 dark:border-gray-800">
                        <CardContent className="p-12 text-center text-gray-400">
                            <History className="w-12 h-12 mx-auto mb-3 opacity-30" />
                            <p className="font-bold">{t("noClosedShiftsFound") || "Yopilgan smenalar topilmadi"}</p>
                        </CardContent>
                    </Card>
                )}
                {filteredShifts.map((shift: Shift) => (
                    <Card key={shift.id} className="rounded-2xl border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-md transition-shadow">
                        <CardHeader className="cursor-pointer p-4 pb-3" onClick={() => setExpandedShift(expandedShift === shift.id ? null : shift.id)}>
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                                        <Users className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                                    </div>
                                    <div>
                                        <CardTitle className="text-sm font-black text-gray-900 dark:text-gray-100">{shift.cashierName}</CardTitle>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1 mt-0.5">
                                            <CalendarDays className="w-3 h-3" />{formatTime(shift.startTime)} — {formatTime(shift.endTime)}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-4">
                                    <div className="text-right">
                                        <p className="font-black text-blue-600 dark:text-blue-400">{fmt(shift.totalRevenue)} {t("currency")}</p>
                                        <p className="text-xs text-gray-400">{shift.totalTransactions} {t("operationsCount") || "tranzaksiya"}</p>
                                    </div>
                                    {expandedShift === shift.id ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                                </div>
                            </div>
                        </CardHeader>
                        {expandedShift === shift.id && (
                            <CardContent className="pt-0 px-4 pb-4">
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-gray-50 dark:bg-gray-800/50 p-4 rounded-xl">
                                    <div><p className="text-xs text-gray-500 dark:text-gray-500 font-bold">Boshlang&apos;ich kassa</p><p className="font-black text-gray-900 dark:text-gray-100">{fmt(shift.initialCash)} {t("currency")}</p></div>
                                    <div><p className="text-xs text-gray-500 dark:text-gray-500 font-bold">Naqd savdo</p><p className="font-black text-green-600">{fmt(shift.totalCashSales)} {t("currency")}</p></div>
                                    <div><p className="text-xs text-gray-500 dark:text-gray-500 font-bold">Karta savdo</p><p className="font-black text-blue-600">{fmt(shift.totalCardSales)} {t("currency")}</p></div>
                                    <div><p className="text-xs text-gray-500 dark:text-gray-500 font-bold">Davomiylik</p><p className="font-black text-purple-600">{getDuration(shift.startTime, shift.endTime)}</p></div>
                                </div>
                            </CardContent>
                        )}
                    </Card>
                ))}
            </div>
        </div>
    );
}
