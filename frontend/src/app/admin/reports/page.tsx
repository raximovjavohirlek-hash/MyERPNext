"use client";

import { useState, useMemo, Fragment } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarChart3, TrendingUp, Package, Brain, AlertTriangle, ArrowUpRight, ArrowDownRight, Minus, RefreshCw, Sparkles } from "lucide-react";
import { useProductsStore } from "@/lib/store/productsStore";
import { useOrdersStore } from "@/lib/store/ordersStore";
import { useTranslation } from "@/lib/i18n/store";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { isAxiosError } from "axios";

interface AiForecastEntry {
    forecast: number;
    reason: string;
    trend: "up" | "down" | "stable";
}

type ABCClass = 'A' | 'B' | 'C';
type XYZClass = 'X' | 'Y' | 'Z';

interface ProductAnalysis {
    id: string;
    name: string;
    totalRevenue: number;
    totalQty: number;
    avgMonthlyQty: number;
    revenuePercent: number;
    cumulativePercent: number;
    abcClass: ABCClass;
    xyzClass: XYZClass;
    demandVariation: number;
    stock: number;
    daysOfSupply: number;
    forecastNextMonth: number;
    reorderSuggested: boolean;
    aiForecast?: {
        forecast: number;
        reason: string;
        trend: 'up' | 'down' | 'stable';
    };
}

const abcColors: Record<ABCClass, string> = {
    A: 'bg-emerald-100 text-emerald-700',
    B: 'bg-blue-100 text-blue-700',
    C: 'bg-gray-100 dark:bg-slate-900 text-gray-600 dark:text-gray-400',
};

const xyzColors: Record<XYZClass, string> = {
    X: 'bg-green-100 text-green-700',
    Y: 'bg-yellow-100 text-yellow-700',
    Z: 'bg-red-100 text-red-700',
};

export default function AdminReportsPage() {
    const { products } = useProductsStore();
    const { orders } = useOrdersStore();
    const { t } = useTranslation();
    const [activeTab, setActiveTab] = useState("abc");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");

    const [aiForecastData, setAiForecastData] = useState<Record<string, AiForecastEntry>>({});
    const [loadingAi, setLoadingAi] = useState(false);

    const fetchAiForecast = async () => {
        setLoadingAi(true);
        try {
            const res = await api.get('/analytics/ai-forecast');
            if (res.data.status === 'success') {
                setAiForecastData((res.data.forecasts ?? {}) as Record<string, AiForecastEntry>);
            }
        } catch (error: unknown) {
            if (!isAxiosError(error)) console.error("AI forecast error:", error);
            // Agar 401 bo'lsa, foydalanuvchini login sahifasiga yo'naltirish tavsiya etiladi
        } finally {
            setLoadingAi(false);
        }
    };

    const fmt = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(Math.round(n));

    // Build product analysis data
    const analysis: ProductAnalysis[] = useMemo(() => {
        // Calculate revenue per product from orders
        const revenueMap: Record<string, { totalRevenue: number; totalQty: number; monthlySales: number[] }> = {};

        products.forEach(p => {
            revenueMap[p.id] = { totalRevenue: 0, totalQty: 0, monthlySales: [0, 0, 0] };
        });

        orders.forEach(order => {
            if (order.status === 'Refunded') return;

            if (startDate || endDate) {
                const orderDate = new Date(order.date);
                if (startDate) {
                    const fromTime = new Date(startDate).getTime();
                    if (orderDate.getTime() < fromTime) return;
                }
                if (endDate) {
                    const toTime = new Date(endDate);
                    toTime.setHours(23, 59, 59, 999);
                    if (orderDate.getTime() > toTime.getTime()) return;
                }
            }

            order.items.forEach(item => {
                if (revenueMap[item.id]) {
                    revenueMap[item.id].totalRevenue += item.price * item.quantity;
                    revenueMap[item.id].totalQty += item.quantity;
                }
            });
        });

        // Calculate real per-month sales for last 3 months (for XYZ coefficient of variation)
        const now = new Date();
        const last3Months = [0, 1, 2].map(i => {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        }); // e.g. ['2026-03', '2026-02', '2026-01']

        // Build per-product per-month qty map
        const monthlyQtyMap: Record<string, Record<string, number>> = {};
        products.forEach(p => {
            monthlyQtyMap[p.id] = { [last3Months[0]]: 0, [last3Months[1]]: 0, [last3Months[2]]: 0 };
        });

        orders.forEach(order => {
            if (order.status === 'Refunded') return;
            if (!order.date) return;
            const orderMonth = order.date.slice(0, 7); // 'YYYY-MM'
            if (!last3Months.includes(orderMonth)) return;
            order.items.forEach(item => {
                if (monthlyQtyMap[item.id]) {
                    monthlyQtyMap[item.id][orderMonth] = (monthlyQtyMap[item.id][orderMonth] || 0) + item.quantity;
                }
            });
        });

        products.forEach(p => {
            const data = revenueMap[p.id];
            if (data) {
                data.monthlySales = [
                    monthlyQtyMap[p.id]?.[last3Months[0]] ?? 0,
                    monthlyQtyMap[p.id]?.[last3Months[1]] ?? 0,
                    monthlyQtyMap[p.id]?.[last3Months[2]] ?? 0,
                ];
            }
        });


        const totalRevenue = Object.values(revenueMap).reduce((s, d) => s + d.totalRevenue, 0) || 1;

        // Sort by revenue descending for ABC
        const sorted = products
            .map(p => {
                const data = revenueMap[p.id] || { totalRevenue: 0, totalQty: 0, monthlySales: [0, 0, 0] };
                return { product: p, ...data };
            })
            .sort((a, b) => b.totalRevenue - a.totalRevenue);

        let cumulativePercent = 0;

        return sorted.map(item => {
            const revPercent = (item.totalRevenue / totalRevenue) * 100;
            cumulativePercent += revPercent;

            // ABC classification
            let abcClass: ABCClass = 'C';
            if (cumulativePercent <= 80) abcClass = 'A';
            else if (cumulativePercent <= 95) abcClass = 'B';

            // XYZ classification based on coefficient of variation
            const ms = item.monthlySales;
            const avgM = ms.reduce((s, v) => s + v, 0) / ms.length;
            const variance = ms.reduce((s, v) => s + Math.pow(v - avgM, 2), 0) / ms.length;
            const stdDev = Math.sqrt(variance);
            const cv = avgM > 0 ? (stdDev / avgM) * 100 : 100;

            let xyzClass: XYZClass = 'Z';
            if (cv <= 20) xyzClass = 'X';
            else if (cv <= 50) xyzClass = 'Y';

            // Simple moving average forecast
            const forecastNextMonth = Math.round(avgM * 1.05); // 5% growth assumed
            const avgDailySales = avgM / 30;
            const daysOfSupply = avgDailySales > 0 ? Math.round(item.product.stock / avgDailySales) : 999;
            const reorderSuggested = daysOfSupply < 14;

            const aiData = aiForecastData[item.product.id];

            return {
                id: item.product.id,
                name: item.product.name,
                totalRevenue: item.totalRevenue,
                totalQty: item.totalQty,
                avgMonthlyQty: Math.round(avgM),
                revenuePercent: revPercent,
                cumulativePercent,
                abcClass,
                xyzClass,
                demandVariation: Math.round(cv),
                stock: item.product.stock,
                daysOfSupply,
                forecastNextMonth: aiData ? aiData.forecast : forecastNextMonth,
                reorderSuggested,
                aiForecast: aiData
            };
        });
    }, [products, orders, startDate, endDate, aiForecastData]);

    const aCount = analysis.filter(a => a.abcClass === 'A').length;
    const bCount = analysis.filter(a => a.abcClass === 'B').length;
    const cCount = analysis.filter(a => a.abcClass === 'C').length;
    const reorderCount = analysis.filter(a => a.reorderSuggested).length;
    const totalRev = analysis.reduce((s, a) => s + a.totalRevenue, 0);

    return (
        <div className="p-8 space-y-6 max-w-7xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-black text-gray-800 dark:text-gray-100 tracking-tight">{t("reportsTitle") || "Hisobotlar & Tahlil"}</h1>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-500 mt-1">{t("reportsDesc") || "ABC/XYZ tahlil, mahsulot samaradorligi va AI prognoz."}</p>
                </div>

                <div className="flex items-center gap-3 bg-white dark:bg-gray-900 p-2 rounded-xl border border-gray-100 dark:border-slate-800 shadow-sm shrink-0 overflow-x-auto">
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-gray-500 ml-2 whitespace-nowrap">{t("fromDate") || "Dan:"}</span>
                        <input
                            type="date"
                            value={startDate}
                            onChange={e => setStartDate(e.target.value)}
                            className="text-sm bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-700 dark:text-gray-300"
                        />
                    </div>
                    <div className="w-px h-6 bg-gray-200 dark:bg-slate-800 hidden sm:block"></div>
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-gray-500 whitespace-nowrap">{t("toDate") || "Gacha:"}</span>
                        <input
                            type="date"
                            value={endDate}
                            onChange={e => setEndDate(e.target.value)}
                            className="text-sm bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-700 dark:text-gray-300 mr-2"
                        />
                    </div>
                </div>
            </div>

            {/* Summary Stats */}
            <div className="grid grid-cols-5 gap-4">
                <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-4 flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center"><span className="text-lg font-black text-emerald-700">A</span></div><div><p className="text-xs text-gray-500 dark:text-gray-500">A sinf (80% tushum)</p><p className="text-xl font-black text-emerald-600">{aCount}</p></div></CardContent></Card>
                <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-4 flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center"><span className="text-lg font-black text-blue-700">B</span></div><div><p className="text-xs text-gray-500 dark:text-gray-500">B sinf (15% tushum)</p><p className="text-xl font-black text-blue-600">{bCount}</p></div></CardContent></Card>
                <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-4 flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-gray-200 dark:bg-slate-800 flex items-center justify-center"><span className="text-lg font-black text-gray-600 dark:text-gray-400">C</span></div><div><p className="text-xs text-gray-500 dark:text-gray-500">C sinf (5% tushum)</p><p className="text-xl font-black text-gray-600 dark:text-gray-400">{cCount}</p></div></CardContent></Card>
                <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-4 flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center"><BarChart3 className="w-5 h-5 text-purple-600" /></div><div><p className="text-xs text-gray-500 dark:text-gray-500">Umumiy tushum</p><p className="text-xl font-black text-purple-600">{fmt(totalRev)}</p></div></CardContent></Card>
                <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-4 flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center"><AlertTriangle className="w-5 h-5 text-red-600" /></div><div><p className="text-xs text-gray-500 dark:text-gray-500">Buyurtma kerak</p><p className="text-xl font-black text-red-600">{reorderCount}</p></div></CardContent></Card>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
                <TabsList className="bg-gray-100 dark:bg-gray-800 rounded-xl p-1">
                    <TabsTrigger value="abc" className="rounded-lg font-bold data-[state=active]:bg-white dark:bg-slate-950 data-[state=active]:shadow-sm">ABC Tahlil</TabsTrigger>
                    <TabsTrigger value="xyz" className="rounded-lg font-bold data-[state=active]:bg-white dark:bg-slate-950 data-[state=active]:shadow-sm">XYZ Tahlil</TabsTrigger>
                    <TabsTrigger value="matrix" className="rounded-lg font-bold data-[state=active]:bg-white dark:bg-slate-950 data-[state=active]:shadow-sm">ABC-XYZ Matritsa</TabsTrigger>
                    <TabsTrigger value="forecast" className="rounded-lg font-bold data-[state=active]:bg-white dark:bg-slate-950 data-[state=active]:shadow-sm"><Brain className="w-4 h-4 mr-1.5" />AI Prognoz</TabsTrigger>
                </TabsList>

                {/* ABC Analysis Tab */}
                <TabsContent value="abc">
                    <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
                        <div className="p-4 border-b border-gray-100 dark:border-slate-800 bg-gray-50 dark:bg-slate-950/50">
                            <h3 className="font-bold text-gray-700 dark:text-gray-300">ABC Tahlil — Tushum bo&apos;yicha klassifikatsiya</h3>
                            <p className="text-xs text-gray-400 mt-0.5">A = 80% tushum, B = 15% tushum, C = 5% tushum</p>
                        </div>
                        <Table>
                            <TableHeader><TableRow className="bg-gray-50 dark:bg-slate-950 hover:bg-gray-50 dark:bg-slate-950 border-b">
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 w-[60px]">Sinf</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500">Mahsulot</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-right">Tushum</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-right">%</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-right">Kumulyativ %</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-right">Sotilgan</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-right">Qoldiq</TableHead>
                            </TableRow></TableHeader>
                            <TableBody>
                                {analysis.map(a => (
                                    <TableRow key={a.id} className="hover:bg-blue-50/30 transition-colors border-b">
                                        <TableCell><span className={`px-2.5 py-1 rounded-md text-xs font-black ${abcColors[a.abcClass]}`}>{a.abcClass}</span></TableCell>
                                        <TableCell className="font-bold text-gray-900 dark:text-gray-50">{a.name}</TableCell>
                                        <TableCell className="text-right font-bold">{fmt(a.totalRevenue)}</TableCell>
                                        <TableCell className="text-right text-gray-500 dark:text-gray-500 font-medium">{a.revenuePercent.toFixed(1)}%</TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <div className="w-16 bg-gray-100 dark:bg-slate-900 rounded-full h-1.5"><div className="bg-blue-500 rounded-full h-1.5" style={{ width: `${Math.min(100, a.cumulativePercent)}%` }} /></div>
                                                <span className="text-xs text-gray-400 w-12 text-right">{a.cumulativePercent.toFixed(1)}%</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-right font-bold text-gray-600 dark:text-gray-400">{a.totalQty}</TableCell>
                                        <TableCell className="text-right"><span className={`font-bold ${a.stock < 20 ? 'text-red-600' : 'text-gray-600 dark:text-gray-400'}`}>{a.stock}</span></TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </TabsContent>

                {/* XYZ Analysis Tab */}
                <TabsContent value="xyz">
                    <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
                        <div className="p-4 border-b border-gray-100 dark:border-slate-800 bg-gray-50 dark:bg-slate-950/50">
                            <h3 className="font-bold text-gray-700 dark:text-gray-300">XYZ Tahlil — Talab barqarorligiga ko&apos;ra</h3>
                            <p className="text-xs text-gray-400 mt-0.5">X = barqaror (&lt;20%), Y = o&apos;rtacha (20-50%), Z = beqaror (&gt;50%)</p>
                        </div>
                        <Table>
                            <TableHeader><TableRow className="bg-gray-50 dark:bg-slate-950 hover:bg-gray-50 dark:bg-slate-950 border-b">
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 w-[60px]">Sinf</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500">Mahsulot</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-center">O&apos;rtacha/oy</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-center">Variatsiya (CV%)</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-center">Trend</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-right">Qoldiq</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-right">Kunlik ta&apos;minot</TableHead>
                            </TableRow></TableHeader>
                            <TableBody>
                                {[...analysis].sort((a, b) => a.demandVariation - b.demandVariation).map(a => (
                                    <TableRow key={a.id} className="hover:bg-blue-50/30 transition-colors border-b">
                                        <TableCell><span className={`px-2.5 py-1 rounded-md text-xs font-black ${xyzColors[a.xyzClass]}`}>{a.xyzClass}</span></TableCell>
                                        <TableCell className="font-bold text-gray-900 dark:text-gray-50">{a.name}</TableCell>
                                        <TableCell className="text-center font-bold text-gray-600 dark:text-gray-400">{a.avgMonthlyQty}</TableCell>
                                        <TableCell className="text-center">
                                            <div className="flex items-center justify-center gap-2">
                                                <div className="w-16 bg-gray-100 dark:bg-slate-900 rounded-full h-1.5"><div className={`rounded-full h-1.5 ${a.demandVariation <= 20 ? 'bg-green-500' : a.demandVariation <= 50 ? 'bg-yellow-500' : 'bg-red-500'}`} style={{ width: `${Math.min(100, a.demandVariation)}%` }} /></div>
                                                <span className="text-xs font-bold text-gray-500 dark:text-gray-500">{a.demandVariation}%</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-center">
                                            {a.demandVariation <= 20 ? <Minus className="w-4 h-4 text-gray-400 mx-auto" /> : a.demandVariation <= 50 ? <ArrowUpRight className="w-4 h-4 text-yellow-600 mx-auto" /> : <ArrowDownRight className="w-4 h-4 text-red-600 mx-auto" />}
                                        </TableCell>
                                        <TableCell className="text-right font-bold text-gray-600 dark:text-gray-400">{a.stock}</TableCell>
                                        <TableCell className="text-right"><span className={`font-bold ${a.daysOfSupply < 14 ? 'text-red-600' : a.daysOfSupply < 30 ? 'text-yellow-600' : 'text-green-600'}`}>{a.daysOfSupply > 900 ? '∞' : `${a.daysOfSupply} kun`}</span></TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </TabsContent>

                {/* ABC-XYZ Matrix Tab */}
                <TabsContent value="matrix">
                    <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm p-6">
                        <h3 className="font-bold text-gray-700 dark:text-gray-300 mb-4">ABC-XYZ Matritsa</h3>
                        <div className="grid grid-cols-4 gap-2">
                            <div></div>
                            {(['X', 'Y', 'Z'] as XYZClass[]).map(xyz => (
                                <div key={xyz} className="text-center font-bold text-gray-500 dark:text-gray-500 py-2">{xyz} <span className="text-xs text-gray-400 font-medium block">{xyz === 'X' ? 'Barqaror' : xyz === 'Y' ? "O'rtacha" : 'Beqaror'}</span></div>
                            ))}
                            {(['A', 'B', 'C'] as ABCClass[]).map(abc => (
                                <Fragment key={abc}>
                                    <div className="flex items-center font-bold text-gray-600 dark:text-gray-400 pl-2">{abc} <span className="text-xs text-gray-400 font-medium ml-1">{abc === 'A' ? '80%' : abc === 'B' ? '15%' : '5%'}</span></div>
                                    {(['X', 'Y', 'Z'] as XYZClass[]).map(xyz => {
                                        const items = analysis.filter(a => a.abcClass === abc && a.xyzClass === xyz);
                                        const bg = abc === 'A' && xyz === 'X' ? 'bg-emerald-50 border-emerald-200' :
                                            abc === 'A' && xyz === 'Y' ? 'bg-emerald-50/50 border-emerald-100' :
                                                abc === 'C' && xyz === 'Z' ? 'bg-red-50 border-red-200' :
                                                    'bg-gray-50 dark:bg-slate-950 border-gray-100 dark:border-slate-800';
                                        return (
                                            <div key={`${abc}-${xyz}`} className={`p-3 rounded-xl border min-h-[80px] ${bg}`}>
                                                <span className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block">{items.length} mahsulot</span>
                                                <div className="space-y-0.5">
                                                    {items.slice(0, 3).map(item => (
                                                        <p key={item.id} className="text-[11px] text-gray-600 dark:text-gray-400 truncate">{item.name}</p>
                                                    ))}
                                                    {items.length > 3 && <p className="text-[10px] text-gray-400">+{items.length - 3} boshqa</p>}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </Fragment>
                            ))}
                        </div>
                        <div className="mt-6 grid grid-cols-3 gap-4 text-sm">
                            <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200">
                                <p className="font-bold text-emerald-700 mb-1">AX — Ideal mahsulotlar</p>
                                <p className="text-xs text-emerald-600">Yuqori tushum + barqaror talab. Doimiy ta&apos;minlash.</p>
                            </div>
                            <div className="bg-yellow-50 p-3 rounded-xl border border-yellow-200">
                                <p className="font-bold text-yellow-700 mb-1">AY/BX — Diqqatga loyiq</p>
                                <p className="text-xs text-yellow-600">Yaxshi tushum yoki barqaror talab. Kuzatib borish.</p>
                            </div>
                            <div className="bg-red-50 p-3 rounded-xl border border-red-200">
                                <p className="font-bold text-red-700 mb-1">CZ — Muammoli mahsulotlar</p>
                                <p className="text-xs text-red-600">Kam tushum + beqaror talab. Assortimentni qayta ko&apos;rish.</p>
                            </div>
                        </div>
                    </div>
                </TabsContent>

                {/* AI Forecast Tab */}
                <TabsContent value="forecast">
                    <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden text-gray-800 dark:text-gray-100">
                        <div className="p-4 border-b border-gray-100 dark:border-slate-800 bg-gradient-to-r from-purple-50 to-blue-50 dark:from-purple-950/20 dark:to-blue-950/20 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Brain className="w-5 h-5 text-purple-600" />
                                <div>
                                    <h3 className="font-bold text-gray-700 dark:text-gray-300">AI Buyurtma Prognozi</h3>
                                    <p className="text-xs text-gray-400 mt-0.5">Mavsumiylik va trendlar asosida kelgusi oy ehtiyojini bashorat qilish</p>
                                </div>
                            </div>
                            <Button 
                                onClick={fetchAiForecast} 
                                disabled={loadingAi}
                                variant="outline"
                                className="rounded-xl border-purple-200 dark:border-purple-800 text-purple-600 font-bold text-xs"
                            >
                                {loadingAi ? <RefreshCw className="w-3 h-3 mr-1 animate-spin" /> : <Sparkles className="w-3 h-3 mr-1" />}
                                {loadingAi ? "Tahlil qilinmoqda..." : "AI Tahlilni yangilash"}
                            </Button>
                        </div>
                        <Table>
                            <TableHeader><TableRow className="bg-gray-50 dark:bg-slate-950 hover:bg-gray-50 dark:bg-slate-950 border-b">
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500">Mahsulot</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-center">ABC</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-center">O&apos;rtacha/oy</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-center">🤖 Prognoz</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-right">Qoldiq</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-center">Ta&apos;minot (kun)</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-center">Holat</TableHead>
                            </TableRow></TableHeader>
                            <TableBody>
                                {analysis.sort((a, b) => a.daysOfSupply - b.daysOfSupply).map(a => (
                                    <TableRow key={a.id} className={`hover:bg-blue-50/30 transition-colors border-b ${a.reorderSuggested ? 'bg-red-50/30' : ''}`}>
                                        <TableCell>
                                            <div className="font-bold text-gray-900 dark:text-gray-50">{a.name}</div>
                                            {a.aiForecast && (
                                                <div className="text-[10px] text-purple-500 font-medium flex items-center gap-1 mt-0.5">
                                                    <Brain className="w-3 h-3" /> {a.aiForecast.reason}
                                                </div>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-center"><span className={`px-2 py-0.5 rounded text-xs font-black ${abcColors[a.abcClass]}`}>{a.abcClass}</span></TableCell>
                                        <TableCell className="text-center font-bold text-gray-600 dark:text-gray-400">{a.avgMonthlyQty} dona</TableCell>
                                        <TableCell className="text-center">
                                            <div className="flex flex-col items-center">
                                                <div className="flex items-center gap-1">
                                                    <span className="font-black text-purple-600 bg-purple-50 dark:bg-purple-950/40 px-2 py-0.5 rounded-md">{a.forecastNextMonth} dona</span>
                                                    {a.aiForecast?.trend === 'up' && <ArrowUpRight className="w-3 h-3 text-green-500" />}
                                                    {a.aiForecast?.trend === 'down' && <ArrowDownRight className="w-3 h-3 text-red-500" />}
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-right font-bold text-gray-600 dark:text-gray-400">{a.stock}</TableCell>
                                        <TableCell className="text-center"><span className={`font-bold ${a.daysOfSupply < 14 ? 'text-red-600' : a.daysOfSupply < 30 ? 'text-yellow-600' : 'text-green-600'}`}>{a.daysOfSupply > 900 ? '∞' : `${a.daysOfSupply}`}</span></TableCell>
                                        <TableCell className="text-center">
                                            {a.reorderSuggested ? (
                                                <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-red-100 text-red-700 animate-pulse">⚠️ Buyurtma bering</span>
                                            ) : a.daysOfSupply < 30 ? (
                                                <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-yellow-100 text-yellow-700">Kuzating</span>
                                            ) : (
                                                <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-green-100 text-green-700">Yetarli</span>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    );
}
