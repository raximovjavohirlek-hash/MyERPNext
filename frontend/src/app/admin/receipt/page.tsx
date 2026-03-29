"use client";

import { useState, useEffect, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Save, Eye, Receipt, Store, QrCode, Phone, MapPin, Upload } from "lucide-react";
import { useTranslation } from "@/lib/i18n/store";
import { useSettingsStore } from "@/lib/store/settingsStore";
import { toast } from "sonner";
import Image from "next/image";

export default function ReceiptDesignerPage() {
    const { t } = useTranslation();
    const settings = useSettingsStore();
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Local state for live preview and unsaved changes
    const [storeName, setStoreName] = useState(settings.storeName);
    const [storeAddress, setStoreAddress] = useState(settings.physicalAddress);
    const [storePhone, setStorePhone] = useState(settings.phoneNumber);
    const [receiptHeader, setReceiptHeader] = useState(settings.receiptHeader);
    const [footerText, setFooterText] = useState(settings.receiptFooter);
    const [showQr, setShowQr] = useState(settings.showQr);
    const [showLogo, setShowLogo] = useState(settings.showLogo);
    const [autoPrint, setAutoPrint] = useState(settings.autoPrint);
    const [paperWidth, setPaperWidth] = useState<'58' | '80'>(settings.paperWidth);
    const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>(settings.fontSize);
    const [logoUrl, setLogoUrl] = useState<string | null>(settings.logoUrl);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        /* eslint-disable react-hooks/set-state-in-effect -- receipt preview: hydrate from persisted settings on mount */
        setMounted(true);
        // Sync local state when settingsStore changes (if modified elsewhere)
        setStoreName(settings.storeName);
        setStoreAddress(settings.physicalAddress);
        setStorePhone(settings.phoneNumber);
        setReceiptHeader(settings.receiptHeader);
        setFooterText(settings.receiptFooter);
        setShowQr(settings.showQr);
        setShowLogo(settings.showLogo);
        setAutoPrint(settings.autoPrint);
        setPaperWidth(settings.paperWidth);
        setFontSize(settings.fontSize);
        setLogoUrl(settings.logoUrl);
        /* eslint-enable react-hooks/set-state-in-effect */
    }, [settings]);

    const fontSizeClass = fontSize === 'sm' ? 'text-[10px]' : fontSize === 'lg' ? 'text-sm' : 'text-xs';

    const handleSave = () => {
        settings.updateSettings({
            storeName,
            physicalAddress: storeAddress,
            phoneNumber: storePhone,
            receiptHeader,
            receiptFooter: footerText,
            showQr,
            showLogo,
            autoPrint,
            paperWidth,
            fontSize,
            logoUrl
        });
        toast.success(t("receiptSettingsSaved") || "Chek sozlamalari saqlandi!");
    };

    const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 2 * 1024 * 1024) {
                toast.error("Logo must be less than 2MB");
                return;
            }
            const reader = new FileReader();
            reader.onloadend = () => {
                setLogoUrl(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    return (
        <div className="p-8 space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-black text-gray-800 dark:text-gray-100">{t("receiptDesigner") || "Chek dizayneri"}</h1>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-1">{t("receiptDesignerDesc") || "Chek tarkibi va ko'rinishini sozlash."}</p>
                </div>
                <Button onClick={handleSave} className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl">
                    <Save className="w-4 h-4 mr-2" />{t("save") || "Saqlash"}
                </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Settings Panel */}
                <div className="space-y-4">
                    <Card className="border-0 shadow-sm rounded-2xl">
                        <CardContent className="p-6 space-y-4">
                            <h3 className="font-black text-gray-900 dark:text-gray-100 flex items-center gap-2"><Store className="w-5 h-5 text-blue-600" /> {t("storeDetailsTitle") || "Do'kon ma'lumotlari"}</h3>
                            <div><label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block">{t("storeNameLabel") || "Do'kon nomi"}</label>
                                <Input value={storeName} onChange={e => setStoreName(e.target.value)} className="rounded-xl h-10 font-medium" /></div>
                            <div><label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block">{t("addressLabel") || "Manzil"}</label>
                                <Input value={storeAddress} onChange={e => setStoreAddress(e.target.value)} className="rounded-xl h-10 font-medium" /></div>
                            <div><label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block">{t("phoneLabel") || "Telefon"}</label>
                                <Input value={storePhone} onChange={e => setStorePhone(e.target.value)} className="rounded-xl h-10 font-medium" /></div>
                            <div><label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block">{t("receiptHeaderLabel") || "Tepadagi matn (Sarlavha)"}</label>
                                <Input value={receiptHeader} onChange={e => setReceiptHeader(e.target.value)} placeholder={t("receiptHeaderPlaceholder") || "Masalan: filial nomi, ijtimoiy tarmoqlar"} className="rounded-xl h-10 font-medium" /></div>
                            <div><label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block">{t("receiptFooterLabel") || "Pastdagi matn"}</label>
                                <Input value={footerText} onChange={e => setFooterText(e.target.value)} className="rounded-xl h-10 font-medium" /></div>
                        </CardContent>
                    </Card>

                    <Card className="border-0 shadow-sm rounded-2xl">
                        <CardContent className="p-6 space-y-4">
                            <h3 className="font-black text-gray-900 dark:text-gray-100 flex items-center gap-2"><Receipt className="w-5 h-5 text-purple-600" /> {t("receiptSettingsTitle") || "Chek sozlamalari"}</h3>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-2 block">{t("paperWidthLabel") || "Qog'oz kengligi"}</label>
                                    <div className="flex gap-2">
                                        {(['58', '80'] as const).map(w => (
                                            <button key={w} onClick={() => setPaperWidth(w)}
                                                className={`px-4 py-2 rounded-xl font-bold text-sm transition-all border ${paperWidth === w ? 'bg-blue-600 text-white border-blue-600' : 'bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700'}`}>
                                                {w}mm
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-2 block">{t("fontSizeLabel") || "Shrift hajmi"}</label>
                                    <div className="flex gap-2">
                                        {[{ k: 'sm' as const, l: t("smallSize") || 'Kichik' }, { k: 'md' as const, l: t("mediumSize") || "O'rta" }, { k: 'lg' as const, l: t("largeSize") || 'Katta' }].map(s => (
                                            <button key={s.k} onClick={() => setFontSize(s.k)}
                                                className={`px-3 py-2 rounded-xl font-bold text-sm transition-all border ${fontSize === s.k ? 'bg-blue-600 text-white border-blue-600' : 'bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700'}`}>
                                                {s.l}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                            <div className="space-y-3 pt-2">
                                <label className="flex items-center gap-3 cursor-pointer">
                                    <input type="checkbox" checked={showLogo} onChange={e => setShowLogo(e.target.checked)} className="w-4 h-4 rounded text-blue-600 border-gray-300" />
                                    <span className="font-medium text-sm text-gray-800 dark:text-gray-200">{t("showLogoLabel") || "Logotip ko'rsatish"}</span>
                                </label>
                                {showLogo && (
                                    <div className="pl-7 mb-2">
                                        <input
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            ref={fileInputRef}
                                            onChange={handleLogoUpload}
                                        />
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => fileInputRef.current?.click()}
                                            className="h-8 text-xs font-medium rounded-lg"
                                        >
                                            <Upload className="w-3.5 h-3.5 mr-2" />
                                            {t("logoUpload") || "Logotip yuklash"}
                                        </Button>
                                    </div>
                                )}
                                <label className="flex items-center gap-3 cursor-pointer">
                                    <input type="checkbox" checked={showQr} onChange={e => setShowQr(e.target.checked)} className="w-4 h-4 rounded text-blue-600 border-gray-300" />
                                    <span className="font-medium text-sm text-gray-800 dark:text-gray-200">{t("showQrLabel") || "Fiskal QR kod ko'rsatish"}</span>
                                </label>
                            </div>

                            <div className="pt-4 mt-2 border-t border-gray-100 dark:border-gray-800">
                                <div className="flex flex-row items-center justify-between">
                                    <div className="space-y-0.5">
                                        <label className="text-sm font-bold text-gray-800 dark:text-gray-200">{t("autoPrintLabel") || "Avtomatik chop etish"}</label>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">{t("autoPrintDesc") || "To'lov tugatilganda chek chiqarish."}</p>
                                    </div>
                                    <button
                                        onClick={() => setAutoPrint(!autoPrint)}
                                        className={`w-12 h-7 rounded-full transition-all ${autoPrint ? 'bg-blue-600' : 'bg-gray-200 dark:bg-slate-700'}`}
                                    >
                                        <div className={`w-5 h-5 bg-white rounded-full shadow transition-transform ${autoPrint ? 'translate-x-6' : 'translate-x-1'}`} />
                                    </button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Live Preview */}
                <div>
                    <div className="flex items-center gap-2 mb-3 text-gray-500 dark:text-gray-400">
                        <Eye className="w-4 h-4" />
                        <span className="text-sm font-bold">{t("preview") || "Ko'rinish"}</span>
                    </div>
                    <div className="bg-gray-50 dark:bg-gray-800/50 p-8 rounded-2xl flex justify-center min-h-[500px] border border-gray-100 dark:border-gray-800">
                        <div className={`bg-white dark:bg-slate-950 shadow-sm ${paperWidth === '58' ? 'w-[220px]' : 'w-[300px]'} p-4 ${fontSizeClass} font-mono text-gray-800 dark:text-gray-200 transition-all`}>
                            {/* Header */}
                            <div className="text-center border-b border-dashed border-gray-300 dark:border-slate-700 pb-3 mb-3 flex flex-col items-center">
                                {showLogo && (
                                    logoUrl ? (
                                        <img src={logoUrl} alt="Store Logo" className="max-w-[120px] max-h-[80px] object-contain mb-2 mix-blend-multiply dark:mix-blend-normal rounded-sm" />
                                    ) : (
                                        <div className="text-2xl mb-2 opacity-50">🏪</div>
                                    )
                                )}
                                {receiptHeader && <p className="text-xs font-bold text-gray-600 dark:text-gray-400 mb-1">{receiptHeader}</p>}
                                <p className="font-black text-base uppercase tracking-tight">{storeName}</p>
                                {storeAddress && <p className="flex items-start justify-center gap-1 mt-1 font-medium text-gray-500 dark:text-gray-400"><MapPin className="w-3 h-3 mt-0.5 shrink-0" /> <span className="text-center leading-tight">{storeAddress}</span></p>}
                                {storePhone && <p className="flex items-center justify-center gap-1 mt-0.5 font-medium text-gray-500 dark:text-gray-400"><Phone className="w-3 h-3 shrink-0" />{storePhone}</p>}
                            </div>

                            {/* Order Info */}
                            <div className="border-b border-dashed border-gray-300 dark:border-slate-700 pb-2 mb-2 space-y-0.5">
                                <div className="flex justify-between"><span>{t("receiptNumber") || "Chek №:"}</span><span className="font-bold">ORD-001</span></div>
                                <div className="flex justify-between"><span>{t("dateLabel") || "Sana:"}</span><span>{mounted ? new Date().toLocaleDateString() : '...'}</span></div>
                                <div className="flex justify-between"><span>{t("cashierNameLabel") || "Kassir:"}</span><span>Admin</span></div>
                            </div>

                            {/* Items */}
                            <div className="border-b border-dashed border-gray-300 dark:border-slate-700 pb-2 mb-2 space-y-1 font-medium">
                                <div className="flex justify-between"><span>Coca Cola 1L x2</span><span>24,000</span></div>
                                <div className="flex justify-between"><span>Lays Classic x1</span><span>15,000</span></div>
                                <div className="flex justify-between"><span>Snickers Bar x3</span><span>24,000</span></div>
                            </div>

                            {/* Totals */}
                            <div className="border-b border-dashed border-gray-300 dark:border-slate-700 pb-2 mb-2 space-y-1">
                                <div className="flex justify-between font-black text-sm"><span>{t("totalPaymentLabel") || "JAMI TO'LOV:"}</span><span>63,000 UZS</span></div>
                                <div className="flex justify-between text-gray-500 dark:text-gray-400 font-medium"><span>Naqd:</span><span>63,000</span></div>
                                <div className="flex justify-between text-gray-500 dark:text-gray-400 font-medium"><span>Qaytim:</span><span>0</span></div>
                            </div>

                            {/* QR Code */}
                            {showQr && (
                                <div className="text-center py-3 border-b border-dashed border-gray-300 dark:border-slate-700 mb-2">
                                    <QrCode className="w-20 h-20 mx-auto text-gray-800 dark:text-gray-200" />
                                    <p className="text-[10px] text-gray-500 mt-1.5 font-bold">Fiskal chek</p>
                                </div>
                            )}

                            {/* Footer */}
                            <div className="text-center py-2">
                                <p className="font-bold whitespace-pre-wrap leading-tight">{footerText}</p>
                                <p className="text-[10px] text-gray-400 mt-2 font-medium tracking-wide">NextPOS v1.0</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
