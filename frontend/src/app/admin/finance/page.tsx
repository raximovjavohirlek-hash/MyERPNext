"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Search, Plus, Trash2, TrendingUp, TrendingDown, Wallet, DollarSign, ArrowUpRight, ArrowDownLeft, CheckCircle2, Clock, Users } from "lucide-react";
import { useFinanceStore, FinanceTransaction, ExpenseCategory, IncomeCategory, PaymentMethod } from "@/lib/store/financeStore";
import { useSalaryStore, SalaryRecord } from "@/lib/store/salaryStore";
import { useStaffStore } from "@/lib/store/staffStore";
import { useTranslation } from "@/lib/i18n/store";
import { toast } from "sonner";

const expenseCategories: { key: ExpenseCategory; label: string }[] = [
    { key: 'rent', label: 'Ijara' }, { key: 'salary', label: 'Maosh' },
    { key: 'utilities', label: 'Kommunal' }, { key: 'supplies', label: 'Materiallar' },
    { key: 'tax', label: 'Soliq' }, { key: 'transport', label: 'Transport' },
    { key: 'marketing', label: 'Marketing' }, { key: 'other', label: 'Boshqa' },
];

const incomeCategories: { key: IncomeCategory; label: string }[] = [
    { key: 'sales', label: 'Savdo' }, { key: 'refund_in', label: 'Qaytarish' },
    { key: 'investment', label: 'Investitsiya' }, { key: 'other_income', label: 'Boshqa' },
];

const paymentMethods: { key: PaymentMethod; label: string }[] = [
    { key: 'cash', label: 'Naqd' }, { key: 'card', label: 'Karta' },
    { key: 'transfer', label: "O'tkazma" }, { key: 'other', label: 'Boshqa' },
];

export default function AdminFinancePage() {
    const { transactions, addTransaction, deleteTransaction, getTotalIncome, getTotalExpense, getBalance } = useFinanceStore();
    const { records: salaryRecords, addRecord, markAsPaid, deleteRecord } = useSalaryStore();
    const { staff } = useStaffStore();
    const { t } = useTranslation();

    const [isAddOpen, setIsAddOpen] = useState(false);
    const [isSalaryOpen, setIsSalaryOpen] = useState(false);
    const [search, setSearch] = useState("");
    const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');

    // Finance form
    const [txType, setTxType] = useState<'income' | 'expense'>('expense');
    const [txCategory, setTxCategory] = useState<string>('other');
    const [txAmount, setTxAmount] = useState("");
    const [txDesc, setTxDesc] = useState("");
    const [txMethod, setTxMethod] = useState<PaymentMethod>('cash');

    // Salary form
    const [salStaffId, setSalStaffId] = useState("");
    const [salMonth, setSalMonth] = useState(new Date().toISOString().slice(0, 7));
    const [salBase, setSalBase] = useState("");
    const [salBonus, setSalBonus] = useState("0");
    const [salDeductions, setSalDeductions] = useState("0");

    const fmt = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n).replace(/,/g, ' ');
    const balance = getBalance();
    const totalIncome = getTotalIncome();
    const totalExpense = getTotalExpense();

    const filteredTx = transactions.filter(tx => {
        const matchSearch = tx.description.toLowerCase().includes(search.toLowerCase());
        const matchType = filterType === 'all' || tx.type === filterType;
        return matchSearch && matchType;
    });

    const curMonth = new Date().toISOString().slice(0, 7);
    const monthSalary = salaryRecords.filter(r => r.month === curMonth);

    const catLabel = (cat: string) => {
        const found = [...expenseCategories, ...incomeCategories].find(c => c.key === cat);
        return found?.label || cat;
    };

    const handleAddTx = () => {
        if (!txAmount || Number(txAmount) <= 0) { toast.error("Summa kiriting!"); return; }
        addTransaction({ type: txType, category: txCategory as ExpenseCategory | IncomeCategory, amount: Number(txAmount), description: txDesc, paymentMethod: txMethod, createdBy: 'Admin' });
        toast.success(txType === 'income' ? "Kirim qo'shildi!" : "Chiqim qo'shildi!");
        setTxAmount(""); setTxDesc(""); setIsAddOpen(false);
    };

    const handleAddSalary = () => {
        if (!salStaffId || !salBase) { toast.error("Ma'lumotlarni to'ldiring!"); return; }
        const staffMember = staff.find(s => s.id === salStaffId);
        addRecord({ staffId: salStaffId, staffName: staffMember?.name || '', month: salMonth, baseSalary: Number(salBase), bonus: Number(salBonus), deductions: Number(salDeductions), totalPaid: 0, paidDate: '', status: 'Pending', notes: '' });
        toast.success("Maosh yozuvi qo'shildi!");
        setSalBase(""); setSalBonus("0"); setSalDeductions("0"); setIsSalaryOpen(false);
    };

    return (
        <div className="p-8 space-y-6 max-w-7xl">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-black text-gray-800 dark:text-gray-100 tracking-tight">{t("financeTitle") || "Moliya Moduli"}</h1>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-500 mt-1">{t("financeDesc") || "Kirim-chiqim, foyda va maoshlarni boshqarish."}</p>
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-4 gap-4">
                <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-5 flex items-center gap-4"><div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center"><TrendingUp className="w-6 h-6 text-emerald-600" /></div><div><p className="text-sm text-gray-500 dark:text-gray-500 font-medium">Umumiy Kirim</p><p className="text-xl font-black text-emerald-600">{fmt(totalIncome)}</p></div></CardContent></Card>
                <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-5 flex items-center gap-4"><div className="w-12 h-12 rounded-xl bg-red-100 flex items-center justify-center"><TrendingDown className="w-6 h-6 text-red-600" /></div><div><p className="text-sm text-gray-500 dark:text-gray-500 font-medium">Umumiy Chiqim</p><p className="text-xl font-black text-red-600">{fmt(totalExpense)}</p></div></CardContent></Card>
                <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-5 flex items-center gap-4"><div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center"><Wallet className="w-6 h-6 text-blue-600" /></div><div><p className="text-sm text-gray-500 dark:text-gray-500 font-medium">Sof Foyda</p><p className={`text-xl font-black ${balance >= 0 ? 'text-blue-600' : 'text-red-600'}`}>{fmt(balance)}</p></div></CardContent></Card>
                <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-5 flex items-center gap-4"><div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center"><Users className="w-6 h-6 text-purple-600" /></div><div><p className="text-sm text-gray-500 dark:text-gray-500 font-medium">Oylik Maosh (To&apos;langan)</p><p className="text-xl font-black text-purple-600">{fmt(monthSalary.filter(r => r.status === 'Paid').reduce((s, r) => s + r.totalPaid, 0))}</p></div></CardContent></Card>
            </div>

            <Tabs defaultValue="transactions" className="space-y-4">
                <TabsList className="bg-gray-100 dark:bg-gray-800 rounded-xl p-1">
                    <TabsTrigger value="transactions" className="rounded-lg font-bold data-[state=active]:bg-white dark:bg-slate-950 data-[state=active]:shadow-sm">Kirim-Chiqim</TabsTrigger>
                    <TabsTrigger value="salary" className="rounded-lg font-bold data-[state=active]:bg-white dark:bg-slate-950 data-[state=active]:shadow-sm">Maosh</TabsTrigger>
                </TabsList>

                <TabsContent value="transactions">
                    <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
                        <div className="p-4 border-b border-gray-100 dark:border-slate-800 flex gap-3 items-center bg-gray-50 dark:bg-slate-950/50">
                            <div className="relative w-72"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" /><Input placeholder="Qidirish..." className="pl-9 bg-white dark:bg-slate-950 border-gray-200 dark:border-slate-800 rounded-xl h-10 font-medium" value={search} onChange={e => setSearch(e.target.value)} /></div>
                            <div className="flex gap-1.5">
                                {(['all', 'income', 'expense'] as const).map(f => (
                                    <Button key={f} variant={filterType === f ? 'default' : 'outline'} size="sm" onClick={() => setFilterType(f)} className={`rounded-lg font-bold text-xs ${filterType === f ? 'bg-gray-900 text-white' : ''}`}>{f === 'all' ? 'Barchasi' : f === 'income' ? 'Kirim' : 'Chiqim'}</Button>
                                ))}
                            </div>
                            <div className="ml-auto"><Button onClick={() => setIsAddOpen(true)} className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl h-10 px-4"><Plus className="w-4 h-4 mr-2" />Qo&apos;shish</Button></div>
                        </div>
                        <Table>
                            <TableHeader><TableRow className="bg-gray-50 dark:bg-slate-950 hover:bg-gray-50 dark:bg-slate-950 border-b">
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 w-[50px]"></TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500">Tavsif</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500">Kategoriya</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500">To&apos;lov usuli</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500">Sana</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-right">Summa</TableHead>
                                <TableHead className="w-[60px]"></TableHead>
                            </TableRow></TableHeader>
                            <TableBody>
                                {filteredTx.map(tx => (
                                    <TableRow key={tx.id} className="hover:bg-blue-50/30 transition-colors group border-b">
                                        <TableCell><div className={`w-8 h-8 rounded-lg flex items-center justify-center ${tx.type === 'income' ? 'bg-emerald-100' : 'bg-red-100'}`}>{tx.type === 'income' ? <ArrowDownLeft className="w-4 h-4 text-emerald-600" /> : <ArrowUpRight className="w-4 h-4 text-red-600" />}</div></TableCell>
                                        <TableCell className="font-bold text-gray-900 dark:text-gray-50">{tx.description}</TableCell>
                                        <TableCell><span className={`px-2 py-0.5 rounded-md text-xs font-bold ${tx.type === 'income' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{catLabel(tx.category)}</span></TableCell>
                                        <TableCell className="text-gray-500 dark:text-gray-500 font-medium text-sm">{paymentMethods.find(m => m.key === tx.paymentMethod)?.label}</TableCell>
                                        <TableCell className="text-gray-400 text-sm">{new Date(tx.date).toLocaleDateString()}</TableCell>
                                        <TableCell className="text-right"><span className={`font-black ${tx.type === 'income' ? 'text-emerald-600' : 'text-red-600'}`}>{tx.type === 'income' ? '+' : '-'}{fmt(tx.amount)}</span></TableCell>
                                        <TableCell><Button variant="ghost" size="icon" onClick={() => { deleteTransaction(tx.id); toast.success("O'chirildi") }} className="h-7 w-7 text-red-400 hover:bg-red-50 rounded-lg opacity-0 group-hover:opacity-100"><Trash2 className="w-3.5 h-3.5" /></Button></TableCell>
                                    </TableRow>
                                ))}
                                {filteredTx.length === 0 && <TableRow><TableCell colSpan={7} className="h-32 text-center text-gray-400">Ma&apos;lumot topilmadi</TableCell></TableRow>}
                            </TableBody>
                        </Table>
                    </div>
                </TabsContent>

                <TabsContent value="salary">
                    <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
                        <div className="p-4 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between bg-gray-50 dark:bg-slate-950/50">
                            <h3 className="font-bold text-gray-700 dark:text-gray-300">Maosh — {curMonth}</h3>
                            <Button onClick={() => setIsSalaryOpen(true)} className="bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl h-10 px-4"><Plus className="w-4 h-4 mr-2" />Maosh Qo&apos;shish</Button>
                        </div>
                        <Table>
                            <TableHeader><TableRow className="bg-gray-50 dark:bg-slate-950 hover:bg-gray-50 dark:bg-slate-950 border-b">
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500">Xodim</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500">Oy</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-right">Asosiy</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-right">Bonus</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-right">Chegirma</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-right">Jami</TableHead>
                                <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-center">Status</TableHead>
                                <TableHead className="w-[120px]"></TableHead>
                            </TableRow></TableHeader>
                            <TableBody>
                                {salaryRecords.map(r => {
                                    const total = r.baseSalary + r.bonus - r.deductions;
                                    return (
                                        <TableRow key={r.id} className="hover:bg-purple-50/30 transition-colors group border-b">
                                            <TableCell className="font-bold text-gray-900 dark:text-gray-50">{r.staffName}</TableCell>
                                            <TableCell className="text-gray-500 dark:text-gray-500 font-mono text-sm">{r.month}</TableCell>
                                            <TableCell className="text-right font-bold">{fmt(r.baseSalary)}</TableCell>
                                            <TableCell className="text-right text-emerald-600 font-bold">{r.bonus > 0 ? `+${fmt(r.bonus)}` : '—'}</TableCell>
                                            <TableCell className="text-right text-red-500 font-bold">{r.deductions > 0 ? `-${fmt(r.deductions)}` : '—'}</TableCell>
                                            <TableCell className="text-right font-black text-gray-900 dark:text-gray-50">{fmt(total)}</TableCell>
                                            <TableCell className="text-center"><span className={`px-2.5 py-1 rounded-md text-xs font-bold ${r.status === 'Paid' ? 'bg-green-100 text-green-700' : r.status === 'Partial' ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 dark:bg-slate-900 text-gray-500 dark:text-gray-500'}`}>{r.status === 'Paid' ? 'To\'langan' : r.status === 'Partial' ? 'Qisman' : 'Kutilmoqda'}</span></TableCell>
                                            <TableCell className="text-right"><div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                {r.status !== 'Paid' && <Button variant="ghost" size="sm" onClick={() => { markAsPaid(r.id); toast.success("To'landi!") }} className="h-7 text-green-600 hover:bg-green-50 rounded-lg font-bold text-xs"><CheckCircle2 className="w-3.5 h-3.5 mr-1" />To&apos;lash</Button>}
                                                <Button variant="ghost" size="icon" onClick={() => { deleteRecord(r.id); toast.success("O'chirildi") }} className="h-7 w-7 text-red-400 hover:bg-red-50 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></Button>
                                            </div></TableCell>
                                        </TableRow>
                                    );
                                })}
                                {salaryRecords.length === 0 && <TableRow><TableCell colSpan={8} className="h-32 text-center text-gray-400">Maosh yozuvlari yo&apos;q</TableCell></TableRow>}
                            </TableBody>
                        </Table>
                    </div>
                </TabsContent>
            </Tabs>

            {/* Add Income/Expense Modal */}
            <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                <DialogContent className="sm:max-w-[450px] rounded-2xl"><DialogHeader><DialogTitle className="text-xl font-bold">Kirim / Chiqim Qo&apos;shish</DialogTitle></DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="flex gap-2">
                            <Button variant={txType === 'income' ? 'default' : 'outline'} onClick={() => { setTxType('income'); setTxCategory('sales') }} className={`flex-1 rounded-xl h-11 font-bold ${txType === 'income' ? 'bg-emerald-600 text-white' : ''}`}><ArrowDownLeft className="w-4 h-4 mr-2" />Kirim</Button>
                            <Button variant={txType === 'expense' ? 'default' : 'outline'} onClick={() => { setTxType('expense'); setTxCategory('other') }} className={`flex-1 rounded-xl h-11 font-bold ${txType === 'expense' ? 'bg-red-600 text-white' : ''}`}><ArrowUpRight className="w-4 h-4 mr-2" />Chiqim</Button>
                        </div>
                        <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Kategoriya</label>
                            <select value={txCategory} onChange={e => setTxCategory(e.target.value)} className="w-full h-11 rounded-xl border border-gray-200 dark:border-slate-800 px-3 font-medium bg-white dark:bg-slate-950">
                                {(txType === 'income' ? incomeCategories : expenseCategories).map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
                            </select>
                        </div>
                        <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Summa</label><Input type="number" value={txAmount} onChange={e => setTxAmount(e.target.value)} className="h-11 rounded-xl text-lg font-bold" /></div>
                        <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Tavsif</label><Input value={txDesc} onChange={e => setTxDesc(e.target.value)} className="h-11 rounded-xl" /></div>
                        <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">To&apos;lov usuli</label>
                            <select value={txMethod} onChange={e => setTxMethod(e.target.value as PaymentMethod)} className="w-full h-11 rounded-xl border border-gray-200 dark:border-slate-800 px-3 font-medium bg-white dark:bg-slate-950">
                                {paymentMethods.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
                            </select>
                        </div>
                    </div>
                    <DialogFooter><Button variant="outline" onClick={() => setIsAddOpen(false)} className="rounded-xl h-11">{t("cancel")}</Button><Button onClick={handleAddTx} className={`font-bold rounded-xl h-11 px-6 text-white ${txType === 'income' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-600 hover:bg-red-700'}`}>Saqlash</Button></DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Add Salary Modal */}
            <Dialog open={isSalaryOpen} onOpenChange={setIsSalaryOpen}>
                <DialogContent className="sm:max-w-[450px] rounded-2xl"><DialogHeader><DialogTitle className="text-xl font-bold">Maosh Qo&apos;shish</DialogTitle></DialogHeader>
                    <div className="space-y-4 py-4">
                        <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Xodim</label>
                            <select value={salStaffId} onChange={e => setSalStaffId(e.target.value)} className="w-full h-11 rounded-xl border border-gray-200 dark:border-slate-800 px-3 font-medium bg-white dark:bg-slate-950">
                                <option value="">Tanlang...</option>
                                {staff.map(s => <option key={s.id} value={s.id}>{s.name} ({s.role})</option>)}
                            </select>
                        </div>
                        <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Oy</label><Input type="month" value={salMonth} onChange={e => setSalMonth(e.target.value)} className="h-11 rounded-xl" /></div>
                        <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Asosiy maosh</label><Input type="number" value={salBase} onChange={e => setSalBase(e.target.value)} className="h-11 rounded-xl text-lg font-bold" /></div>
                        <div className="grid grid-cols-2 gap-4">
                            <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Bonus</label><Input type="number" value={salBonus} onChange={e => setSalBonus(e.target.value)} className="h-11 rounded-xl" /></div>
                            <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Chegirma</label><Input type="number" value={salDeductions} onChange={e => setSalDeductions(e.target.value)} className="h-11 rounded-xl" /></div>
                        </div>
                    </div>
                    <DialogFooter><Button variant="outline" onClick={() => setIsSalaryOpen(false)} className="rounded-xl h-11">{t("cancel")}</Button><Button onClick={handleAddSalary} className="bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl h-11 px-6">Qo&apos;shish</Button></DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
