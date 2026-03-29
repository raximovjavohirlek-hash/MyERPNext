"use client";

import { useState } from "react";
import { useTranslation } from "@/lib/i18n/store";
import { useShiftStore } from "@/lib/store/shiftStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { User, Banknote } from "lucide-react";
import { Label } from "@/components/ui/label";

export function OpenShiftModal() {
    const { t } = useTranslation();
    const { isActive, openShift } = useShiftStore();

    // Defaulting to the cashier name from translations for demo purposes
    const [cashierName, setCashierName] = useState(t('defaultCashierName'));
    const [initialCash, setInitialCash] = useState("");

    const handleOpenShift = (e: React.FormEvent) => {
        e.preventDefault();
        const cashValue = parseFloat(initialCash.replace(/,/g, ''));
        if (!cashierName || isNaN(cashValue)) return;

        openShift(cashierName, cashValue);
    };

    return (
        <Dialog open={!isActive} onOpenChange={() => { }}>
            <DialogContent className="sm:max-w-[400px] bg-white dark:bg-slate-950 rounded-2xl [&>button]:hidden sm:rounded-3xl">
                <DialogHeader className="mb-4">
                    <DialogTitle className="text-2xl font-black text-center text-gray-900 dark:text-gray-50">
                        {t('openShiftTitle')}
                    </DialogTitle>
                </DialogHeader>

                <form onSubmit={handleOpenShift} className="space-y-6">
                    <div className="space-y-2 relative">
                        <Label className="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1">{t('cashier')}</Label>
                        <div className="relative">
                            <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                            <Input
                                value={cashierName}
                                onChange={(e) => setCashierName(e.target.value)}
                                className="pl-12 h-14 bg-gray-50 dark:bg-slate-950 border-gray-200 dark:border-slate-800 focus:border-blue-500 rounded-xl font-bold text-lg"
                                required
                            />
                        </div>
                    </div>

                    <div className="space-y-2 relative">
                        <Label className="text-sm font-bold text-gray-700 dark:text-gray-300 ml-1">{t('initialCash')} ({t('currency')})</Label>
                        <div className="relative">
                            <Banknote className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                            <Input
                                type="number"
                                value={initialCash}
                                onChange={(e) => setInitialCash(e.target.value)}
                                placeholder="0"
                                className="pl-12 h-14 bg-gray-50 dark:bg-slate-950 border-gray-200 dark:border-slate-800 focus:border-blue-500 rounded-xl font-bold text-lg"
                                required
                            />
                        </div>
                    </div>

                    <Button type="submit" className="w-full h-14 text-lg font-bold bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md transition-all">
                        {t('startShift')}
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    );
}
