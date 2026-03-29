import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/lib/i18n/store";
import { useProductsStore } from "@/lib/store/productsStore";
import { Plus, TrendingUp, AlertTriangle, DollarSign, Package, Tag, BarChart3, Loader2, AlertCircle } from "lucide-react";
import { toast } from "sonner";

interface FieldErrors {
    name?: string;
    price?: string;
    sku?: string;
    category?: string;
    stock?: string;
}

export function AddProductModal() {
    const { t } = useTranslation();
    const { addProduct } = useProductsStore();
    const [open, setOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [formData, setFormData] = useState({
        name: "",
        costPrice: "",
        price: "",
        wholesalePrice: "",
        category: "",
        sku: "",
        stock: "",
        image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80"
    });

    const fmt = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n).replace(/,/g, ' ');

    // Profit calculations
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

    const validate = (): FieldErrors => {
        const errors: FieldErrors = {};
        if (!formData.name.trim()) errors.name = t('fieldRequired') || "This field is required";
        if (!formData.sku.trim()) errors.sku = t('fieldRequired') || "This field is required";
        if (!formData.category.trim()) errors.category = t('fieldRequired') || "This field is required";
        if (!formData.price || Number(formData.price) <= 0) errors.price = t('priceMustBePositive') || "Selling price must be greater than 0";
        if (formData.stock !== "" && Number(formData.stock) < 0) errors.stock = t('stockNonNegative') || "Stock cannot be negative";
        return errors;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setFieldErrors({});

        const errors = validate();
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            toast.error(t('fixValidationErrors') || 'Please fix validation errors before saving');
            return;
        }

        setIsLoading(true);
        console.log('[NextPOS] Adding product:', { name: formData.name.trim(), sku: formData.sku.trim(), price: sellingPrice });

        try {
            const result = await addProduct({
                name: formData.name.trim(),
                price: sellingPrice,
                costPrice: costPrice || undefined,
                wholesalePrice: wholesalePrice || undefined,
                category: formData.category.trim(),
                sku: formData.sku.trim().toUpperCase(),
                image: formData.image
            });

            if (result.success) {
                toast.success(t('productAdded') || 'Product added successfully');
                setOpen(false);
                setFormData({ name: "", costPrice: "", price: "", wholesalePrice: "", category: "", sku: "", stock: "", image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80" });
                setFieldErrors({});
            } else {
                toast.error(result.message || t('productAddError') || 'Failed to add product');
                console.error('[NextPOS] addProduct failed:', result.message);
            }
        } catch (err) {
            toast.error(t('unexpectedError') || 'An unexpected error occurred');
            console.error('[NextPOS] addProduct exception:', err);
        } finally {
            setIsLoading(false);
        }
    };

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setFormData(prev => ({ ...prev, image: reader.result as string }));
            };
            reader.readAsDataURL(file);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(v) => { if (!isLoading) { setOpen(v); if (!v) setFieldErrors({}); }}}>
            <DialogTrigger asChild>
                <Button className="h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold px-6 shadow-md shadow-blue-200 dark:shadow-blue-900/20">
                    <Plus className="w-5 h-5 mr-2" />
                    {t("addProductText")}
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[560px] bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 rounded-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="text-xl font-black text-gray-900 dark:text-gray-100">{t("addProductText")}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 pt-4">
                    {/* Image and Product Name */}
                    <div className="flex gap-4">
                        <div
                            className="w-24 h-24 rounded-2xl bg-gray-50 dark:bg-gray-800 border-2 border-dashed border-gray-200 dark:border-gray-700 flex flex-col items-center justify-center cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800/80 transition-colors overflow-hidden relative shrink-0"
                            onClick={() => fileInputRef.current?.click()}
                        >
                            {formData.image && formData.image !== "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80" ? (
                                <img src={formData.image} alt="Preview" className="w-full h-full object-cover" />
                            ) : (
                                <>
                                    <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center mb-1 text-blue-500">
                                        <Plus className="w-4 h-4" />
                                    </div>
                                    <span className="text-[10px] font-bold text-gray-500">Rasm qo&apos;shish</span>
                                </>
                            )}
                            <input
                                type="file"
                                ref={fileInputRef}
                                className="hidden"
                                accept="image/png, image/jpeg, image/jpg, image/webp"
                                onChange={handleImageUpload}
                            />
                        </div>
                        <div className="space-y-2 flex-1">
                            <Label htmlFor="name" className="text-gray-700 dark:text-gray-300 font-bold flex items-center gap-1.5">
                                <Package className="w-3.5 h-3.5 text-blue-500" />{t("product")} <span className="text-red-500">*</span>
                            </Label>
                            <Input
                                id="name"
                                className={`rounded-xl border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 h-11 ${fieldErrors.name ? 'border-red-400 focus-visible:ring-red-400' : ''}`}
                                value={formData.name}
                                onChange={e => { setFormData({ ...formData, name: e.target.value }); setFieldErrors(p => ({ ...p, name: undefined })); }}
                                disabled={isLoading}
                            />
                            {fieldErrors.name && (
                                <p className="flex items-center gap-1 text-xs text-red-500">
                                    <AlertCircle className="w-3 h-3" />{fieldErrors.name}
                                </p>
                            )}
                            <p className="text-[10px] text-gray-400">Jpg, Png, Webp formatidagi rasmlar qo&apos;llab-quvvatlanadi.</p>
                        </div>
                    </div>

                    {/* Price Section */}
                    <div className="bg-gray-50 dark:bg-gray-800/30 rounded-xl p-4 space-y-3 border border-gray-100 dark:border-gray-800">
                        <p className="text-xs font-black text-gray-500 dark:text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                            <DollarSign className="w-3.5 h-3.5" />{t("pricingInfo") || "Narx ma'lumotlari"}
                        </p>
                        <div className="grid grid-cols-3 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="costPrice" className="text-xs text-gray-600 dark:text-gray-400 font-bold">{t("costPrice") || "Tannarx (sotib olish)"}</Label>
                                <Input id="costPrice" type="number" min="0" placeholder="0"
                                    className="rounded-xl border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800 h-10 font-bold"
                                    value={formData.costPrice}
                                    onChange={e => setFormData({ ...formData, costPrice: e.target.value })}
                                    disabled={isLoading}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="price" className="text-xs text-gray-600 dark:text-gray-400 font-bold">
                                    {t("sellingPrice") || "Sotish narxi"} <span className="text-red-500">*</span>
                                </Label>
                                <Input id="price" type="number" min="0.01" step="any" placeholder="0"
                                    className={`rounded-xl border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800 h-10 font-bold ${fieldErrors.price ? 'border-red-400 focus-visible:ring-red-400' : ''}`}
                                    value={formData.price}
                                    onChange={e => { setFormData({ ...formData, price: e.target.value }); setFieldErrors(p => ({ ...p, price: undefined })); }}
                                    disabled={isLoading}
                                />
                                {fieldErrors.price && (
                                    <p className="flex items-center gap-1 text-xs text-red-500">
                                        <AlertCircle className="w-3 h-3" />{fieldErrors.price}
                                    </p>
                                )}
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="wholesalePrice" className="text-xs text-gray-600 dark:text-gray-400 font-bold">{t("wholesalePrice") || "Ulgurji narx"}</Label>
                                <Input id="wholesalePrice" type="number" min="0" placeholder="0"
                                    className="rounded-xl border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800 h-10 font-bold"
                                    value={formData.wholesalePrice}
                                    onChange={e => setFormData({ ...formData, wholesalePrice: e.target.value })}
                                    disabled={isLoading}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Live Profit Calculation Card */}
                    {(costPrice > 0 || sellingPrice > 0) && (
                        <div className={`rounded-xl p-4 border ${profitBg} transition-all`}>
                            <div className="flex items-center gap-2 mb-3">
                                {profitPerUnit > 0 ? <TrendingUp className="w-4 h-4 text-green-600" /> : <AlertTriangle className="w-4 h-4 text-red-500" />}
                                <span className="text-xs font-black uppercase tracking-wider text-gray-600 dark:text-gray-400 flex items-center gap-1">
                                    <BarChart3 className="w-3 h-3" />{t("profitAnalysis") || "Foyda tahlili"}
                                </span>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <p className="text-[10px] font-bold text-gray-500 dark:text-gray-500">{t("profitPerUnit") || "Dona boshiga foyda"}</p>
                                    <p className={`text-lg font-black ${profitColor}`}>
                                        {profitPerUnit >= 0 ? '+' : ''}{fmt(profitPerUnit)} {t("currency")}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-[10px] font-bold text-gray-500 dark:text-gray-500">{t("profitMargin") || "Foyda foizi"}</p>
                                    <p className={`text-lg font-black ${profitColor}`}>
                                        {profitMargin.toFixed(1)}%
                                    </p>
                                </div>
                                {stockCount > 0 && (
                                    <>
                                        <div>
                                            <p className="text-[10px] font-bold text-gray-500 dark:text-gray-500">{t("totalInvestment") || "Jami kiritilgan pul"}</p>
                                            <p className="text-sm font-black text-gray-700 dark:text-gray-300">{fmt(totalInvestment)} {t("currency")}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-bold text-gray-500 dark:text-gray-500">{t("expectedRevenue") || "Kutilayotgan daromad"}</p>
                                            <p className="text-sm font-black text-blue-600 dark:text-blue-400">{fmt(totalPotentialRevenue)} {t("currency")}</p>
                                        </div>
                                        <div className="col-span-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                                            <div className="flex justify-between items-center">
                                                <p className="text-xs font-bold text-gray-500 dark:text-gray-500">{t("totalProfit") || "Umumiy foyda"} ({stockCount} {t("pcs")})</p>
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
                                            <p className="text-xs font-bold text-gray-500 dark:text-gray-500">{t("wholesaleProfit") || "Ulgurji foyda (dona)"}</p>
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
                            <Label htmlFor="sku" className="text-xs text-gray-700 dark:text-gray-300 font-bold flex items-center gap-1">
                                <Tag className="w-3 h-3 text-gray-400" />{t("sku")} <span className="text-red-500">*</span>
                            </Label>
                            <Input
                                id="sku"
                                className={`rounded-xl border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 h-10 uppercase font-mono ${fieldErrors.sku ? 'border-red-400 focus-visible:ring-red-400' : ''}`}
                                value={formData.sku}
                                onChange={e => { setFormData({ ...formData, sku: e.target.value }); setFieldErrors(p => ({ ...p, sku: undefined })); }}
                                disabled={isLoading}
                            />
                            {fieldErrors.sku && (
                                <p className="flex items-center gap-1 text-xs text-red-500">
                                    <AlertCircle className="w-3 h-3" />{fieldErrors.sku}
                                </p>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="category" className="text-xs text-gray-700 dark:text-gray-300 font-bold">
                                {t("category")} <span className="text-red-500">*</span>
                            </Label>
                            <Input
                                id="category"
                                className={`rounded-xl border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 h-10 ${fieldErrors.category ? 'border-red-400 focus-visible:ring-red-400' : ''}`}
                                value={formData.category}
                                onChange={e => { setFormData({ ...formData, category: e.target.value }); setFieldErrors(p => ({ ...p, category: undefined })); }}
                                disabled={isLoading}
                            />
                            {fieldErrors.category && (
                                <p className="flex items-center gap-1 text-xs text-red-500">
                                    <AlertCircle className="w-3 h-3" />{fieldErrors.category}
                                </p>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="stock" className="text-xs text-gray-700 dark:text-gray-300 font-bold">{t("stock")}</Label>
                            <Input
                                id="stock"
                                type="number"
                                min="0"
                                className={`rounded-xl border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 h-10 ${fieldErrors.stock ? 'border-red-400 focus-visible:ring-red-400' : ''}`}
                                value={formData.stock}
                                onChange={e => { setFormData({ ...formData, stock: e.target.value }); setFieldErrors(p => ({ ...p, stock: undefined })); }}
                                disabled={isLoading}
                            />
                        </div>
                    </div>

                    <Button
                        type="submit"
                        disabled={isLoading}
                        className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 font-bold text-white mt-4"
                    >
                        {isLoading ? (
                            <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t('saving') || 'Saving...'}</>
                        ) : t("addProductText")}
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    );
}
