"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Search, Plus, Trash2, Building2, Phone, TrendingUp, TrendingDown, Eye, ArrowUpRight, ArrowDownLeft, DollarSign } from "lucide-react";
import { useSuppliersStore, Supplier } from "@/lib/store/suppliersStore";
import { useTranslation } from "@/lib/i18n/store";
import { toast } from "sonner";

export default function AdminSuppliersPage() {
    const [search, setSearch] = useState("");
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [isViewOpen, setIsViewOpen] = useState(false);
    const [isTxOpen, setIsTxOpen] = useState(false);
    const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
    const { suppliers, addSupplier, deleteSupplier, addTransaction } = useSuppliersStore();
    const { t } = useTranslation();

    const [formName, setFormName] = useState("");
    const [formCompany, setFormCompany] = useState("");
    const [formPhone, setFormPhone] = useState("");
    const [formEmail, setFormEmail] = useState("");
    const [formAddress, setFormAddress] = useState("");

    const [txType, setTxType] = useState<'payment' | 'delivery'>('delivery');
    const [txAmount, setTxAmount] = useState("");
    const [txDesc, setTxDesc] = useState("");

    const filteredSuppliers = suppliers.filter(s =>
        s.name.toLowerCase().includes(search.toLowerCase()) || s.company.toLowerCase().includes(search.toLowerCase())
    );

    const totalDebt = suppliers.reduce((s, sup) => s + Math.max(0, sup.balance), 0);
    const fmt = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n).replace(/,/g, ' ');

    const handleAdd = () => {
        if (!formName.trim()) { toast.error("Ism kerak!"); return; }
        addSupplier({ name: formName, company: formCompany, phone: formPhone, email: formEmail, address: formAddress, status: 'Active' });
        toast.success("Ta'minotchi qo'shildi!");
        setFormName(""); setFormCompany(""); setFormPhone(""); setFormEmail(""); setFormAddress("");
        setIsAddOpen(false);
    };

    const handleAddTx = () => {
        if (!selectedSupplier || !txAmount) return;
        addTransaction(selectedSupplier.id, { type: txType, amount: Number(txAmount), description: txDesc });
        toast.success(txType === 'payment' ? "To'lov qo'shildi" : "Yetkazma qo'shildi");
        setTxAmount(""); setTxDesc(""); setIsTxOpen(false);
    };

    return (
        <div className="p-8 space-y-6 max-w-7xl">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-black text-gray-800 dark:text-gray-100 tracking-tight">{t("suppliersTitle") || "Ta'minotchilar"}</h1>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-500 mt-1">{t("suppliersDesc") || "Ta'minotchilar bilan hisob-kitoblarni boshqarish."}</p>
                </div>
                <Button onClick={() => setIsAddOpen(true)} className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl h-11 px-5 shadow-md">
                    <Plus className="w-4 h-4 mr-2" />{t("addSupplier") || "Ta'minotchi Qo'shish"}
                </Button>
            </div>

            <div className="grid grid-cols-3 gap-4">
                <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-5 flex items-center gap-4"><div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center"><Building2 className="w-6 h-6 text-blue-600" /></div><div><p className="text-sm text-gray-500 dark:text-gray-500 font-medium">Jami</p><p className="text-2xl font-black text-gray-900 dark:text-white">{suppliers.length}</p></div></CardContent></Card>
                <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-5 flex items-center gap-4"><div className="w-12 h-12 rounded-xl bg-red-100 flex items-center justify-center"><TrendingDown className="w-6 h-6 text-red-600" /></div><div><p className="text-sm text-gray-500 dark:text-gray-500 font-medium">Umumiy Qarz</p><p className="text-2xl font-black text-red-600">{fmt(totalDebt)}</p></div></CardContent></Card>
                <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-5 flex items-center gap-4"><div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center"><TrendingUp className="w-6 h-6 text-green-600" /></div><div><p className="text-sm text-gray-500 dark:text-gray-500 font-medium">Faol</p><p className="text-2xl font-black text-green-600">{suppliers.filter(s => s.status === 'Active').length}</p></div></CardContent></Card>
            </div>

            <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl shadow-sm overflow-hidden">
                <div className="p-4 border-b border-gray-100 dark:border-slate-800 flex gap-4 items-center bg-gray-50 dark:bg-slate-950/50">
                    <div className="relative w-80"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" /><Input placeholder="Ta'minotchi qidirish..." className="pl-9 bg-white dark:bg-slate-950 border-gray-200 dark:border-slate-800 rounded-xl h-10 font-medium" value={search} onChange={e => setSearch(e.target.value)} /></div>
                </div>
                <Table>
                    <TableHeader><TableRow className="bg-gray-50 dark:bg-slate-950 hover:bg-gray-50 dark:bg-slate-950 border-b">
                        <TableHead className="font-bold text-gray-500 dark:text-gray-500 w-[100px]">ID</TableHead>
                        <TableHead className="font-bold text-gray-500 dark:text-gray-500">Ismi</TableHead>
                        <TableHead className="font-bold text-gray-500 dark:text-gray-500">Kompaniya</TableHead>
                        <TableHead className="font-bold text-gray-500 dark:text-gray-500">Telefon</TableHead>
                        <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-right">Balans</TableHead>
                        <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-center">Status</TableHead>
                        <TableHead className="w-[160px]"></TableHead>
                    </TableRow></TableHeader>
                    <TableBody>
                        {filteredSuppliers.map(s => (
                            <TableRow key={s.id} className="hover:bg-blue-50/30 transition-colors group border-b">
                                <TableCell className="font-mono text-xs font-bold text-gray-400">{s.id}</TableCell>
                                <TableCell className="font-bold text-gray-900 dark:text-gray-50">{s.name}</TableCell>
                                <TableCell className="text-gray-600 dark:text-gray-400 font-medium">{s.company}</TableCell>
                                <TableCell className="text-gray-600 dark:text-gray-400">{s.phone}</TableCell>
                                <TableCell className="text-right"><span className={`font-bold ${s.balance > 0 ? 'text-red-600' : s.balance < 0 ? 'text-green-600' : 'text-gray-500 dark:text-gray-500'}`}>{s.balance > 0 ? '-' : s.balance < 0 ? '+' : ''}{fmt(Math.abs(s.balance))}</span></TableCell>
                                <TableCell className="text-center"><span className={`px-2.5 py-1 rounded-md text-xs font-bold ${s.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 dark:bg-slate-900 text-gray-500 dark:text-gray-500'}`}>{s.status}</span></TableCell>
                                <TableCell className="text-right"><div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <Button variant="ghost" size="icon" onClick={() => { setSelectedSupplier(s); setIsViewOpen(true); }} className="h-8 w-8 text-blue-600 hover:bg-blue-100 rounded-lg"><Eye className="w-4 h-4" /></Button>
                                    <Button variant="ghost" size="sm" onClick={() => { setSelectedSupplier(s); setIsTxOpen(true); }} className="h-8 text-emerald-600 hover:bg-emerald-50 rounded-lg font-bold text-xs px-2"><DollarSign className="w-3.5 h-3.5 mr-1" />Tx</Button>
                                    <Button variant="ghost" size="icon" onClick={() => { deleteSupplier(s.id); toast.success("O'chirildi"); }} className="h-8 w-8 text-red-500 hover:bg-red-50 rounded-lg"><Trash2 className="w-4 h-4" /></Button>
                                </div></TableCell>
                            </TableRow>
                        ))}
                        {filteredSuppliers.length === 0 && <TableRow><TableCell colSpan={7} className="h-40 text-center text-gray-400">Topilmadi</TableCell></TableRow>}
                    </TableBody>
                </Table>
            </div>

            {/* Add Modal */}
            <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                <DialogContent className="sm:max-w-[500px] rounded-2xl"><DialogHeader><DialogTitle className="text-xl font-bold">Ta&apos;minotchi Qo&apos;shish</DialogTitle></DialogHeader>
                    <div className="space-y-4 py-4">
                        <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Ismi *</label><Input value={formName} onChange={e => setFormName(e.target.value)} className="h-11 rounded-xl" /></div>
                        <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Kompaniya</label><Input value={formCompany} onChange={e => setFormCompany(e.target.value)} className="h-11 rounded-xl" /></div>
                        <div className="grid grid-cols-2 gap-4">
                            <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 flex items-center"><Phone className="w-3.5 h-3.5 mr-1.5" />Telefon</label><Input value={formPhone} onChange={e => setFormPhone(e.target.value)} className="h-11 rounded-xl" /></div>
                            <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Email</label><Input value={formEmail} onChange={e => setFormEmail(e.target.value)} className="h-11 rounded-xl" /></div>
                        </div>
                        <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Manzil</label><Input value={formAddress} onChange={e => setFormAddress(e.target.value)} className="h-11 rounded-xl" /></div>
                    </div>
                    <DialogFooter><Button variant="outline" onClick={() => setIsAddOpen(false)} className="rounded-xl h-11">{t("cancel")}</Button><Button onClick={handleAdd} className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl h-11 px-6">Qo&apos;shish</Button></DialogFooter>
                </DialogContent>
            </Dialog>

            {/* View Detail */}
            <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
                <DialogContent className="sm:max-w-[550px] rounded-2xl max-h-[80vh] overflow-y-auto"><DialogHeader><DialogTitle className="text-xl font-bold">{selectedSupplier?.name}</DialogTitle></DialogHeader>
                    {selectedSupplier && <div className="space-y-4 py-2">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="bg-gray-50 dark:bg-slate-950 p-4 rounded-xl"><p className="text-xs text-gray-500 dark:text-gray-500 mb-1">Telefon</p><p className="font-bold">{selectedSupplier.phone}</p></div>
                            <div className={`p-4 rounded-xl ${selectedSupplier.balance > 0 ? 'bg-red-50' : 'bg-green-50'}`}><p className="text-xs text-gray-500 dark:text-gray-500 mb-1">Balans</p><p className={`text-xl font-black ${selectedSupplier.balance > 0 ? 'text-red-600' : 'text-green-600'}`}>{fmt(Math.abs(selectedSupplier.balance))}</p></div>
                        </div>
                        <h4 className="font-bold text-sm text-gray-600 dark:text-gray-400">Tranzaksiyalar</h4>
                        <div className="space-y-2 max-h-60 overflow-y-auto">
                            {selectedSupplier.transactions.length === 0 && <p className="text-sm text-gray-400 text-center py-4">Tranzaksiya yo&apos;q</p>}
                            {selectedSupplier.transactions.map(tx => (
                                <div key={tx.id} className="flex items-center justify-between bg-gray-50 dark:bg-slate-950 p-3 rounded-xl">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${tx.type === 'payment' ? 'bg-green-100' : 'bg-blue-100'}`}>
                                            {tx.type === 'payment' ? <ArrowUpRight className="w-4 h-4 text-green-600" /> : <ArrowDownLeft className="w-4 h-4 text-blue-600" />}
                                        </div>
                                        <div><p className="text-sm font-bold">{tx.description}</p><p className="text-xs text-gray-400">{new Date(tx.date).toLocaleDateString()}</p></div>
                                    </div>
                                    <span className={`font-bold ${tx.type === 'payment' ? 'text-green-600' : 'text-red-600'}`}>{tx.type === 'payment' ? '-' : '+'}{fmt(Math.abs(tx.amount))}</span>
                                </div>
                            ))}
                        </div>
                    </div>}
                </DialogContent>
            </Dialog>

            {/* Add Tx */}
            <Dialog open={isTxOpen} onOpenChange={setIsTxOpen}>
                <DialogContent className="sm:max-w-[400px] rounded-2xl"><DialogHeader><DialogTitle className="text-xl font-bold">Tranzaksiya</DialogTitle></DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="flex gap-2">
                            <Button variant={txType === 'delivery' ? 'default' : 'outline'} onClick={() => setTxType('delivery')} className={`flex-1 rounded-xl h-11 font-bold ${txType === 'delivery' ? 'bg-blue-600 text-white' : ''}`}><ArrowDownLeft className="w-4 h-4 mr-2" />Yetkazma</Button>
                            <Button variant={txType === 'payment' ? 'default' : 'outline'} onClick={() => setTxType('payment')} className={`flex-1 rounded-xl h-11 font-bold ${txType === 'payment' ? 'bg-green-600 text-white' : ''}`}><ArrowUpRight className="w-4 h-4 mr-2" />To&apos;lov</Button>
                        </div>
                        <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Summa</label><Input type="number" value={txAmount} onChange={e => setTxAmount(e.target.value)} className="h-11 rounded-xl text-lg font-bold" /></div>
                        <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Tavsif</label><Input value={txDesc} onChange={e => setTxDesc(e.target.value)} className="h-11 rounded-xl" /></div>
                    </div>
                    <DialogFooter><Button variant="outline" onClick={() => setIsTxOpen(false)} className="rounded-xl h-11">{t("cancel")}</Button><Button onClick={handleAddTx} className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl h-11 px-6">Saqlash</Button></DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
