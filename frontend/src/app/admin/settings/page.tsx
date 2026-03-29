"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Save, Store, Globe, Shield, Fingerprint } from "lucide-react";
import { useSettingsStore } from "@/lib/store/settingsStore";
import { useTranslation } from "@/lib/i18n/store";
import { useTheme } from "next-themes";
import { toast } from "sonner";

export default function AdminSettingsPage() {
    const store = useSettingsStore();
    const { t, language, setLanguage } = useTranslation();
    const { theme, setTheme } = useTheme();

    const [activeTab, setActiveTab] = useState("General Store");

    const [storeName, setStoreName] = useState(store.storeName);
    const [phoneNumber, setPhoneNumber] = useState(store.phoneNumber);
    const [emailAddress, setEmailAddress] = useState(store.emailAddress);
    const [physicalAddress, setPhysicalAddress] = useState(store.physicalAddress);
    const [currency, setCurrency] = useState(store.currency);

    // Security Settings
    const [requirePin, setRequirePin] = useState(true);
    const [sessionTimeout, setSessionTimeout] = useState("30");

    const handleSave = () => {
        store.updateSettings({ storeName, phoneNumber, emailAddress, physicalAddress, currency });
        toast.success(t("settingsSaved") || "Sozlamalar saqlandi");
    };

    const handleSecuritySave = () => {
        toast.success("Xavfsizlik sozlamalari saqlandi!");
    };

    return (
        <div className="p-8 space-y-8 max-w-5xl">
            <div>
                <h1 className="text-2xl font-black text-gray-800 dark:text-gray-100 tracking-tight">{t("systemSettings")}</h1>
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-1">{t("settingsDesc")}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">

                {/* Settings Navigation Sidebar */}
                <div className="col-span-1 space-y-2">
                    <Button
                        variant="ghost"
                        onClick={() => setActiveTab("General Store")}
                        className={`w-full justify-start h-12 font-bold rounded-xl ${activeTab === 'General Store' ? 'bg-blue-50 text-blue-700 hover:bg-blue-100 hover:text-blue-800 dark:bg-blue-900/30 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:bg-slate-900 dark:hover:bg-gray-800'}`}
                    >
                        <Store className="w-5 h-5 mr-3" /> {t("generalStore")}
                    </Button>
                    <Button
                        variant="ghost"
                        onClick={() => setActiveTab("Localization")}
                        className={`w-full justify-start h-12 font-bold rounded-xl ${activeTab === 'Localization' ? 'bg-blue-50 text-blue-700 hover:bg-blue-100 hover:text-blue-800 dark:bg-blue-900/30 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:bg-slate-900 dark:hover:bg-gray-800'}`}
                    >
                        <Globe className="w-5 h-5 mr-3" /> {t("localizationTheme")}
                    </Button>
                    <Button variant="ghost" onClick={() => setActiveTab("Security")} className={`w-full justify-start h-12 font-bold rounded-xl ${activeTab === 'Security' ? 'bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:bg-slate-900 dark:hover:bg-gray-800'}`}>
                        <Shield className="w-5 h-5 mr-3" /> {t("security")}
                    </Button>
                </div>

                {/* Settings Form Area */}
                <div className="col-span-1 md:col-span-2 space-y-6">
                    {activeTab === 'General Store' && (
                        <>
                            <Card className="rounded-2xl border-gray-100 dark:border-gray-800 shadow-sm">
                                <CardHeader>
                                    <CardTitle className="text-xl font-bold text-gray-800 dark:text-gray-100">{t("storeDetails")}</CardTitle>
                                    <CardDescription className="dark:text-gray-400">{t("storeDetailsDesc")}</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-gray-700 dark:text-gray-300">{t("storeName")}</label>
                                        <Input
                                            value={storeName}
                                            onChange={(e) => setStoreName(e.target.value)}
                                            className="h-11 rounded-xl border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 focus:border-blue-500"
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <label className="text-sm font-bold text-gray-700 dark:text-gray-300">{t("phoneNumber")}</label>
                                            <Input
                                                value={phoneNumber}
                                                onChange={(e) => setPhoneNumber(e.target.value)}
                                                className="h-11 rounded-xl border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-sm font-bold text-gray-700 dark:text-gray-300">{t("emailAddress")}</label>
                                            <Input
                                                value={emailAddress}
                                                onChange={(e) => setEmailAddress(e.target.value)}
                                                className="h-11 rounded-xl border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-gray-700 dark:text-gray-300">{t("physicalAddress")}</label>
                                        <Input
                                            value={physicalAddress}
                                            onChange={(e) => setPhysicalAddress(e.target.value)}
                                            className="h-11 rounded-xl border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
                                        />
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="rounded-2xl border-gray-100 dark:border-gray-800 shadow-sm">
                                <CardHeader>
                                    <CardTitle className="text-xl font-bold text-gray-800 dark:text-gray-100">{t("regionalSettings")}</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <label className="text-sm font-bold text-gray-700 dark:text-gray-300">{t("currencySetting")}</label>
                                            <Input
                                                value={currency}
                                                onChange={(e) => setCurrency(e.target.value)}
                                                className="h-11 rounded-xl border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
                                                disabled
                                            />
                                            <p className="text-xs text-gray-500 dark:text-gray-400">{t("currencySettingDesc")}</p>
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-sm font-bold text-gray-700 dark:text-gray-300">{t("timezone")}</label>
                                            <Input
                                                defaultValue="Asia/Tashkent (UTC+5)"
                                                className="h-11 rounded-xl border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
                                                disabled
                                            />
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            <div className="flex justify-end pt-2">
                                <Button onClick={handleSave} className="h-12 rounded-xl bg-blue-600 hover:bg-blue-700 font-bold px-8 shadow-md">
                                    <Save className="w-5 h-5 mr-2" />
                                    {t("saveChanges")}
                                </Button>
                            </div>
                        </>
                    )}

                    {activeTab === 'Localization' && (
                        <Card className="rounded-2xl border-gray-100 dark:border-gray-800 shadow-sm">
                            <CardHeader>
                                <CardTitle className="text-xl font-bold text-gray-800 dark:text-gray-100">{t("langAppearance")}</CardTitle>
                                <CardDescription className="dark:text-gray-400">{t("langAppearanceDesc")}</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-6">

                                <div className="space-y-3">
                                    <label className="text-sm font-bold text-gray-700 dark:text-gray-300">{t("displayLanguage")}</label>
                                    <div className="flex gap-4">
                                        <Button
                                            variant={language === 'uz' ? 'default' : 'outline'}
                                            className={`h-12 w-48 rounded-xl font-bold ${language === 'uz' ? 'bg-blue-600 text-white' : 'text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700'}`}
                                            onClick={() => { setLanguage('uz'); toast.success("Til O'zbekchaga o'zgardi"); }}
                                        >
                                            🇺🇿 O&apos;zbekcha (UZ)
                                        </Button>
                                        <Button
                                            variant={language === 'ru' ? 'default' : 'outline'}
                                            className={`h-12 w-48 rounded-xl font-bold ${language === 'ru' ? 'bg-blue-600 text-white' : 'text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700'}`}
                                            onClick={() => { setLanguage('ru'); toast.success("Язык изменен на Русский"); }}
                                        >
                                            🇷🇺 Русский (RU)
                                        </Button>
                                    </div>
                                </div>

                                <div className="space-y-3 pt-4 border-t border-gray-100 dark:border-gray-800">
                                    <label className="text-sm font-bold text-gray-700 dark:text-gray-300">{t("appearanceTheme")}</label>
                                    <div className="flex gap-4">
                                        <Button
                                            variant={theme === 'light' ? 'default' : 'outline'}
                                            className={`h-12 w-48 rounded-xl font-bold ${theme === 'light' ? 'bg-gray-800 text-white' : 'text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700'}`}
                                            onClick={() => setTheme('light')}
                                        >
                                            ☀️ {t("lightTheme")}
                                        </Button>
                                        <Button
                                            variant={theme === 'dark' ? 'default' : 'outline'}
                                            className={`h-12 w-48 rounded-xl font-bold ${theme === 'dark' ? 'bg-gray-800 text-white' : 'text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700'}`}
                                            onClick={() => setTheme('dark')}
                                        >
                                            🌙 {t("darkTheme")}
                                        </Button>
                                    </div>
                                </div>

                            </CardContent>
                        </Card>
                    )}

                    {activeTab === 'Security' && (
                        <Card className="rounded-2xl border-gray-100 dark:border-gray-800 shadow-sm">
                            <CardHeader>
                                <CardTitle className="text-xl font-bold text-gray-800 dark:text-gray-100">Xavfsizlik</CardTitle>
                                <CardDescription className="dark:text-gray-400">Tizim kirish ruxsatlari va seans vaqtlari.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-6">
                                <div className="flex flex-row items-center justify-between rounded-lg border border-gray-100 dark:border-gray-800 dark:bg-gray-800 p-4 shadow-sm">
                                    <div className="space-y-0.5">
                                        <div className="flex items-center gap-2">
                                            <Fingerprint className="w-4 h-4 text-blue-600" />
                                            <label className="text-sm font-bold text-gray-700 dark:text-gray-300">Doimiy PIN so&apos;rash</label>
                                        </div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">Kassa ochiqligida har bir tranzaksiya oldidan xodim PIN so&apos;ralsin.</p>
                                    </div>
                                    <button
                                        onClick={() => setRequirePin(!requirePin)}
                                        className={`w-12 h-7 rounded-full transition-all ${requirePin ? 'bg-blue-600' : 'bg-gray-200 dark:bg-slate-700'}`}
                                    >
                                        <div className={`w-5 h-5 bg-white rounded-full shadow transition-transform ${requirePin ? 'translate-x-6' : 'translate-x-1'}`} />
                                    </button>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-bold text-gray-700 dark:text-gray-300">Avtomatik bloklash (Daqiqa)</label>
                                    <Input
                                        type="number"
                                        value={sessionTimeout}
                                        onChange={(e) => setSessionTimeout(e.target.value)}
                                        className="h-11 rounded-xl border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 w-32"
                                    />
                                    <p className="text-xs text-gray-500">Dastur belgilangan vaqt ichida ishlatilmasa avtomatik PIN kod ekranga o&apos;tadi.</p>
                                </div>

                                <div className="flex justify-end pt-4">
                                    <Button onClick={handleSecuritySave} className="h-12 rounded-xl bg-blue-600 hover:bg-blue-700 font-bold px-8 shadow-md">
                                        <Save className="w-5 h-5 mr-2" />
                                        {t("saveChanges") || "Saqlash"}
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </div>

            </div>
        </div>
    );
}
