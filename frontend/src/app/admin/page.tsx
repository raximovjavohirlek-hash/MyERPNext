"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { Banknote, ShoppingBag, TrendingUp, PackageMinus, UserCircle2, ArrowDownToLine, Search, Sparkles, CheckCircle2, AlertTriangle, Info, RefreshCw } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { useTranslation } from "@/lib/i18n/store";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { useOrdersStore } from "@/lib/store/ordersStore";
import { useProductsStore } from "@/lib/store/productsStore";
import { useShiftStore } from "@/lib/store/shiftStore";
import { useBranchStore } from "@/lib/store/branchStore";
import { api } from "@/lib/api";
import { isAxiosError } from "axios";
import type { AiInsightsPayload, AiInsightItem } from "@/lib/types/aiInsights";


export default function AdminDashboardPage() {
    const { t, language } = useTranslation();
    const router = useRouter();
    const { theme } = useTheme();
    const [mounted, setMounted] = useState(false);
    const [cashierSearch, setCashierSearch] = useState("");
    const [cashierDate, setCashierDate] = useState("");
    const [selectedBranchId, setSelectedBranchId] = useState<string>("all");
    const { orders } = useOrdersStore();
    const { products } = useProductsStore();
    const { closedShifts } = useShiftStore();
    const { branches } = useBranchStore();

    // AI Insights state
    const [aiInsights, setAiInsights] = useState<AiInsightsPayload | null>(null);
    const [aiLoading, setAiLoading] = useState(false);
    const [aiError, setAiError] = useState('');

    const fetchAiInsights = async () => {
        setAiLoading(true);
        setAiError('');
        try {
            const response = await api.get('/analytics/ai-insights');
            if (response.data.status === 'success') {
                setAiInsights(response.data.data as AiInsightsPayload);
            }
        } catch (err: unknown) {
            const msg = isAxiosError(err)
                ? (err.response?.data as { message?: string } | undefined)?.message
                : undefined;
            setAiError(msg || 'AI tahlilini olishda xatolik');
        } finally {
            setAiLoading(false);
        }
    };

    useEffect(() => {
        setMounted(true);
    }, []);

    if (!mounted) {
        return null;
    }

    const isDark = theme === 'dark';

    // Filter orders by selected branch
    const branchOrders = selectedBranchId === "all"
        ? orders
        : orders.filter(o => o.branchId === selectedBranchId);

    const completedOrders = branchOrders.filter(o => o.status === 'Completed');
    const totalRevenue = completedOrders.reduce((sum, order) => sum + order.total, 0);
    const totalOrdersCount = completedOrders.length;
    const averageValue = totalOrdersCount > 0 ? totalRevenue / totalOrdersCount : 0;

    // Low stock count based on selected branch
    const lowStockCount = products.filter(p => {
        const currentStock = selectedBranchId === "all"
            ? p.stock
            : (p.branchStock?.[selectedBranchId] ?? p.stock);
        return currentStock <= 20;
    }).length;

    // Calculate Cashier Operations from completed orders with filters
    const filteredForCashierData = completedOrders.filter(o => {
        let matchDate = true;
        let matchName = true;
        if (cashierDate) {
            matchDate = o.date.startsWith(cashierDate);
        }
        if (cashierSearch) {
            const cName = o.cashierName || t("superAdmin");
            matchName = cName.toLowerCase().includes(cashierSearch.toLowerCase());
        }
        return matchDate && matchName;
    });

    const cashierData = filteredForCashierData.reduce((acc, order) => {
        const name = order.cashierName || t("superAdmin");
        if (!acc[name]) {
            acc[name] = { name, transactions: 0, revenue: 0 };
        }
        acc[name].transactions += 1;
        acc[name].revenue += order.total;
        return acc;
    }, {} as Record<string, { name: string, transactions: number, revenue: number }>);

    const cashierStats = Object.values(cashierData).sort((a, b) => b.revenue - a.revenue);

    const handleExportCashierReport = () => {
        const exportData = cashierStats.map(stat => ({
            "Cashier Name": stat.name,
            "Total Transactions": stat.transactions,
            "Total Revenue (UZS)": stat.revenue
        }));

        const worksheet = XLSX.utils.json_to_sheet(exportData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Cashier_Report");

        const excelBuffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
        const data = new Blob([excelBuffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8" });
        saveAs(data, `Cashier_Report_${cashierDate || "All_Time"}.xlsx`);
    };

    const formatMetrics = (val: number) =>
        new Intl.NumberFormat(language === 'ru' ? 'ru-RU' : 'uz-UZ', { notation: "compact", maximumFractionDigits: 1 }).format(val);

    // Dynamic Sales Chart (Last 7 Days)
    const last7Days = Array.from({ length: 7 }).map((_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (6 - i));
        return {
            dateStr: d.toISOString().split('T')[0],
            name: new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(d),
            total: 0
        };
    });

    completedOrders.forEach(order => {
        if (!order.date) return;
        const orderDateStr = order.date.split('T')[0];
        const dayMatch = last7Days.find(d => d.dateStr === orderDateStr);
        if (dayMatch) {
            dayMatch.total += order.total;
        }
    });
    const salesData = last7Days.map(d => ({ name: d.name, total: d.total }));

    // Dynamic Category Distribution
    const catSales: Record<string, number> = {};
    completedOrders.forEach(order => {
        order.items.forEach(item => {
            const cat = t(item.category) || item.category;
            catSales[cat] = (catSales[cat] || 0) + (item.price * item.quantity);
        });
    });

    // Sort and get top 5 categories
    const categoryData = Object.entries(catSales)
        .map(([name, sales]) => ({ name, sales }))
        .sort((a, b) => b.sales - a.sales)
        .slice(0, 5);

    // Guarantee fallback if empty
    if (categoryData.length === 0) {
        categoryData.push({ name: t("noProductsFound"), sales: 0 });
    }

    // Branch Comparison Data (Only for "all" branches view)
    const branchComparisonData = branches.map(branch => {
        const branchRevenue = orders
            .filter(o => o.branchId === branch.id && o.status === 'Completed')
            .reduce((sum, o) => sum + o.total, 0);
        return { name: branch.name, revenue: branchRevenue };
    }).sort((a, b) => b.revenue - a.revenue);

    return (
        <div className="p-8 space-y-8 pb-20">

            {/* Branch Filter */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t("analyticsDashboard") || "Analytics Dashboard"}</h1>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{t("analyticsDesc") || "Overview of store performance metrics"}</p>
                </div>
                <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{t("targetBranch") || "Target Branch:"}</span>
                    <select
                        className="h-10 px-4 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold shadow-sm outline-none focus:border-blue-500"
                        value={selectedBranchId}
                        onChange={(e) => setSelectedBranchId(e.target.value)}
                    >
                        <option value="all">🌐 {t("allBranches") || "All Branches (Overview)"}</option>
                        {branches.map(b => (
                            <option key={b.id} value={b.id}>🏢 {b.name}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <Card className="rounded-2xl border-gray-100 dark:border-gray-800 shadow-sm bg-white dark:bg-gray-900">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-bold text-gray-500 dark:text-gray-400">{t("totalRevenue")}</CardTitle>
                        <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center">
                            <Banknote className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-black text-gray-800 dark:text-gray-100 tracking-tight">
                            {formatMetrics(totalRevenue)} <span className="text-xl text-gray-400 dark:text-gray-500">{t("currency")}</span>
                        </div>
                        <p className="text-xs text-green-600 dark:text-green-400 font-bold mt-2 flex items-center">
                            <TrendingUp className="w-3 h-3 mr-1" /> {/* dynamic metric trend can be added here */} {t("fromLastMonth")}
                        </p>
                    </CardContent>
                </Card>

                <Card className="rounded-2xl border-gray-100 dark:border-gray-800 shadow-sm bg-white dark:bg-gray-900">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-bold text-gray-500 dark:text-gray-400">{t("totalOrders")}</CardTitle>
                        <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center">
                            <ShoppingBag className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-black text-gray-800 dark:text-gray-100 tracking-tight">+{totalOrdersCount}</div>
                        <p className="text-xs text-green-600 dark:text-green-400 font-bold mt-2 flex items-center">
                            <TrendingUp className="w-3 h-3 mr-1" /> {/* dynamic metric trend */} {t("fromLastMonth")}
                        </p>
                    </CardContent>
                </Card>

                <Card className="rounded-2xl border-gray-100 dark:border-gray-800 shadow-sm bg-white dark:bg-gray-900">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-bold text-gray-500 dark:text-gray-400">{t("averageValue")}</CardTitle>
                        <div className="w-10 h-10 rounded-full bg-purple-50 dark:bg-purple-900/30 flex items-center justify-center">
                            <TrendingUp className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-black text-gray-800 dark:text-gray-100 tracking-tight">
                            {formatMetrics(averageValue)} <span className="text-xl text-gray-400 dark:text-gray-500">{t("currency")}</span>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 font-bold mt-2">
                            {t("stablePerformance")}
                        </p>
                    </CardContent>
                </Card>

                <Card className="rounded-2xl border-red-50 dark:border-red-900/30 shadow-sm border-2 relative overflow-hidden bg-white dark:bg-gray-900">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-red-500 rounded-bl-[100px] opacity-10 dark:opacity-20"></div>
                    <CardHeader className="flex flex-row items-center justify-between pb-2 relative">
                        <CardTitle className="text-sm font-bold text-gray-500 dark:text-gray-400">{t("lowStockItems")}</CardTitle>
                        <div className="w-10 h-10 rounded-full bg-red-50 dark:bg-red-900/30 flex items-center justify-center">
                            <PackageMinus className="w-5 h-5 text-red-600 dark:text-red-400" />
                        </div>
                    </CardHeader>
                    <CardContent className="relative">
                        <div className="text-3xl font-black text-red-600 dark:text-red-400 tracking-tight">{lowStockCount}</div>
                        <p
                            className="text-xs font-bold text-red-500 dark:text-red-400 mt-2 hover:underline cursor-pointer"
                            onClick={() => router.push('/admin/products')}
                        >
                            {t("reviewReorderTargets")} →
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Main Revenue Chart */}
                <Card className="col-span-2 rounded-2xl border-gray-100 dark:border-gray-800 shadow-sm bg-white dark:bg-gray-900">
                    <CardHeader>
                        <CardTitle className="text-xl font-bold text-gray-800 dark:text-gray-100">{t("revenueOverview")}</CardTitle>
                        <CardDescription className="text-gray-500 dark:text-gray-400 font-medium">{t("weeklyComparison")}</CardDescription>
                    </CardHeader>
                    <CardContent className="h-[350px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={salesData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#2563eb" stopOpacity={isDark ? 0.5 : 0.3} />
                                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? "#334155" : "#f1f5f9"} />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: isDark ? '#94a3b8' : '#64748b', fontSize: 12, fontWeight: 600 }} dy={10} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fill: isDark ? '#94a3b8' : '#64748b', fontSize: 12, fontWeight: 600 }} tickFormatter={(val) => `${val / 1000000}M`} />
                                <RechartsTooltip
                                    cursor={{ stroke: isDark ? '#475569' : '#cbd5e1', strokeWidth: 2, strokeDasharray: '4 4' }}
                                    contentStyle={{ backgroundColor: isDark ? '#1e293b' : '#ffffff', color: isDark ? '#f8fafc' : '#0f172a', borderRadius: '12px', border: isDark ? '1px solid #334155' : 'none', boxShadow: '0 4px 20px -5px rgba(0,0,0,0.1)', fontWeight: 'bold' }}
                                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                    formatter={(value: any) => [`${(Number(value) / 1000000).toFixed(1)}${t("million")} ${t("currency")}`, t("revenueOverview")]}
                                />
                                <Area type="monotone" dataKey="total" stroke="#2563eb" strokeWidth={3} fillOpacity={1} fill="url(#colorTotal)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>

                {/* Categories Bar Chart */}
                <Card className="rounded-2xl border-gray-100 dark:border-gray-800 shadow-sm bg-white dark:bg-gray-900">
                    <CardHeader>
                        <CardTitle className="text-xl font-bold text-gray-800 dark:text-gray-100">{t("topCategories")}</CardTitle>
                        <CardDescription className="text-gray-500 dark:text-gray-400 font-medium">{t("salesBreakdown")}</CardDescription>
                    </CardHeader>
                    <CardContent className="h-[350px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={categoryData} layout="vertical" margin={{ top: 0, right: 0, left: 10, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={isDark ? "#334155" : "#f1f5f9"} />
                                <XAxis type="number" hide />
                                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fill: isDark ? '#cbd5e1' : '#475569', fontSize: 13, fontWeight: 700 }} width={80} />
                                <RechartsTooltip
                                    cursor={{ fill: isDark ? '#334155' : '#f8fafc' }}
                                    contentStyle={{ backgroundColor: isDark ? '#1e293b' : '#ffffff', color: isDark ? '#f8fafc' : '#0f172a', borderRadius: '12px', border: isDark ? '1px solid #334155' : 'none', boxShadow: '0 4px 20px -5px rgba(0,0,0,0.1)', fontWeight: 'bold' }}
                                    formatter={(value: number | undefined) => [`${new Intl.NumberFormat('en-US').format(value ?? 0)} ${t("currency") || "UZS"}`, t("salesRevenue") || 'Savdo']}
                                />
                                <Bar dataKey="sales" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={24} />
                            </BarChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>

                {/* Branch Comparison Chart - only shown when "All Branches" is selected */}
                {selectedBranchId === "all" && branchComparisonData.length > 0 && (
                    <Card className="col-span-1 lg:col-span-3 rounded-2xl border-gray-100 dark:border-gray-800 shadow-sm bg-white dark:bg-gray-900 mt-2">
                        <CardHeader>
                            <CardTitle className="text-xl font-bold text-gray-800 dark:text-gray-100">{t("branchComparison") || "Branch Comparison"}</CardTitle>
                            <CardDescription className="text-gray-500 dark:text-gray-400 font-medium">{t("branchCompDesc") || "Revenue contribution by location"}</CardDescription>
                        </CardHeader>
                        <CardContent className="h-[300px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={branchComparisonData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? "#334155" : "#f1f5f9"} />
                                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: isDark ? '#94a3b8' : '#64748b', fontSize: 12, fontWeight: 600 }} dy={10} />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fill: isDark ? '#94a3b8' : '#64748b', fontSize: 12, fontWeight: 600 }} tickFormatter={(val) => `${val / 1000000}M`} />
                                    <RechartsTooltip
                                        cursor={{ fill: isDark ? '#334155' : '#f8fafc' }}
                                        contentStyle={{ backgroundColor: isDark ? '#1e293b' : '#ffffff', color: isDark ? '#f8fafc' : '#0f172a', borderRadius: '12px', border: isDark ? '1px solid #334155' : 'none', boxShadow: '0 4px 20px -5px rgba(0,0,0,0.1)', fontWeight: 'bold' }}
                                        formatter={(value: number | undefined) => [`${new Intl.NumberFormat('en-US').format(value ?? 0)} ${t("currency") || "UZS"}`, t("revenue") || "Revenue"]}
                                    />
                                    <Bar dataKey="revenue" fill="#10b981" radius={[4, 4, 0, 0]} barSize={40} />
                                </BarChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>
                )}
            </div>

            {/* Cashier Operations Table */}
            <Card className="rounded-2xl border-gray-100 dark:border-gray-800 shadow-sm bg-white dark:bg-gray-900 mt-6">
                <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <CardTitle className="text-xl font-bold text-gray-800 dark:text-gray-100 flex items-center gap-2">
                            <UserCircle2 className="w-6 h-6 text-blue-500" />
                            {t("cashierOperations")}
                        </CardTitle>
                        <CardDescription className="text-gray-500 dark:text-gray-400 font-medium mt-1">
                            {t("viewTransactionHistory")}
                        </CardDescription>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3">
                        <div className="relative w-full sm:w-48">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                            <Input
                                placeholder={t("cashier")}
                                className="pl-9 h-10 bg-gray-50 dark:bg-gray-800/50 border-gray-200 dark:border-gray-700 rounded-xl"
                                value={cashierSearch}
                                onChange={(e) => setCashierSearch(e.target.value)}
                            />
                        </div>
                        <Input
                            type="date"
                            className="h-10 w-full sm:w-40 bg-gray-50 dark:bg-gray-800/50 border-gray-200 dark:border-gray-700 rounded-xl"
                            value={cashierDate}
                            onChange={(e) => setCashierDate(e.target.value)}
                        />
                        <Button onClick={handleExportCashierReport} variant="outline" className="h-10 rounded-xl bg-white dark:bg-gray-900 font-bold border-gray-200 dark:border-gray-700">
                            <ArrowDownToLine className="w-4 h-4 mr-2" />
                            {t("exportReports")}
                        </Button>
                    </div>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-gray-50 dark:bg-gray-800/80 hover:bg-gray-50 dark:bg-slate-950 dark:hover:bg-gray-800/80 border-b dark:border-gray-800">
                                <TableHead className="font-bold text-gray-500 dark:text-gray-400">{t("cashier")}</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-400 text-center">{t("operationsCount")}</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-400 text-right">{t("collectedRevenue")}</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {cashierStats.length > 0 ? (
                                cashierStats.map((cashier, idx) => (
                                    <TableRow key={idx} className="hover:bg-blue-50/30 dark:hover:bg-blue-900/20 transition-colors border-b dark:border-gray-800">
                                        <TableCell className="font-bold text-gray-900 dark:text-gray-100">
                                            {cashier.name}
                                        </TableCell>
                                        <TableCell className="text-center font-bold text-gray-600 dark:text-gray-400">
                                            {cashier.transactions}
                                        </TableCell>
                                        <TableCell className="text-right font-black text-blue-600 dark:text-blue-400">
                                            {new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(cashier.revenue).replace(/,/g, ' ')} {t("currency")}
                                        </TableCell>
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={3} className="h-32 text-center text-gray-400 font-medium border-b-0">
                                        {t("noOrdersFound")}
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            {/* AI Insights Card */}
            <Card className="rounded-2xl border-0 shadow-sm bg-gradient-to-br from-violet-950 via-indigo-950 to-blue-950 text-white mt-6 overflow-hidden relative">
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2" />
                <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2" />
                <CardHeader className="flex flex-row items-center justify-between pb-2 relative">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center">
                            <Sparkles className="w-5 h-5 text-violet-300" />
                        </div>
                        <div>
                            <CardTitle className="text-white text-xl font-black">🤖 AI Tavsiyalar</CardTitle>
                            <CardDescription className="text-violet-300 font-medium">AI — savdo tahlili</CardDescription>
                        </div>
                    </div>
                    <Button
                        onClick={fetchAiInsights}
                        disabled={aiLoading}
                        variant="outline"
                        className="rounded-xl bg-white/10 border-white/20 text-white hover:bg-white/20 font-bold text-sm"
                    >
                        {aiLoading
                            ? <><RefreshCw className="w-4 h-4 mr-2 animate-spin" />Tahlil qilinmoqda...</>
                            : <><Sparkles className="w-4 h-4 mr-2" />AI Tahlil</>}
                    </Button>
                </CardHeader>
                <CardContent className="relative">
                    {!aiInsights && !aiLoading && !aiError && (
                        <div className="text-center py-8">
                            <p className="text-violet-300 font-medium text-sm">&quot;AI Tahlil&quot; tugmasini bosib so&apos;nggi 30 kunlik savdo statistikasini tahlil qiling.</p>
                            <p className="text-white/40 text-xs mt-1">AI savdo trendlari, xatarlar va tavsiyalar beradi.</p>
                        </div>
                    )}
                    {aiError && (
                        <div className="bg-red-500/20 border border-red-400/30 rounded-xl p-4 text-red-200 text-sm font-medium">
                            ❌ {aiError}
                        </div>
                    )}
                    {aiInsights && (
                        <div className="space-y-4">
                            {/* Summary */}
                            {aiInsights.summary && (
                                <div className="bg-white/10 rounded-xl p-4">
                                    <p className="text-white/90 text-sm font-medium leading-relaxed">{aiInsights.summary}</p>
                                    {!aiInsights.ai_powered && (
                                        <p className="text-violet-300 text-xs mt-2">💡 To&apos;liq AI tavsiyalar uchun GEMINI_API_KEY ni .env ga qo&apos;shing</p>
                                    )}
                                </div>
                            )}

                            {/* Insights */}
                            {aiInsights.insights && aiInsights.insights.length > 0 && (
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                    {aiInsights.insights.map((insight: AiInsightItem, i: number) => (
                                        <div key={i} className={`rounded-xl p-4 border ${
                                            insight.type === 'success' ? 'bg-green-500/15 border-green-400/30' :
                                            insight.type === 'warning' ? 'bg-amber-500/15 border-amber-400/30' :
                                            'bg-blue-500/15 border-blue-400/30'
                                        }`}>
                                            <div className="flex items-center gap-2 mb-1">
                                                {insight.type === 'success' && <CheckCircle2 className="w-4 h-4 text-green-400" />}
                                                {insight.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-400" />}
                                                {insight.type === 'info' && <Info className="w-4 h-4 text-blue-400" />}
                                                <p className="font-bold text-sm text-white">{insight.title}</p>
                                            </div>
                                            <p className="text-white/70 text-xs">{insight.text}</p>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Recommendations */}
                            {aiInsights.recommendations && aiInsights.recommendations.length > 0 && (
                                <div className="bg-white/5 rounded-xl p-4">
                                    <p className="text-violet-300 text-xs font-bold mb-2 uppercase tracking-wider">💡 Tavsiyalar</p>
                                    <ul className="space-y-1">
                                        {aiInsights.recommendations.map((rec: string, i: number) => (
                                            <li key={i} className="flex items-start gap-2 text-white/80 text-sm">
                                                <span className="text-violet-400 mt-0.5">→</span>
                                                <span>{rec}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    )}
                </CardContent>
            </Card>

        </div>
    );
}
