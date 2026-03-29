/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTranslation } from "@/lib/i18n/store";
import { Percent, Banknote } from "lucide-react";
import { useCartStore } from "@/lib/store/cartStore";

interface DiscountModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export function DiscountModal({ isOpen, onClose }: DiscountModalProps) {
    const { t } = useTranslation();
    const { applyDiscount, discountType, discountValue } = useCartStore();

    const [localType, setLocalType] = useState<'percentage' | 'fixed' | 'none'>('percentage');
    const [localValue, setLocalValue] = useState<string>("");

    useEffect(() => {
        if (isOpen) {
            setLocalType(discountType !== 'none' ? discountType : 'percentage');
            setLocalValue(discountValue > 0 ? String(discountValue) : "");
        }
    }, [isOpen, discountType, discountValue]);

    const handleApply = () => {
        const val = Number(localValue) || 0;
        if (val > 0) {
            applyDiscount(localType, val);
        } else {
            applyDiscount('none', 0);
        }
        onClose();
    };

    const handleRemove = () => {
        applyDiscount('none', 0);
        onClose();
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-[400px] rounded-2xl">
                <DialogHeader>
                    <DialogTitle className="text-xl font-bold text-gray-800 dark:text-gray-200">{t('addDiscount')}</DialogTitle>
                </DialogHeader>

                <div className="py-6 space-y-5">
                    <div className="space-y-3">
                        <label className="text-sm font-bold text-gray-700 dark:text-gray-300">{t('discountType')}</label>
                        <div className="grid grid-cols-2 gap-3">
                            <Button
                                variant={localType === 'percentage' ? 'default' : 'outline'}
                                onClick={() => setLocalType('percentage')}
                                className={`h-12 rounded-xl transition-all ${localType === 'percentage' ? 'bg-blue-600 shadow-md' : 'text-gray-600 dark:text-gray-400'}`}
                            >
                                <Percent className="w-4 h-4 mr-2" />
                                {t('percentageDisc')}
                            </Button>
                            <Button
                                variant={localType === 'fixed' ? 'default' : 'outline'}
                                onClick={() => setLocalType('fixed')}
                                className={`h-12 rounded-xl transition-all ${localType === 'fixed' ? 'bg-blue-600 shadow-md' : 'text-gray-600 dark:text-gray-400'}`}
                            >
                                <Banknote className="w-4 h-4 mr-2" />
                                {t('fixedDisc')}
                            </Button>
                        </div>
                    </div>

                    <div className="space-y-3">
                        <label className="text-sm font-bold text-gray-700 dark:text-gray-300">{t('discountValueText')}</label>
                        <Input
                            type="number"
                            value={localValue}
                            onChange={(e) => setLocalValue(e.target.value)}
                            className="h-12 text-lg font-bold border-gray-200 dark:border-slate-800 focus:border-blue-500 rounded-xl"
                            placeholder="0"
                        />
                    </div>

                    {discountType !== 'none' && (
                        <Button variant="ghost" onClick={handleRemove} className="w-full text-red-500 hover:text-red-600 hover:bg-red-50 mt-2 font-bold h-10">
                            {t('removeDiscount')}
                        </Button>
                    )}

                </div>

                <DialogFooter className="gap-2 sm:gap-0">
                    <Button variant="outline" onClick={onClose} className="h-12 rounded-xl border-gray-200 dark:border-slate-800 w-full sm:w-auto">
                        {t('cancel')}
                    </Button>
                    <Button onClick={handleApply} className="h-12 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold w-full sm:w-auto">
                        {t('apply')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
