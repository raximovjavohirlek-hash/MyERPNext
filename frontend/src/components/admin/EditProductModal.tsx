import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/lib/i18n/store";
import { useProductsStore, Product } from "@/lib/store/productsStore";
import { Save, TrendingUp, AlertTriangle, DollarSign, Package, Tag, BarChart3 } from "lucide-react";

interface EditProductModalProps {
    product: Product | null;
    open: boolean;
    onClose: () => void;
}

function productToFormState(product: Product) {
    return {
        name: product.name,
        costPrice: product.costPrice?.toString() || "",
        price: product.price.toString(),
        wholesalePrice: product.wholesalePrice?.toString() || "",
        category: product.category,
        sku: product.sku,
        stock: product.stock.toString(),
        image: product.image,
    };
}

function EditProductModalForm({ product, onClose }: { product: Product; onClose: () => void }) {
    const { t } = useTranslation();
    const { editProduct } = useProductsStore();

    const [formData, setFormData] = useState(() => productToFormState(product));

    const fmt = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n).replace(/,/g, ' ');

    const costPrice = Number(formData.costPrice) || 0;
    const sellingPrice = Number(formData.price) || 0;
    const wholesalePrice = Number(formData.wholesalePrice) || 0;
    const stockCount = Number(formData.stock) || 0;

    const profitPerUnit = sellingPrice - costPrice;
    const profitMargin = sellingPrice > 0 ? ((profitPerUnit / sellingPrice) * 100) : 0;
    const totalInvestment = costPrice * stockCount;
    const totalPotentialRevenue = sellingPrice * stockCount;
    const totalPotentialProfit = profitPerUnit * stockCount;
    const wholesaleProfit = wholesalePrice > 0 ? wholesalePrice - costPrice : 0;

    const profitColor = profitPerUnit > 0 ? 'text-green-600 dark:text-green-400' : profitPerUnit < 0 ? 'text-red-600 dark:text-red-400' : 'text-gray-400';
    const profitBg = profitPerUnit > 0 ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800' : profitPerUnit < 0 ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800' : 'bg-gray-50 dark:bg-gray-800/50 border-gray-200 dark:border-gray-700';

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!product || !formData.name || !formData.price || !formData.category || !formData.sku) return;

        editProduct(product.id, {
            name: formData.name,
            price: sellingPrice,
            costPrice: costPrice || undefined,
            wholesalePrice: wholesalePrice || undefined,
            category: formData.category,
            sku: formData.sku,
            stock: stockCount,
            image: formData.image
        });

        onClose();
    };

    return (
        <DialogContent className="sm:max-w-[560px] bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 rounded-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="text-xl font-black text-gray-900 dark:text-gray-100">
                        ✏️ {t("editProduct") || "Mahsulotni tahrirlash"}
                    </DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 pt-4">
                    {/* Product Name */}
                    <div className="space-y-2">
                        <Label htmlFor="edit-name" className="text-gray-700 dark:text-gray-300 font-bold flex items-center gap-1.5">
                            <Package className="w-3.5 h-3.5 text-blue-500" />{t("product")}
                        </Label>
                        <Input id="edit-name" required className="rounded-xl border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 h-11"
                            value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                    </div>

                    {/* Price Section */}
                    <div className="bg-gray-50 dark:bg-gray-800/30 rounded-xl p-4 space-y-3 border border-gray-100 dark:border-gray-800">
                        <p className="text-xs font-black text-gray-500 dark:text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                            <DollarSign className="w-3.5 h-3.5" />{t("pricingInfo") || "Narx ma'lumotlari"}
                        </p>
                        <div className="grid grid-cols-3 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-costPrice" className="text-xs text-gray-600 dark:text-gray-400 font-bold">{t("costPrice")}</Label>
                                <Input id="edit-costPrice" type="number" min="0" placeholder="0"
                                    className="rounded-xl border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800 h-10 font-bold"
                                    value={formData.costPrice} onChange={e => setFormData({ ...formData, costPrice: e.target.value })} />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-price" className="text-xs text-gray-600 dark:text-gray-400 font-bold">{t("sellingPrice")}</Label>
                                <Input id="edit-price" type="number" required min="0" placeholder="0"
                                    className="rounded-xl border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800 h-10 font-bold"
                                    value={formData.price} onChange={e => setFormData({ ...formData, price: e.target.value })} />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-wholesalePrice" className="text-xs text-gray-600 dark:text-gray-400 font-bold">{t("wholesalePrice")}</Label>
                                <Input id="edit-wholesalePrice" type="number" min="0" placeholder="0"
                                    className="rounded-xl border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800 h-10 font-bold"
                                    value={formData.wholesalePrice} onChange={e => setFormData({ ...formData, wholesalePrice: e.target.value })} />
                            </div>
                        </div>
                    </div>

                    {/* Live Profit Calculation */}
                    {(costPrice > 0 || sellingPrice > 0) && (
                        <div className={`rounded-xl p-4 border ${profitBg} transition-all`}>
                            <div className="flex items-center gap-2 mb-3">
                                {profitPerUnit > 0 ? <TrendingUp className="w-4 h-4 text-green-600" /> : <AlertTriangle className="w-4 h-4 text-red-500" />}
                                <span className="text-xs font-black uppercase tracking-wider text-gray-600 dark:text-gray-400 flex items-center gap-1">
                                    <BarChart3 className="w-3 h-3" />{t("profitAnalysis")}
                                </span>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <p className="text-[10px] font-bold text-gray-500 dark:text-gray-500">{t("profitPerUnit")}</p>
                                    <p className={`text-lg font-black ${profitColor}`}>
                                        {profitPerUnit >= 0 ? '+' : ''}{fmt(profitPerUnit)} {t("currency")}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-[10px] font-bold text-gray-500 dark:text-gray-500">{t("profitMargin")}</p>
                                    <p className={`text-lg font-black ${profitColor}`}>{profitMargin.toFixed(1)}%</p>
                                </div>
                                {stockCount > 0 && (
                                    <>
                                        <div>
                                            <p className="text-[10px] font-bold text-gray-500 dark:text-gray-500">{t("totalInvestment")}</p>
                                            <p className="text-sm font-black text-gray-700 dark:text-gray-300">{fmt(totalInvestment)} {t("currency")}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-bold text-gray-500 dark:text-gray-500">{t("expectedRevenue")}</p>
                                            <p className="text-sm font-black text-blue-600 dark:text-blue-400">{fmt(totalPotentialRevenue)} {t("currency")}</p>
                                        </div>
                                        <div className="col-span-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                                            <div className="flex justify-between items-center">
                                                <p className="text-xs font-bold text-gray-500 dark:text-gray-500">{t("totalProfit")} ({stockCount} {t("pcs")})</p>
                                                <p className={`text-xl font-black ${profitColor}`}>
                                                    {profitPerUnit >= 0 ? '+' : ''}{fmt(totalPotentialProfit)} {t("currency")}
                                                </p>
                                            </div>
                                        </div>
                                    </>
                                )}
                                {wholesalePrice > 0 && costPrice > 0 && (
                                    <div className="col-span-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                                        <div className="flex justify-between items-center">
                                            <p className="text-xs font-bold text-gray-500 dark:text-gray-500">{t("wholesaleProfit")}</p>
                                            <p className={`text-sm font-black ${wholesaleProfit > 0 ? 'text-green-600' : 'text-red-600'}`}>
                                                {wholesaleProfit >= 0 ? '+' : ''}{fmt(wholesaleProfit)} {t("currency")}
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* SKU, Category, Stock */}
                    <div className="grid grid-cols-3 gap-3">
                        <div className="space-y-1.5">
                            <Label htmlFor="edit-sku" className="text-xs text-gray-700 dark:text-gray-300 font-bold flex items-center gap-1">
                                <Tag className="w-3 h-3 text-gray-400" />{t("sku")}
                            </Label>
                            <Input id="edit-sku" required className="rounded-xl border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 h-10 uppercase font-mono"
                                value={formData.sku} onChange={e => setFormData({ ...formData, sku: e.target.value })} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="edit-category" className="text-xs text-gray-700 dark:text-gray-300 font-bold">{t("category")}</Label>
                            <Input id="edit-category" required className="rounded-xl border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 h-10"
                                value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="edit-stock" className="text-xs text-gray-700 dark:text-gray-300 font-bold">{t("stock")}</Label>
                            <Input id="edit-stock" type="number" required min="0" className="rounded-xl border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 h-10"
                                value={formData.stock} onChange={e => setFormData({ ...formData, stock: e.target.value })} />
                        </div>
                    </div>

                    <Button type="submit" className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 font-bold text-white mt-4">
                        <Save className="w-4 h-4 mr-2" />
                        {t("saveChanges")}
                    </Button>
                </form>
        </DialogContent>
    );
}

export function EditProductModal({ product, open, onClose }: EditProductModalProps) {
    if (!product) return null;
    return (
        <Dialog open={open} onOpenChange={onClose}>
            <EditProductModalForm key={product.id} product={product} onClose={onClose} />
        </Dialog>
    );
}
