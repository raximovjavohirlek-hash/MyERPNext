"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    QrCode, Bot, Database, Building2, FileCheck, Plug, Headphones,
    Smartphone, Crown, Save, Download, Upload, Send, CheckCircle2,
    AlertTriangle, Shield, Copy, ExternalLink, RefreshCw
} from "lucide-react";
import { useTranslation } from "@/lib/i18n/store";
import { toast } from "sonner";
import axios, { isAxiosError } from "axios";

// Keep consistent with `src/lib/api.ts` and `.env.example` (baseURL already includes `/api`)
const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

type TabKey = 'fiscal' | 'telegram' | 'backup' | '1c' | 'didox' | 'api' | 'support' | 'mobile' | 'subscription';

interface IntegrationTab {
    key: TabKey;
    label: string;
    icon: React.ElementType;
    color: string;
}

export default function IntegrationsPage() {
    const { t } = useTranslation();
    const [tab, setTab] = useState<TabKey>('fiscal');

    // Fiscal QR settings
    const [ofdUrl, setOfdUrl] = useState('https://ofd.uz/api/v1');
    const [ofdToken, setOfdToken] = useState('');
    const [innNumber, setInnNumber] = useState('');
    const [fiscalEnabled, setFiscalEnabled] = useState(false);

    // Telegram settings
    const [botToken, setBotToken] = useState('');
    const [chatId, setChatId] = useState('');
    const [tgDailySummary, setTgDailySummary] = useState(true);
    const [tgLowStock, setTgLowStock] = useState(true);
    const [tgShiftClose, setTgShiftClose] = useState(true);

    // 1C settings
    const [oneC_url, setOneC_url] = useState('');
    const [oneC_user, setOneC_user] = useState('');
    const [oneC_pass, setOneC_pass] = useState('');

    // Didox settings
    const [didoxApiKey, setDidoxApiKey] = useState('');
    const [didoxOrgId, setDidoxOrgId] = useState('');

    // Support Settings
    const [supportPhone, setSupportPhone] = useState("+998 90 123 45 67");
    const [supportTelegram, setSupportTelegram] = useState("@nextpos_support");
    const [supportEmail, setSupportEmail] = useState("support@nextpos.uz");

    // Subscription
    const [currentPlan, setCurrentPlan] = useState("Trial (Sinov)");


    // Load settings from localStorage (client-only persistence)
    useEffect(() => {
        /* eslint-disable react-hooks/set-state-in-effect -- hydrate persisted integration settings once */
        const saved = localStorage.getItem('nextpos-integrations');
        if (saved) {
            try {
                const data = JSON.parse(saved);
                if (data.ofdUrl) setOfdUrl(data.ofdUrl);
                if (data.ofdToken) setOfdToken(data.ofdToken);
                if (data.innNumber) setInnNumber(data.innNumber);
                if (data.fiscalEnabled !== undefined) setFiscalEnabled(data.fiscalEnabled);

                if (data.botToken) setBotToken(data.botToken);
                if (data.chatId) setChatId(data.chatId);
                if (data.tgDailySummary !== undefined) setTgDailySummary(data.tgDailySummary);
                if (data.tgLowStock !== undefined) setTgLowStock(data.tgLowStock);
                if (data.tgShiftClose !== undefined) setTgShiftClose(data.tgShiftClose);

                if (data.oneC_url) setOneC_url(data.oneC_url);
                if (data.oneC_user) setOneC_user(data.oneC_user);
                if (data.oneC_pass) setOneC_pass(data.oneC_pass);

                if (data.didoxApiKey) setDidoxApiKey(data.didoxApiKey);
                if (data.didoxOrgId) setDidoxOrgId(data.didoxOrgId);

                if (data.supportPhone) setSupportPhone(data.supportPhone);
                if (data.supportTelegram) setSupportTelegram(data.supportTelegram);
                if (data.supportEmail) setSupportEmail(data.supportEmail);

                if (data.currentPlan) setCurrentPlan(data.currentPlan);
            } catch (e) {
                console.error("Failed to load integrations settings", e);
            }
        }
        /* eslint-enable react-hooks/set-state-in-effect */
    }, []);

    const saveSettings = (message: string) => {
        const data = {
            ofdUrl, ofdToken, innNumber, fiscalEnabled,
            botToken, chatId, tgDailySummary, tgLowStock, tgShiftClose,
            oneC_url, oneC_user, oneC_pass,
            didoxApiKey, didoxOrgId,
            supportPhone, supportTelegram, supportEmail,
            currentPlan
        };
        localStorage.setItem('nextpos-integrations', JSON.stringify(data));
        toast.success(message);
    };

    // Backup functions
    const exportBackup = () => {
        const allData: Record<string, unknown> = {};
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key?.startsWith('nextpos-')) {
                try { allData[key] = JSON.parse(localStorage.getItem(key) || ''); } catch { allData[key] = localStorage.getItem(key); }
            }
        }
        const blob = new Blob([JSON.stringify(allData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const date = new Date().toISOString().slice(0, 10);
        a.href = url; a.download = `nextpos-backup-${date}.json`; a.click();
        URL.revokeObjectURL(url);
        toast.success(t("backupExported") || "Backup muvaffaqiyatli yuklandi!");
    };

    const importBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const data = JSON.parse(ev.target?.result as string);
                Object.entries(data).forEach(([key, value]) => {
                    localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
                });
                toast.success(t("backupRestored") || "Backup tiklandi! Sahifani yangilang.");
            } catch {
                toast.error("Xato fayl formati!");
            }
        };
        reader.readAsText(file);
    };

    // API ulanishini tekshirish (real backend konnektivit test)
    const [apiStatus, setApiStatus] = useState<'idle' | 'checking' | 'ok' | 'error'>('idle');

    const sendTestTelegram = async () => {
        if (!botToken || !chatId) {
            toast.error("Bot token va Chat ID ni to'ldiring!");
            return;
        }
        try {
            // Telegram Bot API ga to'g'ridan-to'g'ri test yuborish
            const tgUrl = `https://api.telegram.org/bot${botToken}/sendMessage`;
            await axios.post(tgUrl, {
                chat_id: chatId,
                text: `✅ NextPOS — Test xabari muvaffaqiyatli yetdi!\n🕐 ${new Date().toLocaleString('uz-UZ')}`,
            });
            toast.success("✅ Telegram test xabari jo'natildi!");
            saveSettings("Telegram sozlamalari saqlandi!");
        } catch (err: unknown) {
            const description = isAxiosError(err)
                ? (err.response?.data as { description?: string } | undefined)?.description
                : undefined;
            const errMsg = description || (err instanceof Error ? err.message : "Noma'lum xatolik");
            toast.error(`❌ Xatolik: ${errMsg}`);
        }
    };

    const checkApiStatus = async () => {
        setApiStatus('checking');
        try {
            await axios.get(`${API}/health`);
            setApiStatus('ok');
            toast.success('Backend API — ishlamoqda ✅');
        } catch {
            setApiStatus('error');
            toast.error('Backend API — ulanmadi ❌');
        }
    };

    const tabs: IntegrationTab[] = [
        { key: 'fiscal', label: t("fiscalQr") || 'Fiskal QR', icon: QrCode, color: 'text-blue-600' },
        { key: 'telegram', label: t("telegramBot") || 'Telegram', icon: Bot, color: 'text-sky-500' },
        { key: 'backup', label: t("backup") || 'Backup', icon: Database, color: 'text-green-600' },
        { key: '1c', label: '1C', icon: Building2, color: 'text-yellow-600' },
        { key: 'didox', label: 'Didox', icon: FileCheck, color: 'text-purple-600' },
        { key: 'api', label: t("openApi") || 'Open API', icon: Plug, color: 'text-indigo-600' },
        { key: 'support', label: t("techSupport") || 'Yordam', icon: Headphones, color: 'text-orange-500' },
        { key: 'mobile', label: t("mobileApp") || 'Ilova', icon: Smartphone, color: 'text-pink-600' },
        { key: 'subscription', label: t("subscription") || 'Obuna', icon: Crown, color: 'text-amber-500' },
    ];

    return (
        <div className="p-8 space-y-6 max-w-7xl">
            <div>
                <h1 className="text-2xl font-black text-gray-800 dark:text-gray-200 tracking-tight">{t("integrationsTitle") || "Integratsiyalar"}</h1>
                <p className="text-sm font-medium text-gray-500 dark:text-gray-500 mt-1">{t("integrationsDesc") || "Tizim sozlamalari, integratsiyalar va qo'shimcha xizmatlar."}</p>
            </div>

            {/* Tab Bar */}
            <div className="flex overflow-x-auto gap-1 bg-gray-100 dark:bg-slate-900 p-1 rounded-2xl">
                {tabs.map(t => (
                    <button key={t.key} onClick={() => setTab(t.key)}
                        className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${tab === t.key ? 'bg-white dark:bg-slate-950 shadow-sm text-gray-900 dark:text-gray-50' : 'text-gray-500 dark:text-gray-500 hover:text-gray-700 dark:text-gray-300'}`}>
                        <t.icon className={`w-4 h-4 ${tab === t.key ? t.color : ''}`} />
                        {t.label}
                    </button>
                ))}
            </div>

            {/* Fiscal QR */}
            {tab === 'fiscal' && (
                <div className="space-y-6">
                    <Card className="border-0 shadow-sm rounded-2xl"><CardContent className="p-6 space-y-5">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-blue-100 flex items-center justify-center"><QrCode className="w-6 h-6 text-blue-600" /></div>
                            <div className="flex-1"><h3 className="font-black text-gray-900 dark:text-gray-50">Fiskal QR chop etish (OFD)</h3><p className="text-sm text-gray-400">OFD serverga ulanish va chekda QR kod chop etish.</p></div>
                            <button onClick={() => setFiscalEnabled(!fiscalEnabled)} className={`w-12 h-7 rounded-full transition-all ${fiscalEnabled ? 'bg-blue-600' : 'bg-gray-200 dark:bg-slate-800'}`}>
                                <div className={`w-5 h-5 bg-white dark:bg-slate-950 rounded-full shadow transition-transform ${fiscalEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                            </button>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div><label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block">OFD Server URL</label><Input value={ofdUrl} onChange={(e) => setOfdUrl(e.target.value)} className="rounded-xl h-10 font-medium" /></div>
                            <div><label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block">API Token</label><Input type="password" value={ofdToken} onChange={(e) => setOfdToken(e.target.value)} placeholder="OFD token..." className="rounded-xl h-10 font-medium" /></div>
                            <div><label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block">INN (STIR)</label><Input value={innNumber} onChange={(e) => setInnNumber(e.target.value)} placeholder="123456789" className="rounded-xl h-10 font-medium" /></div>
                        </div>
                        <div className="bg-blue-50 p-4 rounded-xl flex items-start gap-3">
                            <QrCode className="w-5 h-5 text-blue-600 mt-0.5" />
                            <div>
                                <p className="font-bold text-sm text-blue-700">QR kod namunasi</p>
                                <p className="text-xs text-blue-500 mt-1">Faollashtirilganda har bir chekda avtomatik QR kod chop etiladi. Mijoz QR kodni skanerlab chek ma&apos;lumotlarini tekshirishi mumkin.</p>
                                <div className="mt-3 w-24 h-24 bg-white dark:bg-slate-950 border-2 border-blue-200 rounded-lg flex items-center justify-center"><QrCode className="w-16 h-16 text-blue-300" /></div>
                            </div>
                        </div>
                        <Button onClick={() => saveSettings("OFD sozlamalari saqlandi!")} className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl"><Save className="w-4 h-4 mr-2" />Saqlash</Button>
                    </CardContent></Card>
                </div>
            )}

            {/* Telegram */}
            {tab === 'telegram' && (
                <div className="space-y-6">
                    <Card className="border-0 shadow-sm rounded-2xl"><CardContent className="p-6 space-y-5">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-sky-100 flex items-center justify-center"><Bot className="w-6 h-6 text-sky-500" /></div>
                            <div><h3 className="font-black text-gray-900 dark:text-gray-50">Telegram nazorati</h3><p className="text-sm text-gray-400">Bot orqali bildirishnomalar va kundalik hisobotlar.</p></div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div><label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block">Bot Token</label><Input type="password" value={botToken} onChange={(e) => setBotToken(e.target.value)} placeholder="123456:ABC-DEF..." className="rounded-xl h-10 font-mono" /></div>
                            <div><label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block">Chat ID</label><Input value={chatId} onChange={(e) => setChatId(e.target.value)} placeholder="-1001234567890" className="rounded-xl h-10 font-mono" /></div>
                        </div>
                        <div className="space-y-3">
                            <p className="text-xs font-bold text-gray-500 dark:text-gray-500">Bildirishnoma turlari</p>
                            {[
                                { label: 'Kundalik savdo hisoboti', checked: tgDailySummary, set: setTgDailySummary },
                                { label: 'Kam qoldiq ogohlantirishi', checked: tgLowStock, set: setTgLowStock },
                                { label: 'Smena yopilishi', checked: tgShiftClose, set: setTgShiftClose },
                            ].map((n) => (
                                <label key={n.label} className="flex items-center gap-3 cursor-pointer">
                                    <input type="checkbox" checked={n.checked} onChange={(e) => n.set(e.target.checked)} className="w-4 h-4 rounded text-sky-600" />
                                    <span className="font-medium text-sm text-gray-700 dark:text-gray-300">{n.label}</span>
                                </label>
                            ))}
                        </div>
                        <div className="flex gap-2">
                            <Button onClick={() => saveSettings("Telegram sozlamalari saqlandi!")} className="bg-sky-500 hover:bg-sky-600 text-white font-bold rounded-xl"><Save className="w-4 h-4 mr-2" />Saqlash</Button>
                            <Button onClick={sendTestTelegram} variant="outline" className="rounded-xl font-bold"><Send className="w-4 h-4 mr-2" />Test xabar</Button>
                        </div>
                    </CardContent></Card>
                </div>
            )}

            {/* Backup */}
            {tab === 'backup' && (
                <div className="space-y-6">
                    <Card className="border-0 shadow-sm rounded-2xl"><CardContent className="p-6 space-y-5">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-green-100 flex items-center justify-center"><Database className="w-6 h-6 text-green-600" /></div>
                            <div><h3 className="font-black text-gray-900 dark:text-gray-50">Backup (Zaxira nusxa)</h3><p className="text-sm text-gray-400">Barcha ma&apos;lumotlarni JSON faylga eksport/import qilish.</p></div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="bg-green-50 p-5 rounded-2xl border-2 border-green-100 text-center space-y-3">
                                <Download className="w-10 h-10 text-green-600 mx-auto" />
                                <h4 className="font-black text-green-700">Eksport qilish</h4>
                                <p className="text-xs text-green-600">Barcha ma&apos;lumotlarni yuklab olish</p>
                                <Button onClick={exportBackup} className="bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl w-full"><Download className="w-4 h-4 mr-2" />Backup yuklab olish</Button>
                            </div>
                            <div className="bg-blue-50 p-5 rounded-2xl border-2 border-blue-100 text-center space-y-3">
                                <Upload className="w-10 h-10 text-blue-600 mx-auto" />
                                <h4 className="font-black text-blue-700">Import qilish</h4>
                                <p className="text-xs text-blue-600">JSON backupdan tiklash</p>
                                <label className="block">
                                    <input type="file" accept=".json" onChange={importBackup} className="hidden" />
                                    <span className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl w-full h-10 cursor-pointer text-sm"><Upload className="w-4 h-4" />Backup tiklash</span>
                                </label>
                            </div>
                        </div>
                        <div className="bg-yellow-50 p-3 rounded-xl flex items-center gap-3">
                            <AlertTriangle className="w-5 h-5 text-yellow-600" />
                            <p className="text-xs font-bold text-yellow-700">Diqqat: Import qilishda joriy ma&apos;lumotlar ustiga yoziladi!</p>
                        </div>
                    </CardContent></Card>
                </div>
            )}

            {/* 1C Integration */}
            {tab === '1c' && (
                <div className="space-y-6">
                    <Card className="border-0 shadow-sm rounded-2xl"><CardContent className="p-6 space-y-5">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-yellow-100 flex items-center justify-center"><Building2 className="w-6 h-6 text-yellow-600" /></div>
                            <div><h3 className="font-black text-gray-900 dark:text-gray-50">1C Integratsiyasi</h3><p className="text-sm text-gray-400">1C:Buxgalteriya bilan sinxronizatsiya.</p></div>
                            <span className="px-3 py-1 bg-yellow-100 text-yellow-700 text-xs font-bold rounded-lg">Beta</span>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div><label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block">1C Server URL</label><Input value={oneC_url} onChange={(e) => setOneC_url(e.target.value)} placeholder="http://localhost:8080/api" className="rounded-xl h-10 font-mono" /></div>
                            <div><label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block">Foydalanuvchi</label><Input value={oneC_user} onChange={(e) => setOneC_user(e.target.value)} placeholder="admin" className="rounded-xl h-10 font-medium" /></div>
                            <div><label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block">Parol</label><Input type="password" value={oneC_pass} onChange={(e) => setOneC_pass(e.target.value)} className="rounded-xl h-10 font-medium" /></div>
                        </div>
                        <div className="bg-gray-50 dark:bg-slate-950 p-4 rounded-xl space-y-2">
                            <p className="font-bold text-sm text-gray-700 dark:text-gray-300">Sinxronizatsiya imkoniyatlari:</p>
                            <div className="grid grid-cols-2 gap-2 text-sm">
                                {['Mahsulotlar sinxronizatsiyasi', 'Buyurtmalar uzatish', 'Moliyaviy hisobotlar', 'Qoldiq sinxronizatsiyasi'].map(f => (
                                    <div key={f} className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-green-500" /><span className="text-gray-600 dark:text-gray-400">{f}</span></div>
                                ))}
                            </div>
                        </div>
                        <Button onClick={() => saveSettings("1C sozlamalari saqlandi!")} className="bg-yellow-500 hover:bg-yellow-600 text-white font-bold rounded-xl"><Save className="w-4 h-4 mr-2" />Ulanish va saqlash</Button>
                    </CardContent></Card>
                </div>
            )}

            {/* Didox */}
            {tab === 'didox' && (
                <div className="space-y-6">
                    <Card className="border-0 shadow-sm rounded-2xl"><CardContent className="p-6 space-y-5">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-purple-100 flex items-center justify-center"><FileCheck className="w-6 h-6 text-purple-600" /></div>
                            <div><h3 className="font-black text-gray-900 dark:text-gray-50">Didox Integratsiyasi</h3><p className="text-sm text-gray-400">Elektron hujjat aylanishi (EHD) tizimi.</p></div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div><label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block">API Kalit</label><Input type="password" value={didoxApiKey} onChange={(e) => setDidoxApiKey(e.target.value)} placeholder="didox_api_key_..." className="rounded-xl h-10 font-mono" /></div>
                            <div><label className="text-xs font-bold text-gray-500 dark:text-gray-500 mb-1 block">Tashkilot ID</label><Input value={didoxOrgId} onChange={(e) => setDidoxOrgId(e.target.value)} placeholder="ORG-12345" className="rounded-xl h-10 font-mono" /></div>
                        </div>
                        <div className="bg-gray-50 dark:bg-slate-950 p-4 rounded-xl space-y-2">
                            <p className="font-bold text-sm text-gray-700 dark:text-gray-300">Didox imkoniyatlari:</p>
                            <div className="grid grid-cols-2 gap-2 text-sm">
                                {['Elektron faktura yuborish', 'Shartnomalar boshqarish', 'Hujjatlar imzolash', 'Hisobotlar olish'].map(f => (
                                    <div key={f} className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-purple-500" /><span className="text-gray-600 dark:text-gray-400">{f}</span></div>
                                ))}
                            </div>
                        </div>
                        <Button onClick={() => saveSettings("Didox sozlamalari saqlandi!")} className="bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl"><Save className="w-4 h-4 mr-2" />Ulanish</Button>
                    </CardContent></Card>
                </div>
            )}

            {/* Open API */}
            {tab === 'api' && (
                <div className="space-y-6">
                    <Card className="border-0 shadow-sm rounded-2xl"><CardContent className="p-6 space-y-5">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-indigo-100 flex items-center justify-center"><Plug className="w-6 h-6 text-indigo-600" /></div>
                            <div><h3 className="font-black text-gray-900 dark:text-gray-50">Ochiq Integratsiyalar (Open API)</h3><p className="text-sm text-gray-400">REST API orqali tashqi tizimlar bilan integratsiya.</p></div>
                        </div>
                        <div className="bg-indigo-50 p-4 rounded-xl">
                            <div className="flex items-center justify-between mb-2">
                                <p className="font-bold text-sm text-indigo-700">API Kalit</p>
                                <Button size="sm" variant="outline" className="rounded-lg text-xs" onClick={() => { navigator.clipboard.writeText('nxp_sk_demo_abcdef123456'); toast.success("Nusxa olindi!"); }}>
                                    <Copy className="w-3 h-3 mr-1" />Nusxa
                                </Button>
                            </div>
                            <code className="text-sm font-mono text-indigo-600 bg-white dark:bg-slate-950 px-3 py-2 rounded-lg block">nxp_sk_demo_abcdef123456</code>
                        </div>
                        <div className="flex gap-3 items-center">
                            <div className={`w-3 h-3 rounded-full ${apiStatus === 'ok' ? 'bg-green-500' : apiStatus === 'error' ? 'bg-red-500' : apiStatus === 'checking' ? 'bg-yellow-400 animate-pulse' : 'bg-gray-300'}`} />
                            <span className="text-xs font-bold text-gray-500">{apiStatus === 'ok' ? 'Ishlamoqda' : apiStatus === 'error' ? 'Ulanmadi' : apiStatus === 'checking' ? 'Tekshirilmoqda...' : 'Tekshirilmagan'}</span>
                            <Button size="sm" variant="outline" onClick={checkApiStatus} className="rounded-lg text-xs">
                                <RefreshCw className="w-3 h-3 mr-1" />Backend Test
                            </Button>
                        </div>
                        <div className="space-y-2">
                            <p className="font-bold text-sm text-gray-700 dark:text-gray-300">Mavjud endpointlar:</p>
                            {[
                                { method: 'POST', path: '/api/auth/login', desc: 'Tizimga kirish' },
                                { method: 'GET', path: '/api/products', desc: 'Mahsulotlar roʻyxati' },
                                { method: 'POST', path: '/api/orders', desc: 'Yangi buyurtma' },
                                { method: 'GET', path: '/api/customers', desc: 'Mijozlar roʻyxati' },
                                { method: 'GET', path: '/api/returns', desc: 'Qaytarishlar' },
                                { method: 'GET', path: '/api/analytics/dashboard', desc: 'KPI Dashboard' },
                                { method: 'GET', path: '/api/inventory', desc: 'Inventar holati' },
                            ].map(e => (
                                <div key={e.path} className="flex items-center gap-3 p-2 bg-gray-50 dark:bg-slate-950 rounded-lg">
                                    <span className={`px-2 py-0.5 rounded text-xs font-black ${e.method === 'GET' ? 'bg-green-100 text-green-700' : e.method === 'POST' ? 'bg-blue-100 text-blue-700' : 'bg-yellow-100 text-yellow-700'}`}>{e.method}</span>
                                    <code className="text-sm font-mono text-gray-700 dark:text-gray-300 flex-1">{e.path}</code>
                                    <span className="text-xs text-gray-400">{e.desc}</span>
                                </div>
                            ))}
                        </div>
                        <Button variant="outline" className="rounded-xl font-bold" onClick={() => window.open('https://docs.nextpos.uz/api', '_blank')}>
                            <ExternalLink className="w-4 h-4 mr-2" />API Hujjatlar
                        </Button>
                    </CardContent></Card>
                </div>
            )}

            {/* Technical Support */}
            {tab === 'support' && (
                <div className="space-y-6">
                    <Card className="border-0 shadow-sm rounded-2xl"><CardContent className="p-6 space-y-5">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-orange-100 flex items-center justify-center"><Headphones className="w-6 h-6 text-orange-500" /></div>
                            <div><h3 className="font-black text-gray-900 dark:text-gray-50">Texnik yordam</h3><p className="text-sm text-gray-400">Ish vaqti: 10:00 – 00:00</p></div>
                            <span className="px-3 py-1 bg-green-100 text-green-700 text-xs font-bold rounded-lg animate-pulse">● Onlayn</span>
                        </div>
                        <div className="grid grid-cols-3 gap-4">
                            <div className="bg-orange-50 p-4 rounded-2xl text-center space-y-2">
                                <p className="text-2xl mb-1">📞</p>
                                <p className="font-bold text-sm text-orange-700">Telefon</p>
                                <Input value={supportPhone} onChange={e => setSupportPhone(e.target.value)} className="h-8 text-xs text-center border-orange-200 bg-white" />
                            </div>
                            <div className="bg-sky-50 p-4 rounded-2xl text-center space-y-2">
                                <p className="text-2xl mb-1">💬</p>
                                <p className="font-bold text-sm text-sky-700">Telegram</p>
                                <Input value={supportTelegram} onChange={e => setSupportTelegram(e.target.value)} className="h-8 text-xs text-center border-sky-200 bg-white" />
                            </div>
                            <div className="bg-purple-50 p-4 rounded-2xl text-center space-y-2">
                                <p className="text-2xl mb-1">📧</p>
                                <p className="font-bold text-sm text-purple-700">Email</p>
                                <Input value={supportEmail} onChange={e => setSupportEmail(e.target.value)} className="h-8 text-xs text-center border-purple-200 bg-white" />
                            </div>
                        </div>
                        <div className="flex justify-end pt-2">
                            <Button onClick={() => saveSettings("Yordam ma'lumotlari saqlandi!")} className="bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-xl"><Save className="w-4 h-4 mr-2" />Saqlash</Button>
                        </div>
                        <div className="bg-gray-50 dark:bg-slate-950 p-4 rounded-xl space-y-2">
                            <p className="font-bold text-sm text-gray-700 dark:text-gray-300">Tez-tez so&apos;raladigan savollar:</p>
                            {['Dastur qanday o\'rnatiladi?', 'Chek chop etish sozlamalari', 'Ma\'lumotlar xavfsizligi', 'Obuna rejasini o\'zgartirish'].map(q => (
                                <details key={q} className="bg-white dark:bg-slate-950 p-3 rounded-lg border border-gray-100 dark:border-slate-800">
                                    <summary className="font-bold text-sm text-gray-700 dark:text-gray-300 cursor-pointer">{q}</summary>
                                    <p className="text-xs text-gray-500 dark:text-gray-500 mt-2">Bu savolga javob texnik yordam jamoasi tomonidan tayyorlanadi.</p>
                                </details>
                            ))}
                        </div>
                    </CardContent></Card>
                </div>
            )}

            {/* Mobile App */}
            {tab === 'mobile' && (
                <div className="space-y-6">
                    <Card className="border-0 shadow-sm rounded-2xl"><CardContent className="p-6 space-y-5">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-pink-100 flex items-center justify-center"><Smartphone className="w-6 h-6 text-pink-600" /></div>
                            <div><h3 className="font-black text-gray-900 dark:text-gray-50">Android va iOS ilova</h3><p className="text-sm text-gray-400">Mobil qurilmadan NextPOS ni ishlatish.</p></div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="bg-gradient-to-br from-green-50 to-green-100/50 p-6 rounded-2xl text-center space-y-3 border border-green-100">
                                <p className="text-4xl">🤖</p>
                                <h4 className="font-black text-green-700">Android</h4>
                                <p className="text-xs text-green-600">Google Play Store</p>
                                <Button className="bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl w-full"><Download className="w-4 h-4 mr-2" />Yuklab olish</Button>
                            </div>
                            <div className="bg-gradient-to-br from-gray-50 to-gray-100/50 p-6 rounded-2xl text-center space-y-3 border border-gray-200 dark:border-slate-800">
                                <p className="text-4xl">🍎</p>
                                <h4 className="font-black text-gray-700 dark:text-gray-300">iOS</h4>
                                <p className="text-xs text-gray-500 dark:text-gray-500">App Store</p>
                                <Button className="bg-gray-800 hover:bg-gray-900 text-white font-bold rounded-xl w-full"><Download className="w-4 h-4 mr-2" />Yuklab olish</Button>
                            </div>
                        </div>
                        <div className="bg-blue-50 p-4 rounded-xl flex items-start gap-3">
                            <Shield className="w-5 h-5 text-blue-600 mt-0.5" />
                            <div>
                                <p className="font-bold text-sm text-blue-700">PWA qo&apos;llab-quvvatlanadi</p>
                                <p className="text-xs text-blue-500 mt-1">Brauzer orqali &quot;Bosh ekranga qo&apos;shish&quot; tugmasini bosib, ilovasiz ishlatishingiz mumkin.</p>
                            </div>
                        </div>
                    </CardContent></Card>
                </div>
            )}

            {/* Subscription */}
            {tab === 'subscription' && (
                <div className="space-y-6">
                    <Card className="border-0 shadow-sm rounded-2xl"><CardContent className="p-6 space-y-5">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-amber-100 flex items-center justify-center"><Crown className="w-6 h-6 text-amber-500" /></div>
                            <div><h3 className="font-black text-gray-900 dark:text-gray-50">Obuna rejasi</h3><p className="text-sm text-gray-400">Joriy obuna holati va rejalar.</p></div>
                            <span className="px-3 py-1 bg-green-100 text-green-700 text-xs font-bold rounded-lg">Faol</span>
                        </div>
                        <div className="bg-gradient-to-r from-amber-50 to-yellow-50 p-5 rounded-2xl border border-amber-100">
                            <div className="flex items-center justify-between mb-3">
                                <div>
                                    <p className="text-xs text-amber-600 font-bold">JORIY REJA</p>
                                    <p className="text-2xl font-black text-gray-900 dark:text-gray-50">{currentPlan}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-xs text-amber-600 font-bold">MUDDATI</p>
                                    <p className="text-lg font-black text-gray-900 dark:text-gray-50">{currentPlan === 'Trial (Sinov)' ? 'Oy oxirigacha' : 'Avtomatik yangilanadi'}</p>
                                </div>
                            </div>
                            {currentPlan === 'Trial (Sinov)' && (
                                <>
                                    <div className="w-full bg-amber-200 rounded-full h-2 mt-2"><div className="bg-amber-500 h-2 rounded-full" style={{ width: '65%' }} /></div>
                                    <p className="text-xs text-amber-600 mt-1">20 kundan 13 kun ishlatildi</p>
                                </>
                            )}
                        </div>
                        <div className="grid grid-cols-3 gap-4">
                            {[
                                { name: 'Starter', price: '99,000', features: ['1 kassa', '1000 mahsulot', 'Email yordam'] },
                                { name: 'Business', price: '199,000', features: ['3 kassa', 'Cheksiz mahsulot', 'Telegram + Email'], highlight: true },
                                { name: 'Enterprise', price: '399,000', features: ['Cheksiz kassa', 'API + 1C', '24/7 yordam'] },
                            ].map(plan => (
                                <div key={plan.name} className={`p-5 rounded-2xl border-2 ${currentPlan === plan.name ? 'border-green-500 bg-green-50/20' : plan.highlight ? 'border-amber-400 bg-amber-50/50 relative' : 'border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-950'}`}>
                                    {plan.highlight && currentPlan !== plan.name && <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 bg-amber-500 text-white text-xs font-bold rounded-full">Mashhur</span>}
                                    {currentPlan === plan.name && <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 bg-green-500 text-white text-xs font-bold rounded-full">Faol</span>}

                                    <h4 className="font-black text-gray-900 dark:text-gray-50">{plan.name}</h4>
                                    <p className="text-2xl font-black text-gray-900 dark:text-gray-50 mt-2">{plan.price} <span className="text-sm font-bold text-gray-400">UZS/oy</span></p>
                                    <div className="mt-3 space-y-1">
                                        {plan.features.map(f => <div key={f} className="flex items-center gap-2 text-xs"><CheckCircle2 className="w-3 h-3 text-green-500" /><span className="text-gray-600 dark:text-gray-400">{f}</span></div>)}
                                    </div>
                                    <Button
                                        variant={currentPlan === plan.name ? 'outline' : plan.highlight ? 'default' : 'outline'}
                                        className={`w-full mt-4 rounded-xl font-bold text-sm ${currentPlan === plan.name ? 'border-green-500 text-green-600 hover:bg-green-50' : plan.highlight ? 'bg-amber-500 hover:bg-amber-600 text-white' : ''}`}
                                        disabled={currentPlan === plan.name}
                                        onClick={() => {
                                            setCurrentPlan(plan.name);
                                            saveSettings(`${plan.name} rejasiga muvaffaqiyatli o'tdingiz!`);
                                        }}
                                    >
                                        {currentPlan === plan.name ? 'Joriy reja' : 'Tanlash'}
                                    </Button>
                                </div>
                            ))}
                        </div>
                    </CardContent></Card>
                </div>
            )}
        </div>
    );
}
