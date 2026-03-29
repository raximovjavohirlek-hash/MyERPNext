"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Filter, KeyRound, Search, Trash2, Edit, Trophy, TrendingUp, ShoppingCart, BarChart3, Shield, X, Loader2, AlertCircle } from "lucide-react";
import { useStaffStore } from "@/lib/store/staffStore";
import { useOrdersStore } from "@/lib/store/ordersStore";
import { useCashierStore, Cashier } from "@/lib/store/cashierStore";
import { useTranslation } from "@/lib/i18n/store";
import { AddEmployeeModal } from "@/components/admin/AddEmployeeModal";
import { toast } from "sonner";

export default function AdminStaffPage() {
    const [search, setSearch] = useState("");
    const [locationFilter, setLocationFilter] = useState("");
    const [activeTab, setActiveTab] = useState<'table' | 'kpi' | 'cashiers'>('kpi');
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const { staff, deleteStaff } = useStaffStore();
    const { orders } = useOrdersStore();
    const { cashiers, getCashiersByBranch, deleteCashier, editCashier } = useCashierStore();
    const { t } = useTranslation();

    // Edit Staff modal state
    const [editingStaff, setEditingStaff] = useState<typeof staff[0] | null>(null);
    const [editStaffName, setEditStaffName] = useState("");
    const [editStaffLocation, setEditStaffLocation] = useState("");

    // Reset PIN (password) modal state
    const [resettingCashier, setResettingCashier] = useState<Cashier | null>(null);
    const [newPin, setNewPin] = useState("");
    const [confirmPin, setConfirmPin] = useState("");
    const [pinError, setPinError] = useState("");
    const [isResettingPin, setIsResettingPin] = useState(false);

    // Delete confirmation state
    const [deletingCashierId, setDeletingCashierId] = useState<string | null>(null);
    const [isDeletingCashier, setIsDeletingCashier] = useState(false);

    useEffect(() => {
        getCashiersByBranch();
    }, [getCashiersByBranch]);

    const filteredStaff = staff.filter(s =>
        (s.name.toLowerCase().includes(search.toLowerCase()) ||
            s.role.toLowerCase().includes(search.toLowerCase())) &&
        (locationFilter === "" || s.location.toLowerCase() === locationFilter.toLowerCase())
    );

    const toggleLocationFilter = () => {
        if (locationFilter === "") setLocationFilter("Main Store");
        else if (locationFilter === "Main Store") setLocationFilter("Branch 02");
        else setLocationFilter("");
    };

    const fmt = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(Math.round(n));

    // Calculate KPI per staff member
    const staffKpi = staff.map(s => {
        const staffOrders = orders.filter(o => {
            if (o.cashierName !== s.name) return false;
            if (startDate || endDate) {
                const orderDate = new Date(o.date);
                if (startDate) {
                    const fromTime = new Date(startDate).getTime();
                    if (orderDate.getTime() < fromTime) return false;
                }
                if (endDate) {
                    const toTime = new Date(endDate);
                    toTime.setHours(23, 59, 59, 999);
                    if (orderDate.getTime() > toTime.getTime()) return false;
                }
            }
            return true;
        });
        const completedOrders = staffOrders.filter(o => o.status === 'Completed');
        const refundedOrders = staffOrders.filter(o => o.status === 'Refunded');
        const totalSales = completedOrders.reduce((sum, o) => sum + o.total, 0);
        const avgTransaction = completedOrders.length > 0 ? totalSales / completedOrders.length : 0;
        const refundRate = staffOrders.length > 0 ? (refundedOrders.length / staffOrders.length) * 100 : 0;

        return {
            ...s,
            totalSales,
            transactionCount: completedOrders.length,
            avgTransaction,
            refundRate,
            refundCount: refundedOrders.length,
        };
    }).sort((a, b) => b.totalSales - a.totalSales);

    const topSeller = staffKpi[0];
    const totalAllSales = staffKpi.reduce((s, k) => s + k.totalSales, 0);
    const maxSales = topSeller?.totalSales || 1;

    // ── Handlers ──────────────────────────────────────────────────
    const openEditStaff = (s: typeof staff[0]) => {
        setEditingStaff(s);
        setEditStaffName(s.name);
        setEditStaffLocation(s.location);
    };

    const handleSaveEditStaff = () => {
        if (!editingStaff) return;
        if (!editStaffName.trim() || !editStaffLocation.trim()) {
            toast.error(t('fillAllFields') || 'Please fill all fields');
            return;
        }
        useStaffStore.getState().editStaff?.(editingStaff.id, { name: editStaffName.trim(), location: editStaffLocation.trim() });
        toast.success(t('staffUpdated') || 'Staff member updated');
        console.log('[NextPOS] Staff updated:', editingStaff.id, editStaffName);
        setEditingStaff(null);
    };

    const openResetPin = (cashier: Cashier) => {
        setResettingCashier(cashier);
        setNewPin("");
        setConfirmPin("");
        setPinError("");
    };

    const handleResetPin = async () => {
        setPinError("");
        if (!newPin || newPin.length < 6) {
            setPinError(t('passwordTooShort') || 'Password must be at least 6 characters');
            return;
        }
        if (newPin !== confirmPin) {
            setPinError(t('passwordMismatch') || 'Passwords do not match');
            return;
        }
        if (!resettingCashier) return;

        setIsResettingPin(true);
        console.log('[NextPOS] Resetting PIN for cashier:', resettingCashier.username);
        try {
            const result = await editCashier(resettingCashier.id, { password: newPin });
            if (result.success) {
                toast.success(t('pinResetSuccess') || 'Password reset successfully');
                console.log('[NextPOS] PIN reset success:', resettingCashier.username);
                setResettingCashier(null);
            } else {
                setPinError(result.message || 'Failed to reset password');
                console.error('[NextPOS] PIN reset failed:', result.message);
            }
        } catch (err) {
            setPinError(t('unexpectedError') || 'An unexpected error occurred');
            console.error('[NextPOS] PIN reset exception:', err);
        } finally {
            setIsResettingPin(false);
        }
    };

    const handleConfirmDeleteCashier = async () => {
        if (!deletingCashierId) return;
        setIsDeletingCashier(true);
        console.log('[NextPOS] Deleting cashier:', deletingCashierId);
        try {
            const result = await deleteCashier(deletingCashierId);
            if (result.success) {
                toast.success(t('cashierDeleted') || 'Cashier deleted successfully');
                console.log('[NextPOS] Cashier deleted:', deletingCashierId);
            } else {
                toast.error(result.message || 'Failed to delete cashier');
                console.error('[NextPOS] Delete cashier failed:', result.message);
            }
        } catch (err) {
            toast.error(t('unexpectedError') || 'Unexpected error');
        } finally {
            setIsDeletingCashier(false);
            setDeletingCashierId(null);
        }
    };

    return (
        <div className="p-8 space-y-6 max-w-7xl">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-black text-gray-800 dark:text-gray-100 tracking-tight">{t("staffRoles") || "Staff & Roles"}</h1>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-1">{t("managePersonnel") || "Manage personnel, assign PIN codes, and control system access."}</p>
                </div>
                <div className="flex gap-3">
                    {activeTab === 'kpi' && (
                        <div className="flex items-center gap-2 bg-white dark:bg-gray-900 p-1.5 rounded-xl border border-gray-100 dark:border-slate-800 shadow-sm shrink-0">
                            <span className="text-xs font-bold text-gray-500 ml-1">{t("fromDate") || "Dan:"}</span>
                            <input
                                type="date"
                                value={startDate}
                                onChange={e => setStartDate(e.target.value)}
                                className="text-xs font-medium bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-md px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-700 dark:text-gray-300"
                            />
                            <span className="text-xs font-bold text-gray-500">{t("toDate") || "Gacha:"}</span>
                            <input
                                type="date"
                                value={endDate}
                                onChange={e => setEndDate(e.target.value)}
                                className="text-xs font-medium bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-md px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-700 dark:text-gray-300 mr-1"
                            />
                        </div>
                    )}
                    <div className="bg-gray-100 dark:bg-gray-800 rounded-xl p-1 flex gap-1">
                        <button onClick={() => setActiveTab('kpi')} className={`px-4 py-2 rounded-lg text-sm font-bold transition ${activeTab === 'kpi' ? 'bg-white dark:bg-gray-700 shadow-sm text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-500'}`}>
                            <BarChart3 className="w-4 h-4 inline mr-1.5" />KPI
                        </button>
                        <button onClick={() => setActiveTab('table')} className={`px-4 py-2 rounded-lg text-sm font-bold transition ${activeTab === 'table' ? 'bg-white dark:bg-gray-700 shadow-sm text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-500'}`}>
                            {t("staffRoles") || "Xodimlar"}
                        </button>
                        <button onClick={() => setActiveTab('cashiers')} className={`px-4 py-2 rounded-lg text-sm font-bold transition ${activeTab === 'cashiers' ? 'bg-white dark:bg-gray-700 shadow-sm text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-500'}`}>
                            <Shield className="w-4 h-4 inline mr-1.5" />{t('cashiers') || 'Kassirlar'}
                        </button>
                    </div>
                    <AddEmployeeModal />
                </div>
            </div>

            {/* KPI Dashboard */}
            {activeTab === 'kpi' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-4 gap-4">
                        <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-5 flex items-center gap-4"><div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center"><ShoppingCart className="w-6 h-6 text-blue-600" /></div><div><p className="text-sm text-gray-500 dark:text-gray-500">{t("totalSalesKpi") || "Jami savdo"}</p><p className="text-2xl font-black">{fmt(totalAllSales)}</p></div></CardContent></Card>
                        <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-5 flex items-center gap-4"><div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center"><TrendingUp className="w-6 h-6 text-emerald-600" /></div><div><p className="text-sm text-gray-500 dark:text-gray-500">{t("avgTransactionKpi") || "O'rtacha chek"}</p><p className="text-2xl font-black">{fmt(totalAllSales / Math.max(1, staffKpi.reduce((s, k) => s + k.transactionCount, 0)))}</p></div></CardContent></Card>
                        <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-5 flex items-center gap-4"><div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center"><BarChart3 className="w-6 h-6 text-purple-600" /></div><div><p className="text-sm text-gray-500 dark:text-gray-500">{t("totalTransactions") || "Tranzaksiyalar"}</p><p className="text-2xl font-black">{staffKpi.reduce((s, k) => s + k.transactionCount, 0)}</p></div></CardContent></Card>
                        <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-5 flex items-center gap-4"><div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center"><Trophy className="w-6 h-6 text-amber-600" /></div><div><p className="text-sm text-gray-500 dark:text-gray-500">{t("topPerformer") || "Eng yaxshi"}</p><p className="text-xl font-black text-amber-600 truncate">{topSeller?.name || '-'}</p></div></CardContent></Card>
                    </div>
                    <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm p-6">
                        <h3 className="font-bold text-gray-700 dark:text-gray-200 mb-4">{t("performanceRanking") || "Samaradorlik reytingi"}</h3>
                        <div className="space-y-4">
                            {staffKpi.map((s, i) => (
                                <div key={s.id} className="flex items-center gap-4">
                                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm ${i === 0 ? 'bg-amber-100 text-amber-700' : i === 1 ? 'bg-gray-200 dark:bg-slate-800 text-gray-600 dark:text-gray-400' : i === 2 ? 'bg-orange-100 text-orange-700' : 'bg-gray-50 dark:bg-slate-950 text-gray-400'}`}>
                                        {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}`}
                                    </div>
                                    <div className="w-32 min-w-0">
                                        <p className="font-bold text-gray-900 dark:text-white text-sm truncate">{s.name}</p>
                                        <p className="text-xs text-gray-400">{t(s.role.toLowerCase()) || s.role}</p>
                                    </div>
                                    <div className="flex-1">
                                        <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-3">
                                            <div className={`h-3 rounded-full transition-all ${i === 0 ? 'bg-amber-500' : i === 1 ? 'bg-blue-500' : 'bg-gray-400'}`} style={{ width: `${(s.totalSales / maxSales) * 100}%` }} />
                                        </div>
                                    </div>
                                    <div className="text-right min-w-[120px]">
                                        <p className="font-black text-gray-900 dark:text-white">{fmt(s.totalSales)}</p>
                                        <p className="text-xs text-gray-400">{s.transactionCount} ta chek</p>
                                    </div>
                                    <div className="text-right min-w-[80px]">
                                        <p className="text-xs font-bold text-gray-500 dark:text-gray-500">O&apos;rtacha</p>
                                        <p className="font-bold text-blue-600">{fmt(s.avgTransaction)}</p>
                                    </div>
                                    <div className="text-right min-w-[70px]">
                                        <p className="text-xs font-bold text-gray-500 dark:text-gray-500">Qaytarish</p>
                                        <p className={`font-bold ${s.refundRate > 5 ? 'text-red-600' : 'text-green-600'}`}>{s.refundRate.toFixed(1)}%</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                        {staffKpi.slice(0, 6).map((s, i) => (
                            <Card key={s.id} className={`border-0 shadow-sm rounded-2xl ${i === 0 ? 'bg-gradient-to-br from-amber-50 to-yellow-50 ring-2 ring-amber-200' : 'bg-white dark:bg-gray-900'}`}>
                                <CardContent className="p-5">
                                    <div className="flex items-center justify-between mb-3">
                                        <div className="flex items-center gap-2">
                                            {i === 0 && <Trophy className="w-5 h-5 text-amber-500" />}
                                            <h4 className="font-bold text-gray-900 dark:text-white">{s.name}</h4>
                                        </div>
                                        <span className={`px-2 py-0.5 rounded text-xs font-bold ${s.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 dark:bg-slate-900 text-gray-500 dark:text-gray-500'}`}>{t(s.status.toLowerCase()) || s.status}</span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-2.5">
                                            <p className="text-[10px] text-gray-400 font-bold uppercase">Savdo</p>
                                            <p className="text-sm font-black text-gray-900 dark:text-white">{fmt(s.totalSales)}</p>
                                        </div>
                                        <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-2.5">
                                            <p className="text-[10px] text-gray-400 font-bold uppercase">Cheklar</p>
                                            <p className="text-sm font-black text-gray-900 dark:text-white">{s.transactionCount}</p>
                                        </div>
                                        <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-2.5">
                                            <p className="text-[10px] text-gray-400 font-bold uppercase">O&apos;rtacha</p>
                                            <p className="text-sm font-black text-blue-600">{fmt(s.avgTransaction)}</p>
                                        </div>
                                        <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-2.5">
                                            <p className="text-[10px] text-gray-400 font-bold uppercase">Qaytarish</p>
                                            <p className={`text-sm font-black ${s.refundRate > 5 ? 'text-red-600' : 'text-green-600'}`}>{s.refundRate.toFixed(1)}%</p>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </div>
            )}

            {/* Staff Table */}
            {activeTab === 'table' && (
                <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl shadow-sm overflow-hidden flex flex-col">
                    <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex gap-4 items-center bg-gray-50 dark:bg-slate-950/50 dark:bg-gray-800/50">
                        <div className="relative w-80">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                            <Input placeholder={t("searchStaff") || "Search staff by name or role..."} className="pl-9 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 focus:border-blue-500 dark:text-gray-100 rounded-xl h-10 font-medium" value={search} onChange={(e) => setSearch(e.target.value)} />
                        </div>
                        <Button onClick={toggleLocationFilter} variant="outline" className={`h-10 rounded-xl text-gray-600 dark:text-gray-300 font-bold border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:bg-slate-950 dark:hover:bg-gray-700 ${locationFilter ? 'border-blue-500 text-blue-600 dark:border-blue-500 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20' : ''}`}>
                            <Filter className="w-4 h-4 mr-2" />
                            {locationFilter ? locationFilter : (t("filterLocation") || "Filter Location")}
                        </Button>
                    </div>
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-gray-50 dark:bg-gray-800/80 hover:bg-gray-50 dark:bg-slate-950 dark:hover:bg-gray-800/80 border-b dark:border-gray-800">
                                <TableHead className="font-bold text-gray-500 dark:text-gray-400 w-[80px]">{t("empId") || "EMP ID"}</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-400 w-[250px]">{t("employeeName") || "Employee Name"}</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-400">{t("role") || "Role"}</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-400">{t("location") || "Location"}</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-400 text-center">{t("status") || "Status"}</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-400 text-right">{t("lastLogin") || "Last Login"}</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-400 text-right w-[120px]"></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredStaff.map((s) => (
                                <TableRow key={s.id} className="hover:bg-blue-50/30 dark:hover:bg-blue-900/20 transition-colors group border-b dark:border-gray-800">
                                    <TableCell className="font-mono text-xs font-bold text-gray-400 dark:text-gray-500">{s.id}</TableCell>
                                    <TableCell className="font-bold text-gray-900 dark:text-gray-100">{s.name}</TableCell>
                                    <TableCell>
                                        <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${s.role === 'Manager' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' : s.role === 'Auditor' ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'}`}>
                                            {t(s.role.toLowerCase()) || s.role}
                                        </span>
                                    </TableCell>
                                    <TableCell className="text-gray-500 dark:text-gray-400 font-medium text-sm">{s.location}</TableCell>
                                    <TableCell className="text-center">
                                        <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${s.status === 'Active' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : s.status === 'Suspended' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' : 'bg-gray-100 dark:bg-slate-900 text-gray-600 dark:bg-gray-800 dark:text-gray-300'}`}>
                                            {t(s.status.toLowerCase()) || s.status}
                                        </span>
                                    </TableCell>
                                    <TableCell className="text-right text-sm text-gray-400 dark:text-gray-500 font-medium whitespace-nowrap">{s.lastLogin}</TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <Button variant="ghost" size="icon" className="h-8 w-8 text-blue-600 hover:bg-blue-100 dark:text-blue-400 dark:hover:bg-blue-900/30 rounded-lg" title="Edit Staff" onClick={() => openEditStaff(s)}>
                                                <Edit className="w-4 h-4" />
                                            </Button>
                                            <Button variant="ghost" size="icon" onClick={() => { deleteStaff(s.id); toast.success(t('staffDeleted') || 'Staff member removed'); }} className="h-8 w-8 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg">
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))}
                            {filteredStaff.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={7} className="h-40 text-center text-gray-400 font-medium border-b-0">
                                        {t("noStaffFound") || "No staff found matching"} &quot;{search}&quot;
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>
            )}

            {/* Cashiers Table */}
            {activeTab === 'cashiers' && (
                <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl shadow-sm overflow-hidden">
                    <div className="p-4 border-b border-gray-100 dark:border-gray-800 bg-amber-50 dark:bg-amber-900/10 flex items-center gap-3">
                        <Shield className="w-5 h-5 text-amber-600" />
                        <div>
                            <p className="font-bold text-amber-800 dark:text-amber-400 text-sm">{t('cashiers') || 'Kassirlar'}</p>
                            <p className="text-xs text-amber-600 dark:text-amber-500">
                                {t('passwordsHidden') || 'Xavfsizlik uchun parollar ko‘rsatilmaydi. Kerak bo‘lsa “Reset Password” orqali yangilang.'}
                            </p>
                        </div>
                    </div>
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-gray-50 dark:bg-gray-800/80 border-b dark:border-gray-800">
                                <TableHead className="font-bold text-gray-500 dark:text-gray-400">Ism</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-400">Username</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-400">Rol</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-400">Status</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-400 text-right w-[120px]"></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {cashiers.map((cashier) => (
                                <TableRow key={cashier.id} className="hover:bg-blue-50/30 dark:hover:bg-blue-900/20 transition-colors group border-b dark:border-gray-800">
                                    <TableCell className="font-bold text-gray-900 dark:text-gray-100">{cashier.name}</TableCell>
                                    <TableCell className="font-mono text-sm text-blue-600 dark:text-blue-400 font-bold">{cashier.username}</TableCell>
                                    <TableCell>
                                        <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${cashier.role === 'Manager' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'}`}>
                                            {cashier.role}
                                        </span>
                                    </TableCell>
                                    <TableCell>
                                        <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${cashier.status === 'Active' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}`}>
                                            {cashier.status}
                                        </span>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <Button variant="ghost" size="icon" className="h-8 w-8 text-orange-500 hover:bg-orange-50 dark:hover:bg-orange-900/30 rounded-lg" title="Reset Password" onClick={() => openResetPin(cashier)}>
                                                <KeyRound className="w-4 h-4" />
                                            </Button>
                                            <Button variant="ghost" size="icon" onClick={() => setDeletingCashierId(cashier.id)} className="h-8 w-8 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg" title="O'chirish">
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))}
                            {cashiers.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={5} className="h-32 text-center text-gray-400 font-medium">
                                        Hech qanday kassir topilmadi
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>
            )}

            {/* ── Edit Staff Modal ── */}
            {editingStaff && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl p-6 w-full max-w-sm mx-4 space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">{t('editStaff') || 'Edit Staff'}</h3>
                            <button onClick={() => setEditingStaff(null)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400"><X className="w-4 h-4" /></button>
                        </div>
                        <div className="space-y-3">
                            <div>
                                <label className="text-xs font-bold text-gray-600 dark:text-gray-400 mb-1 block">{t('employeeName') || 'Name'}</label>
                                <Input value={editStaffName} onChange={e => setEditStaffName(e.target.value)} className="rounded-xl" />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-600 dark:text-gray-400 mb-1 block">{t('location') || 'Location'}</label>
                                <Input value={editStaffLocation} onChange={e => setEditStaffLocation(e.target.value)} className="rounded-xl" />
                            </div>
                        </div>
                        <div className="flex gap-2 pt-1">
                            <button onClick={() => setEditingStaff(null)} className="flex-1 h-10 rounded-xl border border-gray-200 dark:border-slate-700 text-gray-600 dark:text-gray-400 font-semibold hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors">{t('cancel') || 'Cancel'}</button>
                            <button onClick={handleSaveEditStaff} className="flex-1 h-10 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold transition-colors">{t('save') || 'Save'}</button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Reset PIN Modal ── */}
            {resettingCashier && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl p-6 w-full max-w-sm mx-4 space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">{t('resetPassword') || 'Reset Password'}</h3>
                            <button onClick={() => setResettingCashier(null)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400"><X className="w-4 h-4" /></button>
                        </div>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                            {t('resetPasswordFor') || 'Reset password for'}: <strong className="text-gray-900 dark:text-gray-100">{resettingCashier.name}</strong>
                        </p>
                        <div className="space-y-3">
                            <div>
                                <label className="text-xs font-bold text-gray-600 dark:text-gray-400 mb-1 block">{t('newPassword') || 'New Password'}</label>
                                <Input type="password" value={newPin} onChange={e => { setNewPin(e.target.value); setPinError(''); }} className="rounded-xl" placeholder="Min. 6 characters" />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-600 dark:text-gray-400 mb-1 block">{t('confirmPassword') || 'Confirm Password'}</label>
                                <Input type="password" value={confirmPin} onChange={e => { setConfirmPin(e.target.value); setPinError(''); }} className="rounded-xl" placeholder="Repeat password" />
                            </div>
                            {pinError && (
                                <p className="flex items-center gap-1 text-xs text-red-500"><AlertCircle className="w-3 h-3" />{pinError}</p>
                            )}
                        </div>
                        <div className="flex gap-2 pt-1">
                            <button onClick={() => setResettingCashier(null)} disabled={isResettingPin} className="flex-1 h-10 rounded-xl border border-gray-200 dark:border-slate-700 text-gray-600 dark:text-gray-400 font-semibold hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50">{t('cancel') || 'Cancel'}</button>
                            <button onClick={handleResetPin} disabled={isResettingPin} className="flex-1 h-10 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold transition-colors flex items-center justify-center disabled:opacity-50">
                                {isResettingPin ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t('saving') || 'Saving...'}</> : (t('resetPassword') || 'Reset Password')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Delete Cashier Confirmation ── */}
            {deletingCashierId && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl p-6 w-full max-w-sm mx-4 space-y-4">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">{t('confirmDelete') || 'Confirm Delete'}</h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                            {t('deleteConfirmMessage') || 'Are you sure you want to delete this cashier? This action cannot be undone.'}
                        </p>
                        <div className="flex gap-2 pt-1">
                            <button onClick={() => setDeletingCashierId(null)} disabled={isDeletingCashier} className="flex-1 h-10 rounded-xl border border-gray-200 dark:border-slate-700 text-gray-600 dark:text-gray-400 font-semibold hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50">{t('cancel') || 'Cancel'}</button>
                            <button onClick={handleConfirmDeleteCashier} disabled={isDeletingCashier} className="flex-1 h-10 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold transition-colors flex items-center justify-center disabled:opacity-50">
                                {isDeletingCashier ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t('deleting') || 'Deleting...'}</> : (t('delete') || 'Delete')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
