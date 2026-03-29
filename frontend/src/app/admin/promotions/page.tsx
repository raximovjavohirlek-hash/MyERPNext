"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Search, Plus, Trash2, Tag, Percent, Gift, Zap, ToggleLeft, ToggleRight, Calendar } from "lucide-react";
import { usePromotionsStore, Promotion, PromoType } from "@/lib/store/promotionsStore";
import { useCategoriesStore } from "@/lib/store/categoriesStore";
import { useTranslation } from "@/lib/i18n/store";
import { toast } from "sonner";

const promoTypeLabels: Record<PromoType, { label: string; icon: typeof Percent; color: string }> = {
    percentage: { label: 'Foiz chegirma', icon: Percent, color: 'bg-blue-100 text-blue-700' },
    fixed: { label: 'Qat\'iy summa', icon: Tag, color: 'bg-emerald-100 text-emerald-700' },
    buy_x_get_y: { label: 'X+Y aksiya', icon: Gift, color: 'bg-purple-100 text-purple-700' },
    bundle: { label: 'To\'plam', icon: Zap, color: 'bg-amber-100 text-amber-700' },
};

export default function AdminPromotionsPage() {
    const { promotions, addPromotion, deletePromotion, togglePromotion } = usePromotionsStore();
    const { categories } = useCategoriesStore();
    const { t } = useTranslation();
    const [search, setSearch] = useState("");
    const [isAddOpen, setIsAddOpen] = useState(false);

    const [formName, setFormName] = useState("");
    const [formDesc, setFormDesc] = useState("");
    const [formType, setFormType] = useState<PromoType>('percentage');
    const [formValue, setFormValue] = useState("");
    const [formBuyQty, setFormBuyQty] = useState("2");
    const [formGetQty, setFormGetQty] = useState("1");
    const [formTarget, setFormTarget] = useState<'all' | 'category'>('all');
    const [formTargetId, setFormTargetId] = useState("");
    const [formStart, setFormStart] = useState(new Date().toISOString().split('T')[0]);
    const [formEnd, setFormEnd] = useState("");
    const [formMin, setFormMin] = useState("0");
    const [formMax, setFormMax] = useState("0");

    const filtered = promotions.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
    const activeCount = promotions.filter(p => p.isActive).length;
    const fmt = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n).replace(/,/g, ' ');

    const handleAdd = () => {
        if (!formName.trim() || !formEnd) { toast.error("Nom va tugash sanasini kiriting!"); return; }
        addPromotion({
            name: formName, description: formDesc, type: formType, value: Number(formValue) || 0,
            buyQty: Number(formBuyQty), getQty: Number(formGetQty), target: formTarget,
            targetId: formTargetId, startDate: formStart, endDate: formEnd,
            isActive: true, minPurchaseAmount: Number(formMin) || 0, maxDiscountAmount: Number(formMax) || 0,
        });
        toast.success("Aksiya qo'shildi!");
        setFormName(""); setFormDesc(""); setFormValue(""); setFormEnd("");
        setIsAddOpen(false);
    };

    return (
        <div className="p-8 space-y-6 max-w-7xl">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-black text-gray-800 dark:text-gray-100 tracking-tight">{t("promotionsTitle") || "Promo Aksiyalar"}</h1>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-500 mt-1">{t("promotionsDesc") || "Chegirmalar, aksiyalar va kampaniyalarni boshqarish."}</p>
                </div>
                <Button onClick={() => setIsAddOpen(true)} className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl h-11 px-5 shadow-md">
                    <Plus className="w-4 h-4 mr-2" />Aksiya Qo&apos;shish
                </Button>
            </div>

            <div className="grid grid-cols-3 gap-4">
                <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-5 flex items-center gap-4"><div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center"><Tag className="w-6 h-6 text-blue-600" /></div><div><p className="text-sm text-gray-500 dark:text-gray-500">Jami</p><p className="text-2xl font-black">{promotions.length}</p></div></CardContent></Card>
                <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-5 flex items-center gap-4"><div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center"><Zap className="w-6 h-6 text-green-600" /></div><div><p className="text-sm text-gray-500 dark:text-gray-500">Faol</p><p className="text-2xl font-black text-green-600">{activeCount}</p></div></CardContent></Card>
                <Card className="border-0 shadow-sm bg-white dark:bg-gray-900 rounded-2xl"><CardContent className="p-5 flex items-center gap-4"><div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center"><Gift className="w-6 h-6 text-amber-600" /></div><div><p className="text-sm text-gray-500 dark:text-gray-500">Umumiy foydalanish</p><p className="text-2xl font-black text-amber-600">{promotions.reduce((s, p) => s + p.usageCount, 0)}</p></div></CardContent></Card>
            </div>

            <div className="p-4 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm">
                <div className="relative w-80 mb-4"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" /><Input placeholder="Aksiya qidirish..." className="pl-9 bg-gray-50 dark:bg-slate-950 border-gray-200 dark:border-slate-800 rounded-xl h-10 font-medium" value={search} onChange={e => setSearch(e.target.value)} /></div>
                <div className="space-y-3">
                    {filtered.map(p => {
                        const typeInfo = promoTypeLabels[p.type];
                        const Icon = typeInfo.icon;
                        const isExpired = new Date(p.endDate) < new Date();
                        return (
                            <div key={p.id} className={`p-5 rounded-2xl border transition-all ${p.isActive && !isExpired ? 'border-blue-200 bg-blue-50/30 dark:bg-blue-900/10' : 'border-gray-100 dark:border-slate-800 bg-gray-50 dark:bg-slate-950/50 opacity-60'}`}>
                                <div className="flex items-start justify-between">
                                    <div className="flex items-start gap-4">
                                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${typeInfo.color}`}><Icon className="w-6 h-6" /></div>
                                        <div>
                                            <h3 className="font-bold text-gray-900 dark:text-white text-lg">{p.name}</h3>
                                            <p className="text-sm text-gray-500 dark:text-gray-500 mt-0.5">{p.description}</p>
                                            <div className="flex items-center gap-3 mt-2">
                                                <span className={`px-2 py-0.5 rounded-md text-xs font-bold ${typeInfo.color}`}>{typeInfo.label}</span>
                                                {p.type === 'percentage' && <span className="text-sm font-black text-blue-600">{p.value}%</span>}
                                                {p.type === 'fixed' && <span className="text-sm font-black text-emerald-600">{fmt(p.value)} {t("currency")}</span>}
                                                {p.type === 'buy_x_get_y' && <span className="text-sm font-bold text-purple-600">{p.buyQty}+{p.getQty}</span>}
                                                <span className="flex items-center text-xs text-gray-400"><Calendar className="w-3 h-3 mr-1" />{p.startDate} — {p.endDate}</span>
                                                {isExpired && <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-red-100 text-red-600">Muddati tugagan</span>}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs text-gray-400 mr-2">{p.usageCount} marta</span>
                                        <Button variant="ghost" size="icon" onClick={() => togglePromotion(p.id)} className="h-9 w-9 rounded-lg">
                                            {p.isActive ? <ToggleRight className="w-6 h-6 text-green-600" /> : <ToggleLeft className="w-6 h-6 text-gray-400" />}
                                        </Button>
                                        <Button variant="ghost" size="icon" onClick={() => { deletePromotion(p.id); toast.success("O'chirildi"); }} className="h-8 w-8 text-red-500 hover:bg-red-50 rounded-lg"><Trash2 className="w-4 h-4" /></Button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                    {filtered.length === 0 && <p className="text-center text-gray-400 py-12">Aksiya topilmadi</p>}
                </div>
            </div>

            {/* Add Promo Modal */}
            <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                <DialogContent className="sm:max-w-[500px] rounded-2xl max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle className="text-xl font-bold">Aksiya Qo&apos;shish</DialogTitle></DialogHeader>
                    <div className="space-y-4 py-4">
                        <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Nomi *</label><Input value={formName} onChange={e => setFormName(e.target.value)} placeholder="10% Bahorgi chegirma" className="h-11 rounded-xl" /></div>
                        <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Tavsif</label><Input value={formDesc} onChange={e => setFormDesc(e.target.value)} className="h-11 rounded-xl" /></div>
                        <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Turi</label>
                            <select value={formType} onChange={e => setFormType(e.target.value as PromoType)} className="w-full h-11 rounded-xl border border-gray-200 dark:border-slate-800 px-3 font-medium bg-white dark:bg-slate-950">
                                {Object.entries(promoTypeLabels).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                            </select>
                        </div>
                        {(formType === 'percentage' || formType === 'fixed') && (
                            <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">{formType === 'percentage' ? 'Foiz (%)' : 'Summa'}</label><Input type="number" value={formValue} onChange={e => setFormValue(e.target.value)} className="h-11 rounded-xl" /></div>
                        )}
                        {formType === 'buy_x_get_y' && (
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Sotib oling (X)</label><Input type="number" value={formBuyQty} onChange={e => setFormBuyQty(e.target.value)} className="h-11 rounded-xl" /></div>
                                <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Bepul (Y)</label><Input type="number" value={formGetQty} onChange={e => setFormGetQty(e.target.value)} className="h-11 rounded-xl" /></div>
                            </div>
                        )}
                        <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Nishon</label>
                            <select value={formTarget} onChange={e => setFormTarget(e.target.value as 'all' | 'category')} className="w-full h-11 rounded-xl border border-gray-200 dark:border-slate-800 px-3 font-medium bg-white dark:bg-slate-950">
                                <option value="all">Barcha mahsulotlar</option>
                                <option value="category">Kategoriya</option>
                            </select>
                        </div>
                        {formTarget === 'category' && (
                            <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Kategoriya</label>
                                <select value={formTargetId} onChange={e => setFormTargetId(e.target.value)} className="w-full h-11 rounded-xl border border-gray-200 dark:border-slate-800 px-3 font-medium bg-white dark:bg-slate-950">
                                    <option value="">Tanlang</option>
                                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                            </div>
                        )}
                        <div className="grid grid-cols-2 gap-4">
                            <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Boshlanish</label><Input type="date" value={formStart} onChange={e => setFormStart(e.target.value)} className="h-11 rounded-xl" /></div>
                            <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Tugash *</label><Input type="date" value={formEnd} onChange={e => setFormEnd(e.target.value)} className="h-11 rounded-xl" /></div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Min. xarid</label><Input type="number" value={formMin} onChange={e => setFormMin(e.target.value)} className="h-11 rounded-xl" /></div>
                            <div><label className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 block">Maks. chegirma</label><Input type="number" value={formMax} onChange={e => setFormMax(e.target.value)} className="h-11 rounded-xl" /></div>
                        </div>
                    </div>
                    <DialogFooter><Button variant="outline" onClick={() => setIsAddOpen(false)} className="rounded-xl h-11">{t("cancel")}</Button><Button onClick={handleAdd} className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl h-11 px-6">Qo&apos;shish</Button></DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
