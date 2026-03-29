"use client";

import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertCircle, RotateCcw, Shuffle } from "lucide-react";
import { useOrdersStore, Order } from "@/lib/store/ordersStore";
import { useProductsStore } from "@/lib/store/productsStore";
import { useReturnExchangeStore } from "@/lib/store/returnExchangeStore";
import { useBranchStore } from "@/lib/store/branchStore";
import { useTranslation } from "@/lib/i18n/store";
import { toast } from "sonner";

interface ReturnExchangeModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess?: () => void;
}

export function ReturnExchangeModal({ isOpen, onClose, onSuccess }: ReturnExchangeModalProps) {
    const { t } = useTranslation();
    const { orders } = useOrdersStore();
    const { products, updateStock } = useProductsStore();
    const { createReturn } = useReturnExchangeStore();
    const { currentBranchId } = useBranchStore();

    const [mode, setMode] = useState<'return' | 'exchange'>('return');
    const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
    const [selectedProductId, setSelectedProductId] = useState<string>("");
    const [returnQuantity, setReturnQuantity] = useState("1");
    const [returnReason, setReturnReason] = useState("");
    const [exchangeProductId, setExchangeProductId] = useState<string>("");
    const [error, setError] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [searchOrderId, setSearchOrderId] = useState("");

    // Filter orders by current branch and completed status
    const availableOrders = useMemo(() => {
        return orders.filter(
            o => o.branchId === currentBranchId && o.status === 'Completed'
        );
    }, [orders, currentBranchId]);

    // Filter search results
    const filteredOrders = useMemo(() => {
        if (!searchOrderId.trim()) return availableOrders;
        const query = searchOrderId.toLowerCase();
        return availableOrders.filter(
            o => o.id.toLowerCase().includes(query) ||
                o.customer.toLowerCase().includes(query)
        );
    }, [availableOrders, searchOrderId]);

    // Get available products from selected order
    const orderProducts = useMemo(() => {
        if (!selectedOrder) return [];
        return selectedOrder.items;
    }, [selectedOrder]);

    // Get product details
    const selectedProduct = useMemo(() => {
        if (!selectedProductId) return null;
        return products.find(p => p.id === selectedProductId);
    }, [selectedProductId, products]);

    const exchangeProduct = useMemo(() => {
        if (!exchangeProductId) return null;
        return products.find(p => p.id === exchangeProductId);
    }, [exchangeProductId, products]);

    const handleProcessReturn = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");

        if (!selectedOrder) {
            setError(t('selectOrder') || 'Please select an order');
            return;
        }

        if (!selectedProductId) {
            setError(t('selectProduct') || 'Please select a product');
            return;
        }

        if (!returnReason.trim()) {
            setError(t('enterReason') || 'Please enter a return reason');
            return;
        }

        const qty = parseInt(returnQuantity, 10);
        if (qty <= 0 || isNaN(qty)) {
            setError(t('invalidQuantity') || 'Please enter a valid quantity');
            return;
        }

        setIsLoading(true);

        try {
            const product = selectedProduct;
            if (!product) {
                setError(t('productNotFound') || 'Product not found');
                return;
            }

            if (mode === 'exchange' && !exchangeProductId) {
                setError(t('selectExchangeProduct') || 'Please select an exchange product');
                return;
            }

            // Create return record
            const returnId = createReturn(
                selectedOrder.id,
                selectedProductId,
                product.name,
                qty,
                product.price,
                returnReason,
                mode === 'return' ? 'Return' : 'Exchange',
                exchangeProductId,
                exchangeProduct?.name
            );

            // Update inventory (joriy filial bo‘yicha, POS bilan mos)
            updateStock(selectedProductId, qty, currentBranchId);

            if (mode === 'exchange' && exchangeProductId) {
                updateStock(exchangeProductId, -qty, currentBranchId);
            }

            // Show success
            const message = mode === 'return'
                ? t('returnProcessed') || 'Product return processed successfully'
                : t('exchangeProcessed') || 'Product exchange processed successfully';

            toast.success(message);

            // Reset form
            setSelectedOrder(null);
            setSelectedProductId("");
            setReturnQuantity("1");
            setReturnReason("");
            setExchangeProductId("");
            setSearchOrderId("");

            onSuccess?.();
            onClose();
        } catch (err) {
            setError("An error occurred. Please try again.");
            toast.error("An error occurred. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{t('returnExchange') || 'Return / Exchange Product'}</DialogTitle>
                    <DialogDescription>
                        {t('returnExchangeDescription') || 'Process product returns or exchanges for completed orders'}
                    </DialogDescription>
                </DialogHeader>

                <Tabs value={mode} onValueChange={(v) => setMode(v as 'return' | 'exchange')} className="w-full">
                    <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="return" className="flex items-center gap-2">
                            <RotateCcw className="w-4 h-4" />
                            {t('return') || 'Return'}
                        </TabsTrigger>
                        <TabsTrigger value="exchange" className="flex items-center gap-2">
                            <Shuffle className="w-4 h-4" />
                            {t('exchange') || 'Exchange'}
                        </TabsTrigger>
                    </TabsList>

                    <form onSubmit={handleProcessReturn} className="space-y-6 pt-6">
                        {/* Error Message */}
                        {error && (
                            <div className="flex gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                                <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                                <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
                            </div>
                        )}

                        {/* Step 1: Select Order */}
                        <div className="space-y-3">
                            <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                                {t('step')} 1: {t('selectOrder') || 'Select Order'}
                            </label>
                            <Input
                                placeholder={t('searchOrderId') || 'Search by Order ID or Customer name...'}
                                value={searchOrderId}
                                onChange={(e) => setSearchOrderId(e.target.value)}
                                className="mb-2"
                            />
                            <div className="max-h-48 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-lg">
                                {filteredOrders.length === 0 ? (
                                    <div className="p-4 text-center text-gray-500 dark:text-gray-400">
                                        {t('noOrders') || 'No completed orders found'}
                                    </div>
                                ) : (
                                    <div className="divide-y divide-gray-200 dark:divide-gray-700">
                                        {filteredOrders.map((order) => (
                                            <button
                                                key={order.id}
                                                type="button"
                                                onClick={() => {
                                                    setSelectedOrder(order);
                                                    setSelectedProductId("");
                                                }}
                                                className={`w-full p-3 text-left transition-colors ${
                                                    selectedOrder?.id === order.id
                                                        ? 'bg-blue-50 dark:bg-blue-900/20'
                                                        : 'hover:bg-gray-50 dark:hover:bg-gray-800'
                                                }`}
                                            >
                                                <div className="font-medium text-gray-900 dark:text-gray-100">{order.id}</div>
                                                <div className="text-sm text-gray-600 dark:text-gray-400">
                                                    {order.customer} • ${order.total.toFixed(2)} • {new Date(order.date).toLocaleDateString()}
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {selectedOrder && (
                            <>
                                {/* Step 2: Select Product */}
                                <div className="space-y-3">
                                    <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                                        {t('step')} 2: {t('selectProduct') || 'Select Product'}
                                    </label>
                                    <div className="grid grid-cols-1 gap-2">
                                        {orderProducts.map((item) => (
                                            <button
                                                key={item.id}
                                                type="button"
                                                onClick={() => setSelectedProductId(item.id)}
                                                className={`p-3 text-left border rounded-lg transition-all ${
                                                    selectedProductId === item.id
                                                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                                                        : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'
                                                }`}
                                            >
                                                <div className="font-medium text-gray-900 dark:text-gray-100">{item.name}</div>
                                                <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                                    Qty: {item.quantity} • ${item.price.toFixed(2)} each
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {selectedProductId && (
                                    <>
                                        {/* Step 3: Return Details */}
                                        <div className="space-y-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                                            <div>
                                                <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 block">
                                                    {t('quantity') || 'Quantity'} (Max: {selectedProduct?.stock || 0})
                                                </label>
                                                <Input
                                                    type="number"
                                                    min="1"
                                                    max={selectedProduct?.stock || 1}
                                                    value={returnQuantity}
                                                    onChange={(e) => setReturnQuantity(e.target.value)}
                                                    disabled={isLoading}
                                                />
                                            </div>

                                            <div>
                                                <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 block">
                                                    {t('reason') || 'Reason for Return'}
                                                </label>
                                                <select
                                                    value={returnReason}
                                                    onChange={(e) => setReturnReason(e.target.value)}
                                                    disabled={isLoading}
                                                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                                                >
                                                    <option value="">{t('selectReason') || 'Select a reason...'}</option>
                                                    <option value="Defective">{t('defective') || 'Defective'}</option>
                                                    <option value="WrongItem">{t('wrongItem') || 'Wrong Item'}</option>
                                                    <option value="DamageInTransit">{t('damageInTransit') || 'Damaged in Transit'}</option>
                                                    <option value="CustomerNotSatisfied">{t('notSatisfied') || 'Customer Not Satisfied'}</option>
                                                    <option value="Other">{t('other') || 'Other'}</option>
                                                </select>
                                            </div>

                                            {mode === 'exchange' && (
                                                <div>
                                                    <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 block">
                                                        {t('exchangeProduct') || 'Select Exchange Product'}
                                                    </label>
                                                    <select
                                                        value={exchangeProductId}
                                                        onChange={(e) => setExchangeProductId(e.target.value)}
                                                        disabled={isLoading}
                                                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                                                    >
                                                        <option value="">{t('selectProduct') || 'Select a product...'}</option>
                                                        {products
                                                            .filter(p => p.stock > 0)
                                                            .map(p => (
                                                                <option key={p.id} value={p.id}>
                                                                    {p.name} (${p.price.toFixed(2)}) - Stock: {p.stock}
                                                                </option>
                                                            ))}
                                                    </select>
                                                </div>
                                            )}
                                        </div>
                                    </>
                                )}
                            </>
                        )}

                        <DialogFooter className="flex gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={onClose}
                                disabled={isLoading}
                            >
                                {t('cancel') || 'Cancel'}
                            </Button>
                            <Button
                                type="submit"
                                disabled={isLoading || !selectedOrder || !selectedProductId || !returnReason}
                                className="bg-blue-600 hover:bg-blue-700"
                            >
                                {isLoading ? (t('processing') || 'Processing...') : (
                                    mode === 'return'
                                        ? (t('processReturn') || 'Process Return')
                                        : (t('processExchange') || 'Process Exchange')
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </Tabs>
            </DialogContent>
        </Dialog>
    );
}
