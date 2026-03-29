import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface SettingsState {
    storeName: string;
    phoneNumber: string;
    emailAddress: string;
    physicalAddress: string;
    currency: string;
    timezone: string;
    receiptHeader: string;
    receiptFooter: string;
    showLogo: boolean;
    showQr: boolean;
    autoPrint: boolean;
    paperWidth: '58' | '80';
    fontSize: 'sm' | 'md' | 'lg';
    logoUrl: string | null;
    updateSettings: (settings: Partial<Omit<SettingsState, 'updateSettings'>>) => void;
}

export const useSettingsStore = create<SettingsState>()(
    persist(
        (set) => ({
            storeName: "NextPOS Main Branch",
            phoneNumber: "+998 90 123 45 67",
            emailAddress: "info@nextpos.uz",
            physicalAddress: "Toshkent, Chilonzor tumani",
            currency: "UZS",
            timezone: "Asia/Tashkent (UTC+5)",
            receiptHeader: "Masalan: filial nomi, ijtimoiy tarmoqlar",
            receiptFooter: "Xaridingiz uchun rahmat!",
            showLogo: true,
            showQr: true,
            autoPrint: true,
            paperWidth: '80',
            fontSize: 'md',
            logoUrl: null,
            updateSettings: (updates) => set((state) => ({ ...state, ...updates }))
        }),
        {
            name: 'nextpos-settings-storage',
        }
    )
);
