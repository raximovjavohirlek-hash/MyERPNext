"use client";

import { useTranslation } from "@/lib/i18n/store";
import { useOrdersStore } from "@/lib/store/ordersStore";
import { useShiftStore } from "@/lib/store/shiftStore";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer, FileText, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { useState } from "react";

interface ReportsModalProps {
    isOpen: boolean;
    onClose: () => void;
    cashierName: string;
    initialMode?: "options" | "x" | "z" | null;
}

function initialViewMode(mode: ReportsModalProps["initialMode"]): "options" | "x" | "z" {
    if (mode === "x" || mode === "z") return mode;
    return "options";
}

function ReportsModalContent({
    onClose,
    cashierName,
    initialMode,
}: {
    onClose: () => void;
    cashierName: string;
    initialMode: ReportsModalProps["initialMode"];
}) {
    const { t } = useTranslation();
    const { orders } = useOrdersStore();
    const [viewMode, setViewMode] = useState<"options" | "x" | "z">(() => initialViewMode(initialMode));

    // Filter orders for today and this cashier
    const today = new Date().toISOString().split('T')[0];
    const todaysOrders = orders.filter(
        o => o.date.startsWith(today) && o.cashierName === cashierName && o.status === "Completed"
    );

    const totalSales = todaysOrders.reduce((sum, o) => sum + o.total, 0);
    const cashSales = todaysOrders.filter(o => o.method === "Cash").reduce((sum, o) => sum + o.total, 0);
    const cardSales = todaysOrders.filter(o => o.method === "Card").reduce((sum, o) => sum + o.total, 0);
    const splitSales = todaysOrders.filter(o => o.method === "Split").reduce((sum, o) => sum + o.total, 0);
    const numTransactions = todaysOrders.length;

    // Formatting currency
    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(amount);
    };

    const { closeShift } = useShiftStore();

    const handlePrint = () => {
        toast.info(t('printReport') + '...');
        // In real app, trigger native print or ESC/POS printer
        setTimeout(() => toast.success("Printed successfully"), 1500);
    };

    const handleCloseShift = () => {
        closeShift({
            totalCashSales: cashSales,
            totalCardSales: cardSales,
            totalSplitSales: splitSales,
            totalTransactions: numTransactions,
            totalRevenue: totalSales
        });
        handlePrint();
        toast.success(t('shiftClosed'));
        onClose();
    };

    return (
        <DialogContent className="sm:max-w-[450px] bg-white dark:bg-slate-950 rounded-2xl">
                <DialogHeader>
                    <DialogTitle className="text-xl font-black text-gray-900 dark:text-gray-50">
                        {viewMode === "options" ? t('reports') : viewMode === "x" ? t('xReport') : t('zReport')}
                    </DialogTitle>
                </DialogHeader>

                {viewMode === "options" && (
                    <div className="flex flex-col gap-4 py-6">
                        <Button
                            className="h-16 text-lg font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 border-2 border-transparent hover:border-blue-200 transition-all rounded-xl shadow-sm"
                            onClick={() => setViewMode("x")}
                        >
                            <FileText className="w-6 h-6 mr-2" />
                            {t('xReport')}
                        </Button>
                        <Button
                            className="h-16 text-lg font-bold bg-purple-50 text-purple-700 hover:bg-purple-100 border-2 border-transparent hover:border-purple-200 transition-all rounded-xl shadow-sm"
                            onClick={() => setViewMode("z")}
                        >
                            <CheckCircle2 className="w-6 h-6 mr-2" />
                            {t('zReport')}
                        </Button>
                    </div>
                )}

                {(viewMode === "x" || viewMode === "z") && (
                    <div className="space-y-6">
                        <div className="bg-gray-50 dark:bg-slate-950 border border-gray-100 dark:border-slate-800 p-5 rounded-2xl shadow-sm font-mono text-sm text-gray-800 dark:text-gray-200 flex flex-col gap-3">
                            <div className="text-center pb-3 border-b border-gray-200 dark:border-slate-800 flex flex-col gap-1">
                                <h3 className="font-bold text-lg leading-none">{t('appTitle')}</h3>
                                <p className="text-gray-500 dark:text-gray-500 font-sans tracking-wide">{t("registerName")} - {cashierName}</p>
                                <p className="text-gray-400 text-xs mt-1">{format(new Date(), 'dd.MM.yyyy HH:mm')}</p>
                            </div>

                            <div className="space-y-2 py-2 border-b border-gray-200 dark:border-slate-800">
                                <div className="flex justify-between">
                                    <span>{t('totalTransactions')}:</span>
                                    <span className="font-bold">{numTransactions}</span>
                                </div>
                            </div>

                            <div className="space-y-2 py-2 border-b border-gray-200 dark:border-slate-800">
                                <div className="flex justify-between">
                                    <span>{t('cashSales')}:</span>
                                    <span className="font-bold">{formatCurrency(cashSales)} {t('currency')}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>{t('cardSales')}:</span>
                                    <span className="font-bold">{formatCurrency(cardSales)} {t('currency')}</span>
                                </div>
                                {splitSales > 0 && (
                                    <div className="flex justify-between">
                                        <span>{t('mixedPayment')}:</span>
                                        <span className="font-bold">{formatCurrency(splitSales)} {t('currency')}</span>
                                    </div>
                                )}
                            </div>

                            <div className="flex justify-between font-black text-lg pt-2 text-blue-600">
                                <span>{t('totalSales')}:</span>
                                <span>{formatCurrency(totalSales)} {t('currency')}</span>
                            </div>
                        </div>

                        <div className="flex gap-3">
                            {viewMode === "x" ? (
                                <Button className="flex-1 h-12 bg-gray-900 hover:bg-black text-white font-bold rounded-xl" onClick={handlePrint}>
                                    <Printer className="w-5 h-5 mr-2" />
                                    {t('printReport')}
                                </Button>
                            ) : (
                                <div className="flex w-full gap-3">
                                    <Button variant="outline" className="flex-1 h-12 font-bold rounded-xl border-2 border-gray-200 dark:border-slate-800" onClick={handlePrint}>
                                        <Printer className="w-5 h-5 mr-2" />
                                        {t('printReport')}
                                    </Button>
                                    <Button className="flex-1 h-12 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl shadow-md border-2 border-transparent hover:border-red-400" onClick={handleCloseShift}>
                                        {t('closeShift')}
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>
                )}
        </DialogContent>
    );
}

export function ReportsModal({ isOpen, onClose, cashierName, initialMode }: ReportsModalProps) {
    return (
        <Dialog
            open={isOpen}
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            {isOpen ? (
                <ReportsModalContent
                    key={String(initialMode ?? "options")}
                    onClose={onClose}
                    cashierName={cashierName}
                    initialMode={initialMode}
                />
            ) : null}
        </Dialog>
    );
}
