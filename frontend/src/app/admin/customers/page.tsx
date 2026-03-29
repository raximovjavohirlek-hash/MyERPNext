"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Search, Filter, Plus, Edit, Trash2, Phone, Mail, Star, UserPlus, ShoppingBag, Award, Eye } from "lucide-react";
import { useCustomersStore, Customer } from "@/lib/store/customersStore";
import { useTranslation } from "@/lib/i18n/store";
import { toast } from "sonner";

const tierColors: Record<string, string> = {
    Bronze: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
    Silver: "bg-gray-200 dark:bg-slate-800 text-gray-700 dark:bg-gray-700 dark:text-gray-300",
    Gold: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
    Platinum: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
};

export default function AdminCustomersPage() {
    const [search, setSearch] = useState("");
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [isViewOpen, setIsViewOpen] = useState(false);
    const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
    const [filterTag, setFilterTag] = useState("");
    const { customers, isLoading, fetchCustomers, addCustomer, deleteCustomer } = useCustomersStore();
    const { t } = useTranslation();

    // Backend'dan ma'lumot yuklash
    useEffect(() => {
        const branchId = localStorage.getItem('nextpos-branch-id') || undefined;
        fetchCustomers(branchId);
    }, []);

    // Form state
    const [formName, setFormName] = useState("");
    const [formPhone, setFormPhone] = useState("");
    const [formEmail, setFormEmail] = useState("");
    const [formBirthday, setFormBirthday] = useState("");
    const [formNotes, setFormNotes] = useState("");
    const [formTags, setFormTags] = useState("");

    const filteredCustomers = customers.filter(c => {
        const matchesSearch = c.name.toLowerCase().includes(search.toLowerCase()) ||
            c.phone.includes(search) ||
            c.id.toLowerCase().includes(search.toLowerCase());
        const matchesTag = !filterTag || c.tags.some(tag => tag.toLowerCase().includes(filterTag.toLowerCase()));
        return matchesSearch && matchesTag;
    });

    const totalCustomers = customers.length;
    const totalSpentAll = customers.reduce((s, c) => s + c.totalSpent, 0);
    const avgSpent = totalCustomers > 0 ? totalSpentAll / totalCustomers : 0;
    const vipCount = customers.filter(c => c.tier === 'Gold' || c.tier === 'Platinum').length;

    const formatCurrency = (amount: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(amount);

    const handleAdd = () => {
        if (!formName.trim() || !formPhone.trim()) {
            toast.error(t('customerNameRequired') || "Ism va telefon raqami kerak!");
            return;
        }
        addCustomer({
            name: formName.trim(),
            phone: formPhone.trim(),
            email: formEmail.trim(),
            birthday: formBirthday,
            tags: formTags ? formTags.split(',').map(t => t.trim()).filter(Boolean) : [],
            notes: formNotes.trim(),
        });
        toast.success(t('customerAdded') || "Mijoz qo'shildi!");
        resetForm();
        setIsAddOpen(false);
    };

    const resetForm = () => {
        setFormName(""); setFormPhone(""); setFormEmail(""); setFormBirthday(""); setFormNotes(""); setFormTags("");
    };

    const handleView = (customer: Customer) => {
        setSelectedCustomer(customer);
        setIsViewOpen(true);
    };

    return (
        <div className="p-8 space-y-6 max-w-7xl">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-black text-gray-800 dark:text-gray-100 tracking-tight">{t("customersTitle") || "Mijozlar Bazasi"}</h1>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-1">{t("customersDesc") || "CRM — mijozlarni boshqarish, tarix va sodiqlik dasturi."}</p>
                </div>
                <Button onClick={() => setIsAddOpen(true)} className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl h-11 px-5 shadow-md">
                    <UserPlus className="w-4 h-4 mr-2" />
                    {t("addCustomer") || "Mijoz Qo'shish"}
                </Button>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-4 gap-4">
                <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl">
                    <CardContent className="p-5 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                            <UserPlus className="w-6 h-6 text-blue-600" />
                        </div>
                        <div>
                            <p className="text-sm text-gray-500 dark:text-gray-500 font-medium">{t("totalCustomers") || "Jami Mijozlar"}</p>
                            <p className="text-2xl font-black text-gray-900 dark:text-white">{totalCustomers}</p>
                        </div>
                    </CardContent>
                </Card>
                <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl">
                    <CardContent className="p-5 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                            <ShoppingBag className="w-6 h-6 text-emerald-600" />
                        </div>
                        <div>
                            <p className="text-sm text-gray-500 dark:text-gray-500 font-medium">{t("totalCustomerSpent") || "Umumiy Xarid"}</p>
                            <p className="text-2xl font-black text-gray-900 dark:text-white">{formatCurrency(totalSpentAll)}</p>
                        </div>
                    </CardContent>
                </Card>
                <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl">
                    <CardContent className="p-5 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                            <Star className="w-6 h-6 text-amber-600" />
                        </div>
                        <div>
                            <p className="text-sm text-gray-500 dark:text-gray-500 font-medium">{t("avgSpent") || "O'rtacha Xarid"}</p>
                            <p className="text-2xl font-black text-gray-900 dark:text-white">{formatCurrency(avgSpent)}</p>
                        </div>
                    </CardContent>
                </Card>
                <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl">
                    <CardContent className="p-5 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                            <Award className="w-6 h-6 text-purple-600" />
                        </div>
                        <div>
                            <p className="text-sm text-gray-500 dark:text-gray-500 font-medium">{t("vipCustomers") || "VIP Mijozlar"}</p>
                            <p className="text-2xl font-black text-gray-900 dark:text-white">{vipCount}</p>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Table */}
            <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl shadow-sm overflow-hidden">
                <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex gap-4 items-center bg-gray-50 dark:bg-slate-950/50 dark:bg-gray-800/50">
                    <div className="relative w-80">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                        <Input
                            placeholder={t("searchCustomers") || "Ismi, telefoni yoki ID bo'yicha qidirish..."}
                            className="pl-9 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 rounded-xl h-10 font-medium"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <Button variant="outline" className="h-10 rounded-xl font-bold border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
                        <Filter className="w-4 h-4 mr-2" />
                        {t("filter") || "Filtr"}
                    </Button>
                </div>

                <Table>
                    <TableHeader>
                        <TableRow className="bg-gray-50 dark:bg-gray-800/80 hover:bg-gray-50 dark:bg-slate-950 dark:hover:bg-gray-800/80 border-b dark:border-gray-800">
                            <TableHead className="font-bold text-gray-500 dark:text-gray-500 w-[100px]">ID</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-500">{t("customerName") || "Ismi"}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-500">{t("phone") || "Telefon"}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-center">{t("visits") || "Tashriflar"}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-right">{t("totalSpent") || "Umumiy Xarid"}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-center">{t("loyaltyPoints") || "Ballar"}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-center">{t("tier") || "Daraja"}</TableHead>
                            <TableHead className="font-bold text-gray-500 dark:text-gray-500 text-right w-[140px]"></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filteredCustomers.map((c) => (
                            <TableRow key={c.id} className="hover:bg-blue-50/30 dark:hover:bg-blue-900/20 transition-colors group border-b dark:border-gray-800">
                                <TableCell className="font-mono text-xs font-bold text-gray-400">{c.id}</TableCell>
                                <TableCell>
                                    <div>
                                        <span className="font-bold text-gray-900 dark:text-gray-100">{c.name}</span>
                                        {c.tags.length > 0 && (
                                            <div className="flex gap-1 mt-1">
                                                {c.tags.map(tag => (
                                                    <span key={tag} className="text-[10px] px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded-md font-bold dark:bg-blue-900/30 dark:text-blue-400">{tag}</span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </TableCell>
                                <TableCell className="text-gray-600 dark:text-gray-400 font-medium">{c.phone}</TableCell>
                                <TableCell className="text-center font-bold text-gray-600 dark:text-gray-300">{c.visitCount}</TableCell>
                                <TableCell className="text-right font-bold text-gray-900 dark:text-gray-100">{formatCurrency(c.totalSpent)} <span className="text-xs text-gray-400">{t("currency")}</span></TableCell>
                                <TableCell className="text-center font-bold text-amber-600">{formatCurrency(c.loyaltyPoints)}</TableCell>
                                <TableCell className="text-center">
                                    <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${tierColors[c.tier] || ''}`}>{c.tier}</span>
                                </TableCell>
                                <TableCell className="text-right">
                                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <Button variant="ghost" size="icon" onClick={() => handleView(c)} className="h-8 w-8 text-blue-600 hover:bg-blue-100 rounded-lg">
                                            <Eye className="w-4 h-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-gray-500 dark:text-gray-500 hover:bg-gray-100 dark:bg-slate-900 rounded-lg">
                                            <Edit className="w-4 h-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" onClick={() => { deleteCustomer(c.id); toast.success(t("customerDeleted") || "Mijoz o'chirildi"); }} className="h-8 w-8 text-red-500 hover:bg-red-50 rounded-lg">
                                            <Trash2 className="w-4 h-4" />
                                        </Button>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                        {filteredCustomers.length === 0 && (
                            <TableRow>
                                <TableCell colSpan={8} className="h-40 text-center text-gray-400 font-medium">
                                    {t("noCustomersFound") || "Mijoz topilmadi"}
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>

            {/* Add Customer Modal */}
            <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                <DialogContent className="sm:max-w-[500px] rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-bold">{t("addCustomer") || "Mijoz Qo'shish"}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div>
                            <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">{t("customerName") || "Ismi"} *</label>
                            <Input value={formName} onChange={e => setFormName(e.target.value)} placeholder="Aziz Karimov" className="h-11 rounded-xl" />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 flex items-center"><Phone className="w-3.5 h-3.5 mr-1.5" />{t("phone") || "Telefon"} *</label>
                                <Input value={formPhone} onChange={e => setFormPhone(e.target.value)} placeholder="+998 90 123 45 67" className="h-11 rounded-xl" />
                            </div>
                            <div>
                                <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 flex items-center"><Mail className="w-3.5 h-3.5 mr-1.5" />Email</label>
                                <Input value={formEmail} onChange={e => setFormEmail(e.target.value)} placeholder="email@mail.uz" className="h-11 rounded-xl" />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">{t("birthday") || "Tug'ilgan kun"}</label>
                                <Input type="date" value={formBirthday} onChange={e => setFormBirthday(e.target.value)} className="h-11 rounded-xl" />
                            </div>
                            <div>
                                <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">{t("tags") || "Teglar"}</label>
                                <Input value={formTags} onChange={e => setFormTags(e.target.value)} placeholder="VIP, Ulgurji" className="h-11 rounded-xl" />
                            </div>
                        </div>
                        <div>
                            <label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">{t("notes") || "Izoh"}</label>
                            <Input value={formNotes} onChange={e => setFormNotes(e.target.value)} placeholder="Eslatma..." className="h-11 rounded-xl" />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsAddOpen(false)} className="rounded-xl h-11">{t("cancel")}</Button>
                        <Button onClick={handleAdd} className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl h-11 px-6">{t("addCustomer") || "Qo'shish"}</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* View Customer Detail Modal */}
            <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
                <DialogContent className="sm:max-w-[550px] rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-bold">{selectedCustomer?.name}</DialogTitle>
                    </DialogHeader>
                    {selectedCustomer && (
                        <div className="space-y-4 py-2">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-xl">
                                    <p className="text-xs text-gray-500 dark:text-gray-500 mb-1">{t("phone") || "Telefon"}</p>
                                    <p className="font-bold text-gray-900 dark:text-white">{selectedCustomer.phone}</p>
                                </div>
                                <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-xl">
                                    <p className="text-xs text-gray-500 dark:text-gray-500 mb-1">Email</p>
                                    <p className="font-bold text-gray-900 dark:text-white">{selectedCustomer.email || "—"}</p>
                                </div>
                            </div>
                            <div className="grid grid-cols-3 gap-3">
                                <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-xl text-center">
                                    <p className="text-xs text-blue-600 mb-1">{t("visits") || "Tashriflar"}</p>
                                    <p className="text-2xl font-black text-blue-700">{selectedCustomer.visitCount}</p>
                                </div>
                                <div className="bg-emerald-50 dark:bg-emerald-900/20 p-4 rounded-xl text-center">
                                    <p className="text-xs text-emerald-600 mb-1">{t("totalSpent") || "Xarid"}</p>
                                    <p className="text-lg font-black text-emerald-700">{formatCurrency(selectedCustomer.totalSpent)}</p>
                                </div>
                                <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-xl text-center">
                                    <p className="text-xs text-amber-600 mb-1">{t("loyaltyPoints") || "Ballar"}</p>
                                    <p className="text-2xl font-black text-amber-700">{formatCurrency(selectedCustomer.loyaltyPoints)}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <span className={`px-3 py-1.5 rounded-lg text-sm font-bold ${tierColors[selectedCustomer.tier]}`}>{selectedCustomer.tier}</span>
                                {selectedCustomer.tags.map(tag => (
                                    <span key={tag} className="px-2 py-1 text-xs bg-gray-100 dark:bg-slate-900 text-gray-600 dark:text-gray-400 rounded-md font-bold">{tag}</span>
                                ))}
                            </div>
                            {selectedCustomer.notes && (
                                <div className="bg-yellow-50 dark:bg-yellow-900/20 p-3 rounded-xl">
                                    <p className="text-xs text-yellow-600 mb-1">{t("notes") || "Izoh"}</p>
                                    <p className="text-sm text-gray-700 dark:text-gray-300">{selectedCustomer.notes}</p>
                                </div>
                            )}
                            {selectedCustomer.purchases.length > 0 && (
                                <div>
                                    <h4 className="font-bold text-sm text-gray-600 dark:text-gray-400 mb-2">{t("purchaseHistory") || "Xarid tarixi"}</h4>
                                    <div className="space-y-2 max-h-40 overflow-y-auto">
                                        {selectedCustomer.purchases.slice(0, 10).map(p => (
                                            <div key={p.orderId} className="flex justify-between items-center text-sm bg-gray-50 dark:bg-gray-800 p-2.5 rounded-lg">
                                                <span className="font-mono text-xs text-gray-400">{p.orderId}</span>
                                                <span className="font-bold">{formatCurrency(p.amount)} {t("currency")}</span>
                                                <span className="text-xs text-gray-400">{new Date(p.date).toLocaleDateString()}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
