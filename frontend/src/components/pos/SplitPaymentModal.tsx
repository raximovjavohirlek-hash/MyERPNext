/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTranslation } from "@/lib/i18n/store";
import { toast } from "sonner";
import { Banknote, CreditCard, AlertCircle } from "lucide-react";
import { amountsEqual } from "@/lib/utils";

interface SplitPaymentModalProps {
    isOpen: boolean;
    onClose: () => void;
    totalAmount: number;
    onSuccess: () => void;
}

export function SplitPaymentModal({ isOpen, onClose, totalAmount, onSuccess }: SplitPaymentModalProps) {
    const { t } = useTranslation();
    const [isLoading, setIsLoading] = useState(false);

    const [cashAmount, setCashAmount] = useState<string>("");
    const [cardAmount, setCardAmount] = useState<string>("");
    const [cashError, setCashError] = useState("");
    const [cardError, setCardError] = useState("");

    // Automatically calculate missing amount when one changes
    const handleCashChange = (val: string) => {
        setCashError("");
        const num = parseFloat(val) || 0;
        if (num < 0) {
            setCashError(t('negativeAmountError') || "Amount cannot be negative");
            setCashAmount("0");
            setCardAmount(String(totalAmount));
            return;
        }
        setCashAmount(val);
        if (num <= totalAmount) {
            setCardAmount(String(+(totalAmount - num).toFixed(2)));
        } else {
            setCardAmount("0");
        }
    };

    const handleCardChange = (val: string) => {
        setCardError("");
        const num = parseFloat(val) || 0;
        if (num < 0) {
            setCardError(t('negativeAmountError') || "Amount cannot be negative");
            setCardAmount("0");
            setCashAmount(String(totalAmount));
            return;
        }
        setCardAmount(val);
        if (num <= totalAmount) {
            setCashAmount(String(+(totalAmount - num).toFixed(2)));
        } else {
            setCashAmount("0");
        }
    };

    const remaining = totalAmount - (parseFloat(cashAmount) || 0) - (parseFloat(cardAmount) || 0);
    const isBalanced = amountsEqual(remaining, 0);

    const handleConfirm = async () => {
        if (!isBalanced) {
            toast.error(t('payErrorExact'));
            return;
        }
        setIsLoading(true);
        console.log('[NextPOS] Split payment confirmed:', {
            total: totalAmount,
            cash: parseFloat(cashAmount) || 0,
            card: parseFloat(cardAmount) || 0,
        });
        try {
            await onSuccess();
        } finally {
            setIsLoading(false);
            onClose();
        }
    };

    // Reset when opened
    useEffect(() => {
        if (isOpen) {
            setCashAmount(String(totalAmount));
            setCardAmount("0");
            setCashError("");
            setCardError("");
            setIsLoading(false);
        }
    }, [isOpen, totalAmount]);

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && !isLoading && onClose()}>
            <DialogContent className="sm:max-w-[425px] rounded-2xl">
                <DialogHeader>
                    <DialogTitle className="text-xl font-bold text-gray-800 dark:text-gray-200">{t('splitPaymentTitle')}</DialogTitle>
                </DialogHeader>

                <div className="py-6 space-y-6">
                    <div className="flex justify-between items-center bg-gray-50 dark:bg-slate-950 p-4 rounded-xl border border-gray-100 dark:border-slate-800">
                        <span className="text-gray-600 dark:text-gray-400 font-medium">{t('amountDue')}</span>
                        <span className="text-2xl font-black text-blue-600">
                            {new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(totalAmount)} UZS
                        </span>
                    </div>

                    <div className="space-y-4">
                        <div>
                            <label className="text-sm font-bold text-gray-700 dark:text-gray-300 flex items-center mb-2">
                                <Banknote className="w-4 h-4 mr-2 text-emerald-600" />
                                {t('cashAmountText')}
                            </label>
                            <Input
                                type="number"
                                min="0"
                                step="any"
                                value={cashAmount}
                                onChange={(e) => handleCashChange(e.target.value)}
                                className={`h-12 text-lg font-bold ${cashError ? 'border-red-400 focus-visible:ring-red-400' : ''}`}
                                placeholder="0"
                                disabled={isLoading}
                            />
                            {cashError && (
                                <p className="flex items-center gap-1 text-xs text-red-500 mt-1">
                                    <AlertCircle className="w-3 h-3" />{cashError}
                                </p>
                            )}
                        </div>

                        <div>
                            <label className="text-sm font-bold text-gray-700 dark:text-gray-300 flex items-center mb-2">
                                <CreditCard className="w-4 h-4 mr-2 text-blue-600" />
                                {t('cardAmountText')}
                            </label>
                            <Input
                                type="number"
                                min="0"
                                step="any"
                                value={cardAmount}
                                onChange={(e) => handleCardChange(e.target.value)}
                                className={`h-12 text-lg font-bold ${cardError ? 'border-red-400 focus-visible:ring-red-400' : ''}`}
                                placeholder="0"
                                disabled={isLoading}
                            />
                            {cardError && (
                                <p className="flex items-center gap-1 text-xs text-red-500 mt-1">
                                    <AlertCircle className="w-3 h-3" />{cardError}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="flex justify-between items-center pt-2">
                        <span className="text-sm text-gray-500 dark:text-gray-500 font-medium">{t('remaining') || 'Remaining'}:</span>
                        <span className={`text-lg font-bold ${isBalanced ? 'text-green-600' : 'text-red-500'}`}>
                            {new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(Math.abs(remaining))} UZS
                            {!isBalanced && remaining > 0 && <span className="text-xs ml-1">({t('underpaid') || 'underpaid'})</span>}
                            {!isBalanced && remaining < 0 && <span className="text-xs ml-1">({t('overpaid') || 'overpaid'})</span>}
                        </span>
                    </div>
                </div>

                <DialogFooter>
                    <Button
                        variant="outline"
                        onClick={onClose}
                        disabled={isLoading}
                        className="h-12 rounded-xl border-gray-200 dark:border-slate-800"
                    >
                        {t('cancel')}
                    </Button>
                    <Button
                        onClick={handleConfirm}
                        className="h-12 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold"
                        disabled={!isBalanced || isLoading || !!cashError || !!cardError}
                    >
                        {isLoading ? (t('processing') || 'Processing...') : t('confirmPayment')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
